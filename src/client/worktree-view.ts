/**
 * Pure view-model helpers for the native worktree switcher: normalizes paths
 * across POSIX and Windows, joins git worktrees with open DSH sessions and
 * workspaces, partitions them into "recent & open" vs. "other" groups, filters
 * by search query, and validates draft names live in the creation dialog.
 *
 * Kept React- and DOM-free so the Node test suite exercises every rule directly.
 * @module worktree-jump/client/worktree-view
 */

import { WORKTREE_NAME_PATTERN, type WorktreeInfo, type WorktreeStatusPayload } from '../shared.ts'

/** Minimal session summary read from the DSH session list store. */
export interface SessionSummaryLike {
  readonly id: string
  readonly cwd?: string
  readonly displayTitle?: string
  readonly origin?: string
  readonly running: boolean
  readonly blank: boolean
  readonly updatedAt: number
}

/** Minimal workspace summary read from the DSH workspace list store. */
export interface WorkspaceSummaryLike {
  readonly workspaceId: string
  readonly path: string
  readonly title?: string
  readonly updatedAt?: string
}

/** Most recent session attached to a worktree, when any exists. */
export interface WorktreeSessionRef {
  readonly id: string
  readonly displayTitle: string
  readonly running: boolean
  readonly blank: boolean
  readonly updatedAt: number
}

/** Enriched, display-ready view of one git worktree. */
export interface WorktreeViewItem {
  readonly path: string
  readonly branch: string
  readonly head: string
  readonly shortPath: string
  readonly isMain: boolean
  readonly isCurrent: boolean
  readonly running: boolean
  readonly activeSessionCount: number
  readonly latestSession?: WorktreeSessionRef
  readonly workspaceId?: string
  readonly lastUsedAt: number
  readonly isOpenOrRecent: boolean
}

/** Partitioned worktree roster for the switcher menu. */
export interface WorktreeRoster {
  readonly all: readonly WorktreeViewItem[]
  readonly recent: readonly WorktreeViewItem[]
  readonly other: readonly WorktreeViewItem[]
  readonly current?: WorktreeViewItem
  readonly mainRoot?: string
  /** Number of non-current worktrees that currently have a running session. */
  readonly runningOtherCount: number
}

/** Compact relative age unit rendered beside recent worktrees. */
export type RelativeAge =
  | { readonly kind: 'now' }
  | { readonly kind: 'm' | 'h' | 'd'; readonly value: number }

/** Live validation outcome for the new-worktree name field. */
export type DraftNameCheck =
  | { readonly kind: 'empty' }
  | { readonly kind: 'invalid' }
  | { readonly kind: 'exists'; readonly existing: WorktreeViewItem }
  | { readonly kind: 'ok'; readonly name: string }

/**
 * Normalize a filesystem path for cross-platform equality and prefix matching:
 * forward slashes, no trailing slash (except root), lowercase Windows drive.
 * @param raw - absolute filesystem path.
 * @returns normalized path string.
 */
export function normalizePath(raw: string): string {
  let out = raw.replaceAll('\\', '/')
  if (/^[A-Z]:\//.test(out)) {
    out = out[0]!.toLowerCase() + out.slice(1)
  }
  while (out.length > 1 && out.endsWith('/') && !/^[a-z]:\/$/i.test(out)) {
    out = out.slice(0, -1)
  }
  return out
}

/**
 * Last non-empty path segment (folder name) on POSIX or Windows paths.
 * @param raw - path to extract the basename from.
 * @returns final path segment, or `raw` when none exists.
 */
export function basenameOf(raw: string): string {
  return normalizePath(raw).split('/').filter(Boolean).at(-1) ?? raw
}

/**
 * Produce a compact, scannable path label for a worktree row: the folder name
 * for the main worktree, a repo-relative path (e.g. `.worktrees/feat`) for
 * worktrees nested inside the main root, or the trailing two segments for
 * external roots.
 * @param worktreePath - absolute path of the worktree.
 * @param mainRoot - absolute path of the repository's main worktree.
 * @param isMain - whether this entry is the repository's main worktree.
 * @returns concise display path.
 */
export function shortWorktreePath(
  worktreePath: string,
  mainRoot: string | undefined,
  isMain: boolean,
): string {
  if (isMain) return basenameOf(worktreePath)
  const normPath = normalizePath(worktreePath)
  if (mainRoot !== undefined) {
    const normMain = normalizePath(mainRoot)
    const prefix = normMain.endsWith('/') ? normMain : `${normMain}/`
    if (normPath.startsWith(prefix)) {
      return normPath.slice(prefix.length)
    }
  }
  const parts = normPath.split('/').filter(Boolean)
  if (parts.length > 2) {
    return `…/${parts.slice(-2).join('/')}`
  }
  return normPath
}

/** Return true when `candidate` is `root` itself or nested inside `root`. */
function isSameOrInside(normCandidate: string, normRoot: string): boolean {
  if (normCandidate === normRoot) return true
  const prefix = normRoot.endsWith('/') ? normRoot : `${normRoot}/`
  return normCandidate.startsWith(prefix)
}

/**
 * Find the most specific worktree path owning `candidateCwd` (longest-prefix
 * match so `<repo>/.worktrees/foo` resolves to `foo`, never to `<repo>`).
 */
function matchOwningWorktree(
  candidateCwd: string,
  normalizedWorktrees: readonly { readonly norm: string; readonly raw: string }[],
): string | undefined {
  const normCandidate = normalizePath(candidateCwd)
  let best: { readonly norm: string; readonly raw: string } | undefined
  for (const wt of normalizedWorktrees) {
    if (!isSameOrInside(normCandidate, wt.norm)) continue
    if (best === undefined || wt.norm.length > best.norm.length) best = wt
  }
  return best?.norm
}

/** Parse an ISO timestamp string into epoch milliseconds, or 0 when absent/invalid. */
function parseIsoMs(iso: string | undefined): number {
  if (iso === undefined || iso === '') return 0
  const parsed = Date.parse(iso)
  return Number.isFinite(parsed) ? parsed : 0
}

/**
 * Build the enriched, grouped worktree roster from host repository facts plus
 * browser session and workspace state.
 * @param input - host status, current cwd, session summaries, and workspaces.
 * @returns partitioned roster ready for the switcher menu and dialog.
 */
export function buildWorktreeRoster(input: {
  readonly status: WorktreeStatusPayload
  readonly cwd: string
  readonly sessions?: readonly SessionSummaryLike[]
  readonly workspaces?: readonly WorkspaceSummaryLike[]
}): WorktreeRoster {
  const { status, cwd, sessions = [], workspaces = [] } = input
  const rawWorktrees: readonly WorktreeInfo[] =
    status.worktrees !== undefined && status.worktrees.length > 0
      ? status.worktrees
      : status.repoRoot !== undefined
        ? [{ path: status.repoRoot, branch: status.branch ?? '(detached)', head: '' }]
        : []

  if (rawWorktrees.length === 0) {
    return { all: [], recent: [], other: [], runningOtherCount: 0 }
  }

  const mainRoot = rawWorktrees[0]?.path
  const currentNorm = normalizePath(status.repoRoot ?? cwd)
  const normalizedWorktrees = rawWorktrees.map(wt => ({ norm: normalizePath(wt.path), raw: wt.path }))

  // Map normalized worktree path -> matching workspace (exact directory match).
  const workspaceByNorm = new Map<string, WorkspaceSummaryLike>()
  for (const ws of workspaces) {
    const normWs = normalizePath(ws.path)
    if (!workspaceByNorm.has(normWs)) workspaceByNorm.set(normWs, ws)
  }

  // Bucket user-visible sessions (skipping subagents) onto their most specific worktree.
  const sessionsByNorm = new Map<string, SessionSummaryLike[]>()
  for (const session of sessions) {
    if (session.origin === 'subagent' || session.cwd === undefined || session.cwd === '') continue
    const owner = matchOwningWorktree(session.cwd, normalizedWorktrees)
    if (owner === undefined) continue
    const bucket = sessionsByNorm.get(owner)
    if (bucket === undefined) sessionsByNorm.set(owner, [session])
    else bucket.push(session)
  }

  const all: WorktreeViewItem[] = rawWorktrees.map((wt, index) => {
    const norm = normalizedWorktrees[index]!.norm
    const isMain = index === 0
    const isCurrent = norm === currentNorm
    const ws = workspaceByNorm.get(norm)
    const bucket = sessionsByNorm.get(norm) ?? []

    const running = bucket.some(s => s.running)
    const nonBlank = bucket
      .filter(s => !s.blank)
      .sort((a, b) => b.updatedAt - a.updatedAt)
    const blanks = bucket
      .filter(s => s.blank)
      .sort((a, b) => b.updatedAt - a.updatedAt)
    const bestSession = nonBlank[0] ?? blanks[0]
    const latestSession: WorktreeSessionRef | undefined = bestSession === undefined
      ? undefined
      : {
          id: bestSession.id,
          displayTitle: bestSession.displayTitle ?? bestSession.id,
          running: bestSession.running,
          blank: bestSession.blank,
          updatedAt: bestSession.updatedAt,
        }

    const latestSessionMs = nonBlank[0]?.updatedAt ?? blanks[0]?.updatedAt ?? 0
    const wsMs = parseIsoMs(ws?.updatedAt)
    const lastUsedAt = Math.max(latestSessionMs, wsMs)
    const activeSessionCount = nonBlank.length
    const isOpenOrRecent = isCurrent || running || activeSessionCount > 0 || ws !== undefined

    return {
      path: wt.path,
      branch: wt.branch,
      head: wt.head,
      shortPath: shortWorktreePath(wt.path, mainRoot, isMain),
      isMain,
      isCurrent,
      running,
      activeSessionCount,
      ...(latestSession !== undefined ? { latestSession } : {}),
      ...(ws !== undefined ? { workspaceId: ws.workspaceId } : {}),
      lastUsedAt,
      isOpenOrRecent,
    }
  })

  const recent = all
    .filter(item => item.isOpenOrRecent)
    .sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1
      if (a.running !== b.running) return a.running ? -1 : 1
      if (a.lastUsedAt !== b.lastUsedAt) return b.lastUsedAt - a.lastUsedAt
      if (a.isMain !== b.isMain) return a.isMain ? -1 : 1
      return a.branch.localeCompare(b.branch)
    })

  const other = all
    .filter(item => !item.isOpenOrRecent)
    .sort((a, b) => {
      if (a.isMain !== b.isMain) return a.isMain ? -1 : 1
      return a.branch.localeCompare(b.branch)
    })

  const current = all.find(item => item.isCurrent)
  const runningOtherCount = all.filter(item => !item.isCurrent && item.running).length

  return { all, recent, other, current, mainRoot, runningOtherCount }
}

/**
 * Filter a list of worktree rows against a case-insensitive search query,
 * matching branch name, short path, full path, or latest session title.
 * @param items - worktree rows to filter.
 * @param query - raw user search text.
 * @returns matching rows in their original order.
 */
export function filterWorktreeItems(
  items: readonly WorktreeViewItem[],
  query: string,
): readonly WorktreeViewItem[] {
  const needle = query.trim().toLowerCase()
  if (needle === '') return items
  return items.filter(item =>
    item.branch.toLowerCase().includes(needle)
    || item.shortPath.toLowerCase().includes(needle)
    || item.path.toLowerCase().includes(needle)
    || (item.latestSession !== undefined
      && !item.latestSession.blank
      && item.latestSession.displayTitle.toLowerCase().includes(needle)))
}

/**
 * Compute a compact relative age token (`now`, `Nm`, `Nh`, `Nd`) for display
 * beside a recent worktree row. Returns undefined when `timestampMs <= 0`.
 * @param timestampMs - epoch milliseconds of last activity.
 * @param nowMs - current epoch milliseconds (injectable for deterministic tests).
 * @returns structured relative age, or undefined.
 */
export function computeRelativeAge(timestampMs: number, nowMs = Date.now()): RelativeAge | undefined {
  if (timestampMs <= 0) return undefined
  const elapsedSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000))
  if (elapsedSec < 60) return { kind: 'now' }
  const mins = Math.floor(elapsedSec / 60)
  if (mins < 60) return { kind: 'm', value: mins }
  const hours = Math.floor(mins / 60)
  if (hours < 24) return { kind: 'h', value: hours }
  return { kind: 'd', value: Math.floor(hours / 24) }
}

/**
 * Validate a draft worktree name as the user types, checking both the safe
 * segment grammar and immediate collision with any already-known worktree.
 * @param rawName - current text in the naming field.
 * @param existingItems - current repository worktrees.
 * @returns validation state (`empty`, `invalid`, `exists`, or `ok`).
 */
export function validateDraftWorktreeName(
  rawName: string,
  existingItems: readonly WorktreeViewItem[],
): DraftNameCheck {
  const trimmed = rawName.trim()
  if (trimmed === '') return { kind: 'empty' }
  if (!WORKTREE_NAME_PATTERN.test(trimmed)) return { kind: 'invalid' }
  const lower = trimmed.toLowerCase()
  const existing = existingItems.find(
    item => item.branch.toLowerCase() === lower || basenameOf(item.path).toLowerCase() === lower,
  )
  if (existing !== undefined) return { kind: 'exists', existing }
  return { kind: 'ok', name: trimmed }
}
