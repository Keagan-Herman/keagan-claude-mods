import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'node:test'

import { PRETTIER_EXT, binOf, dartErrors, findRoot, groupByRoot, optionsFrom, report, tscErrors } from './finish-lib.mjs'

const root = path.resolve('/work/app')
const tree = new Set([path.join(root, 'package.json'), path.join(root, 'tsconfig.json'), path.resolve('/work/mobile/pubspec.yaml')])
const exists = p => tree.has(p)

test('edited files are grouped under the project that owns them', () => {
  const a = path.join(root, 'src/a.ts')
  const g = groupByRoot([a, a, path.join(root, 'README.md'), path.join(root, 'logo.png'), path.resolve('/elsewhere/x.ts')], 'package.json', exists, PRETTIER_EXT)

  assert.deepEqual([...g.keys()], [root])
  assert.deepEqual(g.get(root), [a, path.join(root, 'README.md')])
  assert.equal(findRoot(path.resolve('/work/mobile/lib/main.dart'), 'pubspec.yaml', exists), path.resolve('/work/mobile'))
})

test('a package bin is found in either package.json shape', () => {
  assert.equal(binOf({ bin: { prettier: './bin/prettier.cjs' } }, 'prettier'), './bin/prettier.cjs')
  assert.equal(binOf({ bin: './cli.js' }, 'x'), './cli.js')
  assert.equal(binOf({}, 'x'), undefined)
})

test('only tsc errors in changed files count, with their follow-on lines', () => {
  const out = [
    "src/a.ts(3,5): error TS2322: Type 'string' is not assignable to type 'number'.",
    '  The expected type comes from property x.',
    "src/old.ts(1,1): error TS2304: Cannot find name 'foo'.",
    'Found 2 errors.',
  ].join('\n')
  const errs = tscErrors(out, root, [path.join(root, 'src/a.ts')], false)

  assert.equal(errs.length, 2)
  assert.match(errs[0], /src\/a\.ts\(3,5\)/)
  assert.deepEqual(tscErrors(out, root, [path.join(root, 'src/b.ts')], false), [])
})

test('only dart analyze errors in changed files count', () => {
  const m = path.resolve('/work/mobile')
  const out = [
    'Analyzing main.dart...',
    "  error - lib/main.dart:3:5 - Undefined name 'x'. - undefined_identifier",
    "warning - lib/main.dart:9:1 - Unused import. - unused_import",
    "  error - lib/other.dart:1:1 - Bad. - x",
  ].join('\n')

  assert.equal(dartErrors(out, m, [path.join(m, 'lib/main.dart')], false).length, 1)
})

test('the report is capped and options default on', () => {
  const r = report(Array.from({ length: 35 }, (_, i) => `e${i}`))

  assert.match(r, /e29\n\.\.\. and 5 more$/)
  assert.deepEqual(optionsFrom({}), { format: true, eslintFix: false, verify: true })
  assert.equal(optionsFrom({ CLAUDE_PLUGIN_OPTION_VERIFY: 'false' }).verify, false)
})
