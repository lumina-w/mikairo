# Roadmap (mikairo-front)

Last updated: 10-11-2026

> **No Phase 2 work starts until every MVP item is complete.**

Frontend part of the roadmap. The full roadmap, with Phase 2, Phase 3+ and the
backlog of ideas, is
[`mikairo-docs/docs/ROADMAP.md`](https://github.com/lumina-w/mikairo-docs/blob/main/docs/ROADMAP.md);
this file only lists what changes in this repository and never adds items of
its own.

## Contents

<!-- toc -->
- [MVP (frontend deliverables)](#mvp-frontend-deliverables)
- [Phase 2 and later](#phase-2-and-later)
- [Future proposal: shared product catalog](#future-proposal-shared-product-catalog)
- [Engineering standards adoption (audit 2026-12-07)](#engineering-standards-adoption-audit-2026-12-07)
  - [1. Agent and git flow text](#1-agent-and-git-flow-text)
  - [2. Enforcement layers](#2-enforcement-layers)
  - [3. Path standard](#3-path-standard)
  - [4. Pull request flow into dev (wiring)](#4-pull-request-flow-into-dev-wiring)
  - [5. Promotion and release](#5-promotion-and-release)
  - [6. Delivery](#6-delivery)
  - [7. Container dependencies](#7-container-dependencies)
  - [8. AI agents](#8-ai-agents)
  - [10. Environment](#10-environment)
  - [Documentation standard](#documentation-standard)
  - [Security testing (App)](#security-testing-app)
  - [UI library](#ui-library)
<!-- tocstop -->

## MVP (frontend deliverables)

- [ ] Repository setup: `dev` and `stg`, branch protection, `@lumina-w/dev-standards`, CI callers (`shared-ci-vite-react.yml`, gitleaks, audit, Lighthouse, commitlint, PR title, base validation): own `ci.yml` calls `kairo-frontend-ci.yml` for lint, types, tests, build, budget, audit and e2e with a `ci / gate`; gitleaks remains a separate shared check; Lighthouse in CI and the GitHub settings are pending
- [x] Vite + React + TypeScript skeleton, Tailwind, router and guards
- [x] API client with CSRF and problem details
- [x] Dexie schema, outbox, push and pull client, sync report (item 4)
- [ ] Rule mirror module with shared fixtures (items 5, 9): module and tests done; the shared fixtures (`mikairo-docs/docs/quality/fixtures/`) do not exist yet
- [x] Auth screens and Google sign-in (item 1)
- [x] Categories and habit form, reminders (items 2, 3)
- [x] Today, Week, Monthly calendar views (items 5 to 9, 12)
- [x] Sessions view, timer from timestamps, local notifications (item 11)
- [x] Calendar settings: connect, select, sync now, disconnect (item 10)
- [x] Dashboard with filters, charts and heatmap (item 12)
- [x] Archive view (item 6)
- [x] CSV import screen (item 13)
- [x] Gamification settings: coins, streak freeze (item 14)
- [x] Privacy settings: export, deletion, cancelling a deletion at sign-in
  and the sensitive data consent switch (item 15)
- [x] PWA: manifest, service worker, update prompt, install prompt, iOS notes
- [x] Translations `es` and `en` complete

## Phase 2 and later

Not planned here. See the main roadmap.

## Future proposal: shared product catalog

- When this future work is approved, consume published product data at runtime without a redeploy. Handle stale or unavailable data and offline behavior, respect environment and language, and align any future paid-plan display with backend enforcement. No paid-plan UI is added to the MVP by this proposal. See `mikairo-docs/docs/ROADMAP.md`.

## Engineering standards adoption (audit 2026-12-07)

Read-only audit of this repository against engineering-standards v1.14.1, taken on 2026-12-08 (UTC). Each item is a gap to close, normally through the repository's `Adopt engineering-standards` issue. Branch protection details (reviews, admins, push allowlist) could not be read and are not listed.

### 1. Agent and git flow text

- [ ] `AGENTS.md` never mentions `.agents/agent-standard.md` (0 occurrences) - add the "Mandatory standard" section.
- [ ] `CLAUDE.md` imports only `@.claude/shared-git-flow.md` (line 108) - add `@AGENTS.md` and `@.agents/agent-standard.md`.

### 2. Enforcement layers

- [ ] Layer 1: `package.json` has no `@lumina-w/dev-standards` dependency and no `prepare` script; no dev container - add the package and run `setup.sh` from `prepare`.
- [ ] Layer 2: `.claude/settings.json` has no `guard_*` hooks - run `setup.sh --claude`.
- [ ] code owner review off (CODEOWNERS `* @wavival`, counted in section 4).

### 3. Path standard

- [ ] No `shared-no-parent-paths.yml` caller - add and require.
- [ ] `@/` mapped in `tsconfig.json:29` and `vite.config.ts:98`, but ESLint has no `no-restricted-imports` `^\.{1,2}/` and `src/` has 262 relative imports - add the rule and rewrite.

### 4. Pull request flow into dev (wiring)

- [ ] `dev-standards-ref: v0.6.0` in commitlint and PR title callers - move to the current tag.
- [ ] `validate-pr-base.yml` lacks `auto_merge_enabled`.
- [ ] CI is a local reusable copy `kairo-frontend-ci.yml` (host `pnpm install`, `actions/checkout@v4`, `setup-node@v4`, `docker/build-push-action@v6`) instead of `shared-ci-vite-react.yml` - call the shared workflow with `test-image-target: dev`.
- [ ] CODEOWNERS `* @wavival` - copy the template.

### 5. Promotion and release

- [ ] Promotion failing since 12-03 (47104929090 ... 47946500474, last success 12-02 46834317391); 47946500474 left the PR open with `ci / gate` pending; draft promotion PR #43 by wavival open since 12-05; stg/main still on `agents@v4` (9 refs) and still carry `.github/dependabot.yml` - repair promotion.
- [ ] No `release.yml` / `shared-release-flow.yml`; no tags or releases.

### 6. Delivery

- [ ] No `images` job (`shared-release-image-tags.yml`).
- [ ] Built images are never deployed: the `repository_dispatch` to mikairo-back is gated by `vars.KAIRO_BACK_DISPATCH_ENABLED` and mikairo-back `deploy-on-dispatch.yml` has no run at all; dispatch uses secret `KAIRO_BACK_DISPATCH_TOKEN` (type not verifiable) - enable and verify the front deploy path.

### 7. Container dependencies

- [ ] Last stage is `final`, not `runtime` (`Dockerfile:36`) - rename.
- [ ] Runtime `nginx:alpine` runs as root (no `USER`), no `HEALTHCHECK`, and runs `RUN apk upgrade --no-cache` (forbidden blanket upgrade) - harden.
- [ ] CI runs on the host, not in the `dev` image (local CI) - see section 4.
- [ ] Node version hard-coded in `FROM node:22.23.5-alpine@...` instead of an `ARG` from `.nvmrc` (`22.23.5`).
- [ ] No `.devcontainer/`.

### 8. AI agents

- [ ] Adoption issue #68 open (v1.7.0, 1.9.0, 1.12.0, 1.13.0, 1.14.0); its v1.7.0 PR #71 is blocked by failing `pr-title` and Claude Code Review; PR #44 conflicting (DIRTY) with auto-merge armed - resolve.

### 10. Environment

- [ ] `.env.example` `VITE_DEV_API_PROXY=http://mikairo-back.localhost:8000` (standard host `api.mikairo.localhost`) - align hostnames. Port 5174 OK.

### Documentation standard

- [ ] README lacks badges, Contents, Environments, Configuration, Deployment, Security, License sections of the template.
- [ ] Markdown files without a generated table of contents.
- [ ] AGENTS.md/CLAUDE.md not in template structure (commands in `CLAUDE.md ## Commands` line 64).
- [ ] SECURITY.md not the template (no advisory URL, Supported versions, response, safe harbor).
- [ ] CONTRIBUTING.md lacks "Branches and commits" (open PR #71).
- [ ] LICENSE custom text ("Lúmina W S.A.S."), not the PROPRIETARY template.
- [ ] No `shared-docs-check.yml` caller.

### Security testing (App)

- [ ] gitleaks only on PR (`if: github.event_name == 'pull_request'`).
- [ ] No DAST caller.

### UI library

- [ ] No `@lumina-w/*-ui` dependency and no `.npmrc` for `@lumina-w`; 182 files of own components in `src/shared/ui/{atoms,molecules,organisms,templates}` - build from the Mi Kairo library.
