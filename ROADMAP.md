# Roadmap

Last updated: 30-12-2026

The only roadmap of the repository. It joins the six that existed until
29-12-2026 (repository, product, `web`, `ui`, `page` and the guide), and every
item was checked that day against the code of `feature/app-improvements` and,
where it could be read, against GitHub.

- It lists what is missing, not what is done: a closed item is deleted in the
  change that closes it, and its history stays in git and in the
  `CHANGELOG.md` of its component.
- Each item starts with where the work is (`api`, `web`, `ui`, `page`, `docs`,
  `deploy`, `ci`, `repo`) and says who it depends on when it is not only work.
  **Owner** marks what only the owner can do.
- Current state in a few sentences: `.claude/CHECKPOINT.md`.

> **No Phase 2 work starts until every MVP item is complete.**

## Contents

<!-- toc -->
- [1. Where the product stands](#1-where-the-product-stands)
- [2. On the branch, before the pull request](#2-on-the-branch-before-the-pull-request)
- [3. After the merge into dev](#3-after-the-merge-into-dev)
- [4. Release of the MVP](#4-release-of-the-mvp)
  - [4.1 Privacy and legal](#41-privacy-and-legal)
  - [4.2 Google](#42-google)
  - [4.3 Server](#43-server)
  - [4.4 Sites](#44-sites)
  - [4.5 Acceptance](#45-acceptance)
- [5. Repository and CI](#5-repository-and-ci)
- [6. Component library](#6-component-library)
- [7. Engineering standards](#7-engineering-standards)
- [8. Phase 2](#8-phase-2)
- [9. Phase 3 and later](#9-phase-3-and-later)
- [10. Backlog of ideas](#10-backlog-of-ideas)
- [How this file changes](#how-this-file-changes)
<!-- tocstop -->

## 1. Where the product stands

The numbers are those of [`api/docs/product/mvp-scope.md`](api/docs/product/mvp-scope.md).
"Built" means API, screens and automatic tests; no item is accepted yet, which
is [4.5](#45-acceptance).

| MVP item | State | Flows |
|---|---|---|
| 1. Accounts | Built. The birth date from Google is off ([4.2](#42-google)) | 01 to 05 |
| 2. Life areas, "Otro" and labels | Built | 06 |
| 3. Habits | Built | 06, 07 |
| 4. Offline logging | Built | 08, 20 |
| 5. Compliance rules | Built | 10 |
| 6. Archive proposal | Built | 07, 10 |
| 7. Milestones | Built | 18 |
| 8. Reports | Built; the new page and the yearly report not tested ([2](#2-on-the-branch-before-the-pull-request)) | 17 |
| 9. Week header | Built | 04 |
| 10. Google Calendar | Built | 12 |
| 11. Focus sessions | Built | 15, 16 |
| 12. Views | Built; the new Calendar page not tested ([2](#2-on-the-branch-before-the-pull-request)) | all |
| 13. CSV import | Left the MVP on 18-12-2026 | |
| 14. Coins and streak freeze | Built | 19 |
| 15. Privacy | Built. Publication and legal review missing ([4.1](#41-privacy-and-legal)) | 05 |
| 16. Internal commercial integration | API built. Production setup missing ([4.3](#43-server)) | |
| 17. Goals and plans | Built | 13, 14, 15 |
| 18. Stopwatch | Built; its new page not tested ([2](#2-on-the-branch-before-the-pull-request)) | 09 |
| 19. Vision | Built; the first delivery of flow 28 not tested, the second not built ([2](#2-on-the-branch-before-the-pull-request)) | 21, 26, 27, 28 |
| 20. Action plans: tasks, routines, savings | Built | 22, 23, 24 |
| 21. Quarterly review | Built | 25 |

Where each version is:

| Branch | Has | Date |
|---|---|---|
| `feature/app-improvements` | Everything in the table | 30-12-2026 |
| `dev` and `stg` (deployed to staging) | Items 1 to 18, without the work of the branch | 28-12-2026 |
| `main` (deployed to production) | The release of 25-12-2026, 1.0.0 of every component | 25-12-2026 |

## 2. On the branch, before the pull request

- [ ] `ci`: CI has not run on this branch; it runs with the pull request. The
  production images of `api` and `web` build (30-12-2026).
- [ ] `api`: the tests of the last commits of 30-12-2026 (goals, plans,
  contract, calendar sync) were not run before the push; rescheduling a goal
  with its sub-goals is built and waits for them.
- [ ] `web`, `api`: **test the new Sessions page** (flow 16), pushed without its
  tests by owner decision (30-12-2026). To finish it:
  - The only run of its `web` tests, before the last fixes, passed 102 and failed
    3: two are fixed and not run again, the cause of the third is unknown. Never
    run: end-to-end, build, and the types and lint against an up to date
    `ui/dist`.
  - Never run on `api`: the focus, sync and `seed_demo` tests with the cut of the
    time past the block on `/sync/push`, Ruff, mypy, the coverage gate and
    `docs_check.py`.
  - It needs the Today work on the branch (`blockInTheWay` in `today-order.ts`,
    the types of the blocks): without it `web` does not build. Two of its changes
    are inside new files of that work and go up with them: "Sincronizar
    calendario" in the notice of a block that ends (`use-active-session.tsx`),
    and the block of an offline start (`use-session-setup.tsx`).
  - Run `seed_demo --open-blocks` on the local account, then see the page in the
    browser, phone and computer: a block in progress, two that overlap, one made
    longer while the session runs, a start offline and a broken link.
- [ ] `api`, `web`: the due days of a calendar habit follow the events of its
  series (approved 30-12-2026).
- [ ] `web`, `ui`, `api`: **test the new Today page**, complete in code and
  pushed without tests by owner decision (30-12-2026). It goes first: Today,
  then Calendar, then the rest. Nobody edits `features/today` without asking the
  owner. To call it done:
  - `api`: run the habits, tracking, contract and `seed_demo` tests, never run
    since every measured habit sums its logs of the day (R3, migrations
    `habits/0013` and `0014`); then the coverage gate, mypy and the full suite.
    Before that rule, accounts and focus passed (295), tracking and habits (261)
    and integrations and categories (86). Black and ruff are clean.
  - `ui`: the last full run gave 1,123 passed and 1 failed (`WeekTable`), before
    the last changes. Run it all again with the types, lint and docs checks.
  - `web`: types, lint, unit tests and build against an up to date `ui/dist`.
    The last full run, while files changed, gave 28 failed of 1,053. Known:
    `habit-detail-dialog.test.tsx` finds "Escribir" twice in the block dialog,
    and "records a contribution to any plan that runs from Today" fails in
    savings, cause unknown.
  - End to end: `dialogs.no-scroll.spec.ts` with the stopwatch, the session and
    the task and measurement details, `soft-changes.spec.ts` and the offline
    cold start. `docs_check.py` and the builds of `docs` and `page`.
  - Never seen on screen, on a computer or a phone: "Completados hoy" and
    "Ocultar por hoy", "Expandir todo" and "Colapsar todo", the savings dialog,
    "Registros de hoy" with edit and delete, the section menu, a past day (read
    only), the links of the breadcrumbs and 50/10 as the default timer. At
    360 px the plan of a block showed "Parte 1 de 3" without its list.
  - Known and not fixed: a habit to quit with a counted frequency may leave
    Today; a frozen day of a habit to quit shows as over its maximum; the stop
    sheet of the stopwatch does not say how much the day already has.
  - Filters in tasks and savings are not built.
- [ ] `api`, `web`: **test the new Reports page and the yearly report**
  (30-12-2026, flow 17 decisions 8 and 9), pushed without tests by owner
  decision. Only Prettier, Black and the type generation ran:
  - `web`: types, lint, the unit tests (`features/reports`, `labels`,
    `notifications`, `i18n`), `e2e/reports.spec.ts`,
    `e2e/dialogs.no-scroll.spec.ts` and the build.
  - `api`: the `reports`, `habits` and contract tests, the coverage gate, mypy,
    ruff, `pnpm run db:check` and migration `reports/0004` over stored reports.
  - `docs`: `docs_check.py` and the build of the guide.
  - Look at the page on a computer and a phone. Only a first version of the
    weekly and quarterly Summary was seen, on a computer: Habits, Areas, Time,
    the trend, the year and its vision were never seen on screen.
  - Measure the yearly report of an account with many habits: it carries every
    day of the year per habit (estimated at 1 MB with 50 habits, before
    compression).
- [ ] `ui`, `web`, `api`: **test the new Calendar page and the title line of every
  page** (30-12-2026), pushed without tests by owner decision. Calendar has the
  summary, one table per kind, the filters, the trend of 8 weeks or 6 months,
  and days and habits in read-only dialogs. To finish it:
  - Never run on this version: the types, lint, unit tests and build of `ui`
    (`Tabs` with `TabsActions`, `PeriodNavigator`, `WeekTable`, `SectionMenu`,
    `PageTemplate`), those of `web`, and `week-calendar.spec.ts`. Prettier did
    not run on `ui` or `web` either. An earlier version passed 1,314 tests of
    `ui` and 171 of `api` (tracking and contract); of `web` 1,007 passed and 11
    failed, none of the ones seen in Calendar.
  - Never run on `api`: the full suite and the coverage gate with
    `GET /calendar/trend` and `GET /calendar/days/{date}/habits/{id}`, and
    `docs_check.py`.
  - It opens the habit dialog of the Today work in read-only mode: until that is
    on the branch, `web` does not pass its types.
  - Never seen on screen: the tabs, the period and the filters in one row
    (computer, tablet and phone), the month and "Bloques y sesiones" on a phone,
    the 6-month trend, and the sticky title line outside Calendar.
  - `PeriodNavigator` keeps 160 px for the period, 132 before: look at the other
    pages that use it, and at the dialogs with tabs.
  - The section menu shows on every page with two or more sections. List the
    pages with fewer, and the owner decides what they show, since the menu was
    asked for on all of them.
- [ ] `ui`, `web`: check the soft transitions and the create habit dialog
  (640 by 548 px), pushed without their tests. `soft-changes.spec.ts` has
  never run and `habit-dialog.no-scroll.spec.ts` is missing on both projects.
- [ ] `web`: what the acceptance check of 30-12-2026 found open: a sync does
  not refresh the reports; the Week view does not show an offline log; no
  notice when a session or a block ends, no "See full plan" link and no start
  of a session offline.
- [ ] `web`, `api`, `ui`: **test the new Goals page** (30-12-2026), pushed
  without its tests by owner decision. Never run on this version: types, lint,
  unit, end-to-end and build of `web`; the `GoalPaceRow` test of `ui`; and, on
  its last commit, the goals, vision and contract tests of `api`, the coverage
  gate and `docs_check.py`. It imports the section menu of Today
  (`today-section-menu.tsx`, `section-registry.ts`, `SectionMenu` of `ui`) and
  small additions in `web/src/features/today`, which go up with the Today page:
  without them `web` does not build.
- [ ] `api`, `web`: finish Goals (R33, R34), after flow 28 is on the branch:
  - The Quarter view of Vision holds the quarterly objectives: on top up to 3,
    each with its progress and the objective of the year it feeds, the only ones
    with coins; below, the other checkpoints with "Hacerla objetivo del
    trimestre" while there is room.
  - One can be created there without an objective of the year, choosing its
    area. Until then it cannot be created, and Goals lists the ones that exist
    in a section of its own.
  - Deleting an objective of the year is refused while active goals point to it
    (`Goal.objective`), and names them.
  - Habits and the other pages open the summary dialog of a goal instead of its
    page, once it is tested.
  - `GoalPaceRow` is orange with more than 10 points of difference even when the
    minimum is reached, where "Atrasada" does not show.
  - The demo account gets several goals in one period.
- [ ] `ui`, `web`: **test the first delivery of the year at a glance in Vision**
  (flow 28), pushed without its tests by owner decision (30-12-2026). Its api
  part ran 366 tests before its commit. Of `YearGrid` and `ObjectiveCard`, their
  tests, the docs rules and the types passed, but lint found 3 errors in the
  test of `YearGrid`, fixed and not run again. Never run: types, lint, unit,
  end-to-end and build of `web`; the coverage gate and the full suite of `api`;
  `docs_check.py`. Build `ui/dist` first. Then try the page on a phone and a
  computer, in both themes.
- [ ] `web`: open objectives, goals and habits from Vision in their summary
  dialog, with a link to the full detail (owner, 30-12-2026).
  `ObjectiveSummaryDialog` is written, not tested, and no page uses it yet:
  connect it to the board, the Year and Quarter views, "Needs a decision" and
  the other pages that link to an objective. From a checkpoint, open the ones of
  goals and habits once they are tested. It needs the `DetailDialog` of the
  Today work, whose path has links.
- [ ] `api`, `ui`, `web`: second delivery of the year at a glance in Vision
  (flow 28): the projection, the balance of the year and carrying objectives.
- [ ] `web`: **test the base of the new Habits page** (flow 07), pushed without
  its tests by owner decision (30-12-2026). It is in
  `web/src/features/habits/habit-list/` and `habit-summary/`: filters, groups and
  sorts, "To review", the load of every habit in one request, the content of a
  card, the texts (`habitList.json`) and `HabitSummaryDialog`. A first version of
  the lists passed 68 tests and lint, then changed. Never run: types and build of
  the final version, and the tests of the card content and of the dialog. It
  needs `useAllGoals` of Goals and the detail dialog and habit plan of Today on
  the branch: without them `web` does not build.
- [ ] `ui`, `web`: finish the Habits page; `/habits` still shows the old one:
  - `HabitCard` and `HabitLogRow` grow with optional parts (approved): no status
    of the day, the rule, the goal or objective it feeds, notices and the end of
    the horizon, with their tests, stories and docs.
  - Add the ids of the sections To review, Build and Quit to `section-state.ts`,
    `section-registry.ts` and `today-section.tsx` of Today, once the Today work is
    on the branch. The owner allowed only this change there (30-12-2026); run the
    tests of Today after it.
  - Build the page with the filters, the sections and the menu of Today. It keeps
    the addresses other pages link to, and "Clear filters and search" also clears
    the subcategory, which the old page forgets.
  - Open `HabitSummaryDialog` from Habits, then from Goals, Vision and the page of
    a label, once it is tested.
- [ ] `ui`, `web`: **test the new Stopwatch page** (flow 09), pushed without its
  tests by owner decision (30-12-2026). The code of what the owner approved is
  written; to call it done:
  - Run types and lint of `web` again: each found an error in this work, fixed
    and not run since.
  - Run the tests of `features/stopwatch` and `features/today`. The only run, on
    an earlier version, gave 205 passed and 2 failed: one in
    `habit-detail-dialog.test.tsx` (Today) and one not identified, which may be
    of the Stopwatch.
  - Run `stopwatch.spec.ts` and the "log time" cases of
    `dialogs.no-scroll.spec.ts`, never run, and the build.
  - Build `ui/dist`, restart the web container and look at the page, never seen
    in a browser: phone and computer, Cards and List, both themes and languages.
  - Check it with the rule that every measured free habit adds up its logs
    (owner, 30-12-2026): a second run on the same day has to be allowed, and
    decision 2 of flow 09 and the "already has today's log" text have to agree.
  - It uses parts of the Today work (`TodayTimer`, `removeLog` and the log sheet
    that edits and deletes): until that is on the branch, `web` does not build.
- [ ] `web`, `api`, `docs`, `ui`: **test the new Shop** (flow 19, decisions 8 and
  9, 30-12-2026), pushed without its tests by owner decision. The code and its
  docs are complete; to close it:
  - `web`: run its types, lint, unit tests and build. Two tests were fixed and
    not run again: the detail of a movement in `shop-page.test.tsx` and the
    disabled "Proteger" in `e2e/gamification.spec.ts`, which never ran on a
    phone size.
  - `web`: add the movement detail and the protect dialog to `DIALOGS` in
    `e2e/dialogs.no-scroll.spec.ts` and run it.
  - `api`: run the vision, plans, categories and integrations tests, the
    contract test on the branch as pushed and the coverage gate.
  - `docs`, `ui`: run their checks, builds and `docs_check.py`; the shield pages
    of the guide and `FreezeCard` and `StreakShieldSlots` of `ui` changed.
  - **Owner:** try the three tabs with real data, on a computer and a phone.
- [ ] `repo`: with everything on the branch, run the end-to-end tests, the
  coverage gate, the builds and a code review.
- [ ] **Owner:** try the board of the vision and the dragging of tasks on a
  touch tablet and with a screen reader. They were only tested in Chrome, with
  a mouse and an emulated finger.
- [ ] **Owner:** approve the pull request into `dev`.

## 3. After the merge into dev

- [ ] `api`, `ui`, `web`: the important dates in Calendar, such as the deadline
  of a goal and its checkpoints (owner, 30-12-2026: later).
- [ ] `api`, `web`: past days of the calendar show the amount without its
  target, because `GET /calendar` does not give the target of that date. It is
  a contract change (owner, 29-12-2026).
- [ ] `api`: remove the demo account (`seed_demo`, `demo@example.com`) **only
  when the owner says so** (29-12-2026); no session removes it before. Then:
  `seed_demo.py` and `seed_demo_data.py` in
  `api/core/management/commands/`, `api/core/tests/test_seed_demo.py` and the
  step in [`api/docs/environment.md`](api/docs/environment.md).

## 4. Release of the MVP

### 4.1 Privacy and legal

- [ ] **Owner:** legal review of the privacy policy, the Habeas Data policy and
  the terms, in both languages.
- [ ] **Owner:** publish version 3 of the policy, approved on 29-12-2026: the
  release of `page` together with `PRIVACY_POLICY_VERSION=3` in
  `deploy/.env.stg` and `deploy/.env.prod`, so every account accepts it again.
  The policy promises an email before a change takes effect.
- [ ] `page`: the effective date of the legal pages, and the legal name and tax
  ID once Lúmina W is incorporated. Depends on: the owner.
- [ ] `VPS_REGION` in [`api/docs/VARIABLES.md`](api/docs/VARIABLES.md) is open;
  the policy needs it for international transfers. Depends on: the owner.

### 4.2 Google

- [ ] **Owner:** the consent screen is `In production` without verification
  (read on 30-12-2026): people see the unverified app warning and only 100 can
  ever connect a calendar. In this order:
  1. Release `page`: the published policy has no section on Google data and
     still carries the legal suffix that `COMPANY_NAME` forbids.
  2. Request the branding verification again. On 30-12-2026 Google accepted
     the domain and refused the home page as "behind a login page", although
     it answers `200` without a session. If the new release gets the same
     answer, request the additional review.
  3. Declare `calendar.calendarlist.readonly` and `calendar.events.readonly`
     on the consent screen **before** the version that asks for them is
     deployed, and remove `calendar.readonly` once that version is in
     production.
  4. Request the verification of both scopes. The text is in
     [`calendar-integration.md`](api/docs/architecture/calendar-integration.md#justification-for-google);
     the demo video is missing.
- [ ] **Owner:** birth date from Google at sign up. The code is built and off.
  Enable the People API, add `user.birthday.read` to the client of each
  environment and confirm whether it needs verification; name it first in the
  Google section of the policy; then set
  `GOOGLE_OAUTH_BIRTHDAY_ENABLED=true`.
- [ ] **Owner:** try with a real account, in `stg` and in `prod`: the sign-up
  email, the Google sign up and sign in, the calendar connection, and deleting
  an account that uses Google. Then delete the copies in
  `~deploy/env-backups/`, which hold secrets.

### 4.3 Server

- [ ] **Owner:** schedule the backups and the daily status email. On 27-12-2026
  only the host-level backup of the production database ran. Run
  `deploy/scripts/backup-db.sh` once in each environment, then
  `deploy/scripts/install-cron.sh <env>`.
- [ ] **Owner:** rehearse a restore on staging and record its date (SR-25).
- [ ] **Owner:** external uptime monitor on `/api/v1/health`.
- [ ] **Owner:** technical profile in production: set
  `INTERNAL_CATALOG_API_ENABLED`, `CATALOG_PRODUCT_SLUG` and
  `CATALOG_DOCS_URL`, run `seed_catalog` and `import_technical_profile`, set
  `catalog_base_url` in Lúmina W OS, and join the production proxy to
  `luminaw-os-mikairo`. The commercial API also needs its Cloudflare Access
  rule.
- [ ] `deploy`: rename the server folders
  `/opt/mikairo/<environment>/mikairo-back` together with
  `deploy/runner/mikairo-deploy`, or record that they keep the old name.

### 4.4 Sites

- [ ] **Owner:** `docs.mikairo.co` does not answer. Create its Vercel project
  with Root Directory `docs` and the DNS record in Cloudflare.
- [ ] `page`, `docs`: confirm that `sites.yml` publishes both sites from the
  next release (`VERCEL_DEPLOY_ENABLED` and its values in the GitHub
  Environment `production`). `mikairo.co` answers with the release of
  25-12-2026; the values cannot be read from here. Depends on: the owner.
- [ ] `ci`: rebuild the sites after a catalog write. `sites.yml` runs by hand
  for it, since `CATALOG_REBUILD_WEBHOOK_URLS` sends no GitHub credentials.
- [ ] `docs`: the figures of the guide are placeholders; no real screenshot is
  taken yet.
- [ ] `web`: install screenshots of the manifest (`web/docs/pwa.md`).

### 4.5 Acceptance

- [ ] Check items 1 to 21 against their acceptance criteria and
  [`definition-of-done.md`](api/docs/quality/definition-of-done.md), and run
  the manual checks of `testing-strategy.md` on staging. About 80 criteria
  have no test. Only staging can show what an incremental Google sync returns
  outside the window and the real bodies of its 403 and 404 answers.
- [ ] Mark the mitigations of the threat model as verified for the MVP.
- [ ] `ci`: Lighthouse for `web` and `page` (performance and installability).
- [ ] Production deployment of the complete MVP and its release.

## 5. Repository and CI

- [ ] `ci`: accepted exception for Pillow (owner, 28-12-2026): the `audit`
  script of `api` and `security.yml` ignore only CVE-2026-137940. Remove both
  when Pillow publishes the fixed version. `dev` does not have the exception
  until this branch is merged, so its audit may turn red and hold the
  promotion to `stg`.
- [ ] `repo`: 12 pull requests are open: the release one (261) and 11 of
  Renovate, 7 of them major updates that wait for the owner (`mypy` 2 needs
  `django-stubs` 6; `@storybook-astro/framework` is abandoned).
- [ ] `ci`: require `audit / pnpm-audit` on `dev` (`rules/flow.json`).
- [ ] `ci`: the development agent (`claude.yml`) failed in its last two runs
  (28-12-2026).
- [ ] `repo`: the description and the website of the GitHub repository still
  say "Backend" and `app.mikairo.co/api`. Depends on:
  `rules/repo-metadata.json` of engineering-standards.
- [ ] `repo`: the repository is public for a while (owner, 06-12-2026); decide
  when it goes back to private.
- [ ] `repo`: check that the dated checkpoints of 09 and 10-11-2026 reached
  the documentation of Lúmina OS.

## 6. Component library

`web` builds every screen with `@mikairo/ui` and keeps no component of its
own. The library has 40 atoms, 83 molecules, 39 organisms and 10 templates,
and every component page follows the documentation standard.

Consumers:

- [ ] **After the release of the MVP, before Phase 2** (owner, 30-12-2026):
  `docs` (35 own components) and `page` (60) do not use the library. For each:
  inventory against the library, propose what is missing, the owner approves,
  it is built in `ui`, and the copy is deleted. `page` keeps its CSP
  (`style-src 'self'`) and its design.
- [ ] `ci`: a lint rule in the three consumers that refuses local visual
  components, hard-coded colours, spacing, radii and fonts.

Foundations:

- [ ] `ui`: record in an ADR that the package is private and consumed from the
  workspace (ADR 0018), not published as the standard asks. Depends on: the
  owner.
- [ ] `ui`: one set of tokens for the three consumers, in the DTCG format, and
  the audit against sections 2 to 6 of the React design system standard.
- [ ] `ui`: seven criteria of Colors, Elevation, Motion, Spacing, Typography
  and Brand say "Not yet verified by a test".
- [ ] **Owner:** decide the clear space and minimum size of the logo, the sizes
  no component uses (`iconStatus`, `dayStatus`, `dayStatusSm`,
  `iconDayStatus`), the reorganization of Foundations and Guides, and the
  amendments to the documentation standard.
- [ ] **Owner:** publish the Storybook at `ui.mikairo.co` (Vercel and DNS).

Components:

- [ ] Storybook accessibility: Popover and Tooltip lose their border in forced
  colors, the Icon page overflows at 800 px and Heatmap times out at 390 px.
  The first three are frozen atoms and need the owner's approval. Once green,
  the job goes back into `gate`.
- [ ] Playwright check of the atoms from Icon to VisuallyHidden (batches 5 to
  13); only the first four batches ran.
- [ ] Progress bars: check that each component that draws one writes its value
  as visible text, since the green and amber fills do not reach 3:1.
- [ ] The marker of ProgressBar has a hand-written shadow, and StatusControl
  and StreakFlame draw glyphs at sizes of their own.
- [ ] Tablet and desktop layouts on container queries: AppHeader, PageLoading
  and SteppedFormTemplate still switch on the window.
- [ ] Documentation: examples that reserve room for what they open, previews in
  two columns for four components, and screenshots of ChipGroup, HabitRow,
  CalendarGrid and PeriodResultRow.

## 7. Engineering standards

Gaps of the audit of 07-12-2026 against engineering-standards v1.14.1 that are
still true, normally closed through issue 93. They hold for the whole
repository.

- [ ] Agent text: the `AGENTS.md` of `web` does not name the standard; neither
  `AGENTS.md` nor `CLAUDE.md` follows its template.
- [ ] Enforcement: no `guard_*` hooks in `.claude/settings.json`; no installer
  in `.devcontainer`.
- [ ] Paths: 117 lines still have a parent-relative path (68 of them the
  `package.json` scripts), so `shared-no-parent-paths.yml` is not called.
  `web` and `page` refuse relative imports in `src`.
- [ ] Pull requests: `dev-standards-ref: v0.6.0` in `commit-lint.yml` and
  `pr-title.yml`; `validate-pr-base.yml` does not listen to
  `auto_merge_enabled`. The three are shared files: they change in
  engineering-standards and are copied to every repository.
- [ ] CI: the `web` jobs do not call `shared-ci-vite-react.yml`; the
  `deploy / scripts` job and the two agents install on the runner instead of
  using a dev image. Adopt or record the
  exception.
- [ ] Security: no DAST
  (`shared-dast-zap.yml`) on staging nor on the sites.
- [ ] API reference: the contract is written by hand, contract first. Record
  the exception.
- [ ] Documents: `README.md`, `SECURITY.md`, `CONTRIBUTING.md` and `LICENSE` do
  not follow the templates; no `docs/runbooks`. Require `docs-check` on `dev`
  once it has run.

## 8. Phase 2

Starts only when the MVP is accepted. Listed, not designed, not estimated.

- Reminders pushed from the server (Web Push).
- Weekly report as PDF, and by email.
- Garden: each habit is a plant, and coins buy plants.
- AI chatbot that analyzes the person's data.
- AI chat that proposes goals and habits from what the person describes, as
  drafts to add, edit or discard; it never saves on its own (owner idea,
  28-12-2026).
- Google Fit and Microsoft Calendar, as new providers of `integrations`.
- OKroot, read-only: water, meals and calories (ADR 0021).
- Detailed routines: sets, repetitions, weights and nutrition values (ADR
  0021).
- Import of habits from a CSV or `.xlsx` file.

## 9. Phase 3 and later

- Paid plans and limits per plan: billing, payment provider, enforcement in the
  API.
- Public product data read at runtime by `web` and `page`, with languages,
  release availability and a fallback, and prices only when billing exists.
- Other integrations.

## 10. Backlog of ideas

Free-form list for the ideas of the owner; nothing here has a phase.

- (empty)

## How this file changes

- The change that closes an item deletes it here and updates the table of
  section 1 when a state moves.
- New pending work of any component is added here, never in another file.
- Phase 2 and later items only move or get a one-line note until their phase
  starts.
- "Last updated" changes with every edit, format `DD-MM-YYYY`.
