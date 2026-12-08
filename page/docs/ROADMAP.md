# Roadmap (mikairo-page)

Last updated: 10-11-2026

> **No Phase 2 work starts until every MVP item is complete.**

Landing part of the roadmap. The full roadmap, with Phase 2, Phase 3+ and the
backlog of ideas, is
[`mikairo-docs/docs/ROADMAP.md`](https://github.com/lumina-w/mikairo-docs/blob/main/docs/ROADMAP.md);
this file only lists what changes in this repository and never adds items of
its own.

## Contents

<!-- toc -->
- [MVP (landing deliverables)](#mvp-landing-deliverables)
- [Phase 2 and later](#phase-2-and-later)
- [Future proposal: shared product catalog](#future-proposal-shared-product-catalog)
- [Engineering standards adoption (audit 2026-12-07)](#engineering-standards-adoption-audit-2026-12-07)
  - [1. Agent and git flow text](#1-agent-and-git-flow-text)
  - [2. Enforcement layers](#2-enforcement-layers)
  - [3. Path standard](#3-path-standard)
  - [4. Pull request flow into dev (wiring)](#4-pull-request-flow-into-dev-wiring)
  - [5. Promotion and release](#5-promotion-and-release)
  - [7. Container dependencies](#7-container-dependencies)
  - [8. AI agents](#8-ai-agents)
  - [10. Environment](#10-environment)
  - [Documentation standard](#documentation-standard)
  - [Security testing (Page)](#security-testing-page)
  - [UI library](#ui-library)
<!-- tocstop -->

## MVP (landing deliverables)

- [ ] Repository setup: `dev` and `stg`, branch protection, `@lumina-w/dev-standards`, CI callers (`shared-ci-astro.yml`, pnpm audit, gitleaks, Lighthouse, commitlint, PR title, base validation)
- [x] Astro skeleton with the `terracore-page` stack (without Tailwind), localized routes, tokens
- [ ] Vercel project (production from `main`, preview from `stg`), `vercel.json` with headers and CSP
- [x] Visual design delivered by the owner
- [x] Home page sections of `docs/content-structure.md`, with final copy from the owner
- [x] Waitlist: landing form submitted directly to OS
- [x] WhatsApp contact link with the prefilled message (footer, as in the design)
- [ ] Legal pages in both languages from standard templates (MVP item 15): built; NIT, effective date and legal review pending
- [x] SEO: metadata, JSON-LD, sitemap, robots, llms.txt
- [ ] Unit, E2E and Lighthouse checks green: unit and E2E green locally; Lighthouse pending in CI

## Phase 2 and later

Not planned here. See the main roadmap.

## Future proposal: shared product catalog

- When approved, read public product facts at runtime without a redeploy, respecting Spanish and English, release availability and stale-data fallback. Display prices only when the product offer is approved and billing exists. See `mikairo-docs/docs/ROADMAP.md`.

## Engineering standards adoption (audit 2026-12-07)

Read-only audit of this repository against engineering-standards v1.14.1, taken on 2026-12-08 (UTC). Each item is a gap to close, normally through the repository's `Adopt engineering-standards` issue. Branch protection details (reviews, admins, push allowlist) could not be read and are not listed.

### 1. Agent and git flow text

- [ ] `CLAUDE.md` imports only `@.claude/shared-git-flow.md` (line 102).

### 2. Enforcement layers

- [ ] Layer 1: no `@lumina-w/dev-standards`, no `prepare`, no dev container.
- [ ] Layer 2: no `guard_*` hooks in `.claude/settings.json`.

### 3. Path standard

- [ ] `paths / ...` is not a required check on dev (0.35.0 Adoption) - add to `extra_required_checks`.
- [ ] ESLint config has no `no-restricted-imports` `^\.{1,2}/`.

### 4. Pull request flow into dev (wiring)

- [ ] `dev-standards-ref: v0.6.0`.
- [ ] `validate-pr-base.yml` lacks `auto_merge_enabled`.
- [ ] CODEOWNERS `* @wavival`.

### 5. Promotion and release

- [ ] Promotion failing since 12-05 (47554607179, 47685412842, 47944991762: "PR head moved ... while waiting", E2E pending); draft promotion PR #32 by wavival; stg/main on `agents@v4`, still with `.github/dependabot.yml`.
- [ ] No `release.yml` / `shared-release-flow.yml`; no tags.

### 7. Container dependencies

- [ ] No Dockerfile (`deps`/`dev`/`build`/`runtime`) and no compose; `shared-ci-astro.yml` runs without `test-image-target`.
- [ ] No `.devcontainer/`.
- [ ] Vercel deploys through its Git integration; no `vercel deploy --prebuilt` from the `build` stage.
- [ ] Dependabot PR #105 ("bump the npm group", 12-07 20:33 UTC) still open although Renovate replaces Dependabot - close it and keep Dependabot version updates off.

### 8. AI agents

- [ ] Adoption issue #107 open (v1.3.0 ... v1.14.0); agent run 47931800866 failed on max turns (85 > 80); draft PR #110 stuck; PR #37 (wavival, auto-merge armed) not merging.

### 10. Environment

- [ ] `astro dev --host 127.0.0.1 --port 4321` without Docker or `page.mikairo.localhost`; `.env.example` `PUBLIC_SITE_URL=https://kairo.co` (stale domain, issue #27 open) - run in compose on the standard host and use `https://mikairo.co`. Port 4321 OK.

### Documentation standard

- [ ] README not the template (no badges, Contents, Environments, Deployment, Security, License).
- [ ] files without table of contents.
- [ ] AGENTS.md/CLAUDE.md not in template structure (commands in `CLAUDE.md ## Commands` line 66).
- [ ] SECURITY.md not the template.
- [ ] CONTRIBUTING.md lacks "Branches and commits".
- [ ] LICENSE custom text.
- [ ] No `shared-docs-check.yml` caller.

### Security testing (Page)

- [ ] gitleaks only on PR.
- [ ] Node audit only on PR, no weekly schedule.
- [ ] No DAST baseline (after deploy and weekly against `https://mikairo.co`).

### UI library

- [ ] No `@lumina-w/*-ui` dependency; 60 own Astro components in `src/components/{atoms,...,templates}` while mikairo-ui exports `./astro/*` - consume the library.
