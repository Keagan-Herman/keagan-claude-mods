// Pure helpers for quiet-output, kept apart so quiet.test.mjs needs nothing else.

// Commands whose output is long and mostly noise: tests, builds, type checks, lint, installs.
const NOISY = [
  /^(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:test|build|lint|typecheck|type-check|check|e2e|ci|install|i|add)\b/,
  /^(?:npx|pnpm\s+(?:exec|dlx)|bunx|yarn\s+dlx)\s+(?:vitest|jest|playwright\s+test|tsc|next\s+build|eslint|expo\s+export|prisma\s+migrate|drizzle-kit)\b/,
  /^(?:vitest|jest|tsc|eslint|pytest|next\s+build|playwright\s+test)\b/,
  /^(?:flutter|dart)\s+(?:test|build|analyze|pub\s+get)\b/,
  /^dotnet\s+(?:test|build|restore|publish)\b/,
  /^(?:cargo\s+(?:build|test)|go\s+(?:build|test)|\.?\/?gradlew?\s+\w+|mvn\s+\w+|eas\s+build|turbo\s+run|nx\s+run)/,
]

// Leading env assignments and `cd dir &&` don't change what a command is.
const stripLead = part => part.trim().replace(/^(?:[A-Za-z_]\w*=\S*\s+)+/, '')

// Should this command's output be condensed? Not when it already pipes, watches, runs a server,
// or says QUIET=0. A command that pipes has chosen its own output.
export const isNoisy = (command, extra = null) => {
  if (/\bQUIET=0\b|--watch\b|\s&\s*$/.test(command)) {
    return false
  }

  const unquoted = command.replace(/"[^"]*"|'[^']*'/g, '""')

  if (/(?<![|])\|(?![|])/.test(unquoted)) {
    return false
  }

  return unquoted.split(/&&|\|\||;|\n/).some(part => {
    const p = stripLead(part)

    return NOISY.some(re => re.test(p)) || (extra?.test(p) ?? false)
  })
}

// The command Claude ran, wrapped so its output goes through the filter and its exit code survives the pipe.
export const wrap = (command, filterPath) =>
  `set -o pipefail; ( ${command}\n) 2>&1 | node "${filterPath.replace(/\\/g, '/')}"`

const ANSI = /\x1b\[[0-9;?]*[A-Za-z]/g

// Lines worth keeping from a long log: errors, failures, failed assertions and type errors.
const SIGNAL =
  /\b(?:error|errors|fail|failed|failing|failure|exception|panic|traceback|assert\w*|expected|received|TS\d{4}|ERR!|FAIL|ERROR)\b|[✕✗×]/i
const NOT_SIGNAL = /\b0 (?:failed|failures|errors?|failing)\b|\bno errors?\b/i

// Condenses a long log: every signal line with two lines after it, then the tail (where the
// summary is). Short output comes back unchanged.
export const condense = (text, { max = 80, tail = 25, signalCap = 60 } = {}) => {
  const lines = text
    .replace(ANSI, '')
    .split('\n')
    .map(l => l.slice(l.lastIndexOf('\r') + 1))

  if (lines.length <= max) {
    return { text: lines.join('\n'), cut: 0 }
  }

  const keep = new Set()
  let signals = 0

  lines.forEach((line, i) => {
    if (signals < signalCap && SIGNAL.test(line) && !NOT_SIGNAL.test(line)) {
      signals += 1

      for (let j = i; j <= Math.min(i + 2, lines.length - 1); j++) {
        keep.add(j)
      }
    }
  })

  for (let i = Math.max(0, lines.length - tail); i < lines.length; i++) {
    keep.add(i)
  }

  const out = []
  let last = -1

  for (const i of [...keep].sort((a, b) => a - b)) {
    if (i !== last + 1) {
      out.push(`... ${i - last - 1} lines cut ...`)
    }

    out.push(lines[i])
    last = i
  }

  return { text: out.join('\n'), cut: lines.length - keep.size }
}
