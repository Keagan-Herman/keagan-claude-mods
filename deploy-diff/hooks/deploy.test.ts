import { expect, test } from 'claude-code/testing'

import { advise, parseChanges, parseRules } from './deploy'

const firebase = { firebase: true, supabase: false }

test('a commit is read into deploy advice', () => {
  const changes = parseChanges(
    'M\tfunctions/src/orders.ts\nM\tfirestore.rules\nA\tscripts/backfill.ts\nR100\told.ts\tnew.ts\n',
  )
  expect(changes[3]).toEqual({ status: 'R', path: 'new.ts' })
  expect(advise(changes, firebase)).toEqual([
    'firebase deploy --only functions,firestore:rules',
    'New script, run by hand: scripts/backfill.ts',
  ])
})

test('migrations are listed only for a Supabase repo, and nothing means no card', () => {
  const changes = parseChanges('A\tsupabase/migrations/0108_x.sql\nM\tsrc/app/page.tsx\n')
  expect(advise(changes, { firebase: false, supabase: true })).toEqual([
    'Apply by hand (a deploy will not): 0108_x.sql',
  ])
  expect(advise(changes, firebase)).toEqual([])
})

test('rules from settings add a note for changed paths, whatever the stack', () => {
  const rules = parseRules('migrations/ => run the migrations; infra/ => terraform apply')

  expect(rules).toEqual([['migrations/', 'run the migrations'], ['infra/', 'terraform apply']])
  expect(parseRules('broken rule;;')).toEqual([])
  expect(advise(parseChanges('M\tinfra/main.tf\n'), { firebase: false, supabase: false }, rules)).toEqual(['terraform apply'])
})

test('Drizzle migrations, schema changes without one, Vercel env and Expo config', () => {
  const none = { firebase: false, supabase: false }

  expect(advise(parseChanges('A\tdrizzle/0003_jobs.sql\nM\tsrc/db/schema.ts\n'), { ...none, drizzle: true })).toEqual([
    'Apply by hand (a deploy will not): 0003_jobs.sql, with your migrate script (for example npm run db:migrate)',
  ])
  expect(advise(parseChanges('M\tsrc/db/schema.ts\n'), { ...none, drizzle: true })).toEqual([
    'Schema changed but no migration was added: run drizzle-kit generate, then commit the migration',
  ])
  expect(advise(parseChanges('M\t.env.local.example\nM\tvercel.json\n'), { ...none, vercel: true })).toEqual([
    'vercel.json changed: check crons, redirects and headers on the next deployment',
    'Env example changed: set any new variables in Vercel (vercel env add) before deploying',
  ])
  expect(advise(parseChanges('M\tapp.json\nM\tsrc/App.tsx\n'), { ...none, expo: true })).toEqual([
    'app.json changed: native config may need a new build (eas build), an OTA update is not enough',
  ])
  expect(advise(parseChanges('A\tsupabase/migrations/1_x.sql\n'), { ...none, drizzle: true })).toEqual([])
})
