// Pure helpers for finish-checks, kept apart so finish.test.mjs needs nothing else.
import path from 'node:path'

export const PRETTIER_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.css', '.scss', '.md', '.html', '.yml', '.yaml'])
export const ESLINT_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'])
export const TS_EXT = new Set(['.ts', '.tsx'])

const norm = (p, win) => {
  const s = p.replace(/\\/g, '/')

  return win ? s.toLowerCase() : s
}

// The nearest folder at or above the file that holds marker (a package.json, pubspec.yaml, tsconfig.json).
export const findRoot = (file, marker, exists, stopAt) => {
  let dir = path.dirname(file)

  for (;;) {
    if (exists(path.join(dir, marker))) {
      return dir
    }

    const up = path.dirname(dir)

    if (up === dir || (stopAt && norm(dir, true) === norm(stopAt, true))) {
      return undefined
    }

    dir = up
  }
}

// A package's command-line entry from its package.json, so it can run as `node <entry>` on any system.
export const binOf = (pkg, name) => {
  const bin = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin?.[name]

  return bin ?? undefined
}

// Edited files grouped by the project root that owns them, each file listed once.
export const groupByRoot = (files, marker, exists, exts) => {
  const groups = new Map()

  for (const f of new Set(files)) {
    if (!exts.has(path.extname(f).toLowerCase())) {
      continue
    }

    const root = findRoot(f, marker, exists)

    if (root) {
      groups.set(root, [...(groups.get(root) ?? []), f])
    }
  }

  return groups
}

// tsc --noEmit prints every error in the project. Keep only the ones in files this session changed,
// so old errors elsewhere never block the turn.
export const tscErrors = (output, root, files, win = process.platform === 'win32') => {
  const mine = new Set(files.map(f => norm(path.relative(root, f), win)))
  const out = []
  let keep = false

  for (const line of output.split(/\r?\n/)) {
    const m = line.match(/^(.+?)\(\d+,\d+\): error TS\d+/)

    if (m) {
      keep = mine.has(norm(m[1], win)) || mine.has(norm(path.relative(root, path.resolve(root, m[1])), win))
    } else if (!/^\s/.test(line)) {
      keep = false
    }

    if (keep && line.trim()) {
      out.push(line)
    }
  }

  return out
}

// dart analyze lines that are errors (not warnings or infos), in files this session changed.
export const dartErrors = (output, root, files, win = process.platform === 'win32') => {
  const mine = new Set(files.map(f => norm(path.relative(root, f), win)))

  return output.split(/\r?\n/).filter(line => {
    const m = line.match(/^\s*error\s+[-•]\s+(.+?):\d+:\d+\s+[-•]/)

    return Boolean(m) && mine.has(norm(m[1], win))
  })
}

export const report = (errors, max = 30) => {
  const shown = errors.slice(0, max)
  const more = errors.length > max ? `\n... and ${errors.length - max} more` : ''

  return `finish-checks: the files you changed have type errors. Fix them before you finish:\n${shown.join('\n')}${more}`
}

// Options from the plugin's settings, which reach hooks as CLAUDE_PLUGIN_OPTION_<KEY>.
export const optionsFrom = env => ({
  format: env.CLAUDE_PLUGIN_OPTION_FORMAT !== 'false',
  eslintFix: env.CLAUDE_PLUGIN_OPTION_ESLINTFIX === 'true',
  verify: env.CLAUDE_PLUGIN_OPTION_VERIFY !== 'false',
})
