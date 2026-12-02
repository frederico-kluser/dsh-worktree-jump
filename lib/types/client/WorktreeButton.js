import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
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
import { useEffect, useId, useMemo, useState } from 'react';
import { Button, IconBranchOutlineRegular, IconCheckOutlineRegular, IconChevronDownOutlineRegular, IconPlusOutlineRegular, Input, Menu, MenuItemButton, Modal, StateDot, Tooltip, } from '@deepseek-ai/dsh-client-ui-primitives';
import { WorktreeHttpError } from "./controller.js";
import { basenameOf, buildWorktreeRoster, computeRelativeAge, filterWorktreeItems, shortWorktreePath, validateDraftWorktreeName, } from "./worktree-view.js";
/** Footer entry id opening the create-worktree dialog. */
const NEW_WORKTREE_ENTRY = '::new-worktree';
/** Show the integrated menu filter box once the repo has at least this many worktrees. */
const SEARCH_THRESHOLD = 4;
/** Server-code → dictionary-key map for user-facing error text. */
const ERROR_KEY = {
    'invalid-name': 'error.invalid-name',
    'worktree-exists': 'error.worktree-exists',
    'branch-exists': 'error.branch-exists',
    'not-git-repo': 'error.not-git-repo',
};
/** Join truthy class names without pulling an external helper. */
function cx(...names) {
    return names.filter(Boolean).join(' ');
}
/** Format a structured relative age using the active locale dictionary. */
function formatAge(age, t) {
    if (age === undefined)
        return undefined;
    if (age.kind === 'now')
        return t('age.now');
    if (age.kind === 'm')
        return t('age.m', { n: age.value });
    if (age.kind === 'h')
        return t('age.h', { n: age.value });
    return t('age.d', { n: age.value });
}
/** Format the secondary metadata hint on a worktree row (latest session or count). */
function sessionMetaOf(item, t) {
    if (item.latestSession !== undefined && !item.latestSession.blank) {
        const title = item.latestSession.displayTitle.trim();
        if (title !== '' && title !== item.latestSession.id)
            return title;
    }
    if (item.activeSessionCount === 1)
        return t('sessions.one');
    if (item.activeSessionCount > 1)
        return t('sessions.many', { n: item.activeSessionCount });
    return undefined;
}
/** Render one selectable worktree row inside the DSH Menu. */
function WorktreeMenuRow(props) {
    const { item, busy, nowMs, onSelect, t } = props;
    const ageText = item.isCurrent ? undefined : formatAge(computeRelativeAge(item.lastUsedAt, nowMs), t);
    const meta = sessionMetaOf(item, t);
    const icon = item.running
        ? _jsx(StateDot, { state: "ongoing", size: 14 })
        : _jsx(IconBranchOutlineRegular, { size: 14 });
    return (_jsx(MenuItemButton, { icon: icon, current: item.isCurrent, disabled: busy, onSelect: () => { onSelect(item); }, children: _jsxs("span", { className: "dsh-wj-row", title: item.path, "data-worktree-path": item.path, children: [_jsxs("span", { className: "dsh-wj-row-top", children: [_jsx("span", { className: "dsh-wj-row-branch", children: item.branch }), item.isMain && _jsx("span", { className: "dsh-wj-tag", children: t('tag.main') }), item.running && _jsx("span", { className: "dsh-wj-tag dsh-wj-tag-accent", children: t('tag.running') }), item.isCurrent && !item.running && (_jsx("span", { className: "dsh-wj-tag dsh-wj-tag-accent", children: t('tag.current') })), _jsxs("span", { className: "dsh-wj-row-trail", children: [ageText !== undefined && _jsx("span", { className: "dsh-wj-age", children: ageText }), item.isCurrent && _jsx(IconCheckOutlineRegular, { size: 14, className: "dsh-wj-check" })] })] }), _jsxs("span", { className: "dsh-wj-row-sub", children: [_jsx("span", { className: "dsh-wj-row-path", children: item.shortPath }), meta !== undefined && (_jsxs(_Fragment, { children: [_jsx("span", { className: "dsh-wj-row-sep", "aria-hidden": "true", children: "\u00B7" }), _jsx("span", { className: "dsh-wj-row-meta", children: meta })] }))] })] }) }));
}
/** Shared switcher mounted in either the Hero row or the active Session header. */
function WorktreeSwitcher(props) {
    const { placement, sessionId, useSession, useSessions, useWorktreeStatus, useWorktreeWorkspaces, t, loadStatus, create, start, openWorkspace, startInWorkspace, openSession, } = props;
    const blank = useSession(state => state.blank);
    const sessionsState = useSessions(state => state);
    const statusMap = useWorktreeStatus(map => map);
    const workspaces = useWorktreeWorkspaces(list => list);
    const [menuOpen, setMenuOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [switching, setSwitching] = useState(false);
    const [switchError, setSwitchError] = useState(undefined);
    const cwd = sessionsState.byId[sessionId]?.cwd;
    useEffect(() => {
        if (cwd === undefined || cwd === '')
            return;
        loadStatus(sessionId, cwd);
    }, [sessionId, cwd, loadStatus]);
    const status = cwd === undefined ? undefined : statusMap.get(cwd);
    const sessionSummaries = useMemo(() => {
        const rows = [];
        for (const id of sessionsState.ids) {
            const summary = sessionsState.byId[id];
            if (summary === undefined)
                continue;
            rows.push({
                id: String(summary.id),
                cwd: summary.cwd,
                displayTitle: summary.displayTitle,
                origin: summary.origin,
                running: summary.running,
                blank: summary.blank,
                updatedAt: summary.updatedAt,
            });
        }
        return rows;
    }, [sessionsState.ids, sessionsState.byId]);
    const roster = useMemo(() => {
        if (status === undefined || !status.isGitRepo || cwd === undefined || cwd === '') {
            return { all: [], recent: [], other: [], runningOtherCount: 0 };
        }
        return buildWorktreeRoster({ status, cwd, sessions: sessionSummaries, workspaces });
    }, [status, cwd, sessionSummaries, workspaces]);
    // Render strictly in one slot per phase: Hero while blank, Header once active.
    const visible = (placement === 'hero' ? blank : !blank)
        && cwd !== undefined
        && cwd !== ''
        && status !== undefined
        && status.isGitRepo;
    if (!visible)
        return null;
    const closeMenu = () => {
        setMenuOpen(false);
        setQuery('');
    };
    const toggleMenu = () => {
        if (switching)
            return;
        if (menuOpen) {
            closeMenu();
            return;
        }
        // Refresh worktrees on open (stale-while-revalidate) so externally created
        // or removed worktrees appear immediately without flickering the menu.
        loadStatus(sessionId, cwd);
        setMenuOpen(true);
    };
    const adoptOutcome = (value) => {
        if (value.sessionId !== undefined) {
            openSession(value.sessionId);
            return;
        }
        if (value.workspaceId !== undefined) {
            startInWorkspace(value.workspaceId).catch((cause) => {
                setSwitchError(errorTextOf(cause, t));
            });
        }
    };
    const switchTo = (item) => {
        closeMenu();
        if (item.isCurrent || switching)
            return;
        setSwitching(true);
        setSwitchError(undefined);
        const run = async () => {
            // On a blank Hero session, switching to an already-open Workspace reuses
            // its blank session directly (same UX as WorkspacePicker, zero duplicate blanks).
            if (blank && item.workspaceId !== undefined) {
                const navigated = await openWorkspace(item.workspaceId);
                if (navigated)
                    return;
            }
            const outcome = await start(sessionId, item.path);
            adoptOutcome(outcome);
        };
        run()
            .catch((cause) => { setSwitchError(errorTextOf(cause, t)); })
            .finally(() => { setSwitching(false); });
    };
    const showSearch = roster.all.length >= SEARCH_THRESHOLD;
    const filteredRecent = filterWorktreeItems(roster.recent, query);
    const filteredOther = filterWorktreeItems(roster.other, query);
    const hasAnyFiltered = filteredRecent.length > 0 || filteredOther.length > 0;
    const hasBothGroups = filteredRecent.length > 0 && filteredOther.length > 0;
    const onlyCurrent = roster.all.length <= 1 && query.trim() === '';
    const nowMs = Date.now();
    const activeBranch = roster.current?.branch ?? status.branch ?? t('button.label');
    const totalCount = roster.all.length;
    const showCountBadge = totalCount > 1;
    const tooltipText = t('button.tooltip', { branch: activeBranch });
    const footerEntries = [{
            id: NEW_WORKTREE_ENTRY,
            icon: _jsx(IconPlusOutlineRegular, { size: 14 }),
            disabled: switching,
            label: (_jsx("span", { className: "dsh-wj-footer-row", "data-worktree-new-entry": "", children: _jsx("span", { children: t('menu.new') }) })),
        }];
    return (_jsxs(_Fragment, { children: [_jsx(Menu, { open: menuOpen, side: "bottom", align: "end", portal: true, dense: true, className: "dsh-wj-anchor", listClassName: "dsh-wj-menu", onClose: closeMenu, search: showSearch
                    ? {
                        label: t('menu.search'),
                        value: query,
                        onChange: setQuery,
                        skipAutoFocusOnTouch: true,
                    }
                    : undefined, footer: footerEntries, onSelect: (id) => {
                    if (id === NEW_WORKTREE_ENTRY) {
                        closeMenu();
                        setDialogOpen(true);
                    }
                }, anchor: (_jsx(Tooltip, { label: tooltipText, side: "bottom", portal: true, delayMs: 500, children: _jsxs("button", { type: "button", className: cx('dsh-wj-trigger', placement === 'header' && 'dsh-wj-trigger-header'), "aria-haspopup": "menu", "aria-expanded": menuOpen, "aria-label": t('button.aria', { branch: activeBranch }), "data-worktree-switcher": placement, disabled: switching, onClick: toggleMenu, children: [_jsx("span", { className: "dsh-wj-trigger-icon", "aria-hidden": "true", children: switching
                                    ? _jsx(StateDot, { state: "ongoing", size: placement === 'header' ? 12 : 14 })
                                    : _jsx(IconBranchOutlineRegular, { size: placement === 'header' ? 13 : 14 }) }), _jsx("span", { className: "dsh-wj-trigger-label", children: switching ? t('dialog.switching') : activeBranch }), showCountBadge && !switching && (_jsx("span", { className: cx('dsh-wj-count', roster.runningOtherCount > 0 && 'dsh-wj-count-running'), "aria-hidden": "true", children: totalCount })), _jsx(IconChevronDownOutlineRegular, { size: placement === 'header' ? 11 : 12, className: cx('dsh-wj-chevron', menuOpen && 'dsh-wj-chevron-open'), "aria-hidden": "true" })] }) })), children: _jsxs("div", { className: "dsh-wj-menu-root", "data-worktree-menu": "", children: [!blank && (_jsx("div", { className: "dsh-wj-menu-note", role: "presentation", children: t('menu.note.active') })), _jsxs("div", { className: "dsh-wj-menu-rows", children: [!hasAnyFiltered && (_jsx("div", { className: "dsh-wj-empty", role: "status", children: t('menu.empty') })), filteredRecent.length > 0 && (_jsxs("div", { className: "dsh-wj-group", role: "group", "aria-label": t('menu.group.recent'), children: [_jsxs("div", { className: "dsh-wj-group-label", role: "presentation", children: [_jsx("span", { children: t('menu.group.recent') }), hasBothGroups && _jsx("span", { className: "dsh-wj-group-count", children: filteredRecent.length })] }), filteredRecent.map(item => (_jsx(WorktreeMenuRow, { item: item, busy: switching, nowMs: nowMs, onSelect: switchTo, t: t }, item.path)))] })), filteredOther.length > 0 && (_jsxs("div", { className: "dsh-wj-group", role: "group", "aria-label": t('menu.group.other'), children: [_jsxs("div", { className: "dsh-wj-group-label", role: "presentation", children: [_jsx("span", { children: t('menu.group.other') }), hasBothGroups && _jsx("span", { className: "dsh-wj-group-count", children: filteredOther.length })] }), filteredOther.map(item => (_jsx(WorktreeMenuRow, { item: item, busy: switching, nowMs: nowMs, onSelect: switchTo, t: t }, item.path)))] })), onlyCurrent && (_jsx("div", { className: "dsh-wj-empty", role: "presentation", children: t('menu.onlyCurrent') }))] })] }) }), _jsx(WorktreeDialog, { open: dialogOpen, onClose: () => { setDialogOpen(false); }, sessionId: sessionId, cwd: cwd, blank: blank, status: status, roster: roster, create: create, onSwitchExisting: (item) => {
                    setDialogOpen(false);
                    switchTo(item);
                }, onOutcome: adoptOutcome, t: t }), _jsx(Modal, { open: switchError !== undefined, onClose: () => { setSwitchError(undefined); }, tone: "warning", title: t('error.switchTitle'), closeLabel: t('dialog.close'), footer: (_jsx(Button, { variant: "primary", className: "dsh-wj-modal-action", onClick: () => { setSwitchError(undefined); }, children: t('dialog.close') })), children: _jsx("p", { className: "dsh-wj-error-body", role: "alert", children: switchError }) })] }));
}
/** Hero-row worktree switcher (`conversation.hero.options`). */
export function WorktreeHeroAction(props) {
    return _jsx(WorktreeSwitcher, { ...props, placement: "hero" });
}
/** Active-conversation header worktree switcher (`conversation.session.header.utilities`). */
export function WorktreeHeaderAction(props) {
    return _jsx(WorktreeSwitcher, { ...props, placement: "header" });
}
/** Backward-compatible export name for the primary Hero switcher. */
export const WorktreeAction = WorktreeHeroAction;
/**
 * Focused worktree-creation dialog aligned with DSH's `WorktreeNameDialog`:
 * native `<Input data-modal-autofocus>`, live grammar and collision feedback,
 * destination preview, and a one-click jump if the name matches an existing
 * worktree.
 * @param props - dialog open state, repository facts, roster, and handlers.
 * @returns the modal, or null when closed.
 */
export function WorktreeDialog(props) {
    const { open, onClose, sessionId, cwd, blank, status, roster, create, onSwitchExisting, onOutcome, t } = props;
    const [name, setName] = useState('');
    const [creating, setCreating] = useState(false);
    const [serverError, setServerError] = useState(undefined);
    const fieldId = useId();
    const messageId = useId();
    useEffect(() => {
        if (!open) {
            setName('');
            setServerError(undefined);
            setCreating(false);
        }
    }, [open]);
    const draftCheck = useMemo(() => validateDraftWorktreeName(name, roster.all), [name, roster.all]);
    const liveError = draftCheck.kind === 'invalid'
        ? t('error.invalid-name')
        : draftCheck.kind === 'exists'
            ? t('error.worktree-exists')
            : undefined;
    const activeError = liveError ?? serverError;
    const canSubmit = !creating && draftCheck.kind === 'ok';
    const submit = () => {
        if (!canSubmit || draftCheck.kind !== 'ok')
            return;
        setCreating(true);
        setServerError(undefined);
        create(sessionId, draftCheck.name)
            .then((outcome) => {
            setCreating(false);
            onClose();
            onOutcome(outcome);
        })
            .catch((cause) => {
            setCreating(false);
            setServerError(errorTextOf(cause, t));
        });
    };
    const repoDisplay = basenameOf(roster.mainRoot ?? status.repoRoot ?? cwd);
    const worktreeRootShort = status.worktreeRoot !== undefined
        ? shortWorktreePath(status.worktreeRoot, roster.mainRoot, false)
        : '.worktrees';
    const destinationPreview = `${worktreeRootShort}/${name.trim() !== '' ? name.trim() : t('dialog.name.placeholder')}`;
    return (_jsx(Modal, { open: open, onClose: () => { if (!creating)
            onClose(); }, title: t('dialog.title'), description: t(blank ? 'dialog.description' : 'dialog.description.active'), closeLabel: t('dialog.close'), footer: (_jsxs(_Fragment, { children: [_jsx(Button, { variant: "outline", className: "dsh-wj-modal-action", disabled: creating, onClick: onClose, children: t('dialog.cancel') }), _jsx(Button, { variant: "primary", className: "dsh-wj-modal-action", disabled: !canSubmit, onClick: submit, children: creating ? t('dialog.creating') : t('dialog.submit') })] })), children: _jsxs("div", { className: "dsh-wj-form", "data-worktree-create-dialog": "", children: [_jsx("label", { htmlFor: fieldId, className: "dsh-wj-label", children: t('dialog.name.label') }), _jsx(Input, { id: fieldId, "data-modal-autofocus": true, className: cx('dsh-wj-field', activeError !== undefined && 'dsh-wj-field-invalid'), placeholder: t('dialog.name.placeholder'), value: name, disabled: creating, spellCheck: false, autoCapitalize: "off", autoComplete: "off", "aria-invalid": activeError !== undefined, "aria-describedby": messageId, onChange: (event) => {
                        setName(event.target.value);
                        if (serverError !== undefined)
                            setServerError(undefined);
                    }, onKeyDown: (event) => {
                        if (event.key !== 'Enter' || event.nativeEvent.isComposing)
                            return;
                        event.preventDefault();
                        submit();
                    } }), _jsx("p", { id: messageId, className: cx('dsh-wj-message', activeError !== undefined && 'dsh-wj-message-error'), role: activeError === undefined ? undefined : 'alert', children: activeError ?? t('dialog.name.hint') }), draftCheck.kind === 'exists' && !draftCheck.existing.isCurrent && (_jsxs("div", { className: "dsh-wj-exists-row", children: [_jsx("span", { className: "dsh-wj-exists-copy", title: draftCheck.existing.path, children: draftCheck.existing.shortPath }), _jsx(Button, { size: "sm", variant: "outline", className: "dsh-wj-exists-action", disabled: creating, onClick: () => { onSwitchExisting(draftCheck.existing); }, children: t('dialog.switchExisting') })] })), _jsxs("div", { className: "dsh-wj-context", children: [_jsxs("div", { className: "dsh-wj-context-row", children: [_jsx("span", { className: "dsh-wj-context-key", children: t('dialog.cwd') }), _jsx("span", { className: "dsh-wj-context-val", title: roster.mainRoot ?? cwd, children: repoDisplay })] }), status.branch !== undefined && (_jsxs("div", { className: "dsh-wj-context-row", children: [_jsx("span", { className: "dsh-wj-context-key", children: t('dialog.base') }), _jsx("span", { className: "dsh-wj-context-val", children: status.branch })] })), _jsxs("div", { className: "dsh-wj-context-row", children: [_jsx("span", { className: "dsh-wj-context-key", children: t('dialog.destination') }), _jsx("span", { className: "dsh-wj-context-val", title: status.worktreeRoot, children: destinationPreview })] })] })] }) }));
}
/** Localized error text for one failed create/start operation. */
function errorTextOf(error, t) {
    if (error instanceof WorktreeHttpError) {
        const key = error.code === undefined ? undefined : ERROR_KEY[error.code];
        if (key !== undefined)
            return t(key);
        return error.message;
    }
    if (error instanceof Error)
        return error.message;
    return t('error.generic');
}
//# sourceMappingURL=WorktreeButton.js.map