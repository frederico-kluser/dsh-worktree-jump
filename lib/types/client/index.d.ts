/**
 * Browser half of dsh-worktree-jump: a native DSH worktree switcher mounted
 * directly into two official host slots — `conversation.hero.options` (the
 * New-Session hero row) and `conversation.session.header.utilities` (active
 * conversations). No DOM queries or portals into foreign containers: the host
 * owns placement, while the plugin renders a DSH `<Menu>` listing recent/open
 * and other worktrees (including the main worktree) plus a focused `<Modal>`
 * for creating new ones.
 * @module worktree-jump/client
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis';
import { type WorktreeJumpKey } from './locales.ts';
declare module '@deepseek-ai/dsh-client-ui-slots' {
    interface LocaleNamespaceMap {
        /** Worktree switcher and creation dialog copy. */
        'worktree-jump': WorktreeJumpKey;
    }
}
export { WorktreeAction, WorktreeHeaderAction, WorktreeHeroAction } from './WorktreeButton.tsx';
export type { WorktreeActionInjected, WorktreeActionProps, WorktreeHeaderActionProps, WorktreeHeroActionProps, } from './WorktreeButton.tsx';
export type { WorktreeJumpKey } from './locales.ts';
/** Required services: session store, slot registry, and locale service. */
export declare const inject: string[];
/**
 * Client plugin body: mount scoped DSH-token styles, mirror open workspaces
 * when available, contribute dictionaries, and register the switcher into the
 * official Hero options and active Session header utility slots.
 * @param ctx - client root context.
 */
export declare function apply(ctx: ClientContext): void;
