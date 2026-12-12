// PostToolUse on Edit, Write and MultiEdit: note the file, so the Stop hook formats and checks only what this session touched.
import { appendFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const chunks = []
for await (const c of process.stdin) chunks.push(c)

try {
  const input = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  const file = input.tool_input?.file_path

  if (file && input.session_id) {
    const dir = path.join(tmpdir(), 'finish-checks')
    mkdirSync(dir, { recursive: true })
    appendFileSync(path.join(dir, `${input.session_id.replace(/[^\w-]/g, '')}.txt`), `${path.resolve(input.cwd ?? '.', file)}\n`)
  }
} catch {
  // Never get in the way of an edit.
}
