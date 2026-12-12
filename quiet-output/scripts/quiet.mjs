// Reads a command's output on stdin and prints the condensed version. The full log is kept in a temp file.
import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { condense } from './quiet-lib.mjs'

const chunks = []
for await (const c of process.stdin) chunks.push(c)

const raw = Buffer.concat(chunks).toString('utf8')
const max = Number(process.env.CLAUDE_PLUGIN_OPTION_MAXLINES) || 80
const { text, cut } = condense(raw, { max })

if (cut > 0) {
  let where = ''

  try {
    const dir = join(tmpdir(), 'quiet-output')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, `${Date.now()}.log`)
    writeFileSync(file, raw)
    where = ` Full log: ${file.replace(/\\/g, '/')}`
  } catch {
    // No temp folder: the condensed text still goes out.
  }

  process.stdout.write(`[quiet-output: ${cut} of ${raw.split('\n').length} lines cut, errors and the end kept.${where}]\n`)
}

process.stdout.write(text.endsWith('\n') ? text : `${text}\n`)
