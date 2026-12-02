/**
 * Pure view-model helpers for the native worktree switcher: normalizes paths
 * across POSIX and Windows, joins git worktrees with open DSH sessions and
 * workspaces, partitions them into "recent & open" vs. "other" groups, filters
 * by search query, and validates draft names live in the creation dialog.
 *
 * Kept React- and DOM-free so the Node test suite exercises every rule directly.
 * @module worktree-jump/client/worktree-view
 */
import { type WorktreeStatusPayload } from '../shared.ts';
/** Minimal session summary read from the DSH session list store. */
export interface SessionSummaryLike {
    readonly id: string;
    readonly cwd?: string;
    readonly displayTitle?: string;
    readonly origin?: string;
    readonly running: boolean;
    readonly blank: boolean;
    readonly updatedAt: number;
}
/** Minimal workspace summary read from the DSH workspace list store. */
export interface WorkspaceSummaryLike {
    readonly workspaceId: string;
    readonly path: string;
    readonly title?: string;
    readonly updatedAt?: string;
}
/** Most recent session attached to a worktree, when any exists. */
export interface WorktreeSessionRef {
    readonly id: string;
    readonly displayTitle: string;
    readonly running: boolean;
    readonly blank: boolean;
    readonly updatedAt: number;
}
/** Enriched, display-ready view of one git worktree. */
export interface WorktreeViewItem {
    readonly path: string;
    readonly branch: string;
    readonly head: string;
    readonly shortPath: string;
    readonly isMain: boolean;
    readonly isCurrent: boolean;
    readonly running: boolean;
    readonly activeSessionCount: number;
    readonly latestSession?: WorktreeSessionRef;
    readonly workspaceId?: string;
    readonly lastUsedAt: number;
    readonly isOpenOrRecent: boolean;
}
/** Partitioned worktree roster for the switcher menu. */
export interface WorktreeRoster {
    readonly all: readonly WorktreeViewItem[];
    readonly recent: readonly WorktreeViewItem[];
    readonly other: readonly WorktreeViewItem[];
    readonly current?: WorktreeViewItem;
    readonly mainRoot?: string;
    /** Number of non-current worktrees that currently have a running session. */
    readonly runningOtherCount: number;
}
/** Compact relative age unit rendered beside recent worktrees. */
export type RelativeAge = {
    readonly kind: 'now';
} | {
    readonly kind: 'm' | 'h' | 'd';
    readonly value: number;
};
/** Live validation outcome for the new-worktree name field. */
export type DraftNameCheck = {
    readonly kind: 'empty';
} | {
    readonly kind: 'invalid';
} | {
    readonly kind: 'exists';
    readonly existing: WorktreeViewItem;
} | {
    readonly kind: 'ok';
    readonly name: string;
};
/**
 * Normalize a filesystem path for cross-platform equality and prefix matching:
 * forward slashes, no trailing slash (except root), lowercase Windows drive.
 * @param raw - absolute filesystem path.
 * @returns normalized path string.
 */
export declare function normalizePath(raw: string): string;
/**
 * Last non-empty path segment (folder name) on POSIX or Windows paths.
 * @param raw - path to extract the basename from.
 * @returns final path segment, or `raw` when none exists.
 */
export declare function basenameOf(raw: string): string;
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
export declare function shortWorktreePath(worktreePath: string, mainRoot: string | undefined, isMain: boolean): string;
/**
 * Build the enriched, grouped worktree roster from host repository facts plus
 * browser session and workspace state.
 * @param input - host status, current cwd, session summaries, and workspaces.
 * @returns partitioned roster ready for the switcher menu and dialog.
 */
export declare function buildWorktreeRoster(input: {
    readonly status: WorktreeStatusPayload;
    readonly cwd: string;
    readonly sessions?: readonly SessionSummaryLike[];
    readonly workspaces?: readonly WorkspaceSummaryLike[];
}): WorktreeRoster;
/**
 * Filter a list of worktree rows against a case-insensitive search query,
 * matching branch name, short path, full path, or latest session title.
 * @param items - worktree rows to filter.
 * @param query - raw user search text.
 * @returns matching rows in their original order.
 */
export declare function filterWorktreeItems(items: readonly WorktreeViewItem[], query: string): readonly WorktreeViewItem[];
/**
 * Compute a compact relative age token (`now`, `Nm`, `Nh`, `Nd`) for display
 * beside a recent worktree row. Returns undefined when `timestampMs <= 0`.
 * @param timestampMs - epoch milliseconds of last activity.
 * @param nowMs - current epoch milliseconds (injectable for deterministic tests).
 * @returns structured relative age, or undefined.
 */
export declare function computeRelativeAge(timestampMs: number, nowMs?: number): RelativeAge | undefined;
/**
 * Validate a draft worktree name as the user types, checking both the safe
 * segment grammar and immediate collision with any already-known worktree.
 * @param rawName - current text in the naming field.
 * @param existingItems - current repository worktrees.
 * @returns validation state (`empty`, `invalid`, `exists`, or `ok`).
 */
export declare function validateDraftWorktreeName(rawName: string, existingItems: readonly WorktreeViewItem[]): DraftNameCheck;
