# Contributing to dsh-worktree-jump

Thanks for your interest in contributing! This document explains the workflow, conventions, and
quality bar for every change to `frederico-kluser/dsh-worktree-jump`.

Please note that this project is released with a [Code of Conduct](CODE_OF_CONDUCT.md). By
participating, you are expected to uphold it.

## Getting started

1. **Fork** the repository on GitHub and clone your fork:

   ```bash
   git clone https://github.com/<your-user>/dsh-worktree-jump.git
   cd dsh-worktree-jump
   git remote add upstream https://github.com/frederico-kluser/dsh-worktree-jump.git
   ```

2. **Bootstrap the build-time toolchain.** The plugin ships **zero runtime dependencies** and its
   build/test story links the TypeScript toolchain, the React runtime/types, and the
   `@deepseek-ai/*` type declarations from a local DeepSeek Harness checkout (public repository
   <https://github.com/deepseek-ai/deepseek-harness>, tag `dsh-v0.2.3-alpha.3` in CI):

   ```bash
   git clone https://github.com/deepseek-ai/deepseek-harness.git ../deepseek-harness
   # the harness must be installed and built once (it produces the linked lib/types)
   (cd ../deepseek-harness && corepack enable && pnpm install --frozen-lockfile && pnpm run build:artifacts)

   DSH_CHECKOUT="$PWD/../deepseek-harness" node scripts/setup-dev-env.mjs
   ```

   `scripts/setup-dev-env.mjs` is idempotent: it re-links the current harness versions in place, so
   re-running it after a harness upgrade refreshes the toolchain. Node `>=24.22.3` is required
   (`engines` in `package.json`).

3. **Verify the baseline** before changing anything:

   ```bash
   pnpm run build && pnpm test
   ```

## How to submit a change

- **Never push directly to `main`.** Direct pushes are blocked by repository rulesets;
  all changes land through pull requests.
- Work either on a **fork** (external contributors) or on a short-lived **ephemeral branch** in the
  main repository (maintainers), then open a pull request against `main`.
- Keep each branch focused on a single change: small, reviewable pull requests get merged faster.
- Keep your branch up to date by **merging** the base branch (`git fetch origin && git merge origin/main`).
  Rebase is disabled repository-wide; never `git rebase` or `git pull --rebase`.

## Branch naming — enforced, not advisory

A repository **ruleset rejects branch names outside `<type>/<slug>`** — the push is refused
before anyone reviews it. The type set is closed:

| Pattern      | Use for                             | Example                    |
| ------------ | ----------------------------------- | -------------------------- |
| `feat/*`     | New functionality                   | `feat/rate-limiter`        |
| `fix/*`      | Bug fixes                           | `fix/null-pointer-parser`  |
| `chore/*`    | Maintenance, tooling, dependencies  | `chore/upgrade-ci`         |
| `docs/*`     | Documentation                       | `docs/api-examples`        |
| `style/*`    | Formatting, no logic change         | `style/prettier-pass`      |
| `refactor/*` | Restructuring, no behavior change   | `refactor/extract-parser`  |
| `perf/*`     | Performance                         | `perf/cache-warmup`        |
| `test/*`     | Tests                               | `test/edge-cases`          |
| `build/*`    | Build system, packaging             | `build/vite-5`             |
| `ci/*`       | CI configuration                    | `ci/runner-matrix`         |
| `revert/*`   | Reverts                             | `revert/rate-limiter`      |
| `hotfix/*`   | Emergency fixes                     | `hotfix/null-deref`        |
| `release/*`  | Past-release maintenance ONLY       | `release/1.4`              |

The slug is short, kebab-case and describes the change — never dates or people names.
Only automation branches are exempt (`dependabot/*`, `renovate/*`, `release-please--*`,
`gh-readonly-queue/*`). Long-lived branches (the default branch, `main`, `master`,
`develop`, `gh-pages`) keep their names and are protected from direct commits instead.

## Commit convention

We use [Conventional Commits](https://www.conventionalcommits.org/). The commit message becomes the
changelog entry and drives the semantic version bump, so the format is enforced.

Accepted:

```text
feat: add exponential backoff to the HTTP client
fix(parser): handle empty input without throwing
docs: document the plugin lifecycle
feat!: drop support for Node 16

feat: add retry support to the HTTP client

BREAKING CHANGE: the client constructor now requires an options object.
```

Rejected:

```text
Fixed bug                          # missing type
FEAT: add stuff                    # type must be lowercase and one of the allowed types
feat: Added stuff                  # subject must be sentence-case or lower-case
feat: add a very long subject that goes way beyond the seventy-two character limit   # header > 72 chars
feat:no space after colon          # missing space after the type separator
```

Allowed types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`,
`revert`. The header must be at most **72 characters**, and the subject must be `sentence-case` or
`lower-case`.

> Commit messages are validated in CI: the required `build` status check rejects a non-conventional
> commit message in the PR history, and the pull-request title (the squash message) is validated the
> same way. To catch it locally before pushing, enable the dependency-free hooks:
>
> ```bash
> git config core.hooksPath .husky
> sh scripts/check-commit-msg.sh "fix(host): example message"   # try the validator directly
> ```
>
> If a message is refused, fix it with `git commit --amend` (or a new commit for published history)
> — never bypass a gate and **never rebase**.

## Local quality gates

Run these before opening a pull request — all of them must pass:

```bash
pnpm run build   # tsc typecheck + tsdown (node half ESM + browser CJS factory bundle)
pnpm test        # 42 node:test cases (real git in os.tmpdir fixtures, no ports, no network)
```

Add or update tests for every behavioural change; a bug fix should include a regression test that
fails without the fix. Rebuild `lib/` with `pnpm run build` and commit the artifacts with the source
change: CI fails when the committed bundles differ from a fresh build.

## Pull request process

1. **Title = Conventional Commit message.** The title is used as the squash-merge commit message, so
   it must follow the same convention (e.g. `feat: add exponential backoff to the HTTP client`).
2. **Describe what and why** in the body: motivation, approach, alternatives considered. Use the
   [pull request template](.github/PULL_REQUEST_TEMPLATE.md) checklist.
3. **Link related issues** with closing keywords (`Closes #123`) so issues close automatically on
   merge.
4. **Keep it green locally**: lint, format, and tests must pass before requesting review. The same
   checks run in CI as required status checks.
5. **Review requirements** (enforced by [CODEOWNERS](.github/CODEOWNERS) and repository rulesets):
   - The maintainer ([@frederico-kluser](https://github.com/frederico-kluser)) reviews every change.
   - The required `build` status check and all other CI checks must pass.
   - Review threads must be resolved; stale approvals are dismissed on new pushes.
6. **Merge, never rebase.** Update your branch by merging the base branch
   (`git fetch origin && git merge origin/main`); never `git rebase` or
   `git pull --rebase`. Maintainers integrate the PR with the repository's merge
   method (squash on protected branches, merge commit where the ruleset allows it)
   and delete the source branch; the pull request title becomes the permanent commit
   message. Rebase-merge is disabled repository-wide.

## Reporting bugs

- Use the [bug report template](.github/ISSUE_TEMPLATE/bug_report.md) and include a minimal
  reproduction, expected vs. actual behaviour, versions, and environment details.
- Feature ideas go through the
  [feature request template](.github/ISSUE_TEMPLATE/feature_request.md).
- **Security vulnerabilities must not be reported as public issues.** Follow the private process in
  [SECURITY.md](SECURITY.md) instead.

## Recognition

Every contribution counts and every contributor is credited:

- The changelog and release notes attribute merged changes to their authors.
- First-time contributors are thanked in the release announcement that includes their change.
- Significant, sustained contributions are recognised with maintainer/commit bit invitations.

Thank you for helping make dsh-worktree-jump better!
