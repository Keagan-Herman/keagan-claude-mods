// One entry point for every cache-guard hook; the event name in the input picks the check.
import { closeSync, fstatSync, openSync, readSync } from 'node:fs'

import { idleMessage, lastUsage, optionsFrom, resumeMessage, switchDecision } from './cache-lib.mjs'

const chunks = []
for await (const c of process.stdin) chunks.push(c)

// The end of the transcript is enough to find the last reply; whole transcripts can be large.
const tail = (path, bytes = 512 * 1024) => {
  const fd = openSync(path, 'r')

  try {
    const size = fstatSync(fd).size
    const start = Math.max(0, size - bytes)
    const buf = Buffer.alloc(size - start)
    readSync(fd, buf, 0, buf.length, start)

    return buf.toString('utf8')
  } finally {
    closeSync(fd)
  }
}

try {
  const input = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  const o = optionsFrom(process.env)
  let out

  if (input.hook_event_name === 'SessionStart') {
    const msg = resumeMessage(input, o)
    out = msg ? { systemMessage: msg } : undefined
  } else if (input.hook_event_name === 'PreModelSwitch') {
    out = switchDecision(input, o)
  } else if (input.hook_event_name === 'UserPromptSubmit' && process.env.CLAUDE_PLUGIN_OPTION_IDLEWARNING !== 'false') {
    const msg = input.transcript_path ? idleMessage(lastUsage(tail(input.transcript_path)), Date.now(), o) : undefined
    out = msg ? { systemMessage: msg } : undefined
  }

  if (out) {
    process.stdout.write(JSON.stringify(out))
  }
} catch {
  // Never get in the way: an unreadable input or transcript means no message.
}
