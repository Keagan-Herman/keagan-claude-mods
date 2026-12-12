import { expect, test } from 'claude-code/testing'

import { gitVerb, parseAccounts, parseStatus, wantsPush, wordsOf } from './git'

test('only a real git push counts as a push', () => {
  expect(gitVerb('git push origin main', 'push')).toBe(true)
  expect(gitVerb('cd app && git -C "C:/my repo" push', 'push')).toBe(true)
  expect(gitVerb('git commit -m "push fix"', 'push')).toBe(false)
  expect(gitVerb('git log --grep push', 'push')).toBe(false)
  expect(gitVerb('git commit -m "x"; git commit --amend', 'push')).toBe(false)
})

test('a push handed to another shell in quotes is still a push', () => {
  expect(gitVerb('bash -c "git push origin main"', 'push')).toBe(true)
  expect(gitVerb("sh -lc 'cd app && git push'", 'push')).toBe(true)
  expect(gitVerb('pwsh -NoProfile -Command "git push"', 'push')).toBe(true)
  expect(gitVerb('cmd /c "git push"', 'push')).toBe(true)
  expect(gitVerb('bash -c "git commit -m push"', 'push')).toBe(false)
  expect(gitVerb('echo "bash -c git push"', 'push')).toBe(false)
})

test('push as part of a feature name is not a request to push', () => {
  expect(wantsPush('add push notifications to the companion app')).toBe(false)
  expect(wantsPush('store the Expo push token on sign-in')).toBe(false)
  expect(wantsPush('add push notifications, then commit and push')).toBe(true)
})

test('the prompt asks for a push, or says not to', () => {
  expect(wantsPush('Apply it, then push changes.')).toBe(true)
  expect(wantsPush('Switch to alice and push again')).toBe(true)
  expect(wantsPush('commit batch 1 (dont push or sync) then start batch 2')).toBe(false)
  expect(wantsPush('commit but dont push')).toBe(false)
  expect(wantsPush('This session is being continued ... never push')).toBe(false)
  expect(wantsPush('Yes')).toBe(false)
})

test('status counts, and accounts keep gh order', () => {
  const out = '# branch.head feature/login\n# branch.ab +2 -0\n1 .M N... a\n? b\n'
  expect(parseStatus(out)).toEqual({
    branch: 'feature/login',
    ahead: 2,
    behind: 0,
    hasUpstream: true,
    dirty: 2,
  })

  const json = JSON.stringify({
    hosts: {
      'github.com': [
        { login: 'alice', active: true },
        { login: 'work-alice', active: false },
      ],
    },
  })
  expect(parseAccounts(json).map(a => a.login)).toEqual(['alice', 'work-alice'])
})

test('settings add push words and an account order, in any language', () => {
  const x = { push: wordsOf('empuja, 推送'), no: wordsOf('no empujes, 不要推送', 'giu') }

  expect(wantsPush('empuja los cambios', x)).toBe(true)
  expect(wantsPush('请推送到远程', x)).toBe(true)
  expect(wantsPush('no empujes todavia', x)).toBe(false)
  expect(wantsPush('不要推送', x)).toBe(false)
  expect(wantsPush('push it', x)).toBe(true)
  expect(wantsPush('empuja los cambios')).toBe(false)

  const json = JSON.stringify({ hosts: { 'github.com': [{ login: 'a', active: true }, { login: 'B', active: false }, { login: 'c', active: false }] } })

  expect(parseAccounts(json).map(a => a.login)).toEqual(['a', 'B', 'c'])
  expect(parseAccounts(json, ['b', 'c']).map(a => a.login)).toEqual(['B', 'c', 'a'])
})
