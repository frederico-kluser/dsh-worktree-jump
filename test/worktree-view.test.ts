/** Unit tests for the worktree switcher view-model, filtering, live validation, and locale parity. */
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  basenameOf,
  buildWorktreeRoster,
  computeRelativeAge,
  filterWorktreeItems,
  normalizePath,
  shortWorktreePath,
  validateDraftWorktreeName,
} from '../src/client/worktree-view.ts'
import { en, pt, zh } from '../src/client/locales.ts'
import type { WorktreeStatusPayload } from '../src/shared.ts'

test('normalizePath handles POSIX, Windows drive letters, and trailing slashes', () => {
  assert.equal(normalizePath('/repo/proj/'), '/repo/proj')
  assert.equal(normalizePath('/'), '/')
  assert.equal(normalizePath('C:\\Users\\Dev\\Proj\\'), 'c:/Users/Dev/Proj')
  assert.equal(normalizePath('C:\\'), 'c:/')
  assert.equal(basenameOf('C:\\Users\\Dev\\Proj\\'), 'Proj')
  assert.equal(basenameOf('/Volumes/Ext2TB/Projects/ondokai'), 'ondokai')
})

test('shortWorktreePath summarizes main, repo-nested, and external worktrees', () => {
  assert.equal(shortWorktreePath('/srv/proj', '/srv/proj', true), 'proj')
  assert.equal(shortWorktreePath('/srv/proj/.worktrees/feat-auth', '/srv/proj', false), '.worktrees/feat-auth')
  assert.equal(shortWorktreePath('/var/worktrees/proj/feat-auth', '/srv/proj', false), '…/proj/feat-auth')
  assert.equal(shortWorktreePath('C:\\work\\proj\\.worktrees\\win-fix', 'c:/work/proj', false), '.worktrees/win-fix')
})

test('buildWorktreeRoster includes main, ranks current -> running -> recent, and splits other worktrees', () => {
  const status: WorktreeStatusPayload = {
    cwd: '/repo/.worktrees/feat-ui',
    isGitRepo: true,
    repoRoot: '/repo/.worktrees/feat-ui',
    gitDir: '/repo/.git',
    branch: 'feat-ui',
    worktreeRoot: '/repo/.worktrees',
    worktrees: [
      { path: '/repo', branch: 'main', head: '111111111' },
      { path: '/repo/.worktrees/feat-ui', branch: 'feat-ui', head: '222222222' },
      { path: '/repo/.worktrees/hotfix-auth', branch: 'hotfix-auth', head: '333333333' },
      { path: '/repo/.worktrees/old-exp', branch: 'old-exp', head: '444444444' },
      { path: '/repo/.worktrees/alpha-idle', branch: 'alpha-idle', head: '555555555' },
    ],
  }

  const roster = buildWorktreeRoster({
    status,
    cwd: '/repo/.worktrees/feat-ui',
    sessions: [
      // Subagent must be ignored.
      { id: 'sub-1', cwd: '/repo/.worktrees/old-exp', origin: 'subagent', running: true, blank: false, updatedAt: 9_999_000 },
      // Running session in hotfix-auth.
      { id: 's-hot', cwd: '/repo/.worktrees/hotfix-auth/packages/api', displayTitle: 'Fix OAuth callback', running: true, blank: false, updatedAt: 2_000_000 },
      // Recent non-blank session in main (must not swallow nested .worktrees sessions!).
      { id: 's-main', cwd: '/repo', displayTitle: 'Release checklist', running: false, blank: false, updatedAt: 5_000_000 },
      // Current blank session in feat-ui.
      { id: 's-cur', cwd: '/repo/.worktrees/feat-ui', displayTitle: 'New Session', running: false, blank: true, updatedAt: 6_000_000 },
    ],
    workspaces: [
      // old-exp has an open workspace on the sidebar (even with no user sessions yet).
      { workspaceId: 'ws-old', path: '/repo/.worktrees/old-exp', updatedAt: '2026-12-01T10:00:00Z' },
      { workspaceId: 'ws-main', path: '/repo', updatedAt: '2026-11-29T10:00:00Z' },
    ],
  })

  // Main worktree is ALWAYS included so switching back to main works.
  assert.equal(roster.all.length, 5)
  assert.equal(roster.current?.branch, 'feat-ui')
  assert.equal(roster.current?.isCurrent, true)
  assert.equal(roster.runningOtherCount, 1)

  // Recent & open order: current (feat-ui) -> running (hotfix-auth) -> open/recent by lastUsedAt (old-exp -> main).
  assert.deepEqual(
    roster.recent.map(item => item.branch),
    ['feat-ui', 'hotfix-auth', 'old-exp', 'main'],
  )
  // Other worktrees (no workspace, no sessions).
  assert.deepEqual(roster.other.map(item => item.branch), ['alpha-idle'])

  // Longest-prefix match: main only sees its own session, not hotfix-auth's or feat-ui's.
  const mainItem = roster.recent.find(item => item.isMain)!
  assert.equal(mainItem.activeSessionCount, 1)
  assert.equal(mainItem.latestSession?.displayTitle, 'Release checklist')
  assert.equal(mainItem.workspaceId, 'ws-main')
  assert.equal(mainItem.running, false)

  // hotfix-auth inherited its nested-directory session and running flag.
  const hotfixItem = roster.recent.find(item => item.branch === 'hotfix-auth')!
  assert.equal(hotfixItem.running, true)
  assert.equal(hotfixItem.latestSession?.displayTitle, 'Fix OAuth callback')

  // old-exp ignored the subagent session and stayed open via its workspaceId.
  const oldItem = roster.recent.find(item => item.branch === 'old-exp')!
  assert.equal(oldItem.running, false)
  assert.equal(oldItem.activeSessionCount, 0)
  assert.equal(oldItem.workspaceId, 'ws-old')
})

test('filterWorktreeItems matches branch, short path, and non-blank session title', () => {
  const status: WorktreeStatusPayload = {
    cwd: '/repo',
    isGitRepo: true,
    repoRoot: '/repo',
    branch: 'main',
    worktrees: [
      { path: '/repo', branch: 'main', head: 'aaaa' },
      { path: '/repo/.worktrees/feat-billing', branch: 'feat-billing', head: 'bbbb' },
    ],
  }
  const roster = buildWorktreeRoster({
    status,
    cwd: '/repo',
    sessions: [
      { id: 's1', cwd: '/repo/.worktrees/feat-billing', displayTitle: 'Stripe webhook retry', running: false, blank: false, updatedAt: 1_000 },
    ],
  })

  assert.equal(filterWorktreeItems(roster.all, '').length, 2)
  assert.deepEqual(filterWorktreeItems(roster.all, 'BILLING').map(i => i.branch), ['feat-billing'])
  assert.deepEqual(filterWorktreeItems(roster.all, 'stripe').map(i => i.branch), ['feat-billing'])
  assert.deepEqual(filterWorktreeItems(roster.all, 'missing').map(i => i.branch), [])
})

test('computeRelativeAge classifies seconds, minutes, hours, and days', () => {
  const now = 1_700_000_000_000
  assert.equal(computeRelativeAge(0, now), undefined)
  assert.deepEqual(computeRelativeAge(now - 15_000, now), { kind: 'now' })
  assert.deepEqual(computeRelativeAge(now - 5 * 60_000, now), { kind: 'm', value: 5 })
  assert.deepEqual(computeRelativeAge(now - 3 * 3_600_000, now), { kind: 'h', value: 3 })
  assert.deepEqual(computeRelativeAge(now - 4 * 86_400_000, now), { kind: 'd', value: 4 })
})

test('validateDraftWorktreeName checks grammar and detects existing worktrees live', () => {
  const status: WorktreeStatusPayload = {
    cwd: '/repo',
    isGitRepo: true,
    repoRoot: '/repo',
    branch: 'main',
    worktrees: [
      { path: '/repo', branch: 'main', head: 'aaaa' },
      { path: '/repo/.worktrees/feat-auth', branch: 'feat-auth', head: 'bbbb' },
    ],
  }
  const roster = buildWorktreeRoster({ status, cwd: '/repo' })

  assert.deepEqual(validateDraftWorktreeName('   ', roster.all), { kind: 'empty' })
  assert.deepEqual(validateDraftWorktreeName('bad/name', roster.all), { kind: 'invalid' })
  assert.deepEqual(validateDraftWorktreeName('-leading', roster.all), { kind: 'invalid' })

  const collision = validateDraftWorktreeName('FEAT-AUTH', roster.all)
  assert.equal(collision.kind, 'exists')
  if (collision.kind === 'exists') assert.equal(collision.existing.branch, 'feat-auth')

  assert.deepEqual(validateDraftWorktreeName('  my-feature  ', roster.all), { kind: 'ok', name: 'my-feature' })
})

test('all locale dictionaries share the exact English key set with non-empty values', () => {
  const enKeys = Object.keys(en).sort()
  assert.deepEqual(Object.keys(pt).sort(), enKeys)
  assert.deepEqual(Object.keys(zh).sort(), enKeys)
  for (const [lang, dict] of [['en', en], ['pt', pt], ['zh', zh]] as const) {
    for (const [key, value] of Object.entries(dict)) {
      assert.ok(value.trim().length > 0, `${lang}.${key} must be non-empty`)
    }
  }
})
