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

import { useEffect, useId, useMemo, useState } from 'react'
import {
  Button,
  IconBranchOutlineRegular,
  IconCheckOutlineRegular,
  IconChevronDownOutlineRegular,
  IconPlusOutlineRegular,
  Input,
  Menu,
  MenuItemButton,
  Modal,
  StateDot,
  Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives'
import type { ObservableSnapshot } from '@deepseek-ai/dsh-client-store'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
// Type-only: pulls the conversation SlotMap and ui-session standard-prop merges.
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type { WorktreeStatusPayload } from '../shared.ts'
import { WorktreeHttpError } from './controller.ts'
import { NS, type WorktreeJumpKey } from './locales.ts'
import {
  basenameOf,
  buildWorktreeRoster,
  computeRelativeAge,
  filterWorktreeItems,
  shortWorktreePath,
  validateDraftWorktreeName,
  type RelativeAge,
  type SessionSummaryLike,
  type WorkspaceSummaryLike,
  type WorktreeRoster,
  type WorktreeViewItem,
} from './worktree-view.ts'

/** One create/start outcome the UI acts on. */
export interface WorktreeOutcome {
  readonly sessionId?: string
  readonly workspaceId?: string
}

/** Browser operations and reactive stores injected into the slot entries. */
export interface WorktreeActionInjected {
  hooks: {
    /** Published repository status per cwd; the switcher hides unless `isGitRepo`. */
    readonly worktreeStatus: ObservableSnapshot<ReadonlyMap<string, WorktreeStatusPayload>>
    /** Open DSH workspaces, used to highlight open worktrees and switch cleanly. */
    readonly worktreeWorkspaces: ObservableSnapshot<readonly WorkspaceSummaryLike[]>
  }
  /** Ensure the status read for one session's cwd is running or refreshed. */
  readonly loadStatus: (sessionId: string, cwd: string) => void
  /** Create a new worktree and transport/start the conversation inside it. */
  readonly create: (sessionId: string, name: string) => Promise<WorktreeOutcome>
  /** Start or fork the conversation inside an existing worktree directory. */
  readonly start: (sessionId: string, path: string) => Promise<WorktreeOutcome>
  /**
   * Switch a blank Hero session directly to an already-open Workspace over
   * the target worktree (reuses its blank session without creating duplicates).
   * Resolves to `false` when the host navigation service is unavailable.
   */
  readonly openWorkspace: (workspaceId: string) => Promise<boolean>
  /** Fallback when fork fails: start a brand-new Session in the target workspace. */
  readonly startInWorkspace: (workspaceId: string) => Promise<void>
  /** Navigate the UI to one session (uiWorkspace when present, else session list). */
  readonly openSession: (sessionId: string) => void
}

/** Props for the New-Session hero option slot (`conversation.hero.options`). */
export type WorktreeHeroActionProps =
  PropsRuntime<'conversation.hero.options'>
  & InjectFace<WorktreeActionInjected>
  & PropsLocale<typeof NS>

/** Props for the active-conversation header slot (`conversation.session.header.utilities`). */
export type WorktreeHeaderActionProps =
  PropsRuntime<'conversation.session.header.utilities'>
  & InjectFace<WorktreeActionInjected>
  & PropsLocale<typeof NS>

/** Backward-compatible alias for the primary hero switcher props. */
export type WorktreeActionProps = WorktreeHeroActionProps

/** Footer entry id opening the create-worktree dialog. */
const NEW_WORKTREE_ENTRY = '::new-worktree'
/** Show the integrated menu filter box once the repo has at least this many worktrees. */
const SEARCH_THRESHOLD = 4

/** Server-code → dictionary-key map for user-facing error text. */
const ERROR_KEY: Partial<Record<string, WorktreeJumpKey>> = {
  'invalid-name': 'error.invalid-name',
  'worktree-exists': 'error.worktree-exists',
  'branch-exists': 'error.branch-exists',
  'not-git-repo': 'error.not-git-repo',
}

/** Join truthy class names without pulling an external helper. */
function cx(...names: readonly (string | false | undefined)[]): string {
  return names.filter(Boolean).join(' ')
}

/** Format a structured relative age using the active locale dictionary. */
function formatAge(age: RelativeAge | undefined, t: PropsLocale<typeof NS>['t']): string | undefined {
  if (age === undefined) return undefined
  if (age.kind === 'now') return t('age.now')
  if (age.kind === 'm') return t('age.m', { n: age.value })
  if (age.kind === 'h') return t('age.h', { n: age.value })
  return t('age.d', { n: age.value })
}

/** Format the secondary metadata hint on a worktree row (latest session or count). */
function sessionMetaOf(item: WorktreeViewItem, t: PropsLocale<typeof NS>['t']): string | undefined {
  if (item.latestSession !== undefined && !item.latestSession.blank) {
    const title = item.latestSession.displayTitle.trim()
    if (title !== '' && title !== item.latestSession.id) return title
  }
  if (item.activeSessionCount === 1) return t('sessions.one')
  if (item.activeSessionCount > 1) return t('sessions.many', { n: item.activeSessionCount })
  return undefined
}

/** Render one selectable worktree row inside the DSH Menu. */
function WorktreeMenuRow(props: {
  readonly item: WorktreeViewItem
  readonly busy: boolean
  readonly nowMs: number
  readonly onSelect: (item: WorktreeViewItem) => void
  readonly t: PropsLocale<typeof NS>['t']
}): React.JSX.Element {
  const { item, busy, nowMs, onSelect, t } = props
  const ageText = item.isCurrent ? undefined : formatAge(computeRelativeAge(item.lastUsedAt, nowMs), t)
  const meta = sessionMetaOf(item, t)
  const icon = item.running
    ? <StateDot state="ongoing" size={14} />
    : <IconBranchOutlineRegular size={14} />

  return (
    <MenuItemButton
      icon={icon}
      current={item.isCurrent}
      disabled={busy}
      onSelect={() => { onSelect(item) }}
    >
      <span className="dsh-wj-row" title={item.path} data-worktree-path={item.path}>
        <span className="dsh-wj-row-top">
          <span className="dsh-wj-row-branch">{item.branch}</span>
          {item.isMain && <span className="dsh-wj-tag">{t('tag.main')}</span>}
          {item.running && <span className="dsh-wj-tag dsh-wj-tag-accent">{t('tag.running')}</span>}
          {item.isCurrent && !item.running && (
            <span className="dsh-wj-tag dsh-wj-tag-accent">{t('tag.current')}</span>
          )}
          <span className="dsh-wj-row-trail">
            {ageText !== undefined && <span className="dsh-wj-age">{ageText}</span>}
            {item.isCurrent && <IconCheckOutlineRegular size={14} className="dsh-wj-check" />}
          </span>
        </span>
        <span className="dsh-wj-row-sub">
          <span className="dsh-wj-row-path">{item.shortPath}</span>
          {meta !== undefined && (
            <>
              <span className="dsh-wj-row-sep" aria-hidden="true">·</span>
              <span className="dsh-wj-row-meta">{meta}</span>
            </>
          )}
        </span>
      </span>
    </MenuItemButton>
  )
}

/** Shared switcher mounted in either the Hero row or the active Session header. */
function WorktreeSwitcher(
  props: (WorktreeHeroActionProps | WorktreeHeaderActionProps) & { readonly placement: 'hero' | 'header' },
): React.JSX.Element | null {
  const {
    placement,
    sessionId,
    useSession,
    useSessions,
    useWorktreeStatus,
    useWorktreeWorkspaces,
    t,
    loadStatus,
    create,
    start,
    openWorkspace,
    startInWorkspace,
    openSession,
  } = props

  const blank = useSession(state => state.blank)
  const sessionsState = useSessions(state => state)
  const statusMap = useWorktreeStatus(map => map)
  const workspaces = useWorktreeWorkspaces(list => list)

  const [menuOpen, setMenuOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [switching, setSwitching] = useState(false)
  const [switchError, setSwitchError] = useState<string | undefined>(undefined)

  const cwd = sessionsState.byId[sessionId]?.cwd

  useEffect(() => {
    if (cwd === undefined || cwd === '') return
    loadStatus(sessionId, cwd)
  }, [sessionId, cwd, loadStatus])

  const status = cwd === undefined ? undefined : statusMap.get(cwd)

  const sessionSummaries = useMemo<readonly SessionSummaryLike[]>(() => {
    const rows: SessionSummaryLike[] = []
    for (const id of sessionsState.ids) {
      const summary = sessionsState.byId[id]
      if (summary === undefined) continue
      rows.push({
        id: String(summary.id),
        cwd: summary.cwd,
        displayTitle: summary.displayTitle,
        origin: summary.origin,
        running: summary.running,
        blank: summary.blank,
        updatedAt: summary.updatedAt,
      })
    }
    return rows
  }, [sessionsState.ids, sessionsState.byId])

  const roster: WorktreeRoster = useMemo(() => {
    if (status === undefined || !status.isGitRepo || cwd === undefined || cwd === '') {
      return { all: [], recent: [], other: [], runningOtherCount: 0 }
    }
    return buildWorktreeRoster({ status, cwd, sessions: sessionSummaries, workspaces })
  }, [status, cwd, sessionSummaries, workspaces])

  // Render strictly in one slot per phase: Hero while blank, Header once active.
  const visible = (placement === 'hero' ? blank : !blank)
    && cwd !== undefined
    && cwd !== ''
    && status !== undefined
    && status.isGitRepo

  if (!visible) return null

  const closeMenu = (): void => {
    setMenuOpen(false)
    setQuery('')
  }

  const toggleMenu = (): void => {
    if (switching) return
    if (menuOpen) {
      closeMenu()
      return
    }
    // Refresh worktrees on open (stale-while-revalidate) so externally created
    // or removed worktrees appear immediately without flickering the menu.
    loadStatus(sessionId, cwd)
    setMenuOpen(true)
  }

  const adoptOutcome = (value: WorktreeOutcome): void => {
    if (value.sessionId !== undefined) {
      openSession(value.sessionId)
      return
    }
    if (value.workspaceId !== undefined) {
      startInWorkspace(value.workspaceId).catch((cause: unknown) => {
        setSwitchError(errorTextOf(cause, t))
      })
    }
  }

  const switchTo = (item: WorktreeViewItem): void => {
    closeMenu()
    if (item.isCurrent || switching) return
    setSwitching(true)
    setSwitchError(undefined)

    const run = async (): Promise<void> => {
      // On a blank Hero session, switching to an already-open Workspace reuses
      // its blank session directly (same UX as WorkspacePicker, zero duplicate blanks).
      if (blank && item.workspaceId !== undefined) {
        const navigated = await openWorkspace(item.workspaceId)
        if (navigated) return
      }
      const outcome = await start(sessionId, item.path)
      adoptOutcome(outcome)
    }

    run()
      .catch((cause: unknown) => { setSwitchError(errorTextOf(cause, t)) })
      .finally(() => { setSwitching(false) })
  }

  const showSearch = roster.all.length >= SEARCH_THRESHOLD
  const filteredRecent = filterWorktreeItems(roster.recent, query)
  const filteredOther = filterWorktreeItems(roster.other, query)
  const hasAnyFiltered = filteredRecent.length > 0 || filteredOther.length > 0
  const hasBothGroups = filteredRecent.length > 0 && filteredOther.length > 0
  const onlyCurrent = roster.all.length <= 1 && query.trim() === ''
  const nowMs = Date.now()

  const activeBranch = roster.current?.branch ?? status.branch ?? t('button.label')
  const totalCount = roster.all.length
  const showCountBadge = totalCount > 1
  const tooltipText = t('button.tooltip', { branch: activeBranch })

  const footerEntries = [{
    id: NEW_WORKTREE_ENTRY,
    icon: <IconPlusOutlineRegular size={14} />,
    disabled: switching,
    label: (
      <span className="dsh-wj-footer-row" data-worktree-new-entry="">
        <span>{t('menu.new')}</span>
      </span>
    ),
  }]

  return (
    <>
      <Menu
        open={menuOpen}
        side="bottom"
        align="end"
        portal
        dense
        className="dsh-wj-anchor"
        listClassName="dsh-wj-menu"
        onClose={closeMenu}
        search={showSearch
          ? {
              label: t('menu.search'),
              value: query,
              onChange: setQuery,
              skipAutoFocusOnTouch: true,
            }
          : undefined}
        footer={footerEntries}
        onSelect={(id) => {
          if (id === NEW_WORKTREE_ENTRY) {
            closeMenu()
            setDialogOpen(true)
          }
        }}
        anchor={(
          <Tooltip label={tooltipText} side="bottom" portal delayMs={500}>
            <button
              type="button"
              className={cx('dsh-wj-trigger', placement === 'header' && 'dsh-wj-trigger-header')}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={t('button.aria', { branch: activeBranch })}
              data-worktree-switcher={placement}
              disabled={switching}
              onClick={toggleMenu}
            >
              <span className="dsh-wj-trigger-icon" aria-hidden="true">
                {switching
                  ? <StateDot state="ongoing" size={placement === 'header' ? 12 : 14} />
                  : <IconBranchOutlineRegular size={placement === 'header' ? 13 : 14} />}
              </span>
              <span className="dsh-wj-trigger-label">
                {switching ? t('dialog.switching') : activeBranch}
              </span>
              {showCountBadge && !switching && (
                <span
                  className={cx('dsh-wj-count', roster.runningOtherCount > 0 && 'dsh-wj-count-running')}
                  aria-hidden="true"
                >
                  {totalCount}
                </span>
              )}
              <IconChevronDownOutlineRegular
                size={placement === 'header' ? 11 : 12}
                className={cx('dsh-wj-chevron', menuOpen && 'dsh-wj-chevron-open')}
                aria-hidden="true"
              />
            </button>
          </Tooltip>
        )}
      >
        <div className="dsh-wj-menu-root" data-worktree-menu="">
          {!blank && (
            <div className="dsh-wj-menu-note" role="presentation">
              {t('menu.note.active')}
            </div>
          )}
          <div className="dsh-wj-menu-rows">
            {!hasAnyFiltered && (
              <div className="dsh-wj-empty" role="status">
                {t('menu.empty')}
              </div>
            )}
            {filteredRecent.length > 0 && (
              <div className="dsh-wj-group" role="group" aria-label={t('menu.group.recent')}>
                <div className="dsh-wj-group-label" role="presentation">
                  <span>{t('menu.group.recent')}</span>
                  {hasBothGroups && <span className="dsh-wj-group-count">{filteredRecent.length}</span>}
                </div>
                {filteredRecent.map(item => (
                  <WorktreeMenuRow
                    key={item.path}
                    item={item}
                    busy={switching}
                    nowMs={nowMs}
                    onSelect={switchTo}
                    t={t}
                  />
                ))}
              </div>
            )}
            {filteredOther.length > 0 && (
              <div className="dsh-wj-group" role="group" aria-label={t('menu.group.other')}>
                <div className="dsh-wj-group-label" role="presentation">
                  <span>{t('menu.group.other')}</span>
                  {hasBothGroups && <span className="dsh-wj-group-count">{filteredOther.length}</span>}
                </div>
                {filteredOther.map(item => (
                  <WorktreeMenuRow
                    key={item.path}
                    item={item}
                    busy={switching}
                    nowMs={nowMs}
                    onSelect={switchTo}
                    t={t}
                  />
                ))}
              </div>
            )}
            {onlyCurrent && (
              <div className="dsh-wj-empty" role="presentation">
                {t('menu.onlyCurrent')}
              </div>
            )}
          </div>
        </div>
      </Menu>

      <WorktreeDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false) }}
        sessionId={sessionId}
        cwd={cwd}
        blank={blank}
        status={status}
        roster={roster}
        create={create}
        onSwitchExisting={(item) => {
          setDialogOpen(false)
          switchTo(item)
        }}
        onOutcome={adoptOutcome}
        t={t}
      />

      <Modal
        open={switchError !== undefined}
        onClose={() => { setSwitchError(undefined) }}
        tone="warning"
        title={t('error.switchTitle')}
        closeLabel={t('dialog.close')}
        footer={(
          <Button variant="primary" className="dsh-wj-modal-action" onClick={() => { setSwitchError(undefined) }}>
            {t('dialog.close')}
          </Button>
        )}
      >
        <p className="dsh-wj-error-body" role="alert">{switchError}</p>
      </Modal>
    </>
  )
}

/** Hero-row worktree switcher (`conversation.hero.options`). */
export function WorktreeHeroAction(props: WorktreeHeroActionProps): React.JSX.Element | null {
  return <WorktreeSwitcher {...props} placement="hero" />
}

/** Active-conversation header worktree switcher (`conversation.session.header.utilities`). */
export function WorktreeHeaderAction(props: WorktreeHeaderActionProps): React.JSX.Element | null {
  return <WorktreeSwitcher {...props} placement="header" />
}

/** Backward-compatible export name for the primary Hero switcher. */
export const WorktreeAction = WorktreeHeroAction

/**
 * Focused worktree-creation dialog aligned with DSH's `WorktreeNameDialog`:
 * native `<Input data-modal-autofocus>`, live grammar and collision feedback,
 * destination preview, and a one-click jump if the name matches an existing
 * worktree.
 * @param props - dialog open state, repository facts, roster, and handlers.
 * @returns the modal, or null when closed.
 */
export function WorktreeDialog(
  props: {
    readonly open: boolean
    readonly onClose: () => void
    readonly sessionId: string
    readonly cwd: string
    readonly blank: boolean
    readonly status: WorktreeStatusPayload
    readonly roster: WorktreeRoster
    readonly create: (sessionId: string, name: string) => Promise<WorktreeOutcome>
    readonly onSwitchExisting: (item: WorktreeViewItem) => void
    readonly onOutcome: (outcome: WorktreeOutcome) => void
    readonly t: PropsLocale<typeof NS>['t']
  },
): React.JSX.Element | null {
  const { open, onClose, sessionId, cwd, blank, status, roster, create, onSwitchExisting, onOutcome, t } = props
  const [name, setName] = useState('')
  const [creating, setCreating] = useState(false)
  const [serverError, setServerError] = useState<string | undefined>(undefined)
  const fieldId = useId()
  const messageId = useId()

  useEffect(() => {
    if (!open) {
      setName('')
      setServerError(undefined)
      setCreating(false)
    }
  }, [open])

  const draftCheck = useMemo(
    () => validateDraftWorktreeName(name, roster.all),
    [name, roster.all],
  )

  const liveError = draftCheck.kind === 'invalid'
    ? t('error.invalid-name')
    : draftCheck.kind === 'exists'
      ? t('error.worktree-exists')
      : undefined
  const activeError = liveError ?? serverError
  const canSubmit = !creating && draftCheck.kind === 'ok'

  const submit = (): void => {
    if (!canSubmit || draftCheck.kind !== 'ok') return
    setCreating(true)
    setServerError(undefined)
    create(sessionId, draftCheck.name)
      .then((outcome) => {
        setCreating(false)
        onClose()
        onOutcome(outcome)
      })
      .catch((cause: unknown) => {
        setCreating(false)
        setServerError(errorTextOf(cause, t))
      })
  }

  const repoDisplay = basenameOf(roster.mainRoot ?? status.repoRoot ?? cwd)
  const worktreeRootShort = status.worktreeRoot !== undefined
    ? shortWorktreePath(status.worktreeRoot, roster.mainRoot, false)
    : '.worktrees'
  const destinationPreview = `${worktreeRootShort}/${name.trim() !== '' ? name.trim() : t('dialog.name.placeholder')}`

  return (
    <Modal
      open={open}
      onClose={() => { if (!creating) onClose() }}
      title={t('dialog.title')}
      description={t(blank ? 'dialog.description' : 'dialog.description.active')}
      closeLabel={t('dialog.close')}
      footer={(
        <>
          <Button variant="outline" className="dsh-wj-modal-action" disabled={creating} onClick={onClose}>
            {t('dialog.cancel')}
          </Button>
          <Button
            variant="primary"
            className="dsh-wj-modal-action"
            disabled={!canSubmit}
            onClick={submit}
          >
            {creating ? t('dialog.creating') : t('dialog.submit')}
          </Button>
        </>
      )}
    >
      <div className="dsh-wj-form" data-worktree-create-dialog="">
        <label htmlFor={fieldId} className="dsh-wj-label">
          {t('dialog.name.label')}
        </label>
        <Input
          id={fieldId}
          data-modal-autofocus
          className={cx('dsh-wj-field', activeError !== undefined && 'dsh-wj-field-invalid')}
          placeholder={t('dialog.name.placeholder')}
          value={name}
          disabled={creating}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          aria-invalid={activeError !== undefined}
          aria-describedby={messageId}
          onChange={(event) => {
            setName(event.target.value)
            if (serverError !== undefined) setServerError(undefined)
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
            event.preventDefault()
            submit()
          }}
        />
        <p
          id={messageId}
          className={cx('dsh-wj-message', activeError !== undefined && 'dsh-wj-message-error')}
          role={activeError === undefined ? undefined : 'alert'}
        >
          {activeError ?? t('dialog.name.hint')}
        </p>

        {draftCheck.kind === 'exists' && !draftCheck.existing.isCurrent && (
          <div className="dsh-wj-exists-row">
            <span className="dsh-wj-exists-copy" title={draftCheck.existing.path}>
              {draftCheck.existing.shortPath}
            </span>
            <Button
              size="sm"
              variant="outline"
              className="dsh-wj-exists-action"
              disabled={creating}
              onClick={() => { onSwitchExisting(draftCheck.existing) }}
            >
              {t('dialog.switchExisting')}
            </Button>
          </div>
        )}

        <div className="dsh-wj-context">
          <div className="dsh-wj-context-row">
            <span className="dsh-wj-context-key">{t('dialog.cwd')}</span>
            <span className="dsh-wj-context-val" title={roster.mainRoot ?? cwd}>{repoDisplay}</span>
          </div>
          {status.branch !== undefined && (
            <div className="dsh-wj-context-row">
              <span className="dsh-wj-context-key">{t('dialog.base')}</span>
              <span className="dsh-wj-context-val">{status.branch}</span>
            </div>
          )}
          <div className="dsh-wj-context-row">
            <span className="dsh-wj-context-key">{t('dialog.destination')}</span>
            <span className="dsh-wj-context-val" title={status.worktreeRoot}>{destinationPreview}</span>
          </div>
        </div>
      </div>
    </Modal>
  )
}

/** Localized error text for one failed create/start operation. */
function errorTextOf(error: unknown, t: PropsLocale<typeof NS>['t']): string {
  if (error instanceof WorktreeHttpError) {
    const key = error.code === undefined ? undefined : ERROR_KEY[error.code]
    if (key !== undefined) return t(key)
    return error.message
  }
  if (error instanceof Error) return error.message
  return t('error.generic')
}
