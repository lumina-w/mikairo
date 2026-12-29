# Roadmap

Pending work on this repository. Each item says what is missing and who it depends on; a closed item is deleted (its history stays in git and the pull requests).

> **No Phase 2 work starts until every MVP item is complete.**

Phase 2, Phase 3+ and the backlog of product ideas live in the product roadmap, [`api/docs/product/roadmap.md`](product/roadmap.md).

## Contents

<!-- toc -->
- [MVP (backend deliverables)](#mvp-backend-deliverables)
- [Vision](#vision)
  - [1. Checks](#1-checks)
  - [2. Privacy](#2-privacy)
  - [3. Before the pull request](#3-before-the-pull-request)
  - [4. Confirmed by the owner](#4-confirmed-by-the-owner)
  - [5. Money in US dollars](#5-money-in-us-dollars)
  - [6. Phase 2](#6-phase-2)
- [Production operations](#production-operations)
- [Phase 2 and later](#phase-2-and-later)
- [Implementation phases](#implementation-phases)
  - [Phase 0. Close the monorepo migration](#phase-0-close-the-monorepo-migration)
  - [Phase 1. Operations in staging and production](#phase-1-operations-in-staging-and-production)
  - [Phase 2. Component library: foundation](#phase-2-component-library-foundation)
  - [Phase 3. Component library: complete the catalog](#phase-3-component-library-complete-the-catalog)
  - [Phase 4. Component library: consumers](#phase-4-component-library-consumers)
  - [Phase 5. Engineering standards backlog](#phase-5-engineering-standards-backlog)
  - [Phase 6. Product MVP closure](#phase-6-product-mvp-closure)
- [Component library (`@mikairo/ui`)](#component-library-mikairoui)
- [Engineering standards adoption (audit 2026-12-07)](#engineering-standards-adoption-audit-2026-12-07)
  - [1. Agent and git flow text](#1-agent-and-git-flow-text)
  - [2. Enforcement layers](#2-enforcement-layers)
  - [3. Path standard](#3-path-standard)
  - [4. Pull request flow into dev (wiring)](#4-pull-request-flow-into-dev-wiring)
  - [5. Promotion and release](#5-promotion-and-release)
  - [6. Delivery](#6-delivery)
  - [7. Container dependencies](#7-container-dependencies)
  - [8. AI agents](#8-ai-agents)
  - [10. Environment and API reference](#10-environment-and-api-reference)
  - [Documentation standard](#documentation-standard)
  - [Settings and metadata](#settings-and-metadata)
  - [Security testing (App)](#security-testing-app)
<!-- tocstop -->

## MVP (backend deliverables)

- [ ] Demo account (`seed_demo`, `demo@example.com`): it stays until the owner says when to remove it (29-12-2026); no session removes it before, not even for the PR into `dev`. When the owner says so: `api/core/management/commands/seed_demo.py` and `seed_demo_data.py`, `api/core/tests/test_seed_demo.py` and the step in [`environment.md`](environment.md).
- [ ] Repository setup: `dev` and `stg`, branch protection (required checks on `dev`), GitHub environments `staging` and `production` with the deploy secrets and variables (`deploy/DEPLOYMENT.md`), `@lumina-w/dev-standards`, CI (`ci.yml` with `gate`, gitleaks, commitlint, PR title, base validation)
- [ ] Onboarding redesign (defined on 18-12-2026; API built, flow 03; the web steps are built on `@mikairo/ui` since 22-12-2026, with the gaps listed in `web/docs/roadmap.md`): personal details with birth date and a minimum age of 18, a password for Google accounts, mandatory profiling questions, a personalized starting point and answers editable in Settings › Profile. Detail: [`product/onboarding.md`](product/onboarding.md). Depends on: the approved copy (es and en) and the life-area tree being seeded for the first habit step.
- [ ] Life-area tree, labels, units, session plans and stopwatch (defined on 18-12-2026, ADR 0020; the API of the tree, labels, units, the habit core of flows 06, 07, 08 and 10, the stopwatch of flow 09 and the calendar connection of flow 12 is built; the backlog and session plans of flows 15 and 16 and the R29 groups of the reports are built too; the CSV import left the MVP; the new navigation waits for its screens): 8 areas, 27 categories and 138 subcategories plus "Otro", labels, 11 units with an informational extra unit, a backlog and a plan per session for calendar habits, a stopwatch for free habits, group evaluation and the new navigation. Detail: [`product/life-area-tree.md`](product/life-area-tree.md), [`product/navigation.md`](product/navigation.md), rules R21 to R31 of [`product/business-rules.md`](product/business-rules.md). Depends on: the English names of the tree and the suggested values, the screen designs, then the data model and the contract.

- [ ] Goals (ADR 0019 section 8, user flows in [`flows/`](flows/README.md)): creating a goal (flow 13) has its API built, with metrics, sub-goals, linked habits and the horizon lock; following and closing it (flow 14: readings, progress against the expected pace, closing window, goal coins, lock, archive and reschedule) has its API built on 19-12-2026, and so has the calendar habit backlog (flow 15: stages, items, order, done, and the plan progress metric) on the same day. The focus session (flow 16: block window, no manual sessions, session plans pushed offline) has its API built on 19-12-2026 too, and so have the reports (flow 17: weekly, monthly and quarterly reports with R29 groups and a live preview, replacing the Dashboard), and so have milestones and notifications (flow 18: milestones in days, weeks or months by frequency, messages by kind and unit, revoked milestones drop their notice, `habit_horizon_closed`, `limit_proposal` and `goal_progress` notices, read notices purged after 90 days). So has the shop (flow 19: coins by frequency and result with a failure deduction, the horizon bonus, freezes per ADR 0019 with four new error codes, and the goal lock repurchase), on 19-12-2026. So has the installable and offline app (flow 20: outcome metric readings pushed offline as `metric_reading`), on 19-12-2026; its web parts (install offer, manifest, persistent storage, pending read marks, sync indicator, installability test) are in `web/docs/roadmap.md`. So has profile and settings (flow 4: the week start history with a transition week, `week_starts` on `/me`), on 19-12-2026; its web screens are built since 21-12-2026. So has account privacy (flow 5: complete export, `export_ready` notice, sensitive consent pause, policy renewal, consent history), on 19-12-2026; its screens wait for their components. So has the revision of flow 6 (create a habit: retry-safe creation with `Idempotency-Key`, a prorated first week, limits of 100 habits, 30 own subcategories and 50 labels), on 20-12-2026; its web screen is built since 22-12-2026, and so are the habit list, detail and edit of flow 7 (`web/docs/roadmap.md`). The other web screens wait for their `@mikairo/ui` components; the web builds them flow by flow (next: flow 8, log the day).
- [ ] Vision and action plans (defined on 28-12-2026, ADR 0021, MVP items 19 to 21, flows 21 to 27): flows 21 to 27 are on `feature/app-improvements`. Everything that is missing is in [Vision](#vision).
- [x] End to end backend audit (20-12-2026): the account purge no longer fails on cascaded rows that write sync tombstones and one failing account no longer blocks the rest; a removed future habit horizon reaches devices as a `habit_horizon` tombstone; pulled habits show the horizon in force today; `DELETE /me` is throttled by `account_delete`; a malformed cursor on the REST lists answers `400 invalid_cursor`; a report and its notice are written in one transaction; `api/uv.lock` relocked (allauth 65.23.2; the `mypy` and `djangorestframework-stubs` pins went back to the locked 1.19.1 and 3.16.9, the newer ones need `django-stubs` 6); dead code removed; contract error codes and the api docs aligned with the code. Its open items were closed by the first beta (next item).
- [x] API first beta (21-12-2026), contract `1.0.0-beta.1`: `SET_NULL` cascades take a new `change_seq` (focus session block and preset, stopwatch log), a concurrent replay of one client id answers the replay, focus session and log `PATCH`/`DELETE` lock the row, all-day events start at the user's local midnight, view logic moved into services and the sync pull query count no longer grows with the habits; tests prove every route refuses anonymous callers and every `{id}` route answers 404 for another user's object; SR-4 absolute session lifetime (180 days) and SR-13 audit retention (one year) enforced; `GoalLock.horizon` choices; catalogs regenerated without obsolete messages (gettext added to the dev image); `PRODUCT_NAME` is Mi Kairo and the catalog seed copy matches the MVP (`seed_catalog --sync` updates existing rows); `api/README.md`. `check --deploy` with production settings is clean (every shared choice set has its own schema name); a security review of the beta changes found nothing.

- [x] Contract: `Problem.current` (`409 stale_update`) is an open object (`additionalProperties: true`) since 23-12-2026, so the generated web type can read the server version without a cast. Left for `web`: regenerate its types and drop the cast.

## Vision

What is missing of the vision, checked against ADR 0021, MVP items 19 to 21, rules R32 to R38 and flows 21 to 27 on 29-12-2026.

Built on `feature/app-improvements`, API and screens: the vision with its cover, objectives, images and checkpoints (flow 21), tasks (22), routine and "X times a month" (23), savings (24), the quarterly review (25), Vision as its own module with the Plan view (26) and the board, the SMART form and the values recorded in Today (27). Tasks, sections and the backlog of a habit are ordered by dragging too (flows 15 and 22). The public guide has its Vision pages in es and en.

### 1. Checks

Passed on the side of the Vision session on 29-12-2026, before the merge with the Today redesign and the habit dialog: the API suite with its coverage gate, the `web` and `ui` unit tests, `web` coverage and its bundle budget, the full e2e suite, and the builds of `web`, `page` and `docs`. After the last fix (amounts in dollars), only the `web` unit tests, its build and the vision, savings, tasks, Today, goals and dragging e2e specs ran again. Walked on the real API: the board, the form, the page of an objective, Today, the closing of a checkpoint with its notices, linking an existing habit, a physical objective from its form, savings in USD and the reviews of the first and the fourth quarter.

- [x] The full suites on the joined branch (29-12-2026, commit `ae2b9035`), outside Docker: api 1551 tests with its coverage gate, types, lint and migrations; ui 3062; web 722 with coverage (branches 76.93%), build and bundle budget (180.3 of 200 KB); page 42 and docs 32, with their builds and e2e; the offline cold start on a production build. `pnpm audit` has no high finding and pip-audit only the accepted one of Pillow.
- [ ] Full web e2e: 197 passed, 3 skipped and 4 failed, all in `e2e/habit-dialog.no-scroll.spec.ts` on the phone (es and en): "areas" overflows 9 px and page 3 of the edition 2 px. They belong to the steps of the habit dialog, still in progress (`web/docs/roadmap.md`, "Steps instead of tabs").
- [ ] CI and the Docker images. Neither has run on this branch.
- [ ] Try the board and the dragging of tasks by hand on a touch tablet and with a screen reader. They were only tested in Chrome: the board with a mouse, the tasks with a mouse and an emulated finger.

### 2. Privacy

- [x] Privacy policy, in es and en (`page/src/content/`), approved by the owner on 29-12-2026 as version 3: it names the birth date, the vision with its images, the amounts, and body values as sensitive data; the Habeas Data policy names the same purposes.
- [ ] Publish it: when the branch reaches production, set `PRIVACY_POLICY_VERSION=3` in `deploy/.env.stg` and `deploy/.env.prod` with the release of `page`, so every account accepts it again. The policy promises notice by email before a change takes effect. Depends on: the owner (VPS).
- [ ] Legal review of both texts before production. Depends on: the owner.
- [ ] If the birth date is ever taken from Google (`GOOGLE_OAUTH_BIRTHDAY_ENABLED`), the section about Google must name it first.

The public guide, beyond the vision:

- [x] Every page in es and en describes the app as it is built (29-12-2026): the first design was still in some thirty pages per language (quick adds, named logs, "Keep logging", automatic consolidation, manual time, own categories, 5 coins per period).

### 3. Before the pull request

- [ ] Approval of the owner to open the PR into `dev`.

### 4. Confirmed by the owner

Decided while building flow 27, not in its twelve decisions, and confirmed by the owner on 29-12-2026:

- [x] A mistaken value can still be deleted from the page of the objective, online. Values are recorded only in Today.
- [x] Contributions and withdrawals can still be made in the page of the savings plan, besides Today. A withdrawal is made only there.
- [x] The board and Plan keep a status filter each: the board starts with its three columns, and Plan with To start and In progress.

### 5. Money in US dollars

- [x] The forms of objectives and goals offer COP and USD (owner, 29-12-2026). The price of a material objective has its own choice of currency; every other measure in money chooses it in the list of units, "Money (COP)" or "Money (USD)". A process takes the currency of its habit or of the savings. Amounts are typed in whole dollars, as in savings, and stored in cents; everything shows dollars. Walked on the real API: an objective in USD, its goal and a value recorded in it.

### 6. Phase 2

Decided with the vision and left out of the MVP: carrying an objective to the next year (flow 25, decision 9), connecting OKroot, read only (ADR 0021 section 8), and sets, repetitions, weights and nutrition values in routines (ADR 0021 section 5).

## Production operations

- [ ] Backups of the repository (`deploy/scripts/backup-db.sh`) and the daily status email are not scheduled: on 27-12-2026 the crontab of `deploy` had neither, only the host-level `~deploy/bin/db-backup.sh`, which covers the production database and not the staging one. `INTERNAL_GATEWAY`, whose absence made the script fail in production, is set now, and so are `BREVO_API_KEY` and `BACKUP_ALERT_EMAIL`. Pending: run the script once in each environment, then `deploy/scripts/install-cron.sh <env>`. Depends on: the owner (VPS).
- [x] Values of `deploy/.env.stg` and `deploy/.env.prod` (27-12-2026): Brevo, Google sign-in, Google Calendar, senders, support and alert mailboxes and the name `Mi Kairo` are set, and `api`, `worker` and `beat` run with them. No required variable is empty. Staging uses `PRIVACY_POLICY_VERSION=2`, like production. Both keys and both Google clients were checked against the providers with calls that send nothing.
- [ ] Try the sign-up email, the Google sign-in and the calendar connection by hand in `stg` and in `prod`; then delete the copies in `~deploy/env-backups/`, which hold secrets. Depends on: the owner.
- [ ] Google consent screen: it is in `Testing`. The name, the home page, the legal links and the first test user are set since 27-12-2026. Pending: every other person who tests must be added as a test user, and before production opens to the public, publishing it and Google's verification of `calendar.readonly`. Depends on: the owner.
- [ ] gunicorn logs `Control server error: Read-only file system: '/app/.gunicorn'` when the api starts, because the container is read-only. Requests are served. Move the control socket to `/tmp` or turn it off.
- [ ] Technical profile in production: the catalog code is on `main`; deploy production, then set `INTERNAL_CATALOG_API_ENABLED`, `CATALOG_PRODUCT_SLUG` and `CATALOG_DOCS_URL` in `deploy/.env.prod`, run `seed_catalog` and `import_technical_profile`, and set `catalog_base_url` in the Lúmina W OS admin. The production proxy must join the network `luminaw-os-mikairo`. Depends on: the owner (VPS). Not verified whether done.

## Phase 2 and later

Not planned here. See the main roadmap.

## Implementation phases

The order in which the pending work of the repository is done. Each phase
names the sections of this file and of the component roadmaps
(`web/docs/roadmap.md`, `ui/docs/roadmap.md`, `page/docs/roadmap.md`,
`docs/roadmap.md`) that hold the detail. A phase starts when the one before
it is done, unless it says otherwise.

### Phase 0. Close the monorepo migration

The monorepo is on `dev` since 13-12-2026 (ADR 0018, pull requests 143 and
146). The repository is `lumina-w/mikairo`; `mikairo-front`, `mikairo-ui`,
`mikairo-page` and `mikairo-docs` are archived. Nothing is promoted or
released yet.

Waiting on the owner:

- [x] VPS: `API_IMAGE_REPOSITORY` and `FRONT_IMAGE_REPOSITORY` name
  `ghcr.io/lumina-w/mikairo-api` and `ghcr.io/lumina-w/mikairo-web` in both
  env files, and both environments run those images (checked on 27-12-2026).
- [ ] The runner group of `mikairo-vps` admits `cd.yml` (it replaces
  `cd-staging.yml`, `cd-production.yml` and `deploy-on-dispatch.yml`).
- [x] GitHub Environments `staging` and `production`: `VITE_SUPPORT_EMAIL` and
  `VITE_PRIVACY_POLICY_URL` are set since 27-12-2026 and reach the web with the
  next build of each environment. `VITE_APP_NAME`, `VITE_API_BASE_URL` and
  `VITE_DEFAULT_LANGUAGE` use the defaults of `cd.yml`.
- [ ] Vercel: one project per site with Root Directory `page` and `docs`. In
  the GitHub Environment `production`: secret `VERCEL_TOKEN`, variables
  `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID_PAGE`, `VERCEL_PROJECT_ID_DOCS`, the
  `PUBLIC_*`, `CONTACT_WHATSAPP` and `CATALOG_API_URL` values of the sites, and
  last `VERCEL_DEPLOY_ENABLED=true` (`sites.yml` only builds until then).
- [ ] Rebuild the sites after a catalog write: `sites.yml` runs by hand today,
  because `CATALOG_REBUILD_WEBHOOK_URLS` sends no GitHub credentials.
- [ ] Branch protection of `dev`: add `audit / pnpm-audit` to the required
  checks (`rules/flow.json`; `security-node.yml` reports it since pull
  request 146).
- [ ] First promotion `dev -> stg -> main`: it deploys the two images and
  creates the first release of each component (`<component>-vX.Y.Z`).
- [ ] Rename the server folders `/opt/mikairo/<environment>/mikairo-back`
  together with `deploy/runner/mikairo-deploy`, or record that they keep the
  old name.

Agent:

- [ ] `deploy/docs/owner-setup.md`, sections 1 and 2, still describe the
  settings of four repositories; rewrite them for one.
- [ ] `docs_repo: mikairo-docs` in `claude.yml` and `qa.yml` names an archived
  repository; point the agents at the documents of this one.
- [ ] The dated checkpoints (09-11-2026, 10-11-2026) left this repository as
  historical material; they go to the internal documentation of Lúmina OS
  (`api/docs/products/mikairo/` in `lumina-w/luminaw`).
- [ ] `web / end-to-end`: the 360 px sweep in `web/e2e/shell.spec.ts` takes
  about 26 s, close to the 30 s local timeout (60 s in CI); split it by
  route.

### Phase 1. Operations in staging and production

Runs with phase 0; most of it waits on the owner.

- [ ] [Production operations](#production-operations): the repository
  backup and the technical profile in production.
- [ ] [6. Delivery](#6-delivery): the staging deploy is off.
- [ ] [5. Promotion and release](#5-promotion-and-release): the scheduled
  promotion to `stg` fails.
- [ ] [Security testing (App)](#security-testing-app): the DAST baseline
  needs the staging deploy first.

### Phase 2. Component library: foundation

[Component library](#component-library-mikairoui), steps 1 to 3: the library
meets the React design system standard before any consumer moves to it.

### Phase 3. Component library: complete the catalog

[Component library](#component-library-mikairoui), steps 4 and 5: every
element the three consumers render exists in the library, proposed and
approved one by one.

### Phase 4. Component library: consumers

[Component library](#component-library-mikairoui), steps 6 to 9: `docs`,
then `page`, then `web` build from the library and delete their own copies.

### Phase 5. Engineering standards backlog

The rest of
[Engineering standards adoption](#engineering-standards-adoption-audit-2026-12-07)
(agent text, enforcement layers, path standard, container dependencies, AI
agents, documentation standard, settings) and the audits of
`web/docs/roadmap.md`, `page/docs/roadmap.md` and `ui/docs/roadmap.md`. It
does not block phases 2 to 4 and can run between them.

### Phase 6. Product MVP closure

[MVP (backend deliverables)](#mvp-backend-deliverables) and the MVP items of
the component roadmaps. Product Phase 2 does not start before it
(`api/docs/product/roadmap.md`).

## Component library (`@mikairo/ui`)

Pending: implement the component library as the React design system standard
of `lumina-w/engineering-standards` requires
(`docs/engineering-standard/react-design-system-standard.md`). The rule: every
interface element of the product comes from the library; a consumer composes
screens and never keeps a look-alike, a copy, its own CSS or hard-coded
values; a missing component is proposed, approved by the owner, built in the
library and only then used.

Current state (18-12-2026): `ui/` is the private workspace package
`@mikairo/ui` 1.1.0, with the eight Foundations pages, the Brand files guide,
16 atoms and 11 molecules. `web`, `page` and `docs` take their favicons and
app icons from its generated brand files (`ui/scripts/sync-brand-files.mjs`);
otherwise they keep their own components and tokens until their screens are
rebuilt on the library. Since then `web` declares `@mikairo/ui` and builds
auth, the onboarding, part of Settings and every loading state on it.

In progress on `feature/app-improvements` (PR #226, a draft, 22-12-2026):

- [ ] Docs page standard (Button pilot approved on 22-12-2026; the standard is
  `docs/engineering-standard/design-system-documentation-standard.md` of
  engineering-standards, amended locally on branch
  `docs/component-docs-page-standard` and waiting for the owner's review
  before its push and PR). Migrated: Button, CalendarCell, Card and
  CategoryDot. Left, one at a time with whole-page screenshots at 390, 800
  and 1440 px before the next: Checkbox, Chip, CoinAmount, ColorSwatch,
  CountBadge, CycleDots, DayDot, Divider, DragHandle, Icon, IconButton,
  Illustration, Input, Label, Link, Logo, Option, Popover, ProgressBar,
  ProgressRing, Radio, Segment, Skeleton, Spinner, Stack, StatusControl,
  StatusPill, StreakFlame, Switch, Tab, Text, Textarea, TimeDisplay,
  TimeOption, Tooltip and VisuallyHidden; then molecules, organisms and
  templates. Each page leaves `legacyPages` and cites its WCAG criteria in
  its test titles (no `Verified by` on any page). Button's page is frozen
  (owner): only changes the owner authorizes by name.
- [ ] Foundations criteria still "Not yet verified by a test", each closed
  with its test when its page migrates: Colors 1.4.1, Elevation 1.4.11
  (forced-colors borders), Motion 2.3.1, Spacing 1.4.10 (320 px reflow),
  Typography 1.4.4 and 1.4.12, and Brand's streak dot on an action fill
  (no contrast pair).
- [ ] Responsive (U7): stage 1 is committed (named container sizes, the new
  size tokens, `fullWidth` deprecated on Tabs and SegmentedControl). Left:
  whole-page screenshots of the stage 1 components; the layout pieces
  (Menu groups, LegalLinks, the SideNav and AuthShell
  footer, BottomNav More); `web` still
  passes `fullWidth` and must drop it (W7). GroupResultCard moves from
  `@lg` (512 px) to a named size when its page migrates.
- [ ] Waiting for the owner: the Foundations and Guides reorganization
  proposal; wiring the docs checks into the Claude Code hooks and lefthook
  (`.claude/settings.json`, `lefthook.yml`); the review of the
  engineering-standards amendments before their push and PR. Decided on
  24-12-2026 (owner): `web` uses library components only, always; a
  component the library lacks is built in `ui` first, then `web` takes it.

Foundation (phase 2):

- [ ] 1. Record how the monorepo meets the standard where it differs: the
  package is `@mikairo/ui`, private and consumed as `workspace:^` (ADR 0018),
  not `@lumina-w/mikairo-ui` published to GitHub Packages; the release is
  `ui-vX.Y.Z` through `release.yml`. Either an exception approved by the
  owner in an ADR, or the change to the standard's model.
- [ ] 2. One set of tokens: reconcile the tokens of `ui/src/tokens` with the
  design handoff (`ui/docs/design/tokens`) and with the values `web`, `page`
  and `docs` use today; the library's `tokens.css` becomes the only source
  (light, dark, system preference, reduced motion).
- [ ] 3. Audit `ui` against sections 2 to 6 of the standard and close each
  gap: the atomic layers (`src/organisms`, `src/templates`, `src/styles`,
  `src/lib` do not exist yet), no business coupling, SSR assertions with
  `renderToStaticMarkup`, the exports, the WCAG 2.2 AA audit in light and
  dark, `pnpm pack --dry-run`, the Dockerfile stages, Storybook at
  `ui.mikairo.localhost` and the published Storybook (`ui/docs/roadmap.md`).

Catalog (phase 3):

- [ ] 4. Inventory every visual element of `page/src/components` and
  `docs/src/components` against the library: same component, variant of
  one, or missing. `web` needs none: it has no components of its own since
  24-12-2026.
- [ ] 5. For each missing one, an issue with the proposal (name, atomic
  level, props, variants, states, accessibility, where it is used), the
  owner's approval, then the component in the library in React. Astro
  consumers use the same components through `@astrojs/react`. Organisms
  and templates included.

Consumers (phase 4), one pull request per component and per atomic layer:

- [ ] 6. `docs`: declare `"@mikairo/ui": "workspace:^"`, load the library's
  tokens and styles, replace its components and delete `src/components`
  copies and `src/styles/tokens.css` (`docs/roadmap.md`).
- [ ] 7. `page`: the same for its 60 Astro components, keeping the CSP
  (`style-src 'self'`) and the visual design of the owner
  (`page/docs/roadmap.md`).
- [x] 8. `web`: the same for `src/shared/ui`, layer by layer (atoms,
  molecules, organisms, templates), keeping the 200 KB budget, the offline
  behaviour and the end-to-end and accessibility suites green
  (`web/docs/roadmap.md`). Done on 24-12-2026: every screen uses
  `@mikairo/ui` only, `src/shared/ui` and the web Storybook are gone.
- [ ] 9. Enforcement: a lint rule in the three consumers that refuses local
  visual components, hard-coded colours, spacing, radii and fonts, and CSS
  outside the library's tokens; the emails and templates of `api` use the
  same tokens.

## Engineering standards adoption (audit 2026-12-07)

Read-only audit of this repository against engineering-standards v1.14.1, taken on 2026-12-08 (UTC). Each item is a gap to close, normally through the repository's `Adopt engineering-standards` issue. Branch protection details (reviews, admins, push allowlist) could not be read and are not listed.

### 1. Agent and git flow text

- [ ] `CLAUDE.md` imports only `@.claude/shared-git-flow.md` (line 159); no `@AGENTS.md`, no `@.agents/agent-standard.md` - add both imports.

### 2. Enforcement layers

- [ ] Layer 1: no `.devcontainer/install-standards.sh` - add the dev container installer.
- [ ] Layer 2: `.claude/settings.json` registers only SessionStart/PreCompact/SessionEnd checkpoint hooks, none of `guard_protected_commit.sh`, `guard_branch_scoped_git.sh`, `guard_merge_confirmation.sh` - run `setup.sh --claude`.
- [ ] Layer 3 code owner review off on dev (consequence of CODEOWNERS, see section 4). Other protection fields not verifiable (403).

### 3. Path standard

Nothing open: `ban-relative-imports = "all"` and `TID` are on in `api/pyproject.toml`.

### 4. Pull request flow into dev (wiring)

- [ ] Both pass `dev-standards-ref: v0.6.0`, whose scope list lacks `release` - move to the current tag.
- [ ] `validate-pr-base.yml` types `[opened, edited, synchronize, reopened]`, no `auto_merge_enabled` - add it.
- [ ] `.github/CODEOWNERS` is `* @wavival`, not the template - copy `templates/codeowners/CODEOWNERS` unchanged.

### 5. Promotion and release

- [ ] `promote-dev-to-stg` fails on every scheduled run since 12-05 (47555339243, 47686503998, 47947048243); last success 12-04 (47402407191). Run 47947048243: "Promotion PR #104 left open", failing check `review / Claude Code Review`. stg/main still hold 13 `lumina-w/agents@v4` refs - make Claude Code Review skip `lumina-w-automerge` promotion PRs (or fix its permission), then let promotion run.

### 6. Delivery

- [x] `VPS_DEPLOY_ENABLED` is `true` in `staging` and in `production` (checked on 27-12-2026).

### 7. Container dependencies

- [ ] Host installs in workflows: `deploy / scripts` job `sudo apt-get install age shellcheck postgresql-client`; `claude.yml`/`qa.yml` install the export of `api/uv.lock` with pip on the runner - run them in the dev image.

### 8. AI agents

- [ ] Adoption issue #93 open with sections v1.3.0, 1.4.0, 1.6.0, 1.7.0, 1.9.0, 1.12.0, 1.13.0, 1.14.0, none applied; dev agent run 47931557803 failed ("121 turns, exceeding the configured maximum of 80"); its pull requests 97, 87 and 77 were closed on 13-12-2026 (they conflicted with the monorepo layout) - re-run the agent per section on the new layout.

### 10. Environment and API reference

- [ ] The contract `api/openapi.yaml` is hand-written (contract-first), not generated and checked against `spectacular --file -`; `pnpm run api:openapi` is "not applicable" - align with API reference section 2/5 or record the exception.

### Documentation standard

- [ ] `docs/runbooks/` missing (required for backend; `docs_check.py` error) - the procedures are in `deploy/DEPLOYMENT.md`.
- [ ] README does not repeat the GitHub description, has no badges and not the template sections - rewrite from `templates/docs/README.md`.
- [ ] Markdown files without a generated table of contents (README, AGENTS, CLAUDE, CONTRIBUTING, SECURITY, PR template, `docs/*`) - run `docs_toc.py --fix`.
- [ ] AGENTS.md lacks the template sections (Commands, Architecture map, Conventions, Testing, Constraints, Related repositories); commands live in `CLAUDE.md ## Commands` (line 93); CLAUDE.md has no Critical section - restructure per templates.
- [ ] SECURITY.md has only "Reporting", "Scope of this repository", "Principles"; no advisory URL, Supported versions, response times, Safe harbor; offers an email channel - use the template.
- [ ] CONTRIBUTING.md has no template "Branches and commits" section (v1.7.0 Adoption) - copy it.
- [ ] LICENSE is a custom text, not `templates/docs/licenses/PROPRIETARY` ("Lúmina W") - replace.
- [ ] No `shared-docs-check.yml` caller (v1.2.0 Adoption), so no `enforce: true` - add and make required.

### Settings and metadata

- [ ] Website does not respond (drift issue #58: "https://app.mikairo.co/api does not respond") - publish it.

### Security testing (App)

- [ ] Audit exception for Pillow (approved by the owner on 28-12-2026, not
  implemented): let pip-audit ignore only CVE-2026-137940
  (GHSA-rr9w-vmjp-9cg9, medium) until Pillow publishes a fix. 13.0.0 is the
  newest release and has none. The profile photo is not exposed: it uses no
  `ImageMath` and accepts only JPG, PNG and WebP. It needs an ignore input in
  `shared-security-audit-python.yml` (engineering-standards, its own PR), then
  `security.yml` and the `audit` script of `api/package.json` here. Until
  then the audit is red, which holds the automatic promotion to `stg`.
  Remove the exception when the fixed version is pinned.
- [ ] gitleaks runs only on `pull_request` (standard: every PR and push) - add push.
- [ ] No `shared-dast-zap.yml` caller (baseline after staging deploy, full weekly against staging), no `DAST_AUTH_*` test account - add (staging deploy must be on first).
