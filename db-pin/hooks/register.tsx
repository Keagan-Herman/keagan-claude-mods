import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { bandText, cliRef, isCli, isCliWrite, isDbWrite, isMigrationRun, isRef, parseApplied, parseSbAccounts, parseWhoami, pinKey, tursoTarget } from './pin'
import type { SbAccount } from './pin'

const pinAtom = atom({ plugin: 'db-pin', key: 'pin' } as const, null)
const lastAtom = atom({ plugin: 'db-pin', key: 'last' } as const, null)
const touchedAtom = atom({ plugin: 'db-pin', key: 'touched' } as const, null)
// The Supabase CLI account last switched to here, and the email `supabase whoami` showed for it.
const activeAtom = atom({ plugin: 'db-pin', key: 'active' } as const, null)

type Pins = Record<string, { ref: string; label: string; turso?: string }>

const PANE = 'supabase'

// Set from the mod's settings when it loads.
let sbAccounts: SbAccount[] = []
let cli = 'supabase'

const git = async ($: EngineInterface, argv: string[]) => {
  try {
    const out = await $.process.run(['git', ...argv], { timeoutMs: 10000 })

    return out.exitCode === 0 ? out.stdout.trim() : undefined
  } catch {
    return undefined
  }
}

const where = async ($: EngineInterface) => {
  const root = await git($, ['rev-parse', '--show-toplevel'])
  const branch = await git($, ['branch', '--show-current'])

  return root && branch ? { root, branch } : undefined
}

const repoRoot = async ($: EngineInterface) => git($, ['rev-parse', '--show-toplevel'])

const runCli = async ($: EngineInterface, args: string[]) => {
  try {
    return await $.process.run([cli, ...args], { timeoutMs: 30000 })
  } catch {
    return undefined
  }
}

// Which Supabase account each repo uses: the last one picked in the panel there.
const repoAccounts = async ($: EngineInterface) => ((await $.store.get('repoSbAccount')) ?? {}) as Record<string, string>

const refreshWho = async ($: EngineInterface) => {
  const out = await runCli($, ['whoami', '--output', 'json'])
  const name = ((await $.store.get('sbActive')) as string | undefined) ?? ''

  await update($, activeAtom, () =>
    out?.exitCode === 0 ? { name, email: parseWhoami(out.stdout) ?? '' } : null,
  )
}

// Signs the Supabase CLI in as another account with the token in that account's environment variable.
// The token goes from the environment straight to the CLI; it is never shown to the model or stored here.
// Each slot is read by its literal name, which the mod API requires.
const tokenIn = async ($: EngineInterface, envVar: string): Promise<string | undefined> => {
  switch (envVar) {
    case 'SUPABASE_TOKEN_1':
      return $.env.get('SUPABASE_TOKEN_1')
    case 'SUPABASE_TOKEN_2':
      return $.env.get('SUPABASE_TOKEN_2')
    case 'SUPABASE_TOKEN_3':
      return $.env.get('SUPABASE_TOKEN_3')
    case 'SUPABASE_TOKEN_4':
      return $.env.get('SUPABASE_TOKEN_4')
    case 'SUPABASE_TOKEN_5':
      return $.env.get('SUPABASE_TOKEN_5')
    case 'SUPABASE_TOKEN_6':
      return $.env.get('SUPABASE_TOKEN_6')
    default:
      return undefined
  }
}

const switchAccount = async ($: EngineInterface, a: SbAccount) => {
  const token = await tokenIn($, a.envVar)

  if (!token) {
    $.ui.toast(`db-pin: ${a.envVar} is not set. Add the access token for ${a.name} as that environment variable, then restart.`)

    return
  }

  const out = await runCli($, ['login', '--token', token, '--name', `claude-code-${a.name}`, '--no-browser'])

  if (out?.exitCode !== 0) {
    $.ui.toast(`db-pin: could not switch Supabase to ${a.name}`)

    return
  }

  await $.store.set('sbActive', a.name)
  const root = await repoRoot($)

  if (root) {
    await $.store.set('repoSbAccount', { ...(await repoAccounts($)), [root]: a.name })
  }

  await refreshWho($)
  $.ui.toast(`db-pin: Supabase is now ${a.name}`)
}

const openPane = async ($: EngineInterface) => $.ui.open({ id: PANE, title: 'Supabase' })

const pins = async ($: EngineInterface) => ((await $.store.get('pins')) ?? {}) as Pins
const applied = async ($: EngineInterface) =>
  ((await $.store.get('lastApplied')) ?? {}) as Record<string, string>

// Re-reads the pin for the repo and branch the session is in now.
const load = async ($: EngineInterface) => {
  const at = await where($)
  const pin = at ? (await pins($))[pinKey(at.root, at.branch)] : undefined

  const last = pin ? ((await applied($))[pin.ref] ?? null) : null

  await update($, pinAtom, () => (at && pin ? { ...pin, branch: at.branch } : null))
  await update($, lastAtom, () => last)
}

const noteApplied = async ($: EngineInterface, ref: string, what: string) => {
  await $.store.set('lastApplied', { ...(await applied($)), [ref]: what })
  await update($, lastAtom, () => what)
}

const toldAbout = new Set<string>()

export const register: Register = (on, options) => {
  const migrationScript = String(options.migrationCommand ?? '')
  sbAccounts = parseSbAccounts(options.accounts)
  cli = String(options.supabaseCommand ?? '').trim() || 'supabase'

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'dbpin',
      description: 'Pin this repo and branch to one Supabase project',
      argumentHint: '[project-ref] [label] | turso <db> | off',
    })
    await $.command.register({ name: 'sb', description: 'Open the Supabase panel: switch account, see this branch\'s pin' })
    await load($)

    if (sbAccounts.length > 0) {
      await refreshWho($)
    }

    return next(e)
  })

  on('command.run', { command: 'dbpin' }, async ($, e) => {
    const at = await where($)

    if (!at) {
      return { text: 'db-pin: not inside a git repository.' }
    }

    const key = pinKey(at.root, at.branch)
    const [ref, ...label] = e.args.trim().split(/\s+/)
    const all = await pins($)

    if (ref === 'turso') {
      const db = label[0]
      const pin = all[key] ?? { ref: '', label: '' }

      if (!db) {
        return { text: `db-pin: ${pin.turso ? `${at.branch} is pinned to Turso ${pin.turso}` : 'no Turso pin'}. Use /dbpin turso <db> or /dbpin turso off.` }
      }

      const updated = { ...pin, turso: db === 'off' ? undefined : db }
      await $.store.set('pins', { ...all, [key]: updated })
      await load($)

      return { text: db === 'off' ? `db-pin: Turso pin removed from ${at.branch}.` : `db-pin: ${at.branch} is pinned to Turso ${db}. Writes to other Turso databases are blocked.` }
    }

    if (ref === 'off') {
      delete all[key]
      await $.store.set('pins', all)
      await load($)

      return { text: `db-pin: ${at.branch} is no longer pinned.` }
    }

    if (!ref) {
      const pin = all[key]

      return {
        text: pin
          ? `db-pin: ${at.branch} is pinned to ${pin.ref} ${pin.label}`.trim()
          : `db-pin: ${at.branch} has no pin. Use /dbpin <project-ref> [label].`,
      }
    }

    if (!isRef(ref)) {
      return { text: 'db-pin: a project ref is 20 lowercase letters.' }
    }

    await $.store.set('pins', { ...all, [key]: { ...all[key], ref, label: label.join(' ') } })
    await load($)

    return { text: `db-pin: ${at.branch} is pinned to ${ref}. Writes to any other project are blocked.` }
  })

  // Supabase MCP writes: the project they name must be the pinned one.
  on(
    'tool.call',
    { tool: /^mcp__.*upabase.*__(?:apply_migration|execute_sql|deploy_edge_function|create_edge_function_secret|create_branch|delete_branch|merge_branch|rebase_branch|reset_branch|pause_project|restore_project)$/ },
    async ($, e, next) => {
      const target = String((e as Record<string, unknown>).project_id ?? '')

      if (!target || !isDbWrite(e.tool, (e as Record<string, unknown>).query)) {
        return next(e)
      }

      const pin = await read($, pinAtom)

      if (pin?.ref && pin.ref !== target) {
        return {
          deny: `db-pin: ${e.tool} targets ${target}, but ${pin.branch} is pinned to ${pin.ref}${pin.label ? ` (${pin.label})` : ''}. Stop and ask the user. They can re-pin with /dbpin.`,
        }
      }

      if (!pin && !toldAbout.has(target)) {
        toldAbout.add(target)
        $.ui.toast(`db-pin: no pin on this branch, writing to ${target}. /dbpin ${target} to lock it.`)
      }

      const ran = await next(e)

      if (ran.deny === undefined && ran.isError !== true) {
        await update($, touchedAtom, () => target)
        const name = String((e as Record<string, unknown>).name ?? '')

        if (name && e.tool.endsWith('apply_migration')) {
          await noteApplied($, target, name)
        }
      }

      return ran
    },
  ).catch(($, e, next) =>
    next.called
      ? next(e)
      : { deny: 'db-pin: its check failed, so the database call was blocked.' },
  )

  on('command.run', { command: 'sb' }, async $ => {
    const opened = await openPane($)

    return { text: opened.isPlaced ? 'Supabase panel open.' : `The Supabase panel could not be placed: ${opened.reason}` }
  })

  // Shell commands: Supabase CLI and Turso writes must hit the pinned target, and the CLI must be on this repo's account.
  // Migrations run by script guard their own target; this records the result.
  on('tool.call', { tool: ['Bash', 'PowerShell'] }, async ($, e, next) => {
    const pin = await read($, pinAtom)

    if (pin?.ref && isCliWrite(e.command)) {
      const ref = cliRef(e.command)

      if (ref !== pin.ref) {
        return {
          deny: ref
            ? `db-pin: this Supabase CLI command targets ${ref}, but ${pin.branch} is pinned to ${pin.ref}. Stop and ask the user.`
            : `db-pin: ${pin.branch} is pinned to ${pin.ref}. Add --project-ref ${pin.ref} so the target is certain, or ask the user.`,
        }
      }
    }

    const turso = tursoTarget(e.command)

    if (pin?.turso && turso?.isWrite && turso.db !== pin.turso) {
      return { deny: `db-pin: this writes to Turso ${turso.db}, but ${pin.branch} is pinned to ${pin.turso}. Stop and ask the user.` }
    }

    if (isCli(e.command) && sbAccounts.length > 0) {
      const root = await repoRoot($)
      const wanted = root ? (await repoAccounts($))[root] : undefined
      const active = (await $.store.get('sbActive')) as string | undefined

      if (wanted && active && wanted !== active) {
        return { deny: `db-pin: the Supabase CLI is signed in as ${active}, but this repo uses ${wanted}. Ask the user to switch in the Supabase panel (/sb).` }
      }
    }

    const ran = await next(e)

    if (/\bsupabase\s+(?:login|logout)\b/.test(e.command)) {
      // Signed in some other way, so the panel no longer knows which account this is.
      await $.store.delete('sbActive')
      await refreshWho($)
    }

    if (isMigrationRun(e.command, migrationScript) && ran.deny === undefined) {
      const version = parseApplied(ran.text ?? '')

      if (version) {
        await noteApplied($, pin?.ref || 'unknown', version)
      }
    }

    if (/\bgit\s+(?:checkout|switch)\b/.test(e.command)) {
      await load($)
    }

    return ran
  }).catch(($, e, next) =>
    next.called || !(isCliWrite(e.command) || tursoTarget(e.command)?.isWrite)
      ? next(e)
      : { deny: 'db-pin: its check failed, so the database command was blocked.' },
  )

  on('turn.complete', async ($, e, next) => {
    await load($)

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const pin = await read($, pinAtom)
    const touched = await read($, touchedAtom)

    const active = await read($, activeAtom)

    if (e.props.hasSurvey || (pin === null && touched === null && active === null)) {
      return next(e)
    }

    const { Box, Text } = $.ui.resolve(e)
    const account = active ? active.name || active.email || 'signed in' : undefined

    return (
      <Box>
        <Text dimColor>{bandText(pin, await read($, lastAtom), touched, account)}</Text>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const active = await read($, activeAtom)
    const pin = await read($, pinAtom)

    return (
      <Box flexDirection="column" paddingX={1}>
        <Text bold>SUPABASE ACCOUNTS</Text>
        {sbAccounts.length === 0 ? <Text dimColor>Set the accounts option, for example personal=SUPABASE_TOKEN_PERSONAL</Text> : null}
        {sbAccounts.map(a => {
          const isActive = active?.name === a.name

          return (
            <Box borderStyle="round" borderColor={isActive ? '#3ECF8E' : 'gray'} paddingX={1}>
              <Text bold={isActive} color={isActive ? '#3ECF8E' : undefined}>{`${a.name}  `}</Text>
              {isActive ? (
                <Text color="#111" backgroundColor="#3ECF8E" bold>{' ACTIVE '}</Text>
              ) : (
                <Button key={`sb-${a.name}`} label="Switch" onPress={() => switchAccount($, a)} />
              )}
            </Box>
          )
        })}
        <Text dimColor>{active ? `CLI signed in${active.email ? ` as ${active.email}` : ''}` : 'CLI not signed in, or not found'}</Text>

        <Text> </Text>
        <Text bold>THIS BRANCH</Text>
        <Text>{pin ? `${pin.ref ? `Supabase ${pin.label || pin.ref}` : 'No Supabase pin'}${pin.turso ? `, Turso ${pin.turso}` : ''}` : 'Not pinned. /dbpin <ref> [label]'}</Text>
      </Box>
    )
  })
}
