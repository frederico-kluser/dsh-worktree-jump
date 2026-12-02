/**
 * Native DeepSeek Harness UI for `dsh-worktree-jump`:
 *
 * - A compact switcher chip rendered directly inside the host's official
 *   `conversation.hero.options` slot (New Session hero row, right-aligned) and
 *   `conversation.session.header.utilities` slot (active conversations).
 * - Clicking the chip opens a DSH `<Menu>` popover listing **Recent & open**
 *   worktrees (joined with live DSH sessions and workspaces — current first,
 *   then running, then most recently used) and **Other worktrees** (including
 *   the main worktree so users can always switch back), with built-in search
 *   for larger lists and a pinned **New worktree…** footer action.
 * - Creating a worktree opens a focused DSH `<Modal>` with `<Input>`, live
 *   name/collision validation, and a one-click jump if the name matches an
 *   existing worktree.
 *
 * All styling rides `--dsw-*` / `--ds-*` tokens via `styles.ts`.
 * @module worktree-jump/client/WorktreeButton
 */
import type { ObservableSnapshot } from '@deepseek-ai/dsh-client-store';
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots';
import type { WorktreeStatusPayload } from '../shared.ts';
import { NS } from './locales.ts';
import { type WorkspaceSummaryLike, type WorktreeRoster, type WorktreeViewItem } from './worktree-view.ts';
/** One create/start outcome the UI acts on. */
export interface WorktreeOutcome {
    readonly sessionId?: string;
    readonly workspaceId?: string;
}
/** Browser operations and reactive stores injected into the slot entries. */
export interface WorktreeActionInjected {
    hooks: {
        /** Published repository status per cwd; the switcher hides unless `isGitRepo`. */
        readonly worktreeStatus: ObservableSnapshot<ReadonlyMap<string, WorktreeStatusPayload>>;
        /** Open DSH workspaces, used to highlight open worktrees and switch cleanly. */
        readonly worktreeWorkspaces: ObservableSnapshot<readonly WorkspaceSummaryLike[]>;
    };
    /** Ensure the status read for one session's cwd is running or refreshed. */
    readonly loadStatus: (sessionId: string, cwd: string) => void;
    /** Create a new worktree and transport/start the conversation inside it. */
    readonly create: (sessionId: string, name: string) => Promise<WorktreeOutcome>;
    /** Start or fork the conversation inside an existing worktree directory. */
    readonly start: (sessionId: string, path: string) => Promise<WorktreeOutcome>;
    /**
     * Switch a blank Hero session directly to an already-open Workspace over
     * the target worktree (reuses its blank session without creating duplicates).
     * Resolves to `false` when the host navigation service is unavailable.
     */
    readonly openWorkspace: (workspaceId: string) => Promise<boolean>;
    /** Fallback when fork fails: start a brand-new Session in the target workspace. */
    readonly startInWorkspace: (workspaceId: string) => Promise<void>;
    /** Navigate the UI to one session (uiWorkspace when present, else session list). */
    readonly openSession: (sessionId: string) => void;
}
/** Props for the New-Session hero option slot (`conversation.hero.options`). */
export type WorktreeHeroActionProps = PropsRuntime<'conversation.hero.options'> & InjectFace<WorktreeActionInjected> & PropsLocale<typeof NS>;
/** Props for the active-conversation header slot (`conversation.session.header.utilities`). */
export type WorktreeHeaderActionProps = PropsRuntime<'conversation.session.header.utilities'> & InjectFace<WorktreeActionInjected> & PropsLocale<typeof NS>;
/** Backward-compatible alias for the primary hero switcher props. */
export type WorktreeActionProps = WorktreeHeroActionProps;
/** Hero-row worktree switcher (`conversation.hero.options`). */
export declare function WorktreeHeroAction(props: WorktreeHeroActionProps): React.JSX.Element | null;
/** Active-conversation header worktree switcher (`conversation.session.header.utilities`). */
export declare function WorktreeHeaderAction(props: WorktreeHeaderActionProps): React.JSX.Element | null;
/** Backward-compatible export name for the primary Hero switcher. */
export declare const WorktreeAction: typeof WorktreeHeroAction;
/**
 * Focused worktree-creation dialog aligned with DSH's `WorktreeNameDialog`:
 * native `<Input data-modal-autofocus>`, live grammar and collision feedback,
 * destination preview, and a one-click jump if the name matches an existing
 * worktree.
 * @param props - dialog open state, repository facts, roster, and handlers.
 * @returns the modal, or null when closed.
 */
export declare function WorktreeDialog(props: {
    readonly open: boolean;
    readonly onClose: () => void;
    readonly sessionId: string;
    readonly cwd: string;
    readonly blank: boolean;
    readonly status: WorktreeStatusPayload;
    readonly roster: WorktreeRoster;
    readonly create: (sessionId: string, name: string) => Promise<WorktreeOutcome>;
    readonly onSwitchExisting: (item: WorktreeViewItem) => void;
    readonly onOutcome: (outcome: WorktreeOutcome) => void;
    readonly t: PropsLocale<typeof NS>['t'];
}): React.JSX.Element | null;
