// PreToolUse hook: wraps a noisy Bash command so only the parts of its output that matter reach Claude.
import { fileURLToPath } from 'node:url'

import { isNoisy, wrap } from './quiet-lib.mjs'

const chunks = []
for await (const c of process.stdin) chunks.push(c)

try {
  const input = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  const command = String(input.tool_input?.command ?? '')
  const extraList = String(process.env.CLAUDE_PLUGIN_OPTION_EXTRACOMMANDS ?? '')
    .split(',')
    .map(w => w.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .filter(Boolean)
  const extra = extraList.length > 0 ? new RegExp(`^(?:${extraList.join('|')})\\b`) : null

  if (input.tool_name === 'Bash' && !input.tool_input?.run_in_background && isNoisy(command, extra)) {
    const filter = fileURLToPath(new URL('./quiet.mjs', import.meta.url))

    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          updatedInput: { ...input.tool_input, command: wrap(command, filter) },
        },
      }),
    )
  }
} catch {
  // Anything unexpected: leave the command as it was.
}
