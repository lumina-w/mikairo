# CLAUDE.md

Guidance for Claude Code when working in `mikairo-front`, the React PWA of
Mikairo by Lúmina W. `AGENTS.md` carries the same rules in a
generic form; the two never contradict each other. This file wins over
`~/.claude/CLAUDE.md` where they overlap.

## Status

Build phase (opened 09-11-2026). The visual design handoff is in
`mikairo-docs/docs/design/` and is the visual source of truth; the API contract
(`contract/openapi.yaml`, copied from `mikairo-docs`) is the data source of
truth. The MVP is built module by module on one branch.

## Read before acting

1. `mikairo-docs/docs/VARIABLES.md` (the `APP_NAME` rule).
2. `mikairo-docs/docs/product/mvp-scope.md`, `business-rules.md`, `glossary.md`.
3. `mikairo-docs/docs/architecture/frontend-architecture.md`,
   `offline-sync.md`, `sessions-module.md`, `i18n.md`.
4. `mikairo-docs/docs/api/openapi.yaml` for every call the change makes.
5. `mikairo-docs/docs/design/` (tokens, components, screens, motion,
   responsive, accessibility) for every visual change.
6. This repository's `docs/` and the latest checkpoint.

## Scope

- The PWA: routes, views, components, local database, outbox, service worker
  configuration, translations of the app.
- Never: server code, landing content, visual design decisions without a
  design source, product-wide documentation (that is `mikairo-docs`).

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
- **The product name** comes from `VITE_APP_NAME`; never hardcode "Mikairo".
- **No visual design invented here.** Only tokens of the handoff (no colors,
  sizes or spacing written by hand). States the handoff lacks are composed
  from existing components and tokens.
- **Atomic design.** `src/shared/ui/` is split into `atoms`, `molecules`,
  `organisms` and `templates`; pages live in `src/features/<module>/`. A level
  only imports from the levels below it.
- **Contract first.** No endpoint, field or enum outside
  `contract/openapi.yaml`. A missing field is reported as a contract change,
  never worked around with fixed data.
- **Conventional Commits** with a mandatory scope; no em dashes; dates
  `DD-MM-YYYY` in documentation.

## Commands

| What | Command |
|---|---|
| Dev server (mocks per `VITE_MOCKS`) | `pnpm dev` (`http://mikairo-front.localhost:5174`) |
| Dev server in Docker (HMR at `http://mikairo-front.localhost:5174`) | `docker compose up --build -V` |
| Production Nginx preview in Docker (`http://mikairo-front.localhost:8080`) | `docker compose --profile preview up --build` |
| Build | `pnpm build` (typecheck plus `vite build`) |
| Lint | `pnpm lint` |
| Format check | `pnpm format:check` |
| Typecheck | `pnpm typecheck` |
| Unit and component tests | `pnpm test` (`pnpm test:coverage` for the thresholds) |
| E2E with axe | `pnpm test:e2e` |
| API types from the contract | `pnpm api:types`; `pnpm api:check` fails when they are stale |
| Sync the contract from mikairo-docs | `KAIRO_DOCS_DIR=../mikairo-docs pnpm api:sync` | <!-- allow-parent-path: sibling mikairo-docs checkout -->
| Sync the handoff strings | `KAIRO_DOCS_DIR=../mikairo-docs pnpm i18n:sync` | <!-- allow-parent-path: sibling mikairo-docs checkout -->
| SVG assets to components | `pnpm svg:components` |
| Bundle budget (200 KB gzip) | `pnpm size` after a build |
| Storybook | `pnpm storybook` |
| Audit | `pnpm audit` |

The package manager is pnpm (decided on 09-11-2026); never npm or yarn.

## Working here

**Allowed without asking:** reading files, `git status`, `git log`,
`git diff`, `git branch -a`, and the commands above.

**Never do:** push to `dev`, `stg` or `main`; merge; commit `.env` or real
values; store a token in `localStorage` or `sessionStorage`; cache
authenticated API responses in the service worker; start Phase 2 work; copy
TerraCore code or content.

## Done criteria

Documentation phase: `mikairo-docs/docs/quality/definition-of-done.md`
("For every change"). Build phase: the same document, "For application code".

## Git

### Shared git flow

<!-- shared-git-flow:start -->

@.claude/shared-git-flow.md

<!-- shared-git-flow:end -->

`.commitlintrc.json` extends `@lumina-w/dev-standards/commitlint` and the
shared flow callers of `lumina-w/engineering-standards` live in `.github/workflows/`,
byte-identical to the other Lúmina W repos. Local hooks: run
`bash <path to dev-standards>/setup.sh` once per clone. GitHub settings that
are still pending: `CONTRIBUTING.md`.
