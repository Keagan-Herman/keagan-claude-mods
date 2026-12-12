import assert from 'node:assert/strict'
import { test } from 'node:test'

import { DEFAULTS, fmtTokens, idleMessage, lastUsage, optionsFrom, resumeMessage, switchDecision } from './cache-lib.mjs'

test('resuming a stale, big session warns with tokens and cost; a small or warm one does not', () => {
  const stale = { source: 'resume', seconds_since_last_response: 5400, context_tokens: 182340, prompt_cache_likely_expired: true, estimated_cache_write_usd: 1.1396 }

  assert.match(resumeMessage(stale), /2h ago.*182K tokens \(about \$1\.14\)/)
  assert.equal(resumeMessage({ ...stale, prompt_cache_likely_expired: false }), undefined)
  assert.equal(resumeMessage({ ...stale, context_tokens: 9000, estimated_cache_write_usd: 0.05 }), undefined)
})

test('a model switch on a warm, big cache asks first', () => {
  const input = { from_model: 'claude-sonnet-5', to_model: 'claude-opus-5', requested_model: 'opus', context_tokens: 182340, prompt_cache_warm: true, estimated_cache_write_usd: 1.14 }
  const out = switchDecision(input)

  assert.equal(out.hookSpecificOutput.permissionDecision, 'ask')
  assert.match(out.hookSpecificOutput.permissionDecisionReason, /opus drops the warm cache and re-sends 182K/)
  assert.equal(switchDecision({ ...input, prompt_cache_warm: false }), undefined)
  assert.equal(switchDecision({ ...input, context_tokens: 2000, estimated_cache_write_usd: 0.01 }), undefined)
})

test('the last main reply is read from a transcript, and an idle prompt is flagged', () => {
  const jsonl = [
    JSON.stringify({ type: 'assistant', timestamp: '2026-12-12T10:00:00Z', message: { usage: { input_tokens: 10, cache_read_input_tokens: 90_000, cache_creation_input_tokens: 5000, output_tokens: 500 } } }),
    JSON.stringify({ type: 'assistant', isSidechain: true, timestamp: '2026-12-12T10:05:00Z', message: { usage: { input_tokens: 1 } } }),
    JSON.stringify({ type: 'user', timestamp: '2026-12-12T10:06:00Z', message: {} }),
    '{"cut off',
  ].join('\n')
  const last = lastUsage(jsonl)

  assert.equal(last.tokens, 95_510)
  assert.equal(last.at, Date.parse('2026-12-12T10:00:00Z'))
  assert.match(idleMessage(last, last.at + 12 * 60_000), /12 min since the last reply.*96K tokens/)
  assert.equal(idleMessage(last, last.at + 2 * 60_000), undefined)
  assert.equal(idleMessage({ ...last, tokens: 100 }, last.at + 60 * 60_000), undefined)
  assert.equal(idleMessage(last, last.at + 30 * 60_000, { ...DEFAULTS, cacheMinutes: 60 }), undefined)
})

test('numbers and options read well', () => {
  assert.equal(fmtTokens(182_340), '182K')
  assert.equal(fmtTokens(1_500_000), '1.5M')
  assert.deepEqual(optionsFrom({ CLAUDE_PLUGIN_OPTION_CACHEMINUTES: '60' }), { ...DEFAULTS, cacheMinutes: 60 })
})
