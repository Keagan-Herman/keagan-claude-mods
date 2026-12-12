// Pure helpers, kept apart from the engine so pin.test.ts needs nothing else.

const WRITE_TOOLS = new Set([
  'apply_migration',
  'deploy_edge_function',
  'create_edge_function_secret',
  'create_branch',
  'delete_branch',
  'merge_branch',
  'rebase_branch',
  'reset_branch',
  'pause_project',
  'restore_project',
])

// ponytail: a keyword scan, not a SQL parser. A false "write" only matters on the wrong project.
const SQL_WRITE =
  /\b(?:insert|update|delete|drop|alter|create|truncate|grant|revoke|comment\s+on)\b/i

// Supabase project refs are 20 lowercase letters.
export const isRef = (s: string): boolean => /^[a-z]{20}$/.test(s)

export const pinKey = (root: string, branch: string): string => `${root}::${branch}`

export const short = (ref: string): string => `${ref.slice(0, 6)}...`

// Does this Supabase MCP call change a project?
export const isDbWrite = (tool: string, query: unknown): boolean => {
  const name = tool.slice(tool.lastIndexOf('__') + 2)

  return WRITE_TOOLS.has(name) || (name === 'execute_sql' && SQL_WRITE.test(String(query ?? '')))
}

// Is this command the person's migration script? The name is a setting; the default is apply-migration.
export const isMigrationRun = (command: string, name: string): boolean => command.includes(name.trim() || 'apply-migration')

// apply-migration.mjs prints "applied 0108_x" or "already applied: 0108".
export const parseApplied = (output: string): string | undefined =>
  /(?:already applied:?|applied)\s+(\d{4}(?:_\S+)?)/.exec(output)?.[1]

export const bandText = (
  pin: { ref: string; label: string; branch: string; turso?: string } | null,
  last: string | null,
  touched: string | null,
  account?: string,
): string =>
  (pin
    ? `DB ${pin.label || 'pinned'} (${pin.ref ? short(pin.ref) : 'no Supabase pin'})${pin.turso ? `, Turso ${pin.turso}` : ''} on ${pin.branch}${last ? `, last applied ${last}` : ''}`
    : touched
      ? `DB unpinned, last wrote to ${short(touched)}. /dbpin <ref> locks this branch`
      : 'DB unpinned') + (account ? ` | Supabase: ${account}` : '')

// Supabase CLI commands that change a remote project.
const CLI_WRITE =
  /\bsupabase\s+(?:db\s+(?:push|reset)|migration\s+(?:up|repair|squash)|functions\s+(?:deploy|delete)|secrets\s+(?:set|unset)|config\s+push|storage\s+(?:cp|mv|rm)|branches\s+(?:create|delete|update))\b/i

// Is this shell command a Supabase CLI write? `db reset` without --linked or --db-url only touches the local stack.
export const isCliWrite = (command: string): boolean =>
  CLI_WRITE.test(command) && !(/\bdb\s+reset\b/i.test(command) && !/--linked|--db-url/.test(command))

// The project a CLI command names with --project-ref, if it names one.
export const cliRef = (command: string): string | undefined => /--project-ref[ =]([a-z]{20})\b/.exec(command)?.[1]

// Does this command run the Supabase CLI at all (any subcommand but login, logout and help)?
export const isCli = (command: string): boolean =>
  /(?:^|[\s;&|(])(?:npx\s+|bunx\s+|pnpm\s+(?:dlx\s+)?)?supabase\s+(?!login\b|logout\b|--help\b|help\b|-h\b)\S/i.test(command)

// Turso: a shell or destroy aimed at a database, and whether it writes.
export const tursoTarget = (command: string): { db: string; isWrite: boolean } | undefined => {
  const m = /\bturso\s+db\s+(shell|destroy)\s+([\w-]+)(.*)$/is.exec(command)

  if (!m) {
    return undefined
  }

  return { db: m[2]!, isWrite: m[1] === 'destroy' || SQL_WRITE.test(m[3] ?? '') }
}

export type SbAccount = { name: string; envVar: string }

// The mod API reads only environment variables named in the code, so tokens live in fixed slots:
// the first account named in settings uses SUPABASE_TOKEN_1, the second SUPABASE_TOKEN_2, up to six.
export const SB_SLOTS = 6

export const parseSbAccounts = (text: unknown): SbAccount[] =>
  [...new Set(String(text ?? '').split(/[,;\n]+/).map(n => n.trim()))]
    .filter(n => /^[\w-]+$/.test(n))
    .slice(0, SB_SLOTS)
    .map((name, i) => ({ name, envVar: `SUPABASE_TOKEN_${i + 1}` }))

// `supabase whoami` output, as JSON or text: the account's email, if it shows one.
export const parseWhoami = (out: string): string | undefined => {
  try {
    const j = JSON.parse(out) as Record<string, unknown>
    const email = j.email ?? j.primary_email ?? (j.user as Record<string, unknown> | undefined)?.email

    if (typeof email === 'string') {
      return email
    }
  } catch {
    // Not JSON: fall through to the text form.
  }

  return /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(out)?.[0]
}
