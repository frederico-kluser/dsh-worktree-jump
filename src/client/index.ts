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

import type { Context as ClientContext } from '@deepseek-ai/cordis'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import { WorktreeController } from './controller.ts'
import {
  WorktreeAction,
  WorktreeHeaderAction,
  WorktreeHeroAction,
  type WorktreeActionInjected,
} from './WorktreeButton.tsx'
import { en, NS, pt, zh, type WorktreeJumpKey } from './locales.ts'
import { mountWorktreeStyles } from './styles.ts'
import type { WorkspaceSummaryLike } from './worktree-view.ts'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** Worktree switcher and creation dialog copy. */
    'worktree-jump': WorktreeJumpKey
  }
}

export { WorktreeAction, WorktreeHeaderAction, WorktreeHeroAction } from './WorktreeButton.tsx'
export type {
  WorktreeActionInjected,
  WorktreeActionProps,
  WorktreeHeaderActionProps,
  WorktreeHeroActionProps,
} from './WorktreeButton.tsx'
export type { WorktreeJumpKey } from './locales.ts'

/** Required services: session store, slot registry, and locale service. */
export const inject = ['sessions', 'slots', 'locale']

/** Optional workspace controller shape read without a hard inject dependency. */
interface OptionalWorkspacesService {
  readonly list: {
    getSnapshot(): { readonly items: readonly WorkspaceSummaryLike[] }
    subscribe(listener: () => void): () => void
  }
}

/** Optional workspace navigation shape read without a hard inject dependency. */
interface OptionalUiWorkspaceService {
  openSession?(sessionId: string): void
  openWorkspace?(workspaceId: string): Promise<void>
  startSession?(workspaceId?: string): void
}

/**
 * Client plugin body: mount scoped DSH-token styles, mirror open workspaces
 * when available, contribute dictionaries, and register the switcher into the
 * official Hero options and active Session header utility slots.
 * @param ctx - client root context.
 */
export function apply(ctx: ClientContext): void {
  const controller = new WorktreeController()
  const workspacesStore = createSnapshotStore<readonly WorkspaceSummaryLike[]>([])

  // Follow the optional workspaces service whenever it mounts or reloads so
  // the switcher can identify open worktrees and switch cleanly without
  // making `workspaces` a hard activation dependency.
  ctx.inject(['workspaces'], (wsCtx) => {
    const svc = wsCtx.get('workspaces') as OptionalWorkspacesService | undefined
    if (svc === undefined) return
    const sync = (): void => {
      const items = svc.list.getSnapshot().items
      workspacesStore.set(items.map(item => ({
        workspaceId: String(item.workspaceId),
        path: item.path,
        title: item.title,
        updatedAt: item.updatedAt,
      })))
    }
    wsCtx.effect(() => {
      const stop = svc.list.subscribe(sync)
      sync()
      return () => {
        stop()
        workspacesStore.set([])
      }
    }, 'worktree-jump: workspaces observer')
  })

  ctx.effect(() => mountWorktreeStyles(), 'worktree-jump: styles')
  // Portuguese and Simplified Chinese are built-in host locales, so no
  // addLanguage — only the dictionaries are contributed.
  ctx.effect(() => ctx.locale.register(NS, 'en', en), 'worktree-jump: dictionary (en)')
  ctx.effect(() => ctx.locale.register(NS, 'pt', pt), 'worktree-jump: dictionary (pt)')
  ctx.effect(() => ctx.locale.register(NS, 'zh', zh), 'worktree-jump: dictionary (zh)')

  const buildInjected = (): WorktreeActionInjected => ({
    hooks: {
      worktreeStatus: controller.status,
      worktreeWorkspaces: workspacesStore,
    },
    loadStatus: (sessionId, cwd) => { void controller.loadStatus(sessionId, cwd) },
    create: (sessionId, name) => controller.create(sessionId, name),
    start: (sessionId, path) => controller.start(sessionId, path),
    openWorkspace: async (workspaceId) => {
      const uiWorkspace = ctx.get('uiWorkspace') as OptionalUiWorkspaceService | undefined
      if (uiWorkspace?.openWorkspace === undefined) return false
      await uiWorkspace.openWorkspace(workspaceId)
      return true
    },
    startInWorkspace: async (workspaceId) => {
      const uiWorkspace = ctx.get('uiWorkspace') as OptionalUiWorkspaceService | undefined
      if (uiWorkspace?.startSession !== undefined) {
        uiWorkspace.startSession(workspaceId)
        return
      }
      const sessions = ctx.get('sessions') as
        | {
          create(opts: { workspaceId: string }): Promise<{
            ok: boolean
            value?: { sessionId: string }
            error?: { message: string }
          }>
          open?(sessionId: string): void
        }
        | undefined
      if (sessions === undefined) throw new Error('sessions controller unavailable')
      const result = await sessions.create({ workspaceId })
      if (!result.ok || result.value === undefined) {
        throw new Error(result.error?.message ?? 'the new session was rejected')
      }
      const uiOpen = ctx.get('uiWorkspace') as OptionalUiWorkspaceService | undefined
      if (uiOpen?.openSession !== undefined) uiOpen.openSession(result.value.sessionId)
      else sessions.open?.(result.value.sessionId)
    },
    openSession: (childId) => {
      const uiWorkspace = ctx.get('uiWorkspace') as OptionalUiWorkspaceService | undefined
      if (uiWorkspace?.openSession !== undefined) {
        uiWorkspace.openSession(childId)
        return
      }
      const sessions = ctx.get('sessions') as { open(sessionId: string): void } | undefined
      sessions?.open(childId)
    },
  })

  // Official New-Session Hero options slot (right side of the workspace row).
  ctx.slots.inject('conversation.hero.options', () => ctx.slots.register({
    name: 'conversation.hero.options',
    id: 'worktree-jump',
    order: 5,
    locale: NS,
    inject: buildInjected,
  }, WorktreeHeroAction))

  // Official active-conversation header utilities slot.
  ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
    name: 'conversation.session.header.utilities',
    id: 'worktree-jump',
    order: 15,
    locale: NS,
    inject: buildInjected,
  }, WorktreeHeaderAction))
}
