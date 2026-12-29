# Roadmap

Pending work on this repository. Each item says what is missing and who it depends on; a closed item is deleted (its history stays in git and the pull requests).

> **No Phase 2 work starts until every MVP item is complete.**

Phase 2, Phase 3+ and the backlog of product ideas live in the product roadmap, [`api/docs/product/roadmap.md`](../../api/docs/product/roadmap.md).

## Contents

<!-- toc -->
- [MVP (frontend deliverables)](#mvp-frontend-deliverables)
- [Staging feedback (25-12-2026)](#staging-feedback-25-12-2026)
- [Open after 28-12-2026](#open-after-28-12-2026)
- [Shell and Today (28-12-2026)](#shell-and-today-28-12-2026)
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
- [Where web stands (24-12-2026)](#where-web-stands-24-12-2026)
<!-- tocstop -->

## MVP (frontend deliverables)

- [ ] CI of this component: the repository `ci.yml` runs `web / verify` (lint, format, types, tests with coverage, build, bundle budget, API types check), `web / end-to-end and accessibility` and `web / production image` behind `gate`, and `security-node.yml` audits the pnpm lockfile; Lighthouse in CI is pending. Branch protection and the GitHub settings are repository-level (`api/docs/roadmap.md`)
- [x] Period evaluation (flow 10, ADR 0019, ADR 0020), web side on 23-12-2026: the server judges every period; web shows its results (the habit detail's implementation horizon with its compliance and the archive offer of an approved horizon, the streaks and the History tab, Today's day states and the horizon notices). The client mirror of the day state and of the occurrences a period needs lives in `src/shared/rules/r3-r4-evaluation.ts` (R3, R4), tested against the flow 10 table; Today patches its cached view with it after a local log until the next sync
- [x] Connect the calendar (flow 12, approved on 18-12-2026), web side on 23-12-2026 with `@mikairo/ui`: `/settings/calendar` (`src/features/settings/settings-calendar.tsx`) shows the three value points and Connect, or the account, the calendars with their colour and a switch (events this week and linked habits), the last sync and "Sincronizar" (blocked for a minute after use), a banner with "Reconectar" while the connection is `error` or `revoked`, and Disconnect. Excluding a calendar with linked habits and disconnecting ask first and name those habits. The habit form's SeriesPicker shows every active series with its calendar colour, its recurrence in words (`src/shared/lib/recurrence.ts`) and its next meeting, and keeps a series another habit holds (`held_by`) blocked, naming that habit. Everything here needs the network
- [x] Create a goal (flow 13, ADR 0020), web side on 23-12-2026 with `@mikairo/ui`: `/goals` (`src/features/goals/goals-page.tsx`) has a tab per horizon (quarter, month, week) with a period navigator; each period shows its goal and sub-goals with their pace (GoalPaceRow), Edit, Add sub-goal (up to five) and Add a monthly or weekly goal under it, or an empty state whose Create is blocked with its reason for a locked horizon, a past period or one beyond the next. A locked horizon shows its unlock price and a way to the shop. `/goals/new` and `/goals/:id/edit` (`goal-form-dialog.tsx` and `goal-form-steps.tsx`, a dialog over the current page since 28-12-2026) take horizon and period (current or next), area, or the category for a sub-goal, the SMART texts, a deadline inside the period, one to five outcome or process metrics (`metric-editor.tsx`, order and percent rules in `goal-draft.ts`) and the active habits of the area; a taken or locked period says so before anything is typed. Once the period started, editing keeps to the texts and the deadline (R26). Goals need the network (R30).
- [x] Follow and close a goal (flow 14), web side on 23-12-2026 with `@mikairo/ui`: `/goals/:id` (`src/features/goals/goal-detail-page.tsx`) has Summary (pace against the expected one, the SMART texts, sub-goals), Metrics (`goal-metrics.tsx`: MetricRow per metric with its minimum and target, "Add value" through the ReadingSheet on outcome metrics, the ReadingRow history with delete, process metrics computed), Habits (links to each linked habit) and Closing (`goal-closing.tsx`: when it closes, the window with "Close now" and its confirmation, the result per metric with the coins, the archive offer with a checkbox per habit when approved, Reschedule when failed, blocked while the horizon is locked, and a link to the new goal once rescheduled). A goal in its window or closed opens on Closing. `/goals` marks goals in their window "To close" and opens each through a link named by the goal. Reschedule opens `/goals/new?rescheduled_from=` prefilled from the failed goal (outcome metrics from their last value) and carries its sub-goals over. Online only (R30).
- [x] Calendar habit backlog (flow 15), web side on 23-12-2026 with `@mikairo/ui`: the habit detail has a Plan tab for calendar habits (`src/features/habits/habit-plan/`: InlineTextField to add items and stages, BacklogItemRow with its done checkbox, rename in place, menu to move between stages, up and down and delete, StageHeading with its count, fold, rename, move and delete, a folded Done group, the empty state, offline blocked with the reason and archived read only; deleting an item planned in a past session asks first). Order changes send the whole order in one call (`backlog-order.ts`, decision 6). `/goals/:id` has a Plan tab with the read-only backlog of each calendar habit of the goal and its sub-goals (BacklogSummaryRow with a link to the habit's Plan tab) and the plan progress metric on top; the goal form offers "Plan progress" only once a calendar habit is linked. The header MiniTimer shows from 1024 px, as AppShell floats it below. Rows and stages are dragged with a mouse, a pen or a finger since 29-12-2026 (`use-drag-order.ts`, shared with the tasks of flow 22, `e2e/drag-order.spec.ts`).
- [x] Focus session (flow 16), web side on 23-12-2026 with `@mikairo/ui`: `/sessions` lists the calendar habits whose block is in progress or starts within 5 minutes (CalendarBlockCard from `/focus/current-block`), the others with why they cannot start (R15), and today's sessions as SessionRow. `/sessions/setup?habit=` picks the timer (RadioCardGroup, custom with Steppers) and the plan: up to 20 backlog items through the BacklogPickerSheet, the previous session's undone items first marked moved, reorder and remove (PlanItemRow `setup`). `/sessions/active` runs the FocusTimer with the plan (PlanItemRow `run`): ticks set the backlog item done, items join from the backlog or, online, are written new with the session; a warning 5 minutes before the block ends, and counting stops at the block's end (the session closes there, also after a closed app). Plan rows are written offline through the outbox (`session_plan_item`, `src/features/sessions/session-plan.ts`). `/sessions/:id/summary` is the SessionSummaryCard with the pending items and a note. The manual time log is gone. The sync engine keeps an edit made while its row is being pushed and sends it in the same run. Pending: dragging plan rows with a pointer (the handles move with the arrow keys).
- [x] Reports (flow 17), web side on 23-12-2026 with `@mikairo/ui`: `/reports/:horizon?/:periodStart?` with Weekly, Monthly and Quarterly tabs opens on the latest closed period; the PeriodNavigator walks the stored reports with unread dots and goes to the live preview of the open period (`current`). Filters (ChipGroups on a desktop, a FilterSheet on a phone or tablet) pool the chosen habit lines on the device with the R29 mirror `src/features/reports/r29-group.ts` (decision 3). Sections: GroupResultCard summary, HabitResultRow per habit (not evaluated ones included), PeriodResultRow per branch, Heatmap, PlannedVsLogged, GoalPaceRow, PlanCountsRow, TrendLine for the extra unit and the month and week breakdown links. Opening a stored report marks it read; opened reports stay in the persisted query cache for offline reading. The redesign placeholder of `/reports` is gone.
- [x] Milestones and notifications (flow 18), web side on 23-12-2026 with `@mikairo/ui`, its unit tests green on 23-12-2026 (`src/features/notifications`, `gamification-hooks.test.tsx`) and `e2e/notifications.spec.ts` green on 24-12-2026. Since 28-12-2026 the bell opens a dialog over the current page (`notifications-dialog.tsx`) with a filter by kind, pages of six and the detail of each notice in a second dialog that leads to its section (both projects): the header NotificationBell with the unread count of the synced notices opens `/notifications` (NoticesSection, read from Dexie so it opens offline; a notice whose habit or goal is gone shows without a link; goal notices lead to `/goals/{id}`), the limit proposal as a LimitProposalCard that lowers the limit or leaves it, read and seen marks stored on the device and sent on reconnect (flow 20, decision 5), and the milestone queue on the library MilestoneDialog by unit with no consolidated state (R8, R18). Settings › Notifications no longer lists the notices.
- [x] Shop (flow 19), web side on 23-12-2026 with `@mikairo/ui` (`src/features/gamification/shop-page.tsx`): `/shop` shows the WalletBalanceCard, "How to earn" with the CoinTable of `habit_coins`, the FreezeCard (held of the most, price, Buy, the days a freeze can still protect with Protect and a confirm), the locked goal horizons (ListRow with their summed price and Repurchase, `POST /store/goal-locks/{horizon}/repurchase`) and the cursor activity naming every reason, beside it in a SplitTemplate. Offline it reads the persisted wallet and activity and Buy, Protect and Repurchase stay with their reason. The habit detail's History offers "Protect with a freeze" as the action of a failed day's PeriodResultRow while its window is open, the deadline as its note (`habit-history.tsx`). Tests green on 24-12-2026.
- [x] Log the day (flow 08, approved on 18-12-2026), built on 23-12-2026 with `@mikairo/ui` (`src/features/today/`): `/today` shows the WeekStrip of `week_days` (each day shows Today as of that day, `/today?date=`), the SummaryCard, today's CalendarBlockCards (Start session on the block in progress) and a HabitCard per habit due or already logged that day, to build and to quit, by `priority`, in two columns from `@tablet` (Stack `columns`). A weekly habit shows the day dots of the current week from `GET /week` (`not_due` is not scheduled); today's dot follows Today, which a local log patches with the day state estimated from the minimum and target (R3), so it stays right offline. A yes or no habit logs with one tap on its control, a repeatable habit with a serving logs one serving per tap, and the LogSheet takes the value in the habit's unit, the extra value, the moment, the day from `start_date` to tomorrow and a note; a habit that takes one log a day edits that day's log. Every log goes to Dexie and the outbox and patches Today at once ("Sin sincronizar" until pushed).
- [x] Stopwatch (flow 09), built on 23-12-2026 with `@mikairo/ui` (`src/features/stopwatch/`): `/stopwatch` lists the active free habits counted in minutes (unit or extra unit) in a HabitPickerList and times one with the StopwatchPanel (start, pause, resume, stop, discard after a ConfirmDialog), the progress of the day from Today. The run lives in Dexie and goes through the outbox as its sync state (`StopwatchRunSync`), so it keeps its time from its instants offline and with the app closed; one open run at a time, and a habit that takes one log a day is blocked once logged. Stop opens the StopwatchStopSheet with the measured minutes rounded half up (1 to 1440), the main value when the minutes are the extra unit, the moment and a note; the pushed stop creates the log on the run's start day, and the device writes it to Dexie at once with the same id and patches Today. A refused run is dropped with its log. Today offers "Cronómetro" on those habits, the shell shows the library MiniTimer of the open run (floating below 768 px, in the header above) and a local notification shows while it runs, removed on stop or discard
- [x] End-to-end specs red before flow 08: fixed on 24-12-2026 (`auth.spec.ts`, `gamification.spec.ts`, `settings.spec.ts`, `reports.spec.ts` and `shell.spec.ts` followed the screens: the library Toaster is an `aria-live` region with no `status` role, matched by `toastWith` in `e2e/fixtures.ts`; register opens the email tab first; the consent dialog copy; the shop's freeze card and its protect dialog; the notices list moved to `/notifications`; the report filters are toggle chips; Week is the Week tab of Calendar). The last `shell.spec.ts` failures on `/calendar` (the page 130 px wider at 360 and 390 px, `main` over the bottom nav's "Más", the desktop contrast) came from sr-only cell texts escaping the WeekTable scroll container; the library scroll containers are positioned since b3515bd6 and the spec is green on both projects.
- [x] `src/app/layout/use-report-alert.test.tsx` "checks again when the app becomes visible" failed in full runs on a busy machine: it toggled permission and visibility before the hook subscribed. It waits for the mocked `/me` answer since 69a9c302.
- [x] Calendar absorbs Week (owner, 23-12-2026; `navigation.md` and `mvp-scope.md` section 12), built on 24-12-2026 with `@mikairo/ui`: `/calendar/:view?/:param?` (`src/features/calendar/`) is one PageTemplate with Tabs Week and Month, each with its PeriodNavigator; the Week tab (`week-view.tsx`, the default at `/calendar`, `/calendar/week/:isoWeek`) holds the old week view and the Month tab (`/calendar/month/:month-or-date`) the month grid and the day detail. `/week` and `/week/:isoWeek` redirect to the Week tab and an old `/calendar/:month-or-date` opens the Month tab, so old links keep working; Week left the side nav and the More sheet. `e2e/week-calendar.spec.ts` passes with axe on both tabs
- [x] Missed habit reminders summarized in the Today view (`docs/pwa.md`), built on 24-12-2026 with the owner's copy: `src/features/today/missed-reminders.tsx` shows an info Banner naming today's habits whose reminder passed its 10 minute window without firing (`missedReminders` in `src/features/notifications/local-notifications.ts`), leaves out the habits already logged, offers "Log now" for the first one and stays dismissed for the day; only while notifications are allowed.
- [x] Installable and offline app (flow 20 in `api/docs/flows/`, approved on 19-12-2026). Built on 23-12-2026, every unit and e2e test green on 24-12-2026: the install offer on Today (Banner) and the iOS steps sheet (BottomSheet with an ordered FeatureList), the manifest from the translations with shortcuts Today, Focus session and Stopwatch and no orientation lock, `navigator.storage.persist()` after the first sign-in, outcome metric readings written offline through the outbox (`metric_reading`), the header sync indicator hidden while synced and showing "Review" for a new sync report entry, and `e2e/installable-offline.spec.ts`. Done since on 23-12-2026: Settings › Sync with `PersistentStorageNotice`, the report marked seen on open, the pending changes by kind and Sync now (91e1f771), the header indicator opening it (727c8a6b), read and seen marks sent on reconnect (309ca045). On 24-12-2026 the offline cold start runs on a production build: `e2e/offline-cold-start.build.spec.ts` with `playwright.build.config.ts` (`pnpm --filter web run test:e2e:build`: `vite build` into `dist/e2e` with every module mocked, the mocks answering from a wrapped `fetch` so the Workbox worker keeps the scope, then `vite preview` on port 4174) opens Today with the browser offline, the shell from the service worker and the data from the device; CI runs it in `web / end-to-end and accessibility`. `e2e/installable-offline.spec.ts` and the other flow 20 specs are green.
- [ ] Profile and settings (flow 04 in `api/docs/flows/`, approved on 19-12-2026): week views that accept a transition week shorter than seven days, with the week screens. Done on 21-12-2026 with `@mikairo/ui` (`src/features/settings/`): Settings › Profile with each field in its own edit sheet that sends the `updated_at` it read, the onboarding answers and the starting point; the timezone mismatch notice with "Use this device's timezone"; the week start sheet that previews the transition week from `week_starts`; "Sign out" per session and on the other devices
- [x] Settings in six tabs with one modal per section (approved by the owner
  and built on 28-12-2026, flow 04 decision 9): `settings-page.tsx`, the tabs
  in `src/features/settings/` and the fixed side menu of `SettingsTemplate`.
- [x] Screens of flow 27, on the branch since 29-12-2026. What is still open of
  the vision is in the section Vision of
  [`api/docs/roadmap.md`](../../api/docs/roadmap.md#vision).
- [x] Checks of the joined branch, 28-12-2026: the e2e suite gave 174 passed and
  2 skipped, web 627 and ui 2974 unit tests, the production build with its
  offline cold start, and 179.6 KB of the 200 KB budget. On 29-12-2026, with
  flow 27 joined: e2e 189 passed and 3 skipped, web 691 and ui 3029 unit tests,
  76.7 % of branches covered, 180.3 KB, and the `page` and `docs` builds. Run one e2e container
  at a time: with 5.5 GB for Docker, three at once crash the browsers.
- [x] Account privacy (flow 05 in `api/docs/flows/`, approved on 19-12-2026): built on 22-12-2026 with `@mikairo/ui` (`src/features/privacy/`, `src/features/settings/settings-privacy.tsx`). Settings › Privacy shows the accepted policy version and its link, the ExportStatusCard (idle, preparing, the ZIP with its size and expiry, failed with try again, expired; read from `/me/exports/latest`, the ZIP downloaded only on click), the consent switch with its ConfirmDialog and the delete row; `RequireCurrentPolicy` shows the renewal InterstitialTemplate before the onboarding and the app while `privacy_policy_current` is false and accepts the version of `/meta/enums`; Today shows a Banner while the consent is withdrawn; the DeletionSheet (password or Google, typed email, "Export first") opens from Settings, the renewal screen and the under 18 screen. The outbox keeps changes rejected with `sensitive_consent_required`. Open: Google reauthentication before deleting is not verified against real Google (the API accepts a recent Google sign-in for accounts without a password)
- [x] Onboarding (flow 03 in `api/docs/flows/`): done on 22-12-2026 with `@mikairo/ui` (`src/features/onboarding/`); step 11 runs the flow 06 form (`HabitForm`) inside the onboarding frame, with the areas and the polarity of steps 4 and 5 and no free or calendar part (the first habit is free; the calendar is step 12), and keeps its own draft
- [x] Create a habit (flow 06, revision approved on 20-12-2026): `/habits/new` built on 22-12-2026 with `@mikairo/ui` (`src/features/habits/habit-form/`, `HabitForm` with a frame per screen), in a dialog since 29-12-2026 (item 17 of the staging feedback), in the order of the journey (place with search, "Otro" subcategory and label; name and description; free or calendar with the series and an open goal of the area; frequency in its five forms with the end and the month day confirmation; the measure per due day with currency, ml or L, glasses, repeatable logs, moments and an extra unit; the horizon or the goal's period; reminders and a review). The draft stays in IndexedDB and is offered on the next visit; creating sends an `Idempotency-Key`, is blocked offline and while the sensitive data consent is withdrawn, and sends each error back to its step. A calendar habit without a fitting goal cannot create it inside the form (the calendar card says why); money prefills COP, the API's default while the account has no currency
- [x] Manage habits (flow 07, approved on 18-12-2026), built on 22-12-2026 with `@mikairo/ui`: `/habits` (`src/features/habits/habit-list/`: tabs Active and Archived, views list, by area and by label, title search, FilterSheet by kind, link type, area, category of the chosen area and label, pages of 50 with LoadMore; the Habits item replaces Categories and Archive), `/habits/:id` (`habit-detail/`: breadcrumb, Summary and History tabs, menu with confirmed archive, unarchive and delete) and `/habits/:id/edit` (`habit-edit/`: changed fields only, `stale_update` keeps the changes, `limit_cannot_increase` on its field). Open: changing the calendar series or the goal of a habit (flow 13)

## Staging feedback (25-12-2026)

Reported by the owner while testing `stg`. All of it is fixed on one branch and merged into `dev` only. Causes marked "to confirm" come from reading the code, not from a reproduction.

- [x] **1. Onboarding language.** Step 3 had Spanish selected while the screen showed in English. Fixed on 27-12-2026: only the app shell applied the account `locale`, so the onboarding stayed in the browser's language; `RequireAuth` applies it now for every private screen, and step 3 marks the language on screen.
- [x] **2. Onboarding step 5 shows only three areas.** The eight areas came in parts of three with nothing that said so. Fixed on 27-12-2026: three tabs ("1 to 3", "4 to 6", "7 to 8") share one choice of one to three areas, each panel shows the total and the number chosen ("8 areas, 1 of 3 chosen") and a tab with a choice carries a check (`mark` of the library's Tabs); Continue saves from any tab. Step 11 offers only the chosen areas, or all of them when none is chosen. `e2e/onboarding.spec.ts` checks that it fits 360x640 in both languages.
- [x] **3. No scroll in onboarding, sign in, sign up and similar screens** (password reset, email verification, account restore). Content that does not fit goes in tabs, starting with step 11. Check at 360x640 and on desktop, in both languages. Exceptions: the on-screen keyboard and enlarged text. Fixed on 28-12-2026. `e2e/no-scroll.spec.ts` checks every screen at 360x640 and 1280x720 in both languages.
- [x] **4. Habit form: "Ubicación" reads "Categoría"** wherever it names the place of the habit in the life-area tree. Fixed on 28-12-2026.
- [x] **5. Habit form: minimum and target of a weekly habit are not understood.** The rule stays (R3: times per week, and a minimum and target for each due day). The form asks the times per week first, labels the fields "Mínimo cada vez" and "Objetivo cada vez", explains the rule in a sentence with the person's own numbers, and asks no minimum or target for a yes or no habit. Fixed on 28-12-2026.
- [x] **6. Step 11 is a dead end without the sensitive data consent.** The form blocks "Create" and its action opens `/settings/privacy`, out of reach until the onboarding ends. Give the consent in place. Sign up always asks for it, so today it takes a withdrawn consent or an account created by hand. Fixed on 28-12-2026. The form gives it in place.
- [x] **7. Date and time fields show two icon buttons** (reminder time; reported again on 27-12-2026 for the birth date). Only the one of the library's field stays. Cause, to confirm: `ui/src/styles/base.css` hides the browser's icon with a WebKit-only selector (`data-own-picker`), which Firefox ignores. Fixed on 28-12-2026. The cause was the one below, confirmed in Firefox: `base.css` hides its icon too.
  - [x] Reproduce in Firefox and in Chromium, in both themes.
  - [x] Hide the browser's icon from `FormField` or `base.css`; the Input atom is finished and is not edited.
  - [x] Check the birth date (onboarding and Settings), the habit start date, the goal date and the reminder time, with typing, Alt + Down and the library's calendar still working.
- [x] **8. A full-width button loses its width when its state changes** (seen in the onboarding). It keeps the same width in every state: idle, loading, disabled or with another label. Fix it in `@mikairo/ui`, with a test. Fixed on 28-12-2026.
- [x] **9. The stopwatch of free habits does not work.** Cause, to confirm: the web starts a run for a habit whose `start_date` is in the future and the server rejects it. Disable Start with the reason ("starts on 1 January") and tell the person when a change is rejected. Fixed on 28-12-2026. Start says why it is disabled and a rejected change is announced. Checked against the local API: a habit that already started works, only a future start date is rejected, and the form sets one only when the person chooses "next month".

Added on 27-12-2026, same branch and same rules:

- [ ] **10. Google sign up brings the person's Google data:** name, email and birth date. The code was built on 28-12-2026: name and email work now; the birth date (scope `user.birthday.read`, People API) stays off until the owner does the Google Cloud part.
  - [ ] Owner: enable the People API and add the scope to the OAuth client of each environment; confirm whether Google asks for its verification. Before turning it on, the public privacy policy (`page/`) has to name the birth date and `PRIVACY_POLICY_VERSION` go up. Then set `GOOGLE_OAUTH_BIRTHDAY_ENABLED=true` in that environment.
  - [x] Docs first: flows 01 and 03, SR-10 (scopes), the privacy requirements (birth date received from Google), `api/docs/environment.md` and `api/openapi.yaml`.
  - [x] API: take the name from the Google profile and read the birth date once during the callback, without storing the token. A refused scope, a date without a year or a failed call never blocks the sign up: the date counts as missing.
  - [x] API: a Google birth date under 18 follows R31: it is not stored and the under 18 screen shows.
  - [x] API: `User` says which profile fields came from Google (read only); regenerate the web types.
  - [x] Web: `/auth/google` shows the name and the email that Google sent; it asks for the name only when Google sends none.
  - [x] Tests: full data, no birth date, date without a year, refused scope, People API down, under 18, an existing account that links Google.
- [x] **11. `/auth/google` lets the person press the button without the two consents** and only then shows the errors. The button stays disabled, with its reason, until the privacy policy and the sensitive data consents are both checked; unchecking one disables it again. The API already refuses the account without them. Fixed on 28-12-2026.
  - [x] Disable the button from the two values, and check that Enter does not submit either.
  - [x] Update flow 01, `google-signup.test.tsx` and the e2e spec.
- [x] **12. Onboarding step 1 of a Google account: what Google sent cannot be edited.** Name and birth date are read only with their reason, as the email already is; a field Google did not send stays editable. Depends on 10. Fixed on 28-12-2026.
  - [x] Lock each field from the `User` field of item 10, never from `has_password`, which changes in step 2.
  - [x] Continue works with every field locked. An account created by email keeps today's behaviour.
  - [x] Update flow 03, the onboarding tests and the mocks.
- [x] **13. A banner without an action leaves an empty space** (seen in step 11). Cause: `Banner` has a minimum height of 128 px, sized for an action, and renders the action's box even when `action` is null. Fixed on 27-12-2026.
  - [x] `Banner` renders no action box and no minimum height without an action. It fixes every banner of the app that passes `action={null}`.
  - [x] Update its docs page (an action is optional), story and test; check step 11 at 360x640.
- [x] **14. The theme button needs several presses.** Cause, from the code: with the theme on "system" and a dark device, the first press asks for "dark", which is what is already on screen. Besides, the button is disabled until the previous change is saved. Fixed on 27-12-2026.
  - [x] Choose the next theme from the one on screen, so every press changes it, and follow the device while the theme is "system".
  - [x] A save in progress does not block the next press; the last choice wins, and a failed save goes back to the last saved theme.
  - [x] Tests: system on a dark device, system on a light device, two quick presses, failed save. Check the theme sheet of Settings too.
- [x] **15. Sign up by email goes tab by tab.** A tab opens only when the previous ones are complete, and the button reads "Continue" until the last tab, where it reads "Create account". It is enabled only when the fields or consents of the current tab are valid. Replaces the submit that marked every tab with errors. Fixed on 27-12-2026.
  - [x] Validity per tab: name; valid email; password rules and equal repeat; both consents.
  - [x] Later tabs are disabled with their reason; going back is always possible, and clearing an earlier field closes the later tabs again.
  - [x] Enter does the same as the button; the focus moves to the first field of the new tab.
  - [x] An error from the server (weak or breached password, email) opens its tab.
  - [x] "Continue with Google" stays on the first tab.
  - [x] Copy in `es` and `en`; update flow 01, `register-page.test.tsx`, `e2e/auth.spec.ts` and the 360x640 check of item 3.
- [x] **16. Every page has the same layout.** Built on 28-12-2026: `MainPage` over PageTemplate, one primary button only in Today, Habits and Goals, a sentence under every title, and an empty state with a drawing, an explanation and a button, also in Calendar. `src/app/layout/main-pages.test.tsx` checks it.

- [ ] **17. Creating or editing opens a dialog over the current page, and no dialog scrolls** (owner, approved on 28-12-2026). `StepDialog` in `ui` and the goal forms are done (`form-dialog-host.tsx`, `use-form-dialog.ts`).
  - [x] Habits, create and edit, in `StepDialog` (29-12-2026, the five tabs approved by the owner): `habit-form-dialog.tsx` and `habit-edit-dialog.tsx`, with the pages of each tab in `form-pages.ts`. Next stays disabled until the page is complete. A long list of calendar series still scrolls. `e2e/habit-dialog.no-scroll.spec.ts` checks it.
  - [ ] Review the other dialogs (settings, logs, filters, focus presets) and remove their scroll. Accepted exceptions: the on-screen keyboard, enlarged text and long dropdowns.
  - [ ] Tests at 360x640 and 1280x720 in `es` and `en`, like `e2e/goal-dialog.no-scroll.spec.ts`.

Related, waiting on the owner: `VITE_PRIVACY_POLICY_URL` (`https://mikairo.co/privacidad`) is not in the web build of `stg` or of production, so the privacy policy shows as plain text without a link.

## Open after 28-12-2026

- [x] Merge `feature/shell-and-actions` into `feature/app-improvements` (the
  Today redesign and the scroll of the side menu): done on 29-12-2026, not
  pushed.
- [ ] Run every gate and the whole e2e suite on the joined branch. Done on
  29-12-2026 with everything green but four tests of
  `e2e/habit-dialog.no-scroll.spec.ts` on the phone (es and en): "areas"
  overflows 9 px and page 3 of the edition 2 px. Run it again after the steps
  of the habit form.
- [ ] Steps instead of tabs (owner, 29-12-2026): everything done in steps shows
  "Step 2 of 5: Name" over a progress bar, never tabs, with its button disabled
  until the step is complete.
  - [x] The `StepProgress` molecule of `ui`, `StepDialog`, sign up, the
    onboarding and the goal, objective and habit dialogs (29-12-2026).
  - [ ] The tabs inside the habit form and the first habit of the onboarding
    (`StepParts`, the subcategory pages of `TreePicker`, `useSeenTabs`), which
    become parts ("Part 1 of 2").
- [x] The area and category headings of Today open `/habits` with every habit
  of that branch and kind, through its new category filter (29-12-2026).
- [x] The error pages show the full logo, mark and name (29-12-2026).
- [x] The screens of the vision board (flow 27 in `api/docs/flows/`): joined on
  29-12-2026. The tasks with no date are the last group of the tasks of Today,
  the running savings its savings section, and the measures a closed group.
- The demo account (`seed_demo`) stays until the owner says when to remove it
  (29-12-2026).

## Shell and Today (28-12-2026)

Built on `feature/shell-and-actions`, merged into `feature/app-improvements` on 29-12-2026.

- [x] Calendar legend with seven marks and the day detail; side menu in groups. Merged locally into `feature/app-improvements`.
- [ ] Today in sections that open in place (`CollapsibleSection`), habits by area and category with filters, the side menu that scrolls on a low screen, and the unit of the header streak. Built and committed on `feature/shell-and-actions` (ui 3024 and web 665 unit tests passed), merged on 29-12-2026. Open:
  - [x] Every habit card shows its bar, its number and its streak and keeps the height of its content; groups of one habit pair up in two columns (owner, 29-12-2026).
  - [x] Run the full e2e suite (29-12-2026, result above). `tasks.spec.ts` (a late task from Today) was corrected and not run again; `settings.spec.ts` (the menu stays in place) passed with the side menu fix.
  - [ ] Look at the filter sheet of Today on a phone, never seen in a screenshot, and at a section with more items than its limit.
- [ ] Past days in the calendar show the amount without the target, since `GET /calendar` does not give the target of that date. A contract change, after the PR into `dev` (owner, 29-12-2026).
- [x] Web coverage and the `page` build (29-12-2026): both pass.
- [x] The sync report explains a log refused by an archived habit: it still looked for the removed code `habit_logging_off` (29-12-2026).

## Phase 2 and later

Not planned here. See the main roadmap.

## Future proposal: shared product catalog

- When this future work is approved, consume published product data at runtime without a redeploy. Handle stale or unavailable data and offline behavior, respect environment and language, and align any future paid-plan display with backend enforcement. No paid-plan UI is added to the MVP by this proposal. See `api/docs/product/roadmap.md`.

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
- [ ] `src/` has no relative imports left (every import uses `@/`), but ESLint has no `no-restricted-imports` `^\.{1,2}/` rule that keeps it so - add the rule.

### 4. Pull request flow into dev (wiring)

- [ ] `dev-standards-ref: v0.6.0` in commitlint and PR title callers - move to the current tag.
- [ ] `validate-pr-base.yml` lacks `auto_merge_enabled`.
- [ ] The web jobs live in the repository `ci.yml` instead of calling `shared-ci-vite-react.yml` - call the shared workflow with `test-image-target: dev`, or record the exception.
- [ ] CODEOWNERS `* @wavival` - copy the template.

### 5. Promotion and release

- [ ] Promotion failing since 12-03 (47104929090 ... 47946500474, last success 12-02 46834317391); 47946500474 left the PR open with `ci / gate` pending; draft promotion PR #43 by wavival open since 12-05; stg/main still on `agents@v4` (9 refs) and still carry `.github/dependabot.yml` - repair promotion.
- [ ] No `web-vX.Y.Z` tag or release yet: `release.yml` (`shared-release-flow.yml`) cuts the first one after the first promotion.

### 6. Delivery

No open items of this component: `release.yml` tags the images (`shared-release-image-tags.yml`) and `cd.yml` deploys `mikairo-web` with the api, gated by `VPS_DEPLOY_ENABLED`; the repository-level delivery items are in `api/docs/roadmap.md`.

### 7. Container dependencies


### 8. AI agents

- [ ] Adoption issue #68 open (v1.7.0, 1.9.0, 1.12.0, 1.13.0, 1.14.0); its v1.7.0 PR #71 is blocked by failing `pr-title` and Claude Code Review; PR #44 conflicting (DIRTY) with auto-merge armed - resolve.

### 10. Environment

No open items.

### Documentation standard

- [ ] README lacks badges, Contents, Environments, Configuration, Deployment, Security, License sections of the template.
- [ ] Markdown files without a generated table of contents.
- [ ] AGENTS.md/CLAUDE.md not in template structure (commands in `CLAUDE.md ## Commands` line 64).
- [ ] SECURITY.md not the template (no advisory URL, Supported versions, response, safe harbor).
- [ ] CONTRIBUTING.md lacks "Branches and commits" (open PR #71).
- [ ] LICENSE custom text, not the PROPRIETARY template.
- [ ] No `shared-docs-check.yml` caller.

### Security testing (App)

- [ ] gitleaks only on PR (`if: github.event_name == 'pull_request'`).
- [ ] No DAST caller.

### UI library

- [ ] `web` depends on `@mikairo/ui` (`workspace:*`, ADR 0018) instead of a published `@lumina-w/*-ui` package (exception pending, `api/docs/roadmap.md`, component library step 1). Done on 24-12-2026: every screen uses the library only; `src/shared/ui` is gone (the last pieces moved to the library's SyncIndicator `onOpen`, UpdateNotice, PeriodResultRow `note`, `heatmapLevel` and SplitTemplate), the app tokens live in `src/app/styles/tokens.css`, area colors and day status keys in `src/shared/lib`, the nav order in `src/app/layout/nav-items.ts`, and web has no Storybook of its own.

## Where web stands (24-12-2026)

Flows 21 to 27 (the vision, its action plans and the board) were added on
28-12-2026 and 29-12-2026 (`src/features/vision/`, `tasks/`, `routines/` and
`savings/`).
Every flow, 01 to 20, is built on `@mikairo/ui` against the API, and every
screen uses only library components (`src/shared/ui` and the web Storybook
are gone). The verification pass the owner moved to 24-12-2026 ran: the unit
tests of flows 17 to 20 (three fixes: `navigator.storage` missing in
insecure contexts, a stale report view test, the shop offline test leaving
the app offline), every e2e spec on both projects, the offline cold start on
a production build, the full suite with coverage, the build and the bundle
budget. Calendar absorbs Week, the missed reminders summary, the navigation
order of `api/docs/product/navigation.md`, the Settings › Sync test, the
mock modules and the dead local components were done the same day.

Open: Lighthouse in CI (MVP, CI line above); the handoff `sync.*` strings
web no longer uses (`offlineBanner`, `errorBanner`, `retry` and others) stay
in `src/shared/i18n/locales` until `ui/docs/design/i18n` drops them, since
`i18n:sync` rewrites that folder; Google reauthentication before deleting an
account is verified only against the real Google, on stg (owner).
