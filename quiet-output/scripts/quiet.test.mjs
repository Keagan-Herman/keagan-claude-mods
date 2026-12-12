import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { test } from 'node:test'

import { condense, isNoisy, wrap } from './quiet-lib.mjs'

test('noisy commands are picked out, and commands that chose their own output are left alone', () => {
  assert.equal(isNoisy('npm test'), true)
  assert.equal(isNoisy('pnpm run build'), true)
  assert.equal(isNoisy('cd web && CI=1 npx vitest run'), true)
  assert.equal(isNoisy('flutter test test/widget_test.dart'), true)
  assert.equal(isNoisy('dotnet build'), true)
  assert.equal(isNoisy('npm test | tail -5'), false)
  assert.equal(isNoisy('npm test -- --watch'), false)
  assert.equal(isNoisy('QUIET=0 npm test'), false)
  assert.equal(isNoisy('npm run dev'), false)
  assert.equal(isNoisy('git status'), false)
  assert.equal(isNoisy('npm test || echo done'), true)
  assert.equal(isNoisy('echo "npm test | x"'), false)
  assert.equal(isNoisy('make test', /^(?:make test)\b/), true)
})

test('short output is unchanged; long output keeps errors and the end', () => {
  assert.deepEqual(condense('a\nb'), { text: 'a\nb', cut: 0 })

  const log = [
    ...Array.from({ length: 200 }, (_, i) => `ok test ${i}`),
    'FAIL src/parser.test.ts > parses dates',
    'Expected: 2026', 'Received: 2025',
    ...Array.from({ length: 200 }, (_, i) => `ok more ${i}`),
    'Tests: 1 failed, 400 passed',
  ].join('\n')
  const { text, cut } = condense(log, { max: 80, tail: 5 })

  assert.ok(text.includes('FAIL src/parser.test.ts'))
  assert.ok(text.includes('Received: 2025'))
  assert.ok(text.endsWith('Tests: 1 failed, 400 passed'))
  assert.ok(!text.includes('ok test 10\n'))
  assert.ok(cut > 380)
  assert.equal(condense('\x1b[31mred\x1b[0m').text, 'red')
})

test('the wrapped command keeps the exit code of the command it wraps', () => {
  const filter = new URL('./quiet.mjs', import.meta.url).pathname
  const run = cmd => {
    try {
      return { code: 0, out: execFileSync('bash', ['-c', wrap(cmd, filter)], { encoding: 'utf8' }) }
    } catch (e) {
      return { code: e.status, out: e.stdout }
    }
  }

  assert.equal(run('echo hi').out, 'hi\n')
  assert.equal(run('echo boom; exit 3').code, 3)
  const long = run('for i in $(seq 1 300); do echo line $i; done; echo "error: bad thing"; echo line end')
  assert.ok(long.out.startsWith('[quiet-output:'))
  assert.ok(long.out.includes('error: bad thing'))
})
