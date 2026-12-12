// Stop hook: format the files this session edited, then type-check them. Errors in those files
// send Claude back to fix them once; errors elsewhere in the project are ignored.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { ESLINT_EXT, PRETTIER_EXT, TS_EXT, binOf, dartErrors, groupByRoot, optionsFrom, report, tscErrors } from './finish-lib.mjs'

const chunks = []
for await (const c of process.stdin) chunks.push(c)

const win = process.platform === 'win32'

const run = (cmd, args, cwd, timeout = 120_000) =>
  spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout, shell: win && cmd === 'dart', windowsHide: true })

// Run a package from the project's own node_modules with node, so nothing global is needed.
const nodeBin = (root, pkgName, binName, args) => {
  const pkgFile = path.join(root, 'node_modules', pkgName, 'package.json')

  if (!existsSync(pkgFile)) {
    return undefined
  }

  const bin = binOf(JSON.parse(readFileSync(pkgFile, 'utf8')), binName)

  return bin ? run(process.execPath, [path.join(root, 'node_modules', pkgName, bin), ...args], root) : undefined
}

const hasDart = () => run('dart', ['--version'], process.cwd(), 15_000).status === 0

let input

try {
  input = JSON.parse(Buffer.concat(chunks).toString('utf8'))
} catch {
  process.exit(0)
}

const listFile = path.join(tmpdir(), 'finish-checks', `${String(input.session_id ?? '').replace(/[^\w-]/g, '')}.txt`)

if (!input.session_id || !existsSync(listFile)) {
  process.exit(0)
}

const files = readFileSync(listFile, 'utf8').split('\n').filter(f => f && existsSync(f))
const o = optionsFrom(process.env)
const exists = p => existsSync(p)
const errors = []

try {
  if (o.format) {
    for (const [root, group] of groupByRoot(files, 'package.json', exists, PRETTIER_EXT)) {
      if (o.eslintFix) {
        nodeBin(root, 'eslint', 'eslint', ['--fix', ...group.filter(f => ESLINT_EXT.has(path.extname(f).toLowerCase()))])
      }

      nodeBin(root, 'prettier', 'prettier', ['--write', '--ignore-unknown', '--log-level', 'warn', ...group])
    }
  }

  const dartGroups = groupByRoot(files, 'pubspec.yaml', exists, new Set(['.dart']))
  const dart = dartGroups.size > 0 && hasDart()

  if (o.format && dart) {
    for (const [root, group] of dartGroups) {
      run('dart', ['format', ...group], root)
    }
  }

  // After a block, the next stop is Claude's fix: format it, but do not block a second time.
  if (o.verify && !input.stop_hook_active) {
    for (const [root, group] of groupByRoot(files, 'tsconfig.json', exists, TS_EXT)) {
      const r = nodeBin(root, 'typescript', 'tsc', ['--noEmit', '--pretty', 'false', '-p', root])

      if (r && r.status !== 0) {
        errors.push(...tscErrors(`${r.stdout ?? ''}\n${r.stderr ?? ''}`, root, group, win))
      }
    }

    if (dart) {
      for (const [root, group] of dartGroups) {
        const r = run('dart', ['analyze', ...group], root)

        if (r.status !== 0) {
          errors.push(...dartErrors(`${r.stdout ?? ''}\n${r.stderr ?? ''}`, root, group, win))
        }
      }
    }
  }
} catch {
  // A formatter or checker that fails to start is skipped; finishing is never held up by this plugin's own trouble.
}

if (errors.length > 0) {
  process.stderr.write(report(errors))
  process.exit(2)
}

rmSync(listFile, { force: true })
