import { expect, test } from 'claude-code/testing'

import { cliRef, isCli, isCliWrite, isDbWrite, isMigrationRun, isRef, parseApplied, parseSbAccounts, parseWhoami, pinKey, tursoTarget } from './pin'

test('writes are told from reads', () => {
  const sql = 'mcp__claude_ai_Supabase__execute_sql'
  expect(isDbWrite(sql, 'select count(*) from checks')).toBe(false)
  expect(isDbWrite(sql, 'delete from checks where id = 1')).toBe(true)
  expect(isDbWrite('mcp__claude_ai_Supabase__apply_migration', '')).toBe(true)
  expect(isDbWrite('mcp__claude_ai_Supabase__list_tables', '')).toBe(false)
})

test('refs, keys and migration output', () => {
  expect(isRef('abcdefghijklmnopqrst')).toBe(true)
  expect(isRef('not-a-ref')).toBe(false)
  expect(pinKey('C:/r', 'main')).toBe('C:/r::main')
  expect(parseApplied('applied 0108_add_x')).toBe('0108_add_x')
  expect(parseApplied('already applied: 0108')).toBe('0108')
  expect(parseApplied('FAIL file: boom')).toBe(undefined)
})

test('the migration script name is a setting', () => {
  expect(isMigrationRun('node scripts/apply-migration.mjs 0108', '')).toBe(true)
  expect(isMigrationRun('pnpm db:migrate', 'db:migrate')).toBe(true)
  expect(isMigrationRun('pnpm db:migrate', '')).toBe(false)
})

test('Supabase CLI writes and their target project are recognised', () => {
  expect(isCliWrite('supabase db push')).toBe(true)
  expect(isCliWrite('npx supabase functions deploy hello --project-ref abcdefghijklmnopqrst')).toBe(true)
  expect(isCliWrite('supabase db reset')).toBe(false)
  expect(isCliWrite('supabase db reset --linked')).toBe(true)
  expect(isCliWrite('supabase migration list')).toBe(false)
  expect(cliRef('supabase db push --project-ref abcdefghijklmnopqrst')).toBe('abcdefghijklmnopqrst')
  expect(cliRef('supabase db push')).toBeUndefined()
  expect(isCli('pnpm dlx supabase projects list')).toBe(true)
  expect(isCli('supabase login --token x')).toBe(false)
  expect(isCli('cat supabase/config.toml')).toBe(false)
})

test('Turso shells and destroys are read for their database', () => {
  expect(tursoTarget('turso db shell jobhunter "delete from jobs"')).toEqual({ db: 'jobhunter', isWrite: true })
  expect(tursoTarget('turso db shell jobhunter "select 1"')).toEqual({ db: 'jobhunter', isWrite: false })
  expect(tursoTarget('turso db destroy old-db --yes')).toEqual({ db: 'old-db', isWrite: true })
  expect(tursoTarget('turso db list')).toBeUndefined()
})

test('Supabase accounts map to fixed token slots in order, and whoami is read', () => {
  expect(parseSbAccounts('personal, client ; bad name, personal')).toEqual([
    { name: 'personal', envVar: 'SUPABASE_TOKEN_1' },
    { name: 'client', envVar: 'SUPABASE_TOKEN_2' },
  ])
  expect(parseSbAccounts('a,b,c,d,e,f,g')).toHaveLength(6)
  expect(parseWhoami('{"email":"me@example.com"}')).toBe('me@example.com')
  expect(parseWhoami('Logged in as me@example.com (id 1)')).toBe('me@example.com')
  expect(parseWhoami('not logged in')).toBeUndefined()
})
