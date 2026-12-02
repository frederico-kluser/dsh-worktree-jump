# dsh-worktree-jump

[![CI](https://github.com/frederico-kluser/dsh-worktree-jump/actions/workflows/ci.yml/badge.svg)](https://github.com/frederico-kluser/dsh-worktree-jump/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Conventional Commits](https://img.shields.io/badge/Conventional%20Commits-1.0.0-yellow.svg)](https://conventionalcommits.org)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/frederico-kluser/dsh-worktree-jump/badge)](https://securityscorecards.dev/viewer/?uri=github.com/frederico-kluser/dsh-worktree-jump)

A DeepSeek Harness (DSH) plugin: **a native worktree switcher in the New-Session hero row and active conversation header to jump between recent/open git worktrees or create a new one and continue inside it.**

In a new conversation (once a git folder is picked), a compact DSH-native chip appears in the official **`conversation.hero.options`** slot on the right of the hero row — showing the active branch, a subtle worktree count badge when multiple worktrees exist, and a dropdown chevron: **🌿 main `3` ⌄**. Once a conversation is active, the same switcher moves to a compact framed utility in **`conversation.session.header.utilities`** so you can switch or fork into another worktree at any time.

```
┌──────────────────────────────────────────────────────────────┐
│  hero headline (fish …)                                       │
│  [📁 folder selector ⌄]  [mode selector ⌄]    [🌿 main  3 ⌄] │ ← official conversation.hero.options slot
│  ┌─ composer card ──────────────────────────────────────────┐ │
│  │  Type a message…                                          │ │
│  └──────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
        │ click the trigger
        ▼
┌─ Worktrees menu (DSH Menu primitive) ────────────────────────┐
│  [🔍 Filter worktrees… ]  (shown when >= 4 worktrees)        │
│  Recent & open                                            2  │
│   🌿 feat-auth   [Current]                                ✓  │
│      .worktrees/feat-auth                                    │
│   🌿 main        [Main]                                  3d  │
│      my-repo · Latest session title                          │
│  ──────────────────────────────────────────────────────────  │
│  Other worktrees                                          1  │
│   🌿 hotfix-login                                            │
│      .worktrees/hotfix-login                                 │
│  ──────────────────────────────────────────────────────────  │
│   + New worktree…     ← opens focused Modal with live check  │
└──────────────────────────────────────────────────────────────┘
        │  Hero + open workspace: reuses its blank session via uiWorkspace.openWorkspace
        │  Otherwise: host creates/resolves worktree + forks Session with meta.cwd = worktree
        ▼
  the conversation switches to or continues inside the chosen worktree
  (sidebar groups it under the worktree's Workspace; switching back to Main is 1 click)
```

**Recent & open** worktrees (current, running sessions with a live spinner dot, recent sessions with relative age and last session title, or worktrees already open as a DSH Workspace) appear first — including the **Main** worktree so you can always jump back in one click. **Other worktrees** appear below, and **+ New worktree…** stays pinned at the footer to open the focused creation dialog with live name and collision validation.

## Localization

The trigger and its dialog are localized into three languages — **English** (`en`, the fallback), **Simplified Chinese** (`zh`), and **Portuguese** (`pt`, added as a selectable language). Any other DSH locale falls back to English. The button and the modal share one dictionary, so they switch together.

## Why a fork is the transport

A DSH Session header's `cwd` is **frozen creation metadata** — the harness has no in-place directory switch (the system prompt's `{{cwd}}`, the shell tool's default workdir, and the sandbox root all derive from `session.header.cwd`). The documented way to carry a conversation into a new directory is a fork: the harness's own `session.fork` RPC inherits the source `cwd` verbatim, so this plugin runs the *same* host-side fork flow (`sessionQuery` observation → `agents.create` with a balanced completed-turn seed, `parentSession` lineage, the source's mounted agent preset, the current default model) with the one difference the product needs: **`meta.cwd` is the worktree path**.

In the New-Conversation flow the source Session is the workspace's blank placeholder, so the seed is empty and the child starts fresh — the first message you type lands in the worktree. With an existing conversation the same flow carries the transcript through its last completed turn.

Concretely, clicking *Create and start* does, in order:

1. **Validate** the name (1–64 chars, letters/digits first, then letters, digits, `.`, `_`, `-`; no slashes, spaces, or leading `.`/`-`) — a single safe filesystem and git segment, reused as the branch name.
2. **Plan** the worktree: default root `<repoRoot>/.worktrees/`, overridable via config.
3. **Exclude** the worktree root through `.git/info/exclude` (the repository-local, never-tracked file — no tracked file is ever modified).
4. **Create**: `git worktree add <path> -b <name>` through the host's subprocess runtime (managed process tree, scrubbed env, per-command deadline, `GIT_TERMINAL_PROMPT=0` so git never waits for a human).
5. **Fork**: `agents.create` with the source's events through its last completed turn (`isSeeded` + exact inherited length), `parentSession` lineage, the source's agent preset mounted, and `meta.cwd` overridden to the worktree path. A source with no completed turn yet forks as a blank continuation (nothing durable exists to inherit; the original stays untouched).
6. **Group**: find-or-create a Workspace over the worktree directory and attach the child, so the sidebar groups the continuation under its directory. Attachment failure never fails the create — the session exists and is openable either way.
7. The browser half opens the child session (`ctx.uiWorkspace.openSession`, falling back to the session list) — same transcript, new working directory.

**Degrading, not failing:** the Workspace over the worktree is created *before* the fork, so it exists regardless of what happens next. If the fork itself fails (the worktree is already on disk and its Workspace is live), the routes answer `forked: false` + `workspaceId` and the browser starts a **fresh Session inside that Workspace** — the worktree is never lost, and the dialog surfaces the server's own cause. Duplication is pre-checked the same way: an existing worktree or branch answers a structured 409 (`worktree-exists` / `branch-exists`), which the dialog presents alongside the pickable existing-worktree buttons instead of a dead end.

The **original session stays behind** in the original folder; the fork is the continuation. That is the DSH model (immutable creation metadata), and it also means the move is reversible by simply switching back in the sidebar.

## Install

The plugin is standalone ESM with **zero runtime dependencies** (the host half imports only node builtins; the browser half requires only platform module-table words). The built artifacts are committed under `lib/`, so installing never runs a build script.

> **⚠️ Pick ONE activation path.** The bundle install and the manual patch entry insert the **same loader entry id** (`worktree-jump`); having both active throws `duplicate loader entry id: worktree-jump` at boot. To switch paths, remove the other one first (and delete the installed package with `dsh plugin --profile web remove dsh-worktree-jump` if present). The same applies to pasting the insert row into the profile's `cordis.yml` — that file is the include's own entry list and must stay `[]`; the supported user file is `cordis.patch.yml`.

**From GitHub** (git-hosted bundle; no prepare script, so no `allowBuilds` dance):

```sh
dsh plugin --profile web add github:frederico-kluser/dsh-worktree-jump
```

`dsh plugin add` appends the package to the profile's bundle list (`dsh.profile.bundles`) because this package declares `dsh.bundle.patch`; the bundle layer inserts the plugin row itself. **Do not also add a manual `- insert:` row for it.** Restart `dsh web` (or reload it if your build supports live profile patches) and the button appears in every session whose workspace is a git repository.

**From a local checkout** (dev loop): point a user patch layer at the built entry — absolute paths are valid loader entries — and make sure the package is **not** also installed in the profile:

```yaml
# $DSH_HOME/profiles/web/cordis.patch.yml
- insert:
    - id: worktree-jump
      name: '/absolute/path/to/dsh-worktree-jump/lib/index.js'
```

Remove the entry to deactivate. Precedence and the four patch layers are documented in the DSH plugin docs.

### Troubleshooting

- `duplicate loader entry id: worktree-jump` at boot — the plugin is activated twice (bundle install + manual insert, or a pasted row in `cordis.yml`). Keep exactly one: either uninstall the package (`dsh plugin --profile web remove dsh-worktree-jump`) or empty your `cordis.patch.yml` back to `[]`. The profile's `cordis.yml` must stay an empty list.

## Configuration

Validated at load; a violation fails the load loud (never a permissive fallback).

| Key | Default | Meaning |
| --- | --- | --- |
| `worktreeRoot` | per-repo `<repoRoot>/.worktrees` | Where new worktrees are created. A root outside the repository skips the exclude-file step. |
| `gitTimeoutMs` | `30000` | Per-git-command deadline (1–600000). |

```yaml
- id: worktree-jump
  name: 'dsh-worktree-jump'
  config:
    worktreeRoot: /srv/worktrees
    gitTimeoutMs: 10000
```

## Security model

The surface is three loopback routes admitted by the host **before** any handler runs: each registration declares the explicit `auth: 'required'` policy, and the composition's connection service answers the webserver's `webserver/authorize` hook with the Host/Origin fence against DNS rebinding plus browser authentication. The plugin does not fence requests itself — it targets the host-owned admission API (`auth` policy + `webserver/authorize`) introduced in DSH 0.2.2-rc.2, which removed `connection.requestRejection`. On top of admission:

- **No path is ever accepted from the wire.** The status and create routes take a `sessionId`; the workspace directory, repository root, and worktree path derive from the session's own header and the resolved repository. A malicious page cannot probe arbitrary directories.
- **Wire validation** on the create body: exactly `application/json`, 64 KiB ceiling, string fields, and the name grammar above. Method guards answer 405; denials are structured and byte-identical per code (no information leaks).
- **No shell**: git runs through the host subprocess seam with an explicit argv (never shell-interpreted), stdin ignored, a bounded environment (`GIT_TERMINAL_PROMPT=0`, `GIT_OPTIONAL_LOCKS=0`), and a deadline that aborts the managed process range.
- **No secrets** are stored, logged, or transmitted; the plugin writes exactly one file per create (`.git/info/exclude`) and one directory tree (the worktree).
- Client `POST`s carry a JSON content type, which cross-site pages cannot send without a CORS preflight the host never grants.

## Development

Build and tests expect a DeepSeek Harness checkout nearby (for the TypeScript toolchain and the `@deepseek-ai/*` type declarations — build-time only, symlinked into `node_modules/`):

```sh
DSH_CHECKOUT=/path/to/deepseek-harness npm run setup   # or pnpm run setup
npm run build      # tsc typecheck + tsdown (node half ESM + browser CJS factory bundle)
npm test           # 49 node:test cases
```

Tests are **fully isolated by construction**: real git only inside `os.tmpdir()` fixtures, no ports, no sockets, no `DSH_HOME` access, no network. Doubles follow behavioral contracts (the subprocess double spawns real processes through the spawn-spec shape, so a runtime change breaks tests loudly); the patch-semantics tests run the vendored harness code (`applyEntryPatches`) itself. The suite asserts the security behaviors adversarially: the host-owned admission policy (every route declares `auth: 'required'`), method guards, media-type and body-size refusals, unknown sessions, non-repositories, name forgery, and that the fork always lands on the worktree path — never the original folder.

## Verified API surface

Everything the plugin touches was checked against real DSH sources, not prose: `webServer.register` exact routes, the `auth` admission policy, and duplicate-throw semantics (`@deepseek-ai/dsh-host-webserver`; the connection service is what answers `webserver/authorize`, per the `v0.2.2-rc.2` upgrade guide), `subprocess` spawn-spec subprocesses, `sessionQuery.observeSession` (exact observations with projections), `agents.create` with `meta.cwd` override + seed/inheritedEventCount (`@deepseek-ai/dsh-agent` `CreateAgentOptions`), `agentPresets.resolve/mount`, `workspaceRegistry.create/attachSession`, the official `conversation.hero.options` and `conversation.session.header.utilities` slots plus `Menu`, `MenuItemButton`, `Input`, `Modal`, `StateDot`, `Tooltip`, and `Button` from `@deepseek-ai/dsh-client-ui-primitives`, the `SessionSnapshot.blank` gate, the client-module `dsh.client`/`exports["./client"]` browser roster, the `__ModuleLoader__.load({id, factory})` CJS-factory bundle contract, and the live user-patch watcher (`watchUserPatches` → `entry.update`, which no-ops unchanged entries — the property that makes hot activation safe).

The host half requires **DSH 0.2.2-rc.2 or newer**: that release moved route admission to the web host (`auth` policy + `webserver/authorize`) and removed `connection.requestRejection`.

## License

[MIT](./LICENSE)
