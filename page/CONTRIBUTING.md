# Contributing to mikairo-page

This repository follows the Lúmina W standard shared by the TerraCore
repositories: the git flow, commit format and PR rules come from
`@lumina-w/dev-standards`, and CI checks run through the reusable workflows of
`lumina-w/engineering-standards`. Full text of the flow: `.claude/shared-git-flow.md`.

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

Typical scopes here: `ui`, `seo`, `a11y`, `security`, `tests`, `config`,
`deps`, `docs`.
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

- Scope: the change stays inside the MVP (`mikairo-docs/docs/product/mvp-scope.md`).
- Claims: the page only presents what the MVP does
  (`mikairo-docs/docs/product/mvp-scope.md`).
- CSP: any new external origin is added to `vercel.json` in the same PR.
- Language: English in code and docs; page copy in `es` and `en`; no em
  dash in any rendered string.
- Safety: no secrets, no real configuration values, no TerraCore copy or assets.
- Traceability: `CHANGELOG.md` entry under "Unreleased";
  `.claude/CHECKPOINT.md` overwritten.

## Definition of done

Documentation phase: every item of the review checklist holds and internal
links resolve. Build phase: `mikairo-docs/docs/quality/definition-of-done.md`,
plus the landing commands (format check, lint, typecheck, unit tests, build,
and E2E when markup or navigation changed) passing locally and in CI. The commands are
placeholders in `CLAUDE.md` until the project exists.

## Repository setup

Done on 09-11-2026:

- Branches `dev` and `stg` created from `main`.
- The six shared flow callers (`automerge-dev.yml`, `commit-lint.yml`,
  `pr-title.yml`, `validate-pr-base.yml`, `delete-merged-branches.yml`,
  `promote-dev-to-stg.yml`) copied byte-identical from the other Lúmina W
  repos, pinned to `lumina-w/engineering-standards@v0.14.0` and to `dev-standards-ref: v0.6.0`.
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
   (by the `repo-sync` workflow of `lumina-w/engineering-standards`, or by hand).
4. Secrets: `PROMOTE_TOKEN` (organization), `DEV_STANDARDS_DEPLOY_KEY` (a
   read-only deploy key of `dev-standards`, in the Actions and Dependabot
   stores), `GITLEAKS_LICENSE` (Actions and Dependabot stores).
5. Give this repository access to the runner group `mikairo-build`
   (`["self-hosted", "build", "mikairo"]`; `docs/runner-standard.md` in
   `lumina-w/engineering-standards`).

When the application code arrives:

6. Add the CI callers of `shared-ci-astro.yml` (job `ci`), the pnpm audit
   (`audit`) and Lighthouse with the Astro project, plus `npm` (pnpm) in
   `dependabot.yml`; create the Vercel project.
