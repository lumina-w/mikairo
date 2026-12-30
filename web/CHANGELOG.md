# Changelog

All notable changes to this repository are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
the Lúmina W release standard (`docs/release-standard.md` in
`@lumina-w/dev-standards`). Dates are `DD-MM-YYYY`.

## [Unreleased]

### Fixed (acceptance of the MVP)

- 30-12-2026: rescheduling a failed goal saves it with its sub-goals in one
  request a retry can repeat. The form lists the sub-goals, the approved ones
  unchecked, lets each be edited, preselects the habits they had and opens on
  the first free period. The archive offer lists the free habits again.
- 30-12-2026: weeks follow the history of the week start day (R12): a change
  still to come no longer moves the current week in the header, Calendar,
  Goals, Reports, routines, savings and the report alert, and the short week
  it cuts ends on its own day.
- 30-12-2026: a report shows the focused against the scheduled minutes of
  each branch, not only of each habit (flow 17).

### Added

- 30-12-2026: the Archived tab of Goals with Restore, the page of a label
  (`/labels/:id`), and renaming and deleting labels and "Otro" subcategories
  from Habits.
- 28-12-2026: Settings > Security names each device by browser and system.
- 28-12-2026: the quarterly review (flow 25), `/vision/review/:year/:quarter`:
  how the quarter ended and, one objective at a time, keep, adjust, achieve or
  drop it. It opens from its notice, a banner of Vision and closed checkpoints.
- 28-12-2026: Vision is its own module (flow 26), second in the navigation, with
  the board and the plan of a quarter: the goal, tasks, routine and savings of
  each objective. Goals opens on Quarter and Sessions moves to More on the phone.
  The addresses under `/goals/vision` lead to the new ones.
- 28-12-2026: savings plans on an objective measured in money (flow 24):
  create, edit and delete a plan, contribute and take money out also offline,
  the page of a plan, "Ahorro" on Today, filling the checkpoints and the goal
  metric "Saved in the period".
- 28-12-2026: the weekly routine (flow 23) of a goal or a quarter of the
  vision: lists by weekday tied to a habit, edited from the next week on, past
  weeks, copy from an earlier period, the list of the day on the habit's card
  in Today and ticking offline (Dexie version 10). Monthly habits "X times, any
  day", and the count of the month on every monthly habit of Today.
- 28-12-2026: tasks (flow 22): a list for every checkpoint and goal with
  sections, days and an order, the group "Tasks" in Today, the goal metric
  "Tasks done", moving pending tasks to a later checkpoint and ticking offline
  (Dexie version 9).
- 28-12-2026: the vision (flow 21), first tab of Goals: the board of a year with
  its cover, filters and objective cards; the objective form in steps, with an
  even split into checkpoints and up to three images shrunk on the device; the
  objective with its values, checkpoints and end; habits and the goal of the
  quarter created from an open checkpoint; its two notices. `/goals` opens on
  it, and the pulled tables (Dexie version 8) keep it readable offline. The stages of a session backlog are called "sección"
  in Spanish.
- 22-12-2026: the onboarding of flow 03 runs its twelve steps against the
  API with `@mikairo/ui` components: profile (Continue stays disabled until
  the name, email and an 18-or-older birth date are set; the date picker
  stops at the 18-year date), password for Google accounts, preferences,
  the six answers, the starting point, the first habit (a free habit placed
  in the life area tree, `POST /habits`) and the calendar. The page resumes
  at the first incomplete step.
- 21-12-2026: every loading state uses `PageLoading` from `@mikairo/ui`; a
  401 on start forgets the cached account and sends the user to sign in.
- 10-11-2026: cancelling an account deletion at sign-in (owner decision).
  When the login answers `409 account_pending_deletion`, or Google returns
  to `/auth/google` with `error=account_pending_deletion` (the purge date
  then comes from `GET /auth/restore`), the auth screen shows "Tu cuenta se
  eliminará el" and the date with **Cancelar la eliminación**
  (`POST /auth/restore`, signs in and goes on to `next`) and **Salir**
  (`DELETE /auth/restore`, the deletion stays). `410
  account_restore_unavailable` says the time to cancel ran out. The PWA
  holds no restore token. Contract synced from kairo-docs
  `docs/deletion-cancel-and-consent`; MSW mocks (emails with "deleted",
  "late" for an expired restore).
- 10-11-2026: Settings, privacy, gains the sensitive data consent switch
  (`PATCH /me` `sensitive_data_consent`), with its explanation, a
  confirmation before withdrawing and toasts for both outcomes.

### Fixed

- 01-12-2026: sidebar profile link no longer overrides its visible text with a
  mismatched `aria-label` when expanded (`label-content-name-mismatch` in axe);
  E2E tests updated for the new login error copy, header theme toggle and modal
  new-habit route; `.gitleaksignore` added for the three historical false
  positives in commit `1783847`.
- 10-11-2026: copy that contradicted the rules: the habit form says measure
  and frequency changes apply from the next period (R6, at once on the
  creation day), and the calendar disconnect help says linked habits lose
  their block and keep their history (R14) instead of becoming free. The
  account deletion toast says that signing in before the date cancels it.

- 10-11-2026: the Archive logs archived habits whose "Seguir registrando"
  switch (`keep_logging`) is on, with the Today card and its controls for the
  habit kind (check-in buttons with their labels, value stepper and quick
  adds, clean day and relapse), offline through the outbox; the progress of
  the open period comes from the rule mirror (`r3LocalProgress`). With the
  switch off no logging control is shown (owner decision, R8).

- 10-11-2026: design gaps decided by the owner (`kairo-docs/docs/design/decisions.md`),
  contract synced to kairo-docs `dev` 3e1141f. The shop shows the freeze
  maximum and disables the purchase at it (`freeze_limit_reached`); accounts
  without `onboarding_completed_at` are sent to `/welcome/1` and the last
  step completes it; the habit form edits check-in labels and up to 4 quick
  adds (limits from `/meta/enums`) and Today uses them; the weekly report
  shows the best streak and the share of scheduled days met; Today's week
  strip reads `week_days`; calendar settings show the events of the week per
  included calendar; the two device alerts are account preferences and the
  weekly report alert fires at 09:00 on the first day of the user's week;
  the Archive has the "Seguir registrando" switch (`keep_logging`) and
  `habit_logging_off` rejections are explained in the sync report.

### Changed

- 30-12-2026: a focus session starts with "Empezar enfoque" in Spanish;
  "Iniciar sesión" is only for the account.
- 27-11-2026: compose screens from the shared Atomic Design UI kit and enforce
  the component and styling boundary with lint.

- 10-11-2026: category colors map each contract code to the design token of
  the same name (the red, yellow and pink remap is gone); signup and
  provider signup read `privacy_policy_version` from `/meta/enums`
  (`VITE_PRIVACY_POLICY_VERSION` removed); passwords only need 12
  characters (no letter and number rule, SR-3); the consolidated milestone
  button no longer promises a place in Today; Today never lists archived
  habits.

- 10-11-2026: contract synced to kairo-docs `dev` (provider signup, generic
  HTTP error codes) and the completion of a first Google sign-in with both
  consents (`/auth/google`).
- 10-11-2026: MVP module 13, closing: security review, Lighthouse pass,
  frontend architecture, roadmap and checkpoint updated.
- 10-11-2026: MVP module 11, weekly report (summary ring, coins and focus,
  one line per habit with its verdict, planned versus focus, start the next
  week; marked read when opened; 404 state) opened from the Today notice of
  its week, and the Archive (consolidated and manual habits with their
  streak, reactivate in Today, empty state).
- 10-11-2026: MVP module 10, dashboard: week, month and quarter with
  period navigation, kind and category filters in the URL, five KPIs with the
  delta against the previous period, completion by habit, category donut,
  weekly trend, planned versus logged, year heatmap, a table alternative per
  chart, loading skeleton, empty and offline states.
- 10-11-2026: MVP module 9, gamification: coin shop with the server coin
  values, streak freeze purchase (Idempotency-Key), manual freeze application
  to a missed period inside its window (R19) from the shop and from Today,
  coin activity, the global milestone queue (build, quit, consolidated) and
  the in-app notices in Settings with read and read all.
- 10-11-2026: MVP module 8, focus sessions: start with R15 checks,
  timestamp timer persisted across reloads, phase alerts, summary, manual
  log, history and the mini timer.
- 09-11-2026: MVP modules 7 and 12 (most of it), Google Calendar settings
  (connect, reauthorize, included calendars, sync, disconnect), broken
  calendar link notice (R14), Settings with preferences, notifications
  (permission, reminder toggles, device alerts), focus setups, CSV import,
  data export, two-step account deletion, active sessions, sync report with
  "keep mine", PWA install and sign out with the pending changes warning.
- 09-11-2026: MVP module 5, Today (summary, calendar blocks, habits to
  build and to quit, report banner, desktop aside with the week strip) with
  optimistic logging of every habit variant, the outbox and the sync engine
  (push, pull, conflicts, rejections, backoff, cursor reset), the sync sheet
  and the session expired modal.
- 09-11-2026: MVP module 4, categories (list, edit sheet, delete with
  reassignment) and habits (full create and edit form with live preview,
  reminders, calendar series link, stale update handling; habit detail with
  KPIs, 26-week heatmap, planned versus logged, history, archive and delete).
- 09-11-2026: MVP module 3, authentication (sign in, register with the
  policy and sensitive data consents, email verification with resend
  cooldown, recovery, reset, Google sign-in) on allauth headless, and the
  three-step onboarding with CSV import and the optional calendar
  connection.
- 09-11-2026: MVP module 2, component kit in atomic design (atoms,
  molecules, organisms, templates) from the design handoff, with Storybook
  stories per level and component tests with axe.
- 09-11-2026: MVP module 1, project base: Vite, React 19, TypeScript
  strict, Tailwind v4 theme from the design tokens (light, dark, system),
  self-hosted fonts, strict CSP, i18n (17 handoff namespaces), lazy routes
  with guards, app shell (header, bottom nav, rail, sidebar), typed API
  client from the contract, TanStack Query persisted to IndexedDB, MSW mocks
  from the contract examples, PWA manifest, icons and update prompt,
  Storybook, Vitest, Playwright with axe, CI and the bundle budget.

- 09-11-2026: branches `dev` and `stg`; shared flow callers of `lumina-w/agents`
  (byte-identical), `ci.yml` with gitleaks, Dependabot for GitHub Actions;
  shared git flow text recopied from `@lumina-w/dev-standards` 0.6.2.
- 09-11-2026: repository base files (`README.md`, `CLAUDE.md`, `AGENTS.md`,
  `CONTRIBUTING.md`, `SECURITY.md`, `LICENSE`, `.editorconfig`,
  `.gitignore`, `.commitlintrc.json`, `.github/`, `.claude/`) and frontend
  documentation (`docs/architecture.md`, `docs/offline.md`,
  `docs/COMPONENTS.md`, `docs/i18n.md`, `docs/pwa.md`, `docs/ROADMAP.md`,
  first checkpoint, ADR index). No application code.

### Changed

- 10-11-2026: faster first load: only the latin font subset, the common and
  errors strings in the entry bundle, each route loads its strings with its
  code, the session check and the local database start at bootstrap, Dexie
  in its own chunk, auth forms on zod/mini. Initial load 178.7 KB to
  154.3 KB gzip; Lighthouse mobile on the sign in screen 95 over HTTP/2.

### Fixed

- 10-11-2026: the Storybook build output (`storybook-static/`, 128 files)
  is no longer tracked; the auth schema test passwords are marked for
  gitleaks (false positives that failed the secret scan of the MVP PR).

- 10-11-2026: found against a local kairo-back `dev`: passwords need 12
  characters (SR-3); signup sends `accept_privacy_policy`; the allauth paths
  of the backend emails (`/account/...`) open the right screens; the import
  wizard returns to its first step after confirming; dashboard plurals and a
  one-week trend.
- 10-11-2026: no sideways scroll at 360 px (screen reader text inside the
  horizontal scroll areas escaped them), with an e2e check.

- 10-11-2026: the Today report banner opens the week of its notice and
  marks the notice read (it used to open the current week).
- 10-11-2026: ghost buttons keep AA contrast on hover (primary-soft text
  alias).
