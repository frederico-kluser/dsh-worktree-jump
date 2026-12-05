# dsh-worktree-jump

[![CI](https://github.com/frederico-kluser/dsh-worktree-jump/actions/workflows/ci.yml/badge.svg)](https://github.com/frederico-kluser/dsh-worktree-jump/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Conventional Commits](https://img.shields.io/badge/Conventional%20Commits-1.0.0-yellow.svg)](https://conventionalcommits.org)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/frederico-kluser/dsh-worktree-jump/badge)](https://securityscorecards.dev/viewer/?uri=github.com/frederico-kluser/dsh-worktree-jump)
![DSH >= 0.2.2-rc.2](https://img.shields.io/badge/DSH-%3E%3D%200.2.2--rc.2-0f172a.svg)

A native **DeepSeek Harness (DSH)** plugin to **switch between recent and open git worktrees or spin up a new worktree and move your conversation straight into it** — without touching the terminal.

<p align="center">
  <img src="./docs/images/worktree-jump-demo.gif" alt="Demo: on main the agent finds a flaky test, the worktree chip in the session header opens the menu, New worktree… creates fix-flaky-refund, and the same conversation keeps going inside the new worktree" width="820" />
</p>

## Highlights

- **100% DSH-native UI** — mounts directly into the official `conversation.hero.options` (New Session hero row) and `conversation.session.header.utilities` (active conversation header) slots using DSH primitives (`Menu`, `Input`, `Modal`, `StateDot`, `Tooltip`, `Button`) and `--dsw-*` design tokens.
- **Recent & open worktrees first** — joins `git worktree list` with live DSH sessions and open workspaces so the **current**, **running** (live spinner), and **most recently used** worktrees sit at the top with relative age, short repo-relative paths, and the latest session title.
- **One-click switch back to Main** — includes the repository's **Main** worktree alongside linked worktrees, reuses existing blank sessions on the Hero (no duplicate `New Session` clutter), and adds integrated menu search when a repository has 4 or more worktrees.
- **Create with live validation** — focused dialog validates the worktree name and detects collisions as you type, offering a one-click jump if the worktree already exists and excluding `.worktrees/` via `.git/info/exclude` (never modifying tracked files).
- **Zero runtime dependencies** — prebuilt ESM host bundle + CJS browser factory committed under `lib/` (no build scripts during install), localized in **English** (`en`), **Portuguese** (`pt`), and **Simplified Chinese** (`zh`).

---

## Visual Walkthrough

### 1. Native Hero & Active Header Switcher

Whenever the active workspace is inside a git repository, a compact branch chip appears on the right side of the New Session row (`conversation.hero.options`) with a subtle count badge when multiple worktrees exist. Once a conversation starts, the switcher moves to a compact framed utility in the session header (`conversation.session.header.utilities`) so you can fork into another worktree at any point.

<p align="center">
  <img src="./docs/images/hero-switcher.png" alt="Worktree chip aligned right inside the DeepSeek Harness New Session hero row" width="820" />
</p>

### 2. Switch Between Recent, Open, and Other Worktrees

Clicking the chip opens a native DSH `<Menu>` partitioned into **Recent & open** and **Other worktrees**:

- **On a blank New Session:** picking a worktree with an open DSH Workspace switches cleanly via `uiWorkspace.openWorkspace` (reusing its blank session); otherwise the host creates the Workspace and starts a fresh session there.
- **In an active conversation:** picking a worktree forks the conversation through its last completed turn into that worktree so the model continues right where you left off.

<p align="center">
  <img src="./docs/images/worktree-menu.png" alt="dsh-worktree-jump native worktree switcher menu showing Recent & open worktrees, Other worktrees, and New worktree action" width="820" />
</p>

### 3. Focused Creation Dialog

Choosing **+ New worktree…** from the pinned menu footer opens a focused modal with live name/collision validation and a real-time destination preview:

<p align="center">
  <img src="./docs/images/create-modal.png" alt="New worktree modal dialog with live validation and repository/branch/destination preview" width="520" />
</p>

---

## Quick Start

> **Requirements:** DeepSeek Harness **`>= 0.2.2-rc.2`** and **Node.js `>= 24`**.

### Install from GitHub

```sh
dsh plugin --profile web add github:frederico-kluser/dsh-worktree-jump
```

Restart `dsh web`. Because this package declares `dsh.bundle.patch` and ships prebuilt artifacts under `lib/`, DSH installs it with **no build script** (`allowBuilds` is not needed) and wires the plugin row automatically into `dsh.profile.bundles`.

### Update & Uninstall

```sh
# Pull the latest version from GitHub
dsh plugin --profile web update dsh-worktree-jump

# Remove the plugin (git worktrees on disk are preserved)
dsh plugin --profile web remove dsh-worktree-jump
```

Restart `dsh web` after updating or removing. Any worktrees you created remain ordinary git worktrees on disk (`git worktree remove <path>` cleans them up).

### Activate a Local Checkout (Development Loop)

Point your profile's `cordis.patch.yml` at the built entry — and make sure the package is **not** also installed in the profile:

```yaml
# $DSH_HOME/profiles/web/cordis.patch.yml
- insert:
    - id: worktree-jump
      name: '/absolute/path/to/dsh-worktree-jump/lib/index.js'
```

> **⚠️ Pick ONE activation path.** Bundle installation and a manual `- insert:` row declare the same loader id (`worktree-jump`); activating both fails boot with `duplicate loader entry id: worktree-jump`. Never paste entries into `cordis.yml` (keep it `[]` — user overrides belong in `cordis.patch.yml`).

### Troubleshooting

| Symptom | Cause & Fix |
| --- | --- |
| `duplicate loader entry id: worktree-jump` | Activated twice (bundle + manual patch row). Uninstall with `dsh plugin --profile web remove dsh-worktree-jump` **or** remove the row from `cordis.patch.yml`. |
| Chip does not appear | Restart `dsh web` after install, confirm the picked folder is inside a git repository, and confirm your DSH version is `>= 0.2.2-rc.2`. |
| `error: unknown option '--profile'` | Your `dsh` wrapper prepended `web` before `plugin`. Invoke the CLI with `plugin` as the first argument (`pnpm dsh plugin --profile web add …`). |

---

## How It Works (Why a Fork Is the Transport)

A DSH Session header's `cwd` is **frozen creation metadata**. The active working directory is owned by DSH's working-directory service, and the experimental “Change requests & worktrees” bundle (off by default) can create a worktree at session start and let the model enter or leave worktrees inside the current checkout's `.agents/worktrees/` pool through `enter_worktree`/`exit_worktree`. That bundle has no UI to pick among existing worktrees, reaches only that pool, and moves the Session itself.

To carry a conversation into any linked worktree — including the repository's `main`, without depending on that experimental bundle — this plugin runs the same host-side fork flow as DSH itself (`sessionQuery.observeSession` → `agents.create` with a balanced completed-turn seed, `parentSession` lineage, the source's mounted agent preset, and the current default model), overriding **`meta.cwd`** to the worktree directory:

1. **Validate** the worktree name (`1–64` chars matching `/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/`) — one safe filesystem and git branch segment.
2. **Plan** the target path (defaults to `<repoRoot>/.worktrees/<name>`, configurable via `worktreeRoot`).
3. **Exclude** the worktree root in `.git/info/exclude` (repository-local, never tracked — zero git diff).
4. **Create** via `git worktree add <path> -b <name>` over DSH's `subprocess` service (`GIT_TERMINAL_PROMPT=0`, `GIT_OPTIONAL_LOCKS=0`, explicit argv, no shell, bounded timeout).
5. **Group first, fork second** — find-or-create a DSH `Workspace` over the worktree directory *before* forking. If the fork fails for any reason, the route answers `forked: false` + `workspaceId` and the UI starts a fresh session in that Workspace so the worktree is never lost.
6. **Navigate** — opens the child session (`uiWorkspace.openSession`, falling back to the session list). The original session stays untouched in the original directory, making every jump reversible.

---

## Configuration

All keys are validated fail-loud at load time (invalid values abort plugin load instead of silently falling back):

| Key | Default | Meaning |
| --- | --- | --- |
| `worktreeRoot` | `<repoRoot>/.worktrees` | Absolute directory where new worktrees are created. A root outside the repository skips `.git/info/exclude`. |
| `gitTimeoutMs` | `30000` | Per-git-command deadline in milliseconds (`1`–`600000`). |

```yaml
- id: worktree-jump
  name: 'dsh-worktree-jump'
  config:
    worktreeRoot: /srv/worktrees
    gitTimeoutMs: 10000
```

---

## Localization

Built-in dictionaries ship for **English** (`en`, fallback), **Portuguese** (`pt`), and **Simplified Chinese** (`zh`). Any other DSH locale falls back to English. Key parity across all three dictionaries is enforced by unit tests.

---

## Security Model

The plugin registers three exact loopback routes (`/dsh-worktree/status`, `/dsh-worktree/create`, `/dsh-worktree/start`), each declaring the explicit **`auth: 'required'`** admission policy introduced in DSH `0.2.2-rc.2`:

- **Host-owned admission** — the webserver enforces `webserver/authorize` (Host/Origin DNS-rebinding fence + browser authentication) before any handler runs; unauthenticated callers receive `401`/`403` and never reach plugin code.
- **No arbitrary paths probed on status/create** — `status` and `create` accept only `sessionId` (and the validated segment `name`); the working tree and repository root derive strictly from the host's own session observation.
- **Strict wire validation** — `POST` routes require exact `application/json`, enforce a `64 KiB` body ceiling with stream drain (`413`), reject unsupported methods with `405`, and return structured error codes.
- **No shell, no secrets** — `git` runs with explicit argv over the host subprocess runtime; nothing sensitive is stored, logged, or transmitted.

---

## Development

Build and tests link the TypeScript/tsdown toolchain, React runtime/types, and `@deepseek-ai/*` declarations from a local DeepSeek Harness checkout (build-time only; nothing is shipped as a runtime dependency):

```sh
DSH_CHECKOUT=/path/to/deepseek-harness pnpm run setup
pnpm run build   # tsc typecheck + tsdown (host ESM + client CJS factory)
pnpm test        # 49 node:test cases
```

Tests are **fully isolated**: real `git` runs only inside temporary `os.tmpdir()` fixtures with no ports, sockets, network calls, or `DSH_HOME` access. CI (`Verify & test` + `build`) rebuilds against the pinned harness tag, verifies that committed `lib/` artifacts match a fresh build, runs all 49 tests, and checks Conventional Commits.

### Verified DSH API Surface

Checked directly against DeepSeek Harness sources (`dsh-v0.2.3-alpha.3`):

- **Host:** `webServer.register` with `auth: 'required'` (`@deepseek-ai/dsh-host-webserver`), `subprocess` (`@deepseek-ai/dsh-subprocess`), `sessionQuery.observeSession`, `agents.create` (`meta.cwd` + `seed` + `inheritedEventCount`), `agentDefaultModel.currentSelection`, `agentPresets.resolve`/`mount`, `workspaceRegistry.create`/`attachSession`.
- **Client:** `conversation.hero.options` and `conversation.session.header.utilities` slots, `Menu`, `MenuItemButton`, `Input`, `Modal`, `StateDot`, `Tooltip`, `Button` (`@deepseek-ai/dsh-client-ui-primitives`), `sessions` & optional `workspaces` / `uiWorkspace` services, `locale.register`, and the `__ModuleLoader__.load({ id, factory })` bundle contract.

---

## Contributing & License

Contributions are welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md), [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md), and [SECURITY.md](./SECURITY.md).

Released under the [MIT License](./LICENSE).
