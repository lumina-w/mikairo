# Roadmap

Last updated: 28-12-2026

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
<!-- tocstop -->

## MVP

Status: build phase, one monorepo (ADR 0018). The `api` side of product
items 1 to 18 is built (every contract operation served; flow by flow detail
in `api/docs/roadmap.md`). The `web` side was built on the visual design of
`design/` and is being redone flow by flow on `@mikairo/ui`. The landing is
built in `page`. Product items stay open until confirmed against
`quality/definition-of-done.md`.

### Foundations

- [ ] Repository setup: `dev` and `stg` branches (created 09-11-2026),
      shared workflow callers of `lumina-w/engineering-standards`, default
      branch `dev`, branch protection from `@lumina-w/dev-standards`, secrets
      (`AUTOMERGE_APP_PRIVATE_KEY`, `GITLEAKS_LICENSE`)
- [x] API contract approved: `api/openapi.yaml`, `api/endpoints.md`,
      `data-model/erd.md` (approved by the owner 09-11-2026)
- [x] `api`: Django project skeleton, apps of
      `architecture/backend-modules.md`, settings per environment, Docker
      files, CI (ruff, mypy, pytest with Postgres and Redis, pip-audit,
      bandit, schema contract test), `.env.example`, `accounts` with full
      authentication
- [ ] `web`: Vite + React + TypeScript skeleton with pnpm, Tailwind,
      vite-plugin-pwa, Dexie schema, react-i18next, CI caller
      (`shared-ci-vite-react.yml`). Built in mikairo-front PR 2 with its own
      `ci.yml` (lint, types, tests, build, budget, audit, gitleaks, e2e);
      the shared caller is not used yet (now the `web` jobs of the root
      `ci.yml`)
- [ ] `page`: landing, localized routes, external waitlist form and
      WhatsApp contact built; legal review, remaining CI checks and Vercel
      project pending (see `page/docs/roadmap.md`)
- [ ] Product guide site in `docs/` (ADR 0014): built in
      Spanish and English and merged into `dev`; waits for
      the Vercel project, the `DOCS_DOMAIN` record and the screenshots
- [ ] Deployment: VPS Compose project for `stg`, proxy with TLS, backups
      (`deploy/docs/vps-hostinger.md`). The scripts, the backup and restore
      tests and the CD workflows are in `deploy/` and `.github/workflows/` (10-11-2026); the
      item waits for the VPS, the Cloudflare rules and the GitHub
      environments with the deploy secrets

### Product items (numbering follows `product/mvp-scope.md`)

- [ ] 1. Accounts: email + password with verification and recovery through
      Brevo, Google sign-in, timezone, week start day, per-user isolation
- [ ] 2. Life areas: the fixed tree, "Otro" subcategories, labels (R21 to R24)
- [ ] 3. Habits: types, link modes, units, minimum and target, frequencies,
      multiple logs, reminders (local notifications), archive status
- [ ] 4. Offline logging: Dexie tables, outbox, `/sync/` push and pull,
      client-UUID idempotency, last-write-wins, sync report
- [ ] 5. Compliance rules R1 to R6
- [ ] 6. Archive proposal (R8)
- [ ] 7. Milestones (R9)
- [ ] 8. Reports of each week, month and quarter (R11, R29)
- [ ] 9. Week header (R12)
- [ ] 10. Google Calendar integration: OAuth, encrypted tokens, calendar
      selection, incremental sync every 15 minutes, manual sync, orphan
      handling (R14), connector interface
- [ ] 11. Sessions module: presets, state machine, timestamp-based timer,
      focus minutes summed per habit (R15 to R17), session plans (R27),
      local notifications, iOS notes
- [ ] 12. Views (`product/navigation.md`): Today, Goals, Habits (with the
      archive), Sessions, Stopwatch, Calendar (week and month), Reports,
      Settings
- [x] 13. CSV import: removed from the MVP on 18-12-2026 (see Phase 2)
- [ ] 14. Gamification: coins (R18), streak freeze (R19), configurable
      parameters
- [ ] 15. Privacy: export, account deletion, privacy policy (Law 1581, GDPR
      ready), Habeas Data authorization, terms, in both languages
- [ ] 16. Internal commercial integration with Lúmina OS (ADR 0015, pilot
      of LW-STD-IPI): `api` built (`commercial` app); Cloudflare Access rule
      and privacy policy update pending
- [ ] 17. Goals and plans: SMART goals, metrics, horizons, backlogs (ADR
      0019, ADR 0020)
- [ ] 18. Stopwatch (R28)
- [x] 19. Vision: objectives, checkpoints and the planning window (ADR 0021,
      R32 to R34, flow 21). Built on 28-12-2026
- [x] 20. Action plans: tasks, then routines with the "X times a month"
      frequency, then savings (ADR 0021, R35 to R37). Tasks built (flow 22); routine
      and monthly frequency built (flow 23); savings built (flow 24)
- [x] 21. Quarterly review of the vision (ADR 0021, R38, flow 25), and Vision as
      its own module (flow 26). Built on 28-12-2026

### Quality and release

- [ ] Test suites of `quality/testing-strategy.md` in place with rule-named
      tests
- [ ] Threat model mitigations marked MVP verified
- [ ] Manual release checks executed on staging
- [ ] `api/docs/VARIABLES.md` resolved: subdomains confirmed (10-11-2026), VPS region
- [ ] Production deployment and first release tag

## Phase 2

Starts only when every MVP checkbox above is checked. Listed, not designed.

- Server-side push reminders (Web Push), replacing or complementing local
  notifications; requires a `push` handler in the service worker and
  subscription storage.
- Weekly report as PDF (and by email).
- Garden as visual gamification: each habit is a plant, coins buy plants.
- AI chatbot to analyze the user's data.
- AI chat with Claude that proposes goals and habits from what the user
  describes, as drafts the user adds, edits or discards; it never saves on its
  own (owner idea, 28-12-2026, no date).
- Google Fit integration (a new provider in `integrations`; logs with
  `source = integration`).
- Microsoft Calendar integration (a new provider in `integrations`).
- OKroot integration, read-only: water, meals and calories (ADR 0021).
- Detailed routines: sets, repetitions, weights and nutrition values.
- Habit import from a CSV or `.xlsx` file (left the MVP on 18-12-2026).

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
