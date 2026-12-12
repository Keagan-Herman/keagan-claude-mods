// Pure helpers for cache-guard, kept apart so cache.test.mjs needs nothing else.

export const fmtTokens = n => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : String(n))

const usd = n => (typeof n === 'number' && n > 0 ? ` (about $${n.toFixed(2)})` : '')

const isBig = (tokens, cost, o) => (tokens ?? 0) >= o.minTokens || (cost ?? 0) >= o.minCost

export const DEFAULTS = { minTokens: 60_000, minCost: 0.25, cacheMinutes: 5 }

// SessionStart on resume or fork: the cache has likely expired and the context is big.
export const resumeMessage = (input, o = DEFAULTS) => {
  if (!input.prompt_cache_likely_expired || !isBig(input.context_tokens, input.estimated_cache_write_usd, o)) {
    return undefined
  }

  const mins = Math.round((input.seconds_since_last_response ?? 0) / 60)

  return (
    `cache-guard: this session was last used ${mins >= 60 ? `${Math.round(mins / 60)}h` : `${mins} min`} ago, so its cache has expired. ` +
    `Your first prompt re-sends ${fmtTokens(input.context_tokens ?? 0)} tokens${usd(input.estimated_cache_write_usd)}. ` +
    'For new work, /clear first. To keep going, /compact <what to keep> first.'
  )
}

// PreModelSwitch: ask before a switch that throws away a warm cache on a big context.
export const switchDecision = (input, o = DEFAULTS) => {
  if (!input.prompt_cache_warm || !isBig(input.context_tokens, input.estimated_cache_write_usd, o)) {
    return undefined
  }

  return {
    hookSpecificOutput: {
      hookEventName: 'PreModelSwitch',
      permissionDecision: 'ask',
      permissionDecisionReason:
        `Switching to ${input.requested_model ?? input.to_model} drops the warm cache and re-sends ${fmtTokens(input.context_tokens ?? 0)} tokens${usd(input.estimated_cache_write_usd)}. ` +
        'Cheaper: pick the model at the start of a task, or /compact first. Switch anyway?',
    },
  }
}

// The last main-conversation response in a transcript (JSON lines): when it came and how big the context was.
export const lastUsage = jsonl => {
  const lines = jsonl.split('\n')

  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim()

    if (!line.includes('"usage"')) {
      continue
    }

    try {
      const entry = JSON.parse(line)
      const u = entry.message?.usage

      if (entry.type === 'assistant' && u && !entry.isSidechain) {
        return {
          at: Date.parse(entry.timestamp),
          tokens:
            (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.output_tokens ?? 0),
        }
      }
    } catch {
      // A line cut by the tail read, or another kind of entry.
    }
  }

  return undefined
}

// UserPromptSubmit: the prompt just sent goes to a cold cache. It cannot be undone, so this is a heads-up for next time.
export const idleMessage = (last, now, o = DEFAULTS) => {
  if (!last || Number.isNaN(last.at) || last.tokens < o.minTokens) {
    return undefined
  }

  const mins = Math.floor((now - last.at) / 60_000)

  if (mins < o.cacheMinutes) {
    return undefined
  }

  return (
    `cache-guard: ${mins} min since the last reply, past the ${o.cacheMinutes}-minute cache, so this prompt re-writes about ${fmtTokens(last.tokens)} tokens. ` +
    'Before a break, /compact keeps the rewrite small; for new work, /clear.'
  )
}

// Options from the plugin's settings, which reach hooks as CLAUDE_PLUGIN_OPTION_<KEY>.
export const optionsFrom = env => ({
  minTokens: Number(env.CLAUDE_PLUGIN_OPTION_MINTOKENS) || DEFAULTS.minTokens,
  minCost: Number(env.CLAUDE_PLUGIN_OPTION_MINCOST) || DEFAULTS.minCost,
  cacheMinutes: Number(env.CLAUDE_PLUGIN_OPTION_CACHEMINUTES) || DEFAULTS.cacheMinutes,
})
