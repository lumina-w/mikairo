# Contributing to Mi Kairo

This repository follows the Lúmina W standard shared by the TerraCore
repositories: the git flow, commit format and PR rules come from
`@lumina-w/dev-standards`, and CI checks run through the reusable workflows of
`lumina-w/engineering-standards` (the dev and QA agents come from
`lumina-w/agents`). Full text of the flow: `.claude/shared-git-flow.md`.

## Contents

<!-- toc -->
- [Branches](#branches)
- [Commits](#commits)
- [Pull requests](#pull-requests)
- [Review checklist](#review-checklist)
- [Definition of done](#definition-of-done)
- [Repository setup](#repository-setup)
<!-- tocstop -->

## Branches

- Flow `dev -> stg -> main`. Every task starts from an up-to-date `dev` on a
  branch named `<type>/<short-kebab-case-description>`, with type `feat`,
  `fix`, `chore`, `refactor`, `docs`, `test` or `security`.
- Nobody pushes to `dev`, `stg` or `main`. Promotion is PR-only, one stage at a
  time: `dev -> stg` (daily, automatic) and `stg -> main` (by the owner, by
  hand).
- One branch and one PR per task.

## Commits

Conventional Commits, in English, scope mandatory, lowercase after the colon,
no trailing period, at most 72 characters, no em dash:

```
<type>(<scope>): <imperative summary>
```

- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`,
  `ci`, `chore`, `revert`.
- Scopes: `api`, `ui`, `db`, `auth`, `ci`, `deploy`, `docs`, `config`,
  `tests`, `security`, `deps`, `core`, `seo`, `a11y`, `billing`, `release`
  (the release PR only).

Typical scopes here: `api`, `db`, `auth`, `core`, `security`, `tests`,
`deploy`, `config`, `deps`, `docs`.
`.commitlintrc.json` extends `@lumina-w/dev-standards/commitlint`, the same
single line the TerraCore repositories carry.

## Pull requests

- Base `dev`, not a draft when ready, title in the commit format above (the PR
  is merged with a merge commit whose message carries the title).
- Body in English with `## What`, `## Why`, `## Test plan` and
  `## Not verified` (`.github/pull_request_template.md`). Tick only what was
  actually run.
- Merge into `dev` is automatic once the required checks are green
  (`automerge-dev.yml`). Nobody merges into `dev` by hand.

## Review checklist

- Scope: the change stays inside the MVP (`api/docs/product/mvp-scope.md`).
- Design first: endpoint, entity or rule changes are already in `api/openapi.yaml` and `api/docs/`
  (`api/openapi.yaml`, `api/docs/data-model/erd.md`,
  `api/docs/product/business-rules.md`).
- Isolation: every queryset scoped to the user; authentication and two-user
  isolation tests for every new endpoint.
- Language: English in code and docs; user-facing strings in `es` and `en`.
- Safety: no secrets, no real configuration values, no TerraCore code.
- Traceability: the component's `CHANGELOG.md` entry under "Unreleased";
  `.claude/CHECKPOINT.md` overwritten.

## Definition of done

`api/docs/quality/definition-of-done.md`, plus the commands of
`CLAUDE.md` ("Commands": lint, format, types, tests and build of every
component the change touches) passing locally and in CI,
and the contract test green.

## Repository setup

The shared flow callers in `.github/workflows/`, `.commitlintrc.json` and
`.claude/shared-git-flow.md` come from `lumina-w/engineering-standards` and are
never edited here. Branch protection and the settings of the repository are
applied by its `repo-sync` workflow; the secrets and environments are in
[`deploy/docs/owner-setup.md`](deploy/docs/owner-setup.md).

Local hooks, once per clone (layer 1 git hooks and layer 2 Claude Code
adapters of `@lumina-w/dev-standards`; the symlinks are gitignored):

```sh
pnpm run setup
```

