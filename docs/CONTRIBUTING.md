# Contributing to mikairo-docs

This repository follows the Lúmina W standard shared by the TerraCore
repositories: the git flow, commit format and PR rules come from
`@lumina-w/dev-standards`, and CI checks run through the reusable workflows of
`lumina-w/agents`. Full text of the flow: `.claude/shared-git-flow.md`.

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
  `tests`, `security`, `deps`, `core`, `seo`, `a11y`, `billing`.

In this repository almost everything is `docs(docs): ...`; repository
configuration is `chore(config): ...`; CI callers are `ci(ci): ...`. The guide
site at the root (ADR 0014) uses `feat(ui)` or `fix(ui)` for its code,
`docs(docs)` for its pages, `build(deps)` for dependencies, and the `seo` and
`a11y` scopes where they fit.
`.commitlintrc.json` extends `@lumina-w/dev-standards/commitlint`, the same
single line the TerraCore repositories carry.

## Pull requests

- Base `dev`, not a draft when ready, title in the commit format above (the PR
  is squash-merged, so the title is the commit that lands on `dev`).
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
  repos, pinned to `lumina-w/agents@v4` and to `dev-standards-ref: v0.6.0`.
- `ci.yml` with the gitleaks job, and `dependabot.yml` for GitHub Actions.
- `.commitlintrc.json` extending `@lumina-w/dev-standards/commitlint` and
  `.claude/shared-git-flow.md` copied from `@lumina-w/dev-standards`.

Local hooks, once per clone (layer 1 git hooks and layer 2 Claude Code
adapters of `@lumina-w/dev-standards`; the symlinks are gitignored):

```sh
bash <path to a dev-standards checkout>/setup.sh --manager=none
```

Pending, in GitHub settings (needs admin rights):

1. Make `dev` the default branch, so Dependabot PRs and the scheduled
   workflows (`promote-dev-to-stg.yml`, `delete-merged-branches.yml`) run from
   it.
2. Turn on "Allow auto-merge" and "Automatically delete head branches".
3. Apply branch protection from `rules/flow.json` of `@lumina-w/dev-standards`
   (by the `repo-sync` workflow of `lumina-w/agents`, or by hand).
4. Secrets: `PROMOTE_TOKEN` (organization), `DEV_STANDARDS_DEPLOY_KEY` (a
   read-only deploy key of `dev-standards`, in the Actions and Dependabot
   stores), `GITLEAKS_LICENSE` (Actions and Dependabot stores).
5. Give this repository access to the runner group `mikairo-build`
   (`["self-hosted", "build", "mikairo"]`; `docs/runner-standard.md` in
   `lumina-w/engineering-standards`).

Guide site (ADR 0014, 10-11-2026):

6. `ci.yml` runs the `ci` job (`shared-ci-astro.yml`) and the blocking `audit`
   job next to `gitleaks`; once they have run on a PR, `ci / gate` joins the
   required checks of branch protection.
7. A Vercel project for the root of this repository and the `DOCS_DOMAIN`
   record (`docs/deployment/owner-setup.md`).
