export type DbPinPin = { ref: string; label: string; branch: string; turso?: string }

export type DbPinAccount = { name: string; email: string }

declare module 'claude-code' {
  interface PluginState {
    'db-pin': {
      pin: DbPinPin | null
      // The last migration applied to the pinned project (or the last project written to).
      last: string | null
      touched: string | null
      // The Supabase CLI account switched to in the panel, or null when the CLI is not signed in.
      active: DbPinAccount | null
    }
  }
}
