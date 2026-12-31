# CLAUDE.md

Guidance for Claude Code when working in `web/`, the React PWA component of
the Mi Kairo monorepo by Lúmina W. Repository-wide rules (agent standard, git
flow, commits, CI, CD, release, deploy) live in the root `CLAUDE.md` and
`AGENTS.md` and are not repeated here; the root file wins where they overlap.
`AGENTS.md` in this folder carries the same component rules in a generic
form. Paths below are relative to `web/` unless they start with another
component folder.

## Contents

<!-- toc -->
- [Status](#status)
- [Read before acting](#read-before-acting)
- [Scope](#scope)
- [Rules](#rules)
- [Commands](#commands)
- [Working here](#working-here)
- [Done criteria](#done-criteria)
<!-- tocstop -->

## Status

Build phase (opened 09-11-2026). The visual design handoff is in
`ui/docs/design/` and is the visual source of truth; the API contract
(`api/openapi.yaml`, the only copy, owned by `api`) is the data source of
truth.

## Read before acting

1. The root `CLAUDE.md`.
2. `api/docs/VARIABLES.md` (the `APP_NAME` rule).
3. `api/docs/product/mvp-scope.md`, `business-rules.md`, `glossary.md`.
4. `web/docs/frontend-architecture.md` and, in `api/docs/architecture/`,
   `offline-sync.md`, `sessions-module.md` and `i18n.md`.
5. `api/openapi.yaml` for every call the change makes.
6. `ui/docs/design/` (tokens, components, screens, motion, responsive,
   accessibility) for every visual change.
7. The rest of `web/docs/`.

## Scope

- The PWA: routes, views, components, local database, outbox, service worker
  configuration, translations of the app.
- Never: server code, landing content, visual design decisions without a
  design source.

## Rules

- **MVP only.** No Phase 2 work (server push, PDF, garden, AI chatbot, Google
  Fit, Microsoft Calendar, `.xlsx`, projects and tasks) and no placeholders
  for it.
- **English only** in code, comments, docs, commits and PRs. Every
  user-facing string is a translation key with `es` and `en` values.
- **Offline first.** Every view reads from Dexie; every write goes through the
  outbox with a `client_id` (UUID v4) and `updated_at`. A feature that needs
  the network says so in the UI and in its PR.
- **Timers from timestamps.** Never count time with `setInterval`; compute
  from `started_at` and the pause history.
- **Security first.** No token in JavaScript: the session is an `httpOnly`
  cookie; send the CSRF header on writes; no secrets in the bundle (only
  public `VITE_*` values); wipe IndexedDB on logout and account switch.
- **Rules mirror.** Client-side computations (period value, met, streak, at
  risk, week header) live in one pure module named after the rule ids, tested
  with the shared fixtures; the server result replaces them after sync.
- **The product name** comes from `VITE_APP_NAME`; never hardcode "Mi Kairo".
- **No visual design invented here.** Only tokens of the handoff (no colors,
  sizes or spacing written by hand). States the handoff lacks are composed
  from existing components and tokens.
- **Library components only.** Screens are built from `@mikairo/ui` (the
  `ui` workspace package, imported from its `dist/`; its tokens, theme and
  base styles are loaded in `src/app/styles/app.css`). A missing component is
  asked of the `ui` component, never made here. Every screen and every
  loading state (`PageLoading`, through `src/app/layout/page-loader.tsx`)
  uses it since 24-12-2026, and web keeps no component kit of its
  own (`src/shared/ui/` is gone). Pages live in `src/features/<module>/`.
- **One button per variant.** A section (a card, a banner, a form footer) never
  shows two buttons of the same variant (owner, 28-12-2026): the main action is
  `primary`, the next `secondary`, the third `ghost`; deleting is `dangerGhost`.
- **Buttons run right to left.** In a row the `primary` is at the far right, the
  secondary to its left, then `ghost` or `dangerGhost`, the group aligned to the end
  (`justify="end"`); the DOM order is ghost, secondary, primary, never reversed
  with CSS; stacked full-width buttons keep the primary on top (owner, 30-12-2026).
- **Steps are never tabs.** Anything done in order (sign up, onboarding, creating
  or editing in a dialog) shows its steps with `StepProgress`, alone or inside
  `StepDialog` and `OnboardingTemplate`, and its button stays disabled, with the
  reason, until the step is complete (owner, 29-12-2026). `Tabs` is only for
  panels opened in any order: a goal's detail, reports, settings.
- **One page frame.** Every page the navigation opens uses `MainPage`
  (`src/app/layout/main-page.tsx`), which follows the rules in the PageTemplate
  docs page of `ui`; a new one is added to `main-pages.test.tsx`. Its title line is sticky, so nothing
  else in a page sticks to the top of the window.
- **Breadcrumb always in sight.** Every page inside a module passes its trail in
  `breadcrumb` of `PageTemplate` (title, description, breadcrumb), never in the
  content, from the main page of the module to the page itself; main pages have
  none (owner, 31-12-2026). `inner-pages.test.ts` checks it. A summary dialog
  passes its trail in `path` of `DetailDialog`, also from the main page.
- **Today is closed** (owner, 30-12-2026): no agent edits `src/features/today/`
  or its texts, or changes how that page renders. If a change needs to touch
  it, stop and ask the owner first, saying what would change and why.
- **Summary first, page behind it.** A habit, a goal or an objective opens in its
  summary dialog from every page, its main page included, and the dialog links to
  its full page; forms and short actions are always dialogs (owner, 30-12-2026). The rules are in
  `web/docs/frontend-architecture.md`, "Pages and dialogs".
- **History is one list** (owner, 31-12-2026): every list of past things uses plain
  rows, newest first, one filter and pages, never cards or groups. The format is
  in `web/docs/frontend-architecture.md`, "History".
- **Contract first.** No endpoint, field or enum outside `api/openapi.yaml`.
  A missing field is reported as a contract change, never worked around with
  fixed data. `src/shared/api/schema.gen.ts` and `src/mocks/examples.gen.json`
  are generated from the contract, never edited by hand.
- Dates are `DD-MM-YYYY` in documentation; no em dashes.

## Commands

Run from the repository root after `pnpm run setup`; each script runs in the
`web` service of `compose.yml` (`scripts/node-container.sh`). The root
`pnpm run lint`, `typecheck`, `test`, `build` and `format:check` run every
component through Turborepo; the table is this component alone.

| What | Command |
|---|---|
| Dev server (mocks per `VITE_MOCKS`) | `pnpm run dev:web` (Compose service `web`, `http://app.mikairo.localhost:5174`) |
| Build | `pnpm --filter web run build` (typecheck plus `vite build`) |
| Lint | `pnpm --filter web run lint` |
| Format check | `pnpm --filter web run format:check` |
| Typecheck | `pnpm --filter web run typecheck` |
| Unit and component tests | `pnpm --filter web run test` (`test:coverage` for the thresholds) |
| E2E with axe | `pnpm --filter web run test:e2e` |
| E2E on a production build (`*.build.spec.ts`: the offline cold start served by the service worker) | `pnpm --filter web run test:e2e:build` (builds into `dist/e2e`, then `vite preview` on port 4174) |
| API types from the contract | `pnpm --filter web run api:types` (root alias `pnpm run web:types`); `pnpm --filter web run api:check` fails when they are stale |
| Sync the handoff strings | `pnpm --filter web run i18n:sync` (reads `ui/docs/design/i18n`; `KAIRO_DESIGN_DIR` overrides the design folder) |
| Bundle budget (200 KB gzip) | `pnpm --filter web run size` after a build |
| Audit | `pnpm --filter web run audit` |
| Production image (unprivileged Nginx on 8080) | `docker build --target runtime --build-arg NODE_VERSION=$(cat .nvmrc) --file web/Dockerfile .` from the repository root |

With mocks off the dev server proxies `/api` to `VITE_DEV_API_PROXY`
(`http://api:8000`, the api service on `mikairo-net`); the browser stays on
`http://app.mikairo.localhost:5174`, same origin as production. Dependencies: `pnpm add --filter web <package>`; never
npm or yarn.

CI jobs of this component in `.github/workflows/ci.yml`: `web / verify`,
`web / end-to-end and accessibility` and `web / production image`. The image
`ghcr.io/lumina-w/mikairo-web` is built and deployed by `cd.yml`; releases are
tagged `web-vX.Y.Z` with the changelog in `web/CHANGELOG.md`.

## Working here

**Allowed without asking:** reading files, `git status`, `git log`,
`git diff`, `git branch -a`, and the commands above.

**Never do:** store a token in `localStorage` or `sessionStorage`; cache
authenticated API responses in the service worker; start Phase 2 work; copy
TerraCore code or content. The repository-wide limits (no push to `dev`, `stg`
or `main`, no merge, no committed `.env`) are in the root `CLAUDE.md`.

## Done criteria

The done criteria of the root `CLAUDE.md`, with the commands above green for
this component. Work that stays pending goes to the root
`ROADMAP.md`.
