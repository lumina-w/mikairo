# Roadmap

Last updated: 01-12-2026

> **No Phase 2 work starts until every MVP item is complete.**

This is the only place where anything outside the MVP is written down. Items
here are not designed, estimated or started until their phase begins. The MVP
scope with acceptance criteria is `product/mvp-scope.md`; this page tracks
delivery.

## Contents

<!-- toc -->
- [MVP](#mvp)
  - [Foundations](#foundations)
  - [Product items (numbering follows `product/mvp-scope.md`)](#product-items-numbering-follows-productmvp-scopemd)
  - [Quality and release](#quality-and-release)
- [Phase 2](#phase-2)
- [Phase 3 and later](#phase-3-and-later)
- [Backlog of ideas](#backlog-of-ideas)
- [How this file changes](#how-this-file-changes)
- [Engineering standards adoption (audit 2026-12-07)](#engineering-standards-adoption-audit-2026-12-07)
  - [1. Agent and git flow text](#1-agent-and-git-flow-text)
  - [2. Enforcement layers](#2-enforcement-layers)
  - [3. Path standard](#3-path-standard)
  - [4. Pull request flow into dev (wiring)](#4-pull-request-flow-into-dev-wiring)
  - [5. Promotion and release](#5-promotion-and-release)
  - [7. Container dependencies](#7-container-dependencies)
  - [8. AI agents](#8-ai-agents)
  - [10. Environment and API reference](#10-environment-and-api-reference)
  - [Documentation standard](#documentation-standard)
  - [Settings and metadata](#settings-and-metadata)
  - [Security testing (Docs)](#security-testing-docs)
  - [UI library](#ui-library)
<!-- tocstop -->

## MVP

Status: build phase. The backend side of product items 1 to 15 is built and
merged into `mikairo-back` `dev` (every contract operation served). The PWA
side is built and merged into `mikairo-front` `dev` on the visual design of
`design/`. The landing is built in `mikairo-page` `dev`. Product items stay
open until confirmed against `quality/definition-of-done.md`.

### Foundations

- [ ] Repository setup: `dev` and `stg` branches (created 09-11-2026),
      shared workflow callers of `lumina-w/engineering-standards`, default
      branch `dev`, branch protection from `@lumina-w/dev-standards`, secrets
      (`AUTOMERGE_APP_PRIVATE_KEY`, `GITLEAKS_LICENSE`)
- [x] API contract approved: `api/openapi.yaml`, `api/endpoints.md`,
      `data-model/erd.md` (approved by the owner 09-11-2026)
- [x] `mikairo-back`: Django project skeleton, apps of
      `architecture/backend-modules.md`, settings per environment, Docker
      files, CI (ruff, mypy, pytest with Postgres and Redis, pip-audit,
      bandit, schema contract test), `.env.example`, `accounts` with full
      authentication
- [ ] `mikairo-front`: Vite + React + TypeScript skeleton with pnpm, Tailwind,
      vite-plugin-pwa, Dexie schema, react-i18next, CI caller
      (`shared-ci-vite-react.yml`). Built in mikairo-front PR 2 with its own
      `ci.yml` (lint, types, tests, build, budget, audit, gitleaks, e2e);
      the shared caller is not used yet
- [ ] `mikairo-page`: landing, localized routes, external waitlist form and
      WhatsApp contact built; legal review, remaining CI checks and Vercel
      project pending (see `mikairo-page/docs/roadmap.md`)
- [ ] Product guide site at the root of `mikairo-docs` (ADR 0014): built in
      Spanish and English and merged into `dev`; waits for
      the Vercel project, the `DOCS_DOMAIN` record and the screenshots
- [ ] Deployment: VPS Compose project for `stg`, proxy with TLS, backups
      (`deployment/vps-hostinger.md`). The scripts, the backup and restore
      tests and the CD workflows are in `mikairo-back` `dev` (10-11-2026); the
      item waits for the VPS, the Cloudflare rules and the GitHub
      environments with the deploy secrets

- [ ] Internal commercial integration with Lúmina OS (product item 16, ADR
      0015, pilot of LW-STD-IPI 1.0.0): design approved 01-12-2026;
      `mikairo-back` implementation, Cloudflare Access rule and privacy
      policy update pending

### Product items (numbering follows `product/mvp-scope.md`)

- [ ] 1. Accounts: email + password with verification and recovery through
      Brevo, Google sign-in, timezone, week start day, per-user isolation
- [ ] 2. Categories
- [ ] 3. Habits: types, link modes, units, minimum and target, frequencies,
      multiple logs, reminders (local notifications), archive status
- [ ] 4. Offline logging: Dexie tables, outbox, `/sync/` push and pull,
      client-UUID idempotency, last-write-wins, sync report
- [ ] 5. Compliance rules R1 to R6
- [ ] 6. Automatic archive (R8)
- [ ] 7. Milestones (R9)
- [ ] 8. Weekly report (R11)
- [ ] 9. Week header (R12)
- [ ] 10. Google Calendar integration: OAuth, encrypted tokens, calendar
      selection, incremental sync every 15 minutes, manual sync, orphan
      handling (R14), connector interface
- [ ] 11. Sessions module: presets, state machine, timestamp-based timer,
      focus minutes into logs (R15 to R17), local notifications, iOS notes
- [ ] 12. Views: Today, Week, Monthly calendar, Sessions, Dashboard (filters,
      indicators, bars, donut, line, heatmap, planned vs logged, focus
      minutes), Archive, Settings
- [ ] 13. CSV import with template, validation and per-row report (R20)
- [ ] 14. Gamification: coins (R18), streak freeze (R19), configurable
      parameters
- [ ] 15. Privacy: export, account deletion, privacy policy (Law 1581, GDPR
      ready), Habeas Data authorization, terms, in both languages

### Quality and release

- [ ] Test suites of `quality/testing-strategy.md` in place with rule-named
      tests
- [ ] Threat model mitigations marked MVP verified
- [ ] Manual release checks executed on staging
- [ ] `docs/VARIABLES.md` resolved: subdomains confirmed (10-11-2026), VPS region
- [ ] Production deployment and first release tag

## Phase 2

Starts only when every MVP checkbox above is checked. Listed, not designed.

- Server-side push reminders (Web Push), replacing or complementing local
  notifications; requires a `push` handler in the service worker and
  subscription storage.
- Weekly report as PDF (and by email).
- Garden as visual gamification: each habit is a plant, coins buy plants.
- AI chatbot to analyze the user's data.
- Google Fit integration (a new provider in `integrations`; logs with
  `source = integration`).
- Microsoft Calendar integration (a new provider in `integrations`).
- `.xlsx` import in addition to CSV.
- Projects and tasks module connected to calendar blocks and focus sessions.

## Phase 3 and later

- Paid plans and per-plan limits (billing app, payment provider, plan gating).
- Other integrations (to be listed when Phase 3 planning starts).

## Backlog of ideas

Free-form list for ideas the owner adds. Nothing here has a phase until it is
moved above.

- (empty)

## How this file changes

- An MVP checkbox is ticked in the PR that completes the item, with a link to
  the PR or release.
- Phase 2 and later items only move or get a one-line note; no sub-items, no
  acceptance criteria until their phase starts.
- The "Last updated" date changes with every edit, format `DD-MM-YYYY`.

## Engineering standards adoption (audit 2026-12-07)

Read-only audit of this repository against engineering-standards v1.14.1, taken on 2026-12-08 (UTC). Each item is a gap to close, normally through the repository's `Adopt engineering-standards` issue. Branch protection details (reviews, admins, push allowlist) could not be read and are not listed.

### 1. Agent and git flow text

- [ ] `AGENTS.md` never names `.agents/agent-standard.md`.
- [ ] `CLAUDE.md` imports only `@.claude/shared-git-flow.md` (line 200).

### 2. Enforcement layers

- [ ] Layer 1 not installed (no dev-standards package, no dev container).
- [ ] Layer 2 not registered.

### 3. Path standard

- [ ] No `shared-no-parent-paths.yml` caller.
- [ ] No `@/*` path in `tsconfig.json`, no ESLint rule; 19 relative imports in `src/`.

### 4. Pull request flow into dev (wiring)

- [ ] `dev-standards-ref: v0.6.0`.
- [ ] `validate-pr-base.yml` lacks `auto_merge_enabled`.
- [ ] CODEOWNERS `* @wavival`.

### 5. Promotion and release

- [ ] Promotion failing since 12-05 (47554892388, 47685964570, 47946060646); draft PRs #43 (dev->stg) and #44 (stg->main) by wavival; stg/main on `agents@v4` with `.github/dependabot.yml`.
- [ ] No `release.yml` / `shared-release-flow.yml`; no tags.

### 7. Container dependencies

- [ ] No Dockerfile/compose; CI without `test-image-target`.
- [ ] No `.devcontainer/`.
- [ ] Vercel Git deploy, not `--prebuilt` from the `build` stage.

### 8. AI agents

- [ ] Adoption issue #62 open (v1.7.0 ... v1.14.0); PRs #57 (Renovate adoption, though `renovate.json` already exists) and #52 (CONTRIBUTING, already identical on dev) open with auto-merge armed - close or merge them.

### 10. Environment and API reference

- [ ] `astro dev --host 127.0.0.1 --port 4402` without Docker or `docs.mikairo.localhost`. Port 4402 OK.
- [ ] `docs/api/endpoints.md` and `docs/api/internal-commercial.md` publish the API and the internal Lúmina OS API in a public `*-docs` repo (API reference standard section 3.3) - move to `mikairo-back` or `luminaw-os-back`.

### Documentation standard

- [ ] README opens `# mikairo-docs`, not `# Mi Kairo Docs`, and does not repeat the description; not the template.
- [ ] Markdown files without table of contents.
- [ ] AGENTS.md/CLAUDE.md not in template structure.
- [ ] SECURITY.md not the template.
- [ ] LICENSE custom text.
- [ ] No `shared-docs-check.yml` caller.
- [ ] `.env.example` drift: `CATALOG_API_URL`, `PUBLIC_APP_URL`, `PUBLIC_CONTACT_WHATSAPP`, `PUBLIC_SITE_URL`, `PUBLIC_SUPPORT_EMAIL` documented nowhere; `INTERNAL_COMMERCIAL_*` (5) documented but absent.

### Settings and metadata

- [ ] Website `https://docs.mikairo.co` does not respond (repo-sync 47955380805: "does not respond, left unchanged").
  The zone `mikairo.co` in Cloudflare has no `docs` record at all, while `astro.config.mjs` builds for `https://docs.mikairo.co`. Missing: add `docs.mikairo.co` to this repository's Vercel project and create the CNAME that Vercel gives in Cloudflare. Depends on: the owner (Vercel team `luminaw` and Cloudflare DNS).

### Security testing (Docs)

- [ ] gitleaks only on PR.
- [ ] Node audit only on PR, no weekly schedule.
- [ ] No DAST baseline.

### UI library

- [ ] No `@lumina-w/*-ui` dependency; 35 own components in `src/components`.
