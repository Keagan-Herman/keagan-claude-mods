// Pure helpers, kept apart from the engine so deploy.test.ts needs nothing else.

export type Change = { status: string; path: string }
export type Stack = { firebase: boolean; supabase: boolean; vercel?: boolean; drizzle?: boolean; expo?: boolean }

// `git show --name-status --pretty=format: HEAD`: "M\tpath", "R100\told\tnew".
export const parseChanges = (out: string): Change[] =>
  out
    .split('\n')
    .filter(line => line.includes('\t'))
    .map(line => {
      const parts = line.split('\t')

      return { status: (parts[0] ?? '').slice(0, 1), path: parts.at(-1) ?? '' }
    })

const FIREBASE: [RegExp, string][] = [
  [/^functions\//, 'functions'],
  [/^firestore\.rules$/, 'firestore:rules'],
  [/^firestore\.indexes\.json$/, 'firestore:indexes'],
  [/^storage\.rules$/, 'storage'],
]

// Rules from the `rules` setting: "path fragment => note", split by ; or new lines. A changed path
// that contains the fragment adds the note to the card, whatever the stack.
export type Rule = [string, string]

export const parseRules = (text: unknown): Rule[] =>
  String(text ?? '')
    .split(/[;\n]+/)
    .map(r => r.split('=>'))
    .filter(r => r.length === 2 && r[0]!.trim() && r[1]!.trim())
    .map(r => [r[0]!.trim(), r[1]!.trim()] as Rule)

// ponytail: path rules for Firebase, Supabase, Vercel, Drizzle (Turso or any SQL) and Expo, plus the person's own rules.
export const advise = (changes: Change[], stack: Stack, rules: Rule[] = []): string[] => {
  const lines: string[] = []
  const paths = changes.map(c => c.path)
  const added = (re: RegExp) => changes.filter(c => c.status === 'A' && re.test(c.path)).map(c => c.path)

  if (stack.firebase) {
    const targets = FIREBASE.filter(([re]) => paths.some(p => re.test(p))).map(([, t]) => t)

    if (targets.length > 0) {
      lines.push(`firebase deploy --only ${targets.join(',')}`)
    }

    if (paths.includes('apphosting.yaml')) {
      lines.push('apphosting.yaml changed: a push rebuilds; new env vars or secrets also need the console')
    }
  }

  if (stack.supabase) {
    const migrations = added(/^supabase\/migrations\/.+\.sql$/)

    if (migrations.length > 0) {
      lines.push(`Apply by hand (a deploy will not): ${migrations.map(m => m.split('/').pop()).join(', ')}`)
    }

    if (paths.some(p => p.startsWith('supabase/functions/'))) {
      lines.push('supabase functions deploy')
    }
  }

  if (stack.drizzle) {
    const migrations = added(/(?:^|\/)(?:drizzle|migrations)\/.+\.sql$/).filter(p => !p.startsWith('supabase/'))

    if (migrations.length > 0) {
      lines.push(`Apply by hand (a deploy will not): ${migrations.map(m => m.split('/').pop()).join(', ')}, with your migrate script (for example npm run db:migrate)`)
    } else if (paths.some(p => /(?:^|\/)schema\.ts$|(?:^|\/)schema\/[^/]+\.ts$/.test(p))) {
      lines.push('Schema changed but no migration was added: run drizzle-kit generate, then commit the migration')
    }
  }

  if (stack.vercel) {
    if (paths.includes('vercel.json')) {
      lines.push('vercel.json changed: check crons, redirects and headers on the next deployment')
    }

    if (paths.some(p => /(?:^|\/)\.env[^/]*\.example$/.test(p))) {
      lines.push('Env example changed: set any new variables in Vercel (vercel env add) before deploying')
    }
  }

  if (stack.expo) {
    const native = paths.filter(p => /^(?:app\.json|app\.config\.(?:ts|js)|eas\.json)$/.test(p))

    if (native.length > 0) {
      lines.push(`${native.join(', ')} changed: native config may need a new build (eas build), an OTA update is not enough`)
    }
  }

  for (const script of added(/^scripts\/[^/]+\.(?:ts|mjs|js|sql)$/)) {
    lines.push(`New script, run by hand: ${script}`)
  }

  for (const [prefix, note] of rules) {
    if (paths.some(p => p.includes(prefix))) {
      lines.push(note)
    }
  }

  return lines
}
