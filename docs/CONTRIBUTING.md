# Contributing to mikairo-docs

This repository follows the Lúmina W standard shared by the TerraCore
repositories: the git flow, commit format and PR rules come from
`@lumina-w/dev-standards`, and CI checks run through the reusable workflows of
`lumina-w/engineering-standards`. Full text of the flow: `.claude/shared-git-flow.md`.

## Contents

<!-- toc -->
- [Branches and commits](#branches-and-commits)
  - [Branch names](#branch-names)
  - [Commit messages](#commit-messages)
- [Flow and scopes in this repository](#flow-and-scopes-in-this-repository)
- [Pull requests](#pull-requests)
- [Review checklist](#review-checklist)
- [Definition of done](#definition-of-done)
- [Repository setup](#repository-setup)
<!-- tocstop -->

## Branches and commits

The values below come from `rules/flow.json` (`branch_naming`) and
`rules/commit-format.env` in `lumina-w/engineering-standards`, which the hooks
and CI enforce. A test there keeps this table identical to them.

### Branch names

Format: `<type>/<short-kebab-case-description>`, or
`<type>/<TICKET-123>-<description>` with a ticket.

| Type | Use it for |
|---|---|
| `feature` | A new capability (`feat` is accepted too) |
| `fix` | A bug fix |
| `chore` | Maintenance with no behaviour change |
| `refactor` | Restructuring code without changing behaviour |
| `docs` | Documentation only |
| `test` | Tests only |
| `security` | A security fix or hardening |

- One task, one branch, one pull request.
- Never a `claude/` prefix or any tool's auto-generated name.
- Exempt: `renovate/*` and `dependabot/*`, opened by bots.

### Commit messages

Format: `<type>(<scope>): <imperative description>`

| Rule | Value |
|---|---|
| Scope | Mandatory, from the list below |
| Header length | 72 characters at most (a trailing ` (#<number>)` does not count) |
| Description | Imperative, lowercase after `: `, no trailing period, no em dash |
| Body | Optional: why the change exists, not what the diff does |
| Breaking change | `!` after the scope and a `BREAKING CHANGE:` footer |

| Type | Use it for |
|---|---|
| `feat` | A new feature |
| `fix` | A bug fix |
| `docs` | Documentation only |
| `style` | Formatting with no logic change |
| `refactor` | Code change that neither fixes nor adds |
| `perf` | A performance improvement |
| `test` | Adding or fixing tests |
| `build` | Build system, packaging or dependency tooling |
| `ci` | CI configuration and workflows |
| `chore` | Maintenance that fits no other type |
| `revert` | Reverting an earlier commit |

| Scope | Area |
|---|---|
| `api` | API endpoints and contracts |
| `ui` | User interface |
| `db` | Database, models and migrations |
| `auth` | Authentication and authorization |
| `ci` | CI pipelines |
| `deploy` | Deployment and infrastructure |
| `docs` | Documentation |
| `config` | Configuration and rules |
| `tests` | Test suites and fixtures |
| `security` | Security controls |
| `deps` | Dependencies |
| `core` | Core domain logic |
| `seo` | Search engine optimization |
| `a11y` | Accessibility |
| `billing` | Billing and payments |
| `release` | Versions and releases |

Examples: `feat(auth): add password reset endpoint`,
`fix(ui): keep the toast above open dialogs`.

The pull request title uses the same format; it becomes the merge commit's
message.

## Flow and scopes in this repository

- Flow `dev -> stg -> main`. Every task starts from an up-to-date `dev`.
- Nobody pushes to `dev`, `stg` or `main`. Promotion is PR-only, one stage at a
  time: `dev -> stg` (daily, automatic) and `stg -> main` (by the owner, by
  hand).

In this repository almost everything is `docs(docs): ...`; repository
configuration is `chore(config): ...`; CI callers are `ci(ci): ...`. The guide
site at the root (ADR 0014) uses `feat(ui)` or `fix(ui)` for its code,
`docs(docs)` for its pages, `build(deps)` for dependencies, and the `seo` and
`a11y` scopes where they fit.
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

- Scope: the change stays inside the MVP, or it only touches
  `docs/ROADMAP.md`.
- Consistency: entity, rule and phase names match `docs/product/glossary.md`
  and `docs/data-model/erd.md`; the three code repositories are updated in the
  same task when they summarize the changed content.
- Language: English only, no em dashes, dates as `DD-MM-YYYY`.
- Safety: no secrets, no real configuration values, no TerraCore content.
- Traceability: `CHANGELOG.md` entry under "Unreleased"; new ADR when a
  decision changed; `.claude/CHECKPOINT.md` overwritten.

## Definition of done

A documentation change is done when every item of the review checklist holds,
every internal link resolves, Mermaid blocks render and `docs/api/openapi.yaml`
is valid YAML. A change to the guide site is done when `pnpm run
format:check`, `lint`, `typecheck`, `test`, `build` and `test:e2e` pass
locally (`CLAUDE.md`, "Done criteria"). The product-wide definition of done
for the build phase is in `docs/quality/definition-of-done.md`.

## Repository setup

Done on 09-11-2026:

- Branches `dev` and `stg` created from `main`.
- The six shared flow callers (`automerge-dev.yml`, `commit-lint.yml`,
  `pr-title.yml`, `validate-pr-base.yml`, `delete-merged-branches.yml`,
  `promote-dev-to-stg.yml`) copied byte-identical from the other Lúmina W
  repos, pinned to `lumina-w/engineering-standards@v1.5.0` (bumped by its release
  propagation) and to `dev-standards-ref: v0.6.0`.
- `ci.yml` with the gitleaks job.
- `.commitlintrc.json` extending `@lumina-w/dev-standards/commitlint` and
  `.claude/shared-git-flow.md` copied from `@lumina-w/dev-standards`.

Local hooks, once per clone (layer 1 git hooks and layer 2 Claude Code
adapters of `@lumina-w/dev-standards`; the symlinks are gitignored):

```sh
bash <path to a dev-standards checkout>/setup.sh --manager=none
```

Pending, in GitHub settings (needs admin rights):

1. Make `dev` the default branch, so the scheduled
   workflows (`promote-dev-to-stg.yml`, `delete-merged-branches.yml`) run from
   it.
2. Turn on "Allow auto-merge" and "Automatically delete head branches".
3. Apply branch protection from `rules/flow.json` of `@lumina-w/dev-standards`
   (by the `repo-sync` workflow of `lumina-w/engineering-standards`, or by hand).
4. Secrets: `AUTOMERGE_APP_PRIVATE_KEY` (organization), `GITLEAKS_LICENSE` (Actions store).
5. Give this repository access to the runner group `mikairo-build`
   (`["self-hosted", "build", "mikairo"]`; `docs/runner-standard.md` in
   `lumina-w/engineering-standards`).

Guide site (ADR 0014, 10-11-2026):

6. `ci.yml` runs the `ci` job (`shared-ci-astro.yml`) and the blocking `audit`
   job next to `gitleaks`; once they have run on a PR, `ci / gate` joins the
   required checks of branch protection.
7. A Vercel project for the root of this repository and the `DOCS_DOMAIN`
   record (`docs/deployment/owner-setup.md`).
