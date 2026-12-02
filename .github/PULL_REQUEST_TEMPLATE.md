<!-- Thank you for contributing to dsh-worktree-jump!
     The PR title is used as the squash-merge commit message, so it MUST follow
     Conventional Commits (e.g. `feat: add exponential backoff to the HTTP client`). -->

## What

<!-- What does this change do? Keep it short and concrete. -->

## Why

<!-- Motivation and context. Which problem does it solve? Link related issues with
     closing keywords so they close automatically on merge: -->

Closes #

## How

<!-- Approach taken, alternatives considered, trade-offs. -->

## Checklist

- [ ] PR title follows [Conventional Commits](https://www.conventionalcommits.org/) (it becomes the squash-merge commit message).
- [ ] Branch synchronized with the base by **merge** — never `git rebase` / `git pull --rebase`.
- [ ] Description explains **what** and **why**.
- [ ] Related issues are linked with `Closes #<issue>`.
- [ ] Tests added or updated for behavioural changes (bug fixes include a regression test).
- [ ] Documentation updated (`README.md`, `docs/`, API reference) where behaviour changed.
- [ ] Changelog updated — entries are generated from commit messages at release time (see `CHANGELOG.md`).
- [ ] Local quality gates are green: `pnpm run build` (and the committed `lib/` is rebuilt), `pnpm test`.
- [ ] **Breaking changes** are flagged below and use `!`/`BREAKING CHANGE:` in the commit message.

## Breaking changes

<!-- None — or describe the migration path, affected APIs, and upgrade steps. -->

-

## Screenshots / logs

<!-- For UI or observable behaviour changes, add before/after screenshots or sample output. -->
