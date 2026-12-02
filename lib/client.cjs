window.__ModuleLoader__.load({
	id: "dsh-worktree-jump",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let _deepseek_ai_dsh_client_store = require("@deepseek-ai/dsh-client-store");
		let react_jsx_runtime = require("react/jsx-runtime");
		let react = require("react");
		let _deepseek_ai_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");
		//#region lib/types/shared.js
		/**
		* Wire contract shared by the host routes and the browser half: route paths,
		* payload types, and the worktree-name grammar. Types and constants only —
		* both halves import this file, so it must carry no runtime dependencies.
		* @module dsh-worktree-jump/shared
		*/
		/** Route prefix owned by this plugin on the composition's web server. */
		const WORKTREE_ROUTE_PREFIX = "/dsh-worktree";
		/** Status read: is the session's workspace directory a git work tree. */
		const WORKTREE_STATUS_ROUTE = `${WORKTREE_ROUTE_PREFIX}/status`;
		/** Mutation: create a worktree and fork the session into it. */
		const WORKTREE_CREATE_ROUTE = `${WORKTREE_ROUTE_PREFIX}/create`;
		/** Mutation: start the conversation from an existing worktree directory. */
		const WORKTREE_START_ROUTE = `${WORKTREE_ROUTE_PREFIX}/start`;
		/**
		* Worktree/branch-name grammar the create route admits: one filesystem and
		* git-safe segment, no separators, no leading dot or dash, 1–64 chars.
		*/
		const WORKTREE_NAME_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;
		//#endregion
		//#region lib/types/client/controller.js
		/**
		* Browser state and HTTP carrier for the worktree button: per-cwd status
		* caching and the create call. Failures surface through the dialog, never as
		* broken chrome; an unreachable host reads as "not a git repo" (no button).
		* @module worktree-jump/client/controller
		*/
		/** Resolve the browser's Host base with the connection carrier's null-origin fallback. */
		function hostBase() {
			const origin = globalThis.location?.origin;
			return origin !== void 0 && origin !== "null" ? origin : "http://dsh.internal";
		}
		/** One failed create: the HTTP status plus the server's structured code. */
		var WorktreeHttpError = class extends Error {
			status;
			code;
			/**
			* @param status - HTTP status of the failed create.
			* @param code - the server's structured error code, when present.
			* @param message - server message, when present.
			*/
			constructor(status, code, message) {
				super(message ?? `HTTP ${String(status)}`);
				this.status = status;
				this.code = code;
				this.name = "WorktreeHttpError";
			}
		};
		/**
		* Browser state and HTTP carrier for the worktree button: the per-cwd status
		* cache (every Session header shares one truth) and the create POST.
		*/
		var WorktreeController = class {
			fetcher;
			/** Published status per workspace directory; keyed by cwd, not session id. */
			status = (0, _deepseek_ai_dsh_client_store.createSnapshotStore)(/* @__PURE__ */ new Map());
			/** In-flight status reads per cwd; concurrent readers share one fetch. */
			loading = /* @__PURE__ */ new Map();
			/**
			* @param fetcher - HTTP carrier for the status read and the create POST.
			*/
			constructor(fetcher = (input, init) => fetch(input, init)) {
				this.fetcher = fetcher;
			}
			/**
			* Ensure a status read is running (or resolved) for one session's cwd.
			* Concurrent calls share the read; a failure publishes no entry, which the
			* button reads as "not a git repository".
			* @param sessionId - the current Session.
			* @param cwd - the session's workspace directory.
			* @returns resolution after the status is published or the read failed.
			*/
			loadStatus(sessionId, cwd) {
				const inflight = this.loading.get(cwd);
				if (inflight !== void 0) return inflight;
				const run = this.runStatus(sessionId, cwd).finally(() => {
					this.loading.delete(cwd);
				});
				this.loading.set(cwd, run);
				return run;
			}
			/**
			* Read the cached status for a workspace directory.
			* @param cwd - the session's workspace directory.
			* @returns the published status, or undefined before the first read lands.
			*/
			statusOf(cwd) {
				return this.status.getSnapshot().get(cwd);
			}
			/**
			* Create the worktree and fork the conversation into it.
			* @param sessionId - the current Session.
			* @param name - worktree/branch name as typed (the host validates).
			* @returns the create value; rejects with {@link WorktreeHttpError} on failure.
			*/
			async create(sessionId, name) {
				const response = await this.fetcher(new URL(WORKTREE_CREATE_ROUTE, hostBase()), {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						sessionId,
						name
					})
				});
				return this.parseCreateResponse(response);
			}
			/**
			* Start the conversation inside an existing worktree directory.
			* @param sessionId - the current Session.
			* @param path - absolute existing worktree directory.
			* @returns the start value; rejects with {@link WorktreeHttpError} on failure.
			*/
			async start(sessionId, path) {
				const response = await this.fetcher(new URL(WORKTREE_START_ROUTE, hostBase()), {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						sessionId,
						path
					})
				});
				return this.parseCreateResponse(response);
			}
			/** Shared create/start answer handling: ok value or structured failure. */
			async parseCreateResponse(response) {
				const payload = await response.json().catch(() => void 0);
				if (!response.ok || payload === void 0 || !("ok" in payload)) {
					const failure = payload;
					throw new WorktreeHttpError(response.status, failure?.code, failure?.message);
				}
				return payload;
			}
			async runStatus(sessionId, cwd) {
				const hadCached = this.status.getSnapshot().has(cwd);
				try {
					const url = new URL(WORKTREE_STATUS_ROUTE, hostBase());
					url.searchParams.set("sessionId", sessionId);
					const response = await this.fetcher(url, { headers: { accept: "application/json" } });
					if (!response.ok) {
						this.publish(cwd, void 0);
						return;
					}
					const payload = await response.json();
					this.publish(cwd, payload);
				} catch {
					if (!hadCached) this.publish(cwd, void 0);
				}
			}
			/** Publish one resolved status into the shared cache. */
			publish(cwd, payload) {
				const next = new Map(this.status.getSnapshot());
				if (payload === void 0) next.delete(cwd);
				else next.set(cwd, payload);
				this.status.set(next);
			}
		};
		//#endregion
		//#region lib/types/client/worktree-view.js
		/**
		* Pure view-model helpers for the native worktree switcher: normalizes paths
		* across POSIX and Windows, joins git worktrees with open DSH sessions and
		* workspaces, partitions them into "recent & open" vs. "other" groups, filters
		* by search query, and validates draft names live in the creation dialog.
		*
		* Kept React- and DOM-free so the Node test suite exercises every rule directly.
		* @module worktree-jump/client/worktree-view
		*/
		/**
		* Normalize a filesystem path for cross-platform equality and prefix matching:
		* forward slashes, no trailing slash (except root), lowercase Windows drive.
		* @param raw - absolute filesystem path.
		* @returns normalized path string.
		*/
		function normalizePath(raw) {
			let out = raw.replaceAll("\\", "/");
			if (/^[A-Z]:\//.test(out)) out = out[0].toLowerCase() + out.slice(1);
			while (out.length > 1 && out.endsWith("/") && !/^[a-z]:\/$/i.test(out)) out = out.slice(0, -1);
			return out;
		}
		/**
		* Last non-empty path segment (folder name) on POSIX or Windows paths.
		* @param raw - path to extract the basename from.
		* @returns final path segment, or `raw` when none exists.
		*/
		function basenameOf(raw) {
			return normalizePath(raw).split("/").filter(Boolean).at(-1) ?? raw;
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
		function shortWorktreePath(worktreePath, mainRoot, isMain) {
			if (isMain) return basenameOf(worktreePath);
			const normPath = normalizePath(worktreePath);
			if (mainRoot !== void 0) {
				const normMain = normalizePath(mainRoot);
				const prefix = normMain.endsWith("/") ? normMain : `${normMain}/`;
				if (normPath.startsWith(prefix)) return normPath.slice(prefix.length);
			}
			const parts = normPath.split("/").filter(Boolean);
			if (parts.length > 2) return `…/${parts.slice(-2).join("/")}`;
			return normPath;
		}
		/** Return true when `candidate` is `root` itself or nested inside `root`. */
		function isSameOrInside(normCandidate, normRoot) {
			if (normCandidate === normRoot) return true;
			const prefix = normRoot.endsWith("/") ? normRoot : `${normRoot}/`;
			return normCandidate.startsWith(prefix);
		}
		/**
		* Find the most specific worktree path owning `candidateCwd` (longest-prefix
		* match so `<repo>/.worktrees/foo` resolves to `foo`, never to `<repo>`).
		*/
		function matchOwningWorktree(candidateCwd, normalizedWorktrees) {
			const normCandidate = normalizePath(candidateCwd);
			let best;
			for (const wt of normalizedWorktrees) {
				if (!isSameOrInside(normCandidate, wt.norm)) continue;
				if (best === void 0 || wt.norm.length > best.norm.length) best = wt;
			}
			return best?.norm;
		}
		/** Parse an ISO timestamp string into epoch milliseconds, or 0 when absent/invalid. */
		function parseIsoMs(iso) {
			if (iso === void 0 || iso === "") return 0;
			const parsed = Date.parse(iso);
			return Number.isFinite(parsed) ? parsed : 0;
		}
		/**
		* Build the enriched, grouped worktree roster from host repository facts plus
		* browser session and workspace state.
		* @param input - host status, current cwd, session summaries, and workspaces.
		* @returns partitioned roster ready for the switcher menu and dialog.
		*/
		function buildWorktreeRoster(input) {
			const { status, cwd, sessions = [], workspaces = [] } = input;
			const rawWorktrees = status.worktrees !== void 0 && status.worktrees.length > 0 ? status.worktrees : status.repoRoot !== void 0 ? [{
				path: status.repoRoot,
				branch: status.branch ?? "(detached)",
				head: ""
			}] : [];
			if (rawWorktrees.length === 0) return {
				all: [],
				recent: [],
				other: [],
				runningOtherCount: 0
			};
			const mainRoot = rawWorktrees[0]?.path;
			const currentNorm = normalizePath(status.repoRoot ?? cwd);
			const normalizedWorktrees = rawWorktrees.map((wt) => ({
				norm: normalizePath(wt.path),
				raw: wt.path
			}));
			const workspaceByNorm = /* @__PURE__ */ new Map();
			for (const ws of workspaces) {
				const normWs = normalizePath(ws.path);
				if (!workspaceByNorm.has(normWs)) workspaceByNorm.set(normWs, ws);
			}
			const sessionsByNorm = /* @__PURE__ */ new Map();
			for (const session of sessions) {
				if (session.origin === "subagent" || session.cwd === void 0 || session.cwd === "") continue;
				const owner = matchOwningWorktree(session.cwd, normalizedWorktrees);
				if (owner === void 0) continue;
				const bucket = sessionsByNorm.get(owner);
				if (bucket === void 0) sessionsByNorm.set(owner, [session]);
				else bucket.push(session);
			}
			const all = rawWorktrees.map((wt, index) => {
				const norm = normalizedWorktrees[index].norm;
				const isMain = index === 0;
				const isCurrent = norm === currentNorm;
				const ws = workspaceByNorm.get(norm);
				const bucket = sessionsByNorm.get(norm) ?? [];
				const running = bucket.some((s) => s.running);
				const nonBlank = bucket.filter((s) => !s.blank).sort((a, b) => b.updatedAt - a.updatedAt);
				const blanks = bucket.filter((s) => s.blank).sort((a, b) => b.updatedAt - a.updatedAt);
				const bestSession = nonBlank[0] ?? blanks[0];
				const latestSession = bestSession === void 0 ? void 0 : {
					id: bestSession.id,
					displayTitle: bestSession.displayTitle ?? bestSession.id,
					running: bestSession.running,
					blank: bestSession.blank,
					updatedAt: bestSession.updatedAt
				};
				const latestSessionMs = nonBlank[0]?.updatedAt ?? blanks[0]?.updatedAt ?? 0;
				const wsMs = parseIsoMs(ws?.updatedAt);
				const lastUsedAt = Math.max(latestSessionMs, wsMs);
				const activeSessionCount = nonBlank.length;
				const isOpenOrRecent = isCurrent || running || activeSessionCount > 0 || ws !== void 0;
				return {
					path: wt.path,
					branch: wt.branch,
					head: wt.head,
					shortPath: shortWorktreePath(wt.path, mainRoot, isMain),
					isMain,
					isCurrent,
					running,
					activeSessionCount,
					...latestSession !== void 0 ? { latestSession } : {},
					...ws !== void 0 ? { workspaceId: ws.workspaceId } : {},
					lastUsedAt,
					isOpenOrRecent
				};
			});
			return {
				all,
				recent: all.filter((item) => item.isOpenOrRecent).sort((a, b) => {
					if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
					if (a.running !== b.running) return a.running ? -1 : 1;
					if (a.lastUsedAt !== b.lastUsedAt) return b.lastUsedAt - a.lastUsedAt;
					if (a.isMain !== b.isMain) return a.isMain ? -1 : 1;
					return a.branch.localeCompare(b.branch);
				}),
				other: all.filter((item) => !item.isOpenOrRecent).sort((a, b) => {
					if (a.isMain !== b.isMain) return a.isMain ? -1 : 1;
					return a.branch.localeCompare(b.branch);
				}),
				current: all.find((item) => item.isCurrent),
				mainRoot,
				runningOtherCount: all.filter((item) => !item.isCurrent && item.running).length
			};
		}
		/**
		* Filter a list of worktree rows against a case-insensitive search query,
		* matching branch name, short path, full path, or latest session title.
		* @param items - worktree rows to filter.
		* @param query - raw user search text.
		* @returns matching rows in their original order.
		*/
		function filterWorktreeItems(items, query) {
			const needle = query.trim().toLowerCase();
			if (needle === "") return items;
			return items.filter((item) => item.branch.toLowerCase().includes(needle) || item.shortPath.toLowerCase().includes(needle) || item.path.toLowerCase().includes(needle) || item.latestSession !== void 0 && !item.latestSession.blank && item.latestSession.displayTitle.toLowerCase().includes(needle));
		}
		/**
		* Compute a compact relative age token (`now`, `Nm`, `Nh`, `Nd`) for display
		* beside a recent worktree row. Returns undefined when `timestampMs <= 0`.
		* @param timestampMs - epoch milliseconds of last activity.
		* @param nowMs - current epoch milliseconds (injectable for deterministic tests).
		* @returns structured relative age, or undefined.
		*/
		function computeRelativeAge(timestampMs, nowMs = Date.now()) {
			if (timestampMs <= 0) return void 0;
			const elapsedSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1e3));
			if (elapsedSec < 60) return { kind: "now" };
			const mins = Math.floor(elapsedSec / 60);
			if (mins < 60) return {
				kind: "m",
				value: mins
			};
			const hours = Math.floor(mins / 60);
			if (hours < 24) return {
				kind: "h",
				value: hours
			};
			return {
				kind: "d",
				value: Math.floor(hours / 24)
			};
		}
		/**
		* Validate a draft worktree name as the user types, checking both the safe
		* segment grammar and immediate collision with any already-known worktree.
		* @param rawName - current text in the naming field.
		* @param existingItems - current repository worktrees.
		* @returns validation state (`empty`, `invalid`, `exists`, or `ok`).
		*/
		function validateDraftWorktreeName(rawName, existingItems) {
			const trimmed = rawName.trim();
			if (trimmed === "") return { kind: "empty" };
			if (!WORKTREE_NAME_PATTERN.test(trimmed)) return { kind: "invalid" };
			const lower = trimmed.toLowerCase();
			const existing = existingItems.find((item) => item.branch.toLowerCase() === lower || basenameOf(item.path).toLowerCase() === lower);
			if (existing !== void 0) return {
				kind: "exists",
				existing
			};
			return {
				kind: "ok",
				name: trimmed
			};
		}
		//#endregion
		//#region lib/types/client/WorktreeButton.js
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
		/** Footer entry id opening the create-worktree dialog. */
		const NEW_WORKTREE_ENTRY = "::new-worktree";
		/** Show the integrated menu filter box once the repo has at least this many worktrees. */
		const SEARCH_THRESHOLD = 4;
		/** Server-code → dictionary-key map for user-facing error text. */
		const ERROR_KEY = {
			"invalid-name": "error.invalid-name",
			"worktree-exists": "error.worktree-exists",
			"branch-exists": "error.branch-exists",
			"not-git-repo": "error.not-git-repo"
		};
		/** Join truthy class names without pulling an external helper. */
		function cx(...names) {
			return names.filter(Boolean).join(" ");
		}
		/** Format a structured relative age using the active locale dictionary. */
		function formatAge(age, t) {
			if (age === void 0) return void 0;
			if (age.kind === "now") return t("age.now");
			if (age.kind === "m") return t("age.m", { n: age.value });
			if (age.kind === "h") return t("age.h", { n: age.value });
			return t("age.d", { n: age.value });
		}
		/** Format the secondary metadata hint on a worktree row (latest session or count). */
		function sessionMetaOf(item, t) {
			if (item.latestSession !== void 0 && !item.latestSession.blank) {
				const title = item.latestSession.displayTitle.trim();
				if (title !== "" && title !== item.latestSession.id) return title;
			}
			if (item.activeSessionCount === 1) return t("sessions.one");
			if (item.activeSessionCount > 1) return t("sessions.many", { n: item.activeSessionCount });
		}
		/** Render one selectable worktree row inside the DSH Menu. */
		function WorktreeMenuRow(props) {
			const { item, busy, nowMs, onSelect, t } = props;
			const ageText = item.isCurrent ? void 0 : formatAge(computeRelativeAge(item.lastUsedAt, nowMs), t);
			const meta = sessionMetaOf(item, t);
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.MenuItemButton, {
				icon: item.running ? (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, {
					state: "ongoing",
					size: 14
				}) : (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconBranchOutlineRegular, { size: 14 }),
				current: item.isCurrent,
				disabled: busy,
				onSelect: () => {
					onSelect(item);
				},
				children: (0, react_jsx_runtime.jsxs)("span", {
					className: "dsh-wj-row",
					title: item.path,
					"data-worktree-path": item.path,
					children: [(0, react_jsx_runtime.jsxs)("span", {
						className: "dsh-wj-row-top",
						children: [
							(0, react_jsx_runtime.jsx)("span", {
								className: "dsh-wj-row-branch",
								children: item.branch
							}),
							item.isMain && (0, react_jsx_runtime.jsx)("span", {
								className: "dsh-wj-tag",
								children: t("tag.main")
							}),
							item.running && (0, react_jsx_runtime.jsx)("span", {
								className: "dsh-wj-tag dsh-wj-tag-accent",
								children: t("tag.running")
							}),
							item.isCurrent && !item.running && (0, react_jsx_runtime.jsx)("span", {
								className: "dsh-wj-tag dsh-wj-tag-accent",
								children: t("tag.current")
							}),
							(0, react_jsx_runtime.jsxs)("span", {
								className: "dsh-wj-row-trail",
								children: [ageText !== void 0 && (0, react_jsx_runtime.jsx)("span", {
									className: "dsh-wj-age",
									children: ageText
								}), item.isCurrent && (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconCheckOutlineRegular, {
									size: 14,
									className: "dsh-wj-check"
								})]
							})
						]
					}), (0, react_jsx_runtime.jsxs)("span", {
						className: "dsh-wj-row-sub",
						children: [(0, react_jsx_runtime.jsx)("span", {
							className: "dsh-wj-row-path",
							children: item.shortPath
						}), meta !== void 0 && (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [(0, react_jsx_runtime.jsx)("span", {
							className: "dsh-wj-row-sep",
							"aria-hidden": "true",
							children: "·"
						}), (0, react_jsx_runtime.jsx)("span", {
							className: "dsh-wj-row-meta",
							children: meta
						})] })]
					})]
				})
			});
		}
		/** Shared switcher mounted in either the Hero row or the active Session header. */
		function WorktreeSwitcher(props) {
			const { placement, sessionId, useSession, useSessions, useWorktreeStatus, useWorktreeWorkspaces, t, loadStatus, create, start, openWorkspace, startInWorkspace, openSession } = props;
			const blank = useSession((state) => state.blank);
			const sessionsState = useSessions((state) => state);
			const statusMap = useWorktreeStatus((map) => map);
			const workspaces = useWorktreeWorkspaces((list) => list);
			const [menuOpen, setMenuOpen] = (0, react.useState)(false);
			const [query, setQuery] = (0, react.useState)("");
			const [dialogOpen, setDialogOpen] = (0, react.useState)(false);
			const [switching, setSwitching] = (0, react.useState)(false);
			const [switchError, setSwitchError] = (0, react.useState)(void 0);
			const cwd = sessionsState.byId[sessionId]?.cwd;
			(0, react.useEffect)(() => {
				if (cwd === void 0 || cwd === "") return;
				loadStatus(sessionId, cwd);
			}, [
				sessionId,
				cwd,
				loadStatus
			]);
			const status = cwd === void 0 ? void 0 : statusMap.get(cwd);
			const sessionSummaries = (0, react.useMemo)(() => {
				const rows = [];
				for (const id of sessionsState.ids) {
					const summary = sessionsState.byId[id];
					if (summary === void 0) continue;
					rows.push({
						id: String(summary.id),
						cwd: summary.cwd,
						displayTitle: summary.displayTitle,
						origin: summary.origin,
						running: summary.running,
						blank: summary.blank,
						updatedAt: summary.updatedAt
					});
				}
				return rows;
			}, [sessionsState.ids, sessionsState.byId]);
			const roster = (0, react.useMemo)(() => {
				if (status === void 0 || !status.isGitRepo || cwd === void 0 || cwd === "") return {
					all: [],
					recent: [],
					other: [],
					runningOtherCount: 0
				};
				return buildWorktreeRoster({
					status,
					cwd,
					sessions: sessionSummaries,
					workspaces
				});
			}, [
				status,
				cwd,
				sessionSummaries,
				workspaces
			]);
			if (!((placement === "hero" ? blank : !blank) && cwd !== void 0 && cwd !== "" && status !== void 0 && status.isGitRepo)) return null;
			const closeMenu = () => {
				setMenuOpen(false);
				setQuery("");
			};
			const toggleMenu = () => {
				if (switching) return;
				if (menuOpen) {
					closeMenu();
					return;
				}
				loadStatus(sessionId, cwd);
				setMenuOpen(true);
			};
			const adoptOutcome = (value) => {
				if (value.sessionId !== void 0) {
					openSession(value.sessionId);
					return;
				}
				if (value.workspaceId !== void 0) startInWorkspace(value.workspaceId).catch((cause) => {
					setSwitchError(errorTextOf(cause, t));
				});
			};
			const switchTo = (item) => {
				closeMenu();
				if (item.isCurrent || switching) return;
				setSwitching(true);
				setSwitchError(void 0);
				const run = async () => {
					if (blank && item.workspaceId !== void 0) {
						if (await openWorkspace(item.workspaceId)) return;
					}
					adoptOutcome(await start(sessionId, item.path));
				};
				run().catch((cause) => {
					setSwitchError(errorTextOf(cause, t));
				}).finally(() => {
					setSwitching(false);
				});
			};
			const showSearch = roster.all.length >= SEARCH_THRESHOLD;
			const filteredRecent = filterWorktreeItems(roster.recent, query);
			const filteredOther = filterWorktreeItems(roster.other, query);
			const hasAnyFiltered = filteredRecent.length > 0 || filteredOther.length > 0;
			const hasBothGroups = filteredRecent.length > 0 && filteredOther.length > 0;
			const onlyCurrent = roster.all.length <= 1 && query.trim() === "";
			const nowMs = Date.now();
			const activeBranch = roster.current?.branch ?? status.branch ?? t("button.label");
			const totalCount = roster.all.length;
			const showCountBadge = totalCount > 1;
			const tooltipText = t("button.tooltip", { branch: activeBranch });
			const footerEntries = [{
				id: NEW_WORKTREE_ENTRY,
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconPlusOutlineRegular, { size: 14 }),
				disabled: switching,
				label: (0, react_jsx_runtime.jsx)("span", {
					className: "dsh-wj-footer-row",
					"data-worktree-new-entry": "",
					children: (0, react_jsx_runtime.jsx)("span", { children: t("menu.new") })
				})
			}];
			return (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
				(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Menu, {
					open: menuOpen,
					side: "bottom",
					align: "end",
					portal: true,
					dense: true,
					className: "dsh-wj-anchor",
					listClassName: "dsh-wj-menu",
					onClose: closeMenu,
					search: showSearch ? {
						label: t("menu.search"),
						value: query,
						onChange: setQuery,
						skipAutoFocusOnTouch: true
					} : void 0,
					footer: footerEntries,
					onSelect: (id) => {
						if (id === NEW_WORKTREE_ENTRY) {
							closeMenu();
							setDialogOpen(true);
						}
					},
					anchor: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tooltip, {
						label: tooltipText,
						side: "bottom",
						portal: true,
						delayMs: 500,
						children: (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: cx("dsh-wj-trigger", placement === "header" && "dsh-wj-trigger-header"),
							"aria-haspopup": "menu",
							"aria-expanded": menuOpen,
							"aria-label": t("button.aria", { branch: activeBranch }),
							"data-worktree-switcher": placement,
							disabled: switching,
							onClick: toggleMenu,
							children: [
								(0, react_jsx_runtime.jsx)("span", {
									className: "dsh-wj-trigger-icon",
									"aria-hidden": "true",
									children: switching ? (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, {
										state: "ongoing",
										size: placement === "header" ? 12 : 14
									}) : (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconBranchOutlineRegular, { size: placement === "header" ? 13 : 14 })
								}),
								(0, react_jsx_runtime.jsx)("span", {
									className: "dsh-wj-trigger-label",
									children: switching ? t("dialog.switching") : activeBranch
								}),
								showCountBadge && !switching && (0, react_jsx_runtime.jsx)("span", {
									className: cx("dsh-wj-count", roster.runningOtherCount > 0 && "dsh-wj-count-running"),
									"aria-hidden": "true",
									children: totalCount
								}),
								(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronDownOutlineRegular, {
									size: placement === "header" ? 11 : 12,
									className: cx("dsh-wj-chevron", menuOpen && "dsh-wj-chevron-open"),
									"aria-hidden": "true"
								})
							]
						})
					}),
					children: (0, react_jsx_runtime.jsxs)("div", {
						className: "dsh-wj-menu-root",
						"data-worktree-menu": "",
						children: [!blank && (0, react_jsx_runtime.jsx)("div", {
							className: "dsh-wj-menu-note",
							role: "presentation",
							children: t("menu.note.active")
						}), (0, react_jsx_runtime.jsxs)("div", {
							className: "dsh-wj-menu-rows",
							children: [
								!hasAnyFiltered && (0, react_jsx_runtime.jsx)("div", {
									className: "dsh-wj-empty",
									role: "status",
									children: t("menu.empty")
								}),
								filteredRecent.length > 0 && (0, react_jsx_runtime.jsxs)("div", {
									className: "dsh-wj-group",
									role: "group",
									"aria-label": t("menu.group.recent"),
									children: [(0, react_jsx_runtime.jsxs)("div", {
										className: "dsh-wj-group-label",
										role: "presentation",
										children: [(0, react_jsx_runtime.jsx)("span", { children: t("menu.group.recent") }), hasBothGroups && (0, react_jsx_runtime.jsx)("span", {
											className: "dsh-wj-group-count",
											children: filteredRecent.length
										})]
									}), filteredRecent.map((item) => (0, react_jsx_runtime.jsx)(WorktreeMenuRow, {
										item,
										busy: switching,
										nowMs,
										onSelect: switchTo,
										t
									}, item.path))]
								}),
								filteredOther.length > 0 && (0, react_jsx_runtime.jsxs)("div", {
									className: "dsh-wj-group",
									role: "group",
									"aria-label": t("menu.group.other"),
									children: [(0, react_jsx_runtime.jsxs)("div", {
										className: "dsh-wj-group-label",
										role: "presentation",
										children: [(0, react_jsx_runtime.jsx)("span", { children: t("menu.group.other") }), hasBothGroups && (0, react_jsx_runtime.jsx)("span", {
											className: "dsh-wj-group-count",
											children: filteredOther.length
										})]
									}), filteredOther.map((item) => (0, react_jsx_runtime.jsx)(WorktreeMenuRow, {
										item,
										busy: switching,
										nowMs,
										onSelect: switchTo,
										t
									}, item.path))]
								}),
								onlyCurrent && (0, react_jsx_runtime.jsx)("div", {
									className: "dsh-wj-empty",
									role: "presentation",
									children: t("menu.onlyCurrent")
								})
							]
						})]
					})
				}),
				(0, react_jsx_runtime.jsx)(WorktreeDialog, {
					open: dialogOpen,
					onClose: () => {
						setDialogOpen(false);
					},
					sessionId,
					cwd,
					blank,
					status,
					roster,
					create,
					onSwitchExisting: (item) => {
						setDialogOpen(false);
						switchTo(item);
					},
					onOutcome: adoptOutcome,
					t
				}),
				(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Modal, {
					open: switchError !== void 0,
					onClose: () => {
						setSwitchError(void 0);
					},
					tone: "warning",
					title: t("error.switchTitle"),
					closeLabel: t("dialog.close"),
					footer: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
						variant: "primary",
						className: "dsh-wj-modal-action",
						onClick: () => {
							setSwitchError(void 0);
						},
						children: t("dialog.close")
					}),
					children: (0, react_jsx_runtime.jsx)("p", {
						className: "dsh-wj-error-body",
						role: "alert",
						children: switchError
					})
				})
			] });
		}
		/** Hero-row worktree switcher (`conversation.hero.options`). */
		function WorktreeHeroAction(props) {
			return (0, react_jsx_runtime.jsx)(WorktreeSwitcher, {
				...props,
				placement: "hero"
			});
		}
		/** Active-conversation header worktree switcher (`conversation.session.header.utilities`). */
		function WorktreeHeaderAction(props) {
			return (0, react_jsx_runtime.jsx)(WorktreeSwitcher, {
				...props,
				placement: "header"
			});
		}
		/** Backward-compatible export name for the primary Hero switcher. */
		const WorktreeAction = WorktreeHeroAction;
		/**
		* Focused worktree-creation dialog aligned with DSH's `WorktreeNameDialog`:
		* native `<Input data-modal-autofocus>`, live grammar and collision feedback,
		* destination preview, and a one-click jump if the name matches an existing
		* worktree.
		* @param props - dialog open state, repository facts, roster, and handlers.
		* @returns the modal, or null when closed.
		*/
		function WorktreeDialog(props) {
			const { open, onClose, sessionId, cwd, blank, status, roster, create, onSwitchExisting, onOutcome, t } = props;
			const [name, setName] = (0, react.useState)("");
			const [creating, setCreating] = (0, react.useState)(false);
			const [serverError, setServerError] = (0, react.useState)(void 0);
			const fieldId = (0, react.useId)();
			const messageId = (0, react.useId)();
			(0, react.useEffect)(() => {
				if (!open) {
					setName("");
					setServerError(void 0);
					setCreating(false);
				}
			}, [open]);
			const draftCheck = (0, react.useMemo)(() => validateDraftWorktreeName(name, roster.all), [name, roster.all]);
			const activeError = (draftCheck.kind === "invalid" ? t("error.invalid-name") : draftCheck.kind === "exists" ? t("error.worktree-exists") : void 0) ?? serverError;
			const canSubmit = !creating && draftCheck.kind === "ok";
			const submit = () => {
				if (!canSubmit || draftCheck.kind !== "ok") return;
				setCreating(true);
				setServerError(void 0);
				create(sessionId, draftCheck.name).then((outcome) => {
					setCreating(false);
					onClose();
					onOutcome(outcome);
				}).catch((cause) => {
					setCreating(false);
					setServerError(errorTextOf(cause, t));
				});
			};
			const repoDisplay = basenameOf(roster.mainRoot ?? status.repoRoot ?? cwd);
			const destinationPreview = `${status.worktreeRoot !== void 0 ? shortWorktreePath(status.worktreeRoot, roster.mainRoot, false) : ".worktrees"}/${name.trim() !== "" ? name.trim() : t("dialog.name.placeholder")}`;
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Modal, {
				open,
				onClose: () => {
					if (!creating) onClose();
				},
				title: t("dialog.title"),
				description: t(blank ? "dialog.description" : "dialog.description.active"),
				closeLabel: t("dialog.close"),
				footer: (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
					variant: "outline",
					className: "dsh-wj-modal-action",
					disabled: creating,
					onClick: onClose,
					children: t("dialog.cancel")
				}), (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
					variant: "primary",
					className: "dsh-wj-modal-action",
					disabled: !canSubmit,
					onClick: submit,
					children: creating ? t("dialog.creating") : t("dialog.submit")
				})] }),
				children: (0, react_jsx_runtime.jsxs)("div", {
					className: "dsh-wj-form",
					"data-worktree-create-dialog": "",
					children: [
						(0, react_jsx_runtime.jsx)("label", {
							htmlFor: fieldId,
							className: "dsh-wj-label",
							children: t("dialog.name.label")
						}),
						(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Input, {
							id: fieldId,
							"data-modal-autofocus": true,
							className: cx("dsh-wj-field", activeError !== void 0 && "dsh-wj-field-invalid"),
							placeholder: t("dialog.name.placeholder"),
							value: name,
							disabled: creating,
							spellCheck: false,
							autoCapitalize: "off",
							autoComplete: "off",
							"aria-invalid": activeError !== void 0,
							"aria-describedby": messageId,
							onChange: (event) => {
								setName(event.target.value);
								if (serverError !== void 0) setServerError(void 0);
							},
							onKeyDown: (event) => {
								if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
								event.preventDefault();
								submit();
							}
						}),
						(0, react_jsx_runtime.jsx)("p", {
							id: messageId,
							className: cx("dsh-wj-message", activeError !== void 0 && "dsh-wj-message-error"),
							role: activeError === void 0 ? void 0 : "alert",
							children: activeError ?? t("dialog.name.hint")
						}),
						draftCheck.kind === "exists" && !draftCheck.existing.isCurrent && (0, react_jsx_runtime.jsxs)("div", {
							className: "dsh-wj-exists-row",
							children: [(0, react_jsx_runtime.jsx)("span", {
								className: "dsh-wj-exists-copy",
								title: draftCheck.existing.path,
								children: draftCheck.existing.shortPath
							}), (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
								size: "sm",
								variant: "outline",
								className: "dsh-wj-exists-action",
								disabled: creating,
								onClick: () => {
									onSwitchExisting(draftCheck.existing);
								},
								children: t("dialog.switchExisting")
							})]
						}),
						(0, react_jsx_runtime.jsxs)("div", {
							className: "dsh-wj-context",
							children: [
								(0, react_jsx_runtime.jsxs)("div", {
									className: "dsh-wj-context-row",
									children: [(0, react_jsx_runtime.jsx)("span", {
										className: "dsh-wj-context-key",
										children: t("dialog.cwd")
									}), (0, react_jsx_runtime.jsx)("span", {
										className: "dsh-wj-context-val",
										title: roster.mainRoot ?? cwd,
										children: repoDisplay
									})]
								}),
								status.branch !== void 0 && (0, react_jsx_runtime.jsxs)("div", {
									className: "dsh-wj-context-row",
									children: [(0, react_jsx_runtime.jsx)("span", {
										className: "dsh-wj-context-key",
										children: t("dialog.base")
									}), (0, react_jsx_runtime.jsx)("span", {
										className: "dsh-wj-context-val",
										children: status.branch
									})]
								}),
								(0, react_jsx_runtime.jsxs)("div", {
									className: "dsh-wj-context-row",
									children: [(0, react_jsx_runtime.jsx)("span", {
										className: "dsh-wj-context-key",
										children: t("dialog.destination")
									}), (0, react_jsx_runtime.jsx)("span", {
										className: "dsh-wj-context-val",
										title: status.worktreeRoot,
										children: destinationPreview
									})]
								})
							]
						})
					]
				})
			});
		}
		/** Localized error text for one failed create/start operation. */
		function errorTextOf(error, t) {
			if (error instanceof WorktreeHttpError) {
				const key = error.code === void 0 ? void 0 : ERROR_KEY[error.code];
				if (key !== void 0) return t(key);
				return error.message;
			}
			if (error instanceof Error) return error.message;
			return t("error.generic");
		}
		//#endregion
		//#region lib/types/client/locales.js
		/**
		* `worktree-jump` namespace dictionaries. `en` is the required fallback; `pt`
		* and `zh` match its key set identically.
		* @module worktree-jump/client/locales
		*/
		/** Dictionary namespace owned by this plugin. */
		const NS = "worktree-jump";
		/** English dictionary (fallback of every chain). */
		const en = {
			"button.label": "Worktrees",
			"button.tooltip": "Switch worktree or create a new one ({branch})",
			"button.aria": "Worktrees ({branch})",
			"menu.search": "Filter worktrees…",
			"menu.empty": "No matching worktrees",
			"menu.onlyCurrent": "No other worktrees in this repository yet.",
			"menu.group.recent": "Recent & open",
			"menu.group.other": "Other worktrees",
			"menu.note.active": "Continue this conversation in another worktree",
			"menu.new": "New worktree…",
			"tag.main": "Main",
			"tag.current": "Current",
			"tag.running": "Running",
			"age.now": "now",
			"age.m": "{n}m",
			"age.h": "{n}h",
			"age.d": "{n}d",
			"sessions.one": "1 session",
			"sessions.many": "{n} sessions",
			"dialog.title": "New worktree",
			"dialog.description": "Creates a git worktree and branch from HEAD, then starts inside it.",
			"dialog.description.active": "Creates a git worktree and branch from HEAD, then continues this conversation inside it.",
			"dialog.name.label": "Worktree name",
			"dialog.name.placeholder": "my-feature",
			"dialog.name.hint": "Letters, digits, dots, underscores, hyphens (1–64).",
			"dialog.base": "Base branch",
			"dialog.destination": "Destination",
			"dialog.cwd": "Repository",
			"dialog.switchExisting": "Switch here",
			"dialog.submit": "Create and start",
			"dialog.creating": "Creating…",
			"dialog.switching": "Switching…",
			"dialog.cancel": "Cancel",
			"dialog.close": "Close",
			"error.switchTitle": "Could not switch worktree",
			"error.invalid-name": "Use 1–64 letters, digits, dots, underscores or hyphens (start with a letter or digit).",
			"error.worktree-exists": "A worktree with that name already exists.",
			"error.branch-exists": "A branch with that name already exists.",
			"error.not-git-repo": "The selected folder is not inside a git repository.",
			"error.fork-unavailable": "Could not start the conversation in the worktree.",
			"error.generic": "The worktree operation failed."
		};
		/** Portuguese dictionary, key-identical to the English source. */
		const pt = {
			"button.label": "Worktrees",
			"button.tooltip": "Trocar de worktree ou criar uma nova ({branch})",
			"button.aria": "Worktrees ({branch})",
			"menu.search": "Filtrar worktrees…",
			"menu.empty": "Nenhuma worktree encontrada",
			"menu.onlyCurrent": "Ainda não há outras worktrees neste repositório.",
			"menu.group.recent": "Recentes e abertas",
			"menu.group.other": "Outras worktrees",
			"menu.note.active": "Continuar esta conversa em outra worktree",
			"menu.new": "Nova worktree…",
			"tag.main": "Principal",
			"tag.current": "Atual",
			"tag.running": "Ativa",
			"age.now": "agora",
			"age.m": "{n}m",
			"age.h": "{n}h",
			"age.d": "{n}d",
			"sessions.one": "1 sessão",
			"sessions.many": "{n} sessões",
			"dialog.title": "Nova worktree",
			"dialog.description": "Cria uma git worktree e um branch a partir do HEAD e começa dentro dela.",
			"dialog.description.active": "Cria uma git worktree e um branch a partir do HEAD e continua esta conversa dentro dela.",
			"dialog.name.label": "Nome da worktree",
			"dialog.name.placeholder": "minha-feature",
			"dialog.name.hint": "Letras, números, pontos, underscores ou hífens (1–64).",
			"dialog.base": "Branch base",
			"dialog.destination": "Destino",
			"dialog.cwd": "Repositório",
			"dialog.switchExisting": "Trocar",
			"dialog.submit": "Criar e começar",
			"dialog.creating": "Criando…",
			"dialog.switching": "Trocando…",
			"dialog.cancel": "Cancelar",
			"dialog.close": "Fechar",
			"error.switchTitle": "Não foi possível trocar de worktree",
			"error.invalid-name": "Use 1–64 letras, números, pontos, underscores ou hífens (comece com letra ou número).",
			"error.worktree-exists": "Já existe uma worktree com esse nome.",
			"error.branch-exists": "Já existe um branch com esse nome.",
			"error.not-git-repo": "A pasta escolhida não está dentro de um repositório git.",
			"error.fork-unavailable": "Não foi possível começar a conversa na worktree.",
			"error.generic": "Não foi possível concluir a operação de worktree."
		};
		/** Simplified Chinese dictionary, key-identical to the English source. */
		const zh = {
			"button.label": "工作树",
			"button.tooltip": "切换工作树或新建工作树（{branch}）",
			"button.aria": "工作树（{branch}）",
			"menu.search": "筛选工作树…",
			"menu.empty": "没有匹配的工作树",
			"menu.onlyCurrent": "当前仓库暂无其他工作树。",
			"menu.group.recent": "最近与打开",
			"menu.group.other": "其他工作树",
			"menu.note.active": "在另一个工作树中继续此对话",
			"menu.new": "新建工作树…",
			"tag.main": "主仓库",
			"tag.current": "当前",
			"tag.running": "运行中",
			"age.now": "刚刚",
			"age.m": "{n}分钟",
			"age.h": "{n}小时",
			"age.d": "{n}天",
			"sessions.one": "1 个会话",
			"sessions.many": "{n} 个会话",
			"dialog.title": "新建工作树",
			"dialog.description": "从 HEAD 创建 git 工作树和同名分支，并在其中开始对话。",
			"dialog.description.active": "从 HEAD 创建 git 工作树和同名分支，并在其中继续此对话。",
			"dialog.name.label": "工作树名称",
			"dialog.name.placeholder": "my-feature",
			"dialog.name.hint": "字母、数字、点、下划线或连字符（1–64 个字符）。",
			"dialog.base": "基础分支",
			"dialog.destination": "目标路径",
			"dialog.cwd": "仓库",
			"dialog.switchExisting": "切换至此",
			"dialog.submit": "创建并开始",
			"dialog.creating": "创建中…",
			"dialog.switching": "切换中…",
			"dialog.cancel": "取消",
			"dialog.close": "关闭",
			"error.switchTitle": "无法切换工作树",
			"error.invalid-name": "请使用 1–64 个字母、数字、点、下划线或连字符（必须以字母或数字开头）。",
			"error.worktree-exists": "已存在同名工作树。",
			"error.branch-exists": "已存在同名分支。",
			"error.not-git-repo": "所选文件夹不在 git 仓库内。",
			"error.fork-unavailable": "无法在工作树中开始对话。",
			"error.generic": "工作树操作失败。"
		};
		//#endregion
		//#region lib/types/client/styles.js
		/**
		* Scoped stylesheet for dsh-worktree-jump, mounted once while the browser
		* plugin is active and removed on disposal. Every color, radius, border, focus
		* ring, and font token comes straight from the DeepSeek Harness design system
		* (`--dsw-*` / `--ds-*`), mirroring `HeroShell`, `AgentPresetSeat`,
		* `WorktreeToggle`, `OpenTargetButton`, and `WorktreeNameDialog`.
		* @module worktree-jump/client/styles
		*/
		const STYLE_ATTR = "data-dsh-worktree-jump-styles";
		const CSS_TEXT = `
.dsh-wj-anchor {
  display: inline-flex;
  flex: none;
  min-width: 0;
  max-width: 100%;
  align-items: center;
}

/* Hero trigger: matches WorkspaceChip / AgentPresetSeat / WorktreeToggle (28px, radius-sm). */
.dsh-wj-trigger {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 240px;
  height: 28px;
  padding: 0 8px;
  border: none;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 13px;
  line-height: 20px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
}

.dsh-wj-trigger[aria-expanded='true'] {
  background: var(--dsw-alias-interactive-bg-hover);
}

@media (hover: hover) {
  .dsh-wj-trigger:not(:disabled):hover {
    background: var(--dsw-alias-interactive-bg-hover);
  }
}

.dsh-wj-trigger:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}

.dsh-wj-trigger:disabled {
  cursor: progress;
  opacity: 0.72;
}

/* Header trigger (active conversations): compact 24px framed utility matching OpenTargetButton. */
.dsh-wj-trigger-header {
  height: 24px;
  max-width: 200px;
  padding: 0 6px;
  gap: 4px;
  border: 0.5px solid var(--dsw-alias-border-l4);
  font-size: 12px;
  line-height: 18px;
}

.dsh-wj-trigger-icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  color: var(--dsw-alias-label-secondary);
}

.dsh-wj-trigger-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsh-wj-count {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: var(--dsw-radius-xs);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.dsh-wj-count-running {
  background: var(--dsw-alias-state-business-tertiary, var(--dsw-alias-interactive-bg-hover));
  color: var(--dsw-alias-state-business-primary);
}

.dsh-wj-chevron {
  flex: none;
  color: var(--dsw-alias-label-caption);
  transition: transform 120ms ease;
}

.dsh-wj-chevron-open {
  transform: rotate(180deg);
}

@media (prefers-reduced-motion: reduce) {
  .dsh-wj-chevron {
    transition: none;
  }
}

/* Switcher popover menu card (portaled to document.body). */
.dsh-wj-menu {
  width: min(352px, calc(100vw - 24px));
}

.dsh-wj-menu-root {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
}

.dsh-wj-menu-note {
  padding: 4px 8px 6px;
  margin-bottom: 2px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 15px;
  white-space: normal;
}

.dsh-wj-menu-rows {
  max-height: 312px;
  overflow-y: auto;
  padding: 0 0 2px;
}

.dsh-wj-group + .dsh-wj-group {
  margin-top: 4px;
  padding-top: 4px;
  border-top: 0.5px solid var(--dsw-alias-border-l2);
}

.dsh-wj-group-label {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 8px 3px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 15px;
  font-weight: 500;
}

.dsh-wj-group-count {
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-caption);
}

/* Two-line scannable worktree row inside MenuItemButton. */
.dsh-wj-row {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  width: 100%;
  padding: 1px 0;
}

.dsh-wj-row-top {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  width: 100%;
}

.dsh-wj-row-branch {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--ds-font-family-code);
  font-size: 12.5px;
  line-height: 18px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}

.dsh-wj-tag {
  flex: none;
  padding: 0 5px;
  border-radius: var(--dsw-radius-xs);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 16px;
  font-weight: 500;
}

.dsh-wj-tag-accent {
  background: var(--dsw-alias-state-business-tertiary, var(--dsw-alias-interactive-bg-hover));
  color: var(--dsw-alias-state-business-primary);
}

.dsh-wj-row-trail {
  flex: none;
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.dsh-wj-age {
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-tertiary);
  font-variant-numeric: tabular-nums;
}

.dsh-wj-check {
  flex: none;
  color: var(--dsw-alias-state-business-primary);
}

.dsh-wj-row-sub {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  font-size: 11px;
  line-height: 15px;
  color: var(--dsw-alias-label-tertiary);
}

.dsh-wj-row-path {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--ds-font-family-code);
}

.dsh-wj-row-sep {
  flex: none;
  color: var(--dsw-alias-label-caption);
}

.dsh-wj-row-meta {
  flex: 0 2 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsh-wj-empty {
  padding: 10px 8px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
  white-space: normal;
}

.dsh-wj-footer-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
}

.dsh-wj-footer-hint {
  margin-left: auto;
  font-family: var(--ds-font-family-code);
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Create-worktree modal form: mirrors DSH WorktreeNameDialog. */
.dsh-wj-form {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.dsh-wj-label {
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 20px;
  font-weight: 500;
}

.dsh-wj-field {
  box-sizing: border-box;
  width: 100%;
}

.dsh-wj-field input {
  font-family: var(--ds-font-family-code);
  font-size: 13px;
}

.dsh-wj-field-invalid {
  border-color: var(--dsw-alias-state-error-primary) !important;
}

.dsh-wj-message {
  min-height: 18px;
  margin: 0;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
  overflow-wrap: anywhere;
}

.dsh-wj-message-error {
  color: var(--dsw-alias-state-error-primary);
}

.dsh-wj-exists-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  margin-top: 2px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
}

.dsh-wj-exists-copy {
  min-width: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  font-family: var(--ds-font-family-code);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsh-wj-exists-action {
  flex: none;
  white-space: nowrap;
}

.dsh-wj-context {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 6px;
  padding: 8px 10px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
  min-width: 0;
}

.dsh-wj-context-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
  font-size: 12px;
  line-height: 18px;
}

.dsh-wj-context-key {
  flex: none;
  color: var(--dsw-alias-label-tertiary);
}

.dsh-wj-context-val {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--ds-font-family-code);
  font-size: 12px;
  color: var(--dsw-alias-label-primary);
}

.dsh-wj-modal-action {
  min-width: 72px;
}

.dsh-wj-error-body {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}

@media (max-width: 600px) {
  .dsh-wj-trigger {
    max-width: 150px;
  }
  .dsh-wj-trigger-header {
    max-width: 120px;
  }
}

@media (pointer: coarse) {
  .dsh-wj-field input {
    font-size: 16px;
  }
}
`;
		/**
		* Mount the plugin's stylesheet once into `document.head` and return a
		* disposer that removes it when the plugin unloads or reloads.
		* @returns disposer removing the injected `<style>` element.
		*/
		function mountWorktreeStyles() {
			if (typeof document === "undefined" || document.head === null) return () => {};
			let element = document.head.querySelector(`style[${STYLE_ATTR}]`);
			if (element === null) {
				element = document.createElement("style");
				element.setAttribute(STYLE_ATTR, "");
				document.head.appendChild(element);
			}
			element.textContent = CSS_TEXT;
			return () => {
				element.remove();
			};
		}
		//#endregion
		//#region lib/types/client/index.js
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
		/** Required services: session store, slot registry, and locale service. */
		const inject = [
			"sessions",
			"slots",
			"locale"
		];
		/**
		* Client plugin body: mount scoped DSH-token styles, mirror open workspaces
		* when available, contribute dictionaries, and register the switcher into the
		* official Hero options and active Session header utility slots.
		* @param ctx - client root context.
		*/
		function apply(ctx) {
			const controller = new WorktreeController();
			const workspacesStore = (0, _deepseek_ai_dsh_client_store.createSnapshotStore)([]);
			ctx.inject(["workspaces"], (wsCtx) => {
				const svc = wsCtx.get("workspaces");
				if (svc === void 0) return;
				const sync = () => {
					const items = svc.list.getSnapshot().items;
					workspacesStore.set(items.map((item) => ({
						workspaceId: String(item.workspaceId),
						path: item.path,
						title: item.title,
						updatedAt: item.updatedAt
					})));
				};
				wsCtx.effect(() => {
					const stop = svc.list.subscribe(sync);
					sync();
					return () => {
						stop();
						workspacesStore.set([]);
					};
				}, "worktree-jump: workspaces observer");
			});
			ctx.effect(() => mountWorktreeStyles(), "worktree-jump: styles");
			ctx.effect(() => ctx.locale.register(NS, "en", en), "worktree-jump: dictionary (en)");
			ctx.effect(() => ctx.locale.register(NS, "pt", pt), "worktree-jump: dictionary (pt)");
			ctx.effect(() => ctx.locale.register(NS, "zh", zh), "worktree-jump: dictionary (zh)");
			const buildInjected = () => ({
				hooks: {
					worktreeStatus: controller.status,
					worktreeWorkspaces: workspacesStore
				},
				loadStatus: (sessionId, cwd) => {
					controller.loadStatus(sessionId, cwd);
				},
				create: (sessionId, name) => controller.create(sessionId, name),
				start: (sessionId, path) => controller.start(sessionId, path),
				openWorkspace: async (workspaceId) => {
					const uiWorkspace = ctx.get("uiWorkspace");
					if (uiWorkspace?.openWorkspace === void 0) return false;
					await uiWorkspace.openWorkspace(workspaceId);
					return true;
				},
				startInWorkspace: async (workspaceId) => {
					const uiWorkspace = ctx.get("uiWorkspace");
					if (uiWorkspace?.startSession !== void 0) {
						uiWorkspace.startSession(workspaceId);
						return;
					}
					const sessions = ctx.get("sessions");
					if (sessions === void 0) throw new Error("sessions controller unavailable");
					const result = await sessions.create({ workspaceId });
					if (!result.ok || result.value === void 0) throw new Error(result.error?.message ?? "the new session was rejected");
					const uiOpen = ctx.get("uiWorkspace");
					if (uiOpen?.openSession !== void 0) uiOpen.openSession(result.value.sessionId);
					else sessions.open?.(result.value.sessionId);
				},
				openSession: (childId) => {
					const uiWorkspace = ctx.get("uiWorkspace");
					if (uiWorkspace?.openSession !== void 0) {
						uiWorkspace.openSession(childId);
						return;
					}
					ctx.get("sessions")?.open(childId);
				}
			});
			ctx.slots.inject("conversation.hero.options", () => ctx.slots.register({
				name: "conversation.hero.options",
				id: "worktree-jump",
				order: 5,
				locale: NS,
				inject: buildInjected
			}, WorktreeHeroAction));
			ctx.slots.inject("conversation.session.header.utilities", () => ctx.slots.register({
				name: "conversation.session.header.utilities",
				id: "worktree-jump",
				order: 15,
				locale: NS,
				inject: buildInjected
			}, WorktreeHeaderAction));
		}
		//#endregion
		exports.WorktreeAction = WorktreeAction;
		exports.WorktreeHeaderAction = WorktreeHeaderAction;
		exports.WorktreeHeroAction = WorktreeHeroAction;
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

//# sourceMappingURL=client.cjs.map