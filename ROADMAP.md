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
  - [Sessions: what the owner asked for and is not finished (01-01-2027)](#sessions-what-the-owner-asked-for-and-is-not-finished-01-01-2027)
  - [Stopwatch](#stopwatch)
  - [Vision](#vision)
  - [Other pages](#other-pages)
  - [Shop](#shop)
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
| 12. Views | Built; the new Calendar page has a few checks left ([2](#2-on-the-branch-before-the-pull-request)) | all |
| 13. CSV import | Left the MVP on 18-12-2026 | |
| 14. Coins and streak freeze | Built | 19 |
| 15. Privacy | Built. Publication and legal review missing ([4.1](#41-privacy-and-legal)) | 05 |
| 16. Internal commercial integration | API built. Production setup missing ([4.3](#43-server)) | |
| 17. Goals and plans | Built | 13, 14, 15 |
| 18. Stopwatch | Built; its new page not tested ([2](#2-on-the-branch-before-the-pull-request)) | 09 |
| 19. Vision | Built; flow 28 not tested ([2](#2-on-the-branch-before-the-pull-request)) | 21, 26, 27, 28 |
| 20. Action plans: tasks, routines, savings | Built | 22, 23, 24 |
| 21. Quarterly review | Built | 25 |

Where each version is:

| Branch | Has | Date |
|---|---|---|
| `feature/app-improvements` | Everything in the table | 30-12-2026 |
| `dev` and `stg` (deployed to staging) | Items 1 to 18, without the work of the branch | 28-12-2026 |
| `main` (deployed to production) | The release of 25-12-2026, 1.0.0 of every component | 25-12-2026 |

## 2. On the branch, before the pull request

Review of the owner, page by page (31-12-2026). "Not reviewed" means that the
page still has to be reviewed, redesigned and validated as working, whatever is
already built or tested:

| Page | State |
|---|---|
| Today | In progress; its last changes are not tested |
| Calendar | In progress: everything approved up to 01-01-2027 is written; part of it waits outside the repository, and nothing is tested |
| Vision | In progress: the main page, the detail of an objective and its tasks are reviewed and being built ([Vision](#vision)); savings, quarterly review, balance and weekly routine wait their turn |
| Goals | In progress; its new page, its form, the redesigned goal detail and the changes approved on 01-01-2027 are on the branch or listed below, not tested |
| Habits | In progress: the page, the detail and the create and edit dialogs were redesigned and approved on 01-01-2027; written outside the repository, not tested |
| Sessions | Not reviewed |
| Stopwatch | In progress: reviewed on 01-01-2027 and everything approved built, not tested; the owner still has to try it ([Stopwatch](#stopwatch)) |
| Reports | In progress: reviewed on 01-01-2027 and its changes built, not tested; the owner still has to try it |
| Shop | In progress: second redesign of 01-01-2027 on the branch, not tested; the owner still has to try it ([Shop](#shop)) |
| Profile | Not reviewed |
| Settings | Not reviewed |
| Notifications | Not reviewed |

The session of a page in progress updates its row when its work is pushed.

- [ ] `web`, `ui`, `api`: **review, redesign and validate** Habits, Sessions,
  Stopwatch, Reports, Shop, Profile, Settings and Notifications, one by one with
  the owner. The items below that name one of these pages are part of its review.
- [ ] `web`, `ui`: **build `ui/dist` and run the types and unit tests first**
  (31-12-2026). The type errors found that evening are fixed, two of them in
  `e2e/`, without a last full run. The title of a habit or a goal with an info
  button is now inline text with the role of a button (`title-button.tsx`): run the
  tests of `HabitCard`, `HabitLogRow` and Goals ("shows a goal with where it sits"
  failed before this change).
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
  - Written on 01-01-2027 and never run: the device notice when a session or its
    block ends, and 5 minutes before the block does, with the app hidden
    (`session-runner.test.tsx`), "See full plan" in the running session
    (`active-session-page.test.tsx`), and the history of earlier days, with the
    running session out of "Sesiones hechas" (`sessions-page.test.tsx`).
  - Run `seed_demo --open-blocks` on the local account, then see the page in the
    browser, phone and computer: a block in progress, two that overlap, one made
    longer while the session runs, a start offline and a broken link.
### Sessions: what the owner asked for and is not finished (01-01-2027)

Working rules of the owner: this branch only, no worktree, no pull request, agents
do the work, and tests run only in the turn given by the session of Today. Ui pieces
come from `@mikairo/ui`; nothing here needs a new one or a change of the API beyond
the lock.

- [x] `web`: history of earlier days, device notice 5 minutes before the block ends
  and the running session out of "Sesiones hechas". Written, never run: see "test the
  new Sessions page" above. The redesign replaces the layout and the dropdown filter.
- [x] `web`: **redesign of `/sessions`** (approved): tabs Sesiones and Historial, the
  week with its two charts, the blocks of today and the next ones with "Iniciar
  sesión" always there, and everything in a dialog with a link to its page (flow 16).
  Written, never run.
- [x] `web`: **session dialog at the standard of forms** (approved): habits and own
  times in two columns, an optional note last, and a link to the page of each step.
  Written, never run.
- [ ] `web`: **plug the session dialog into the focus lock** (approved by the owner in
  the chat of Stopwatch), not started here. Stopwatch builds the API (coin reason,
  charge, a session state that keeps no time), the shared lock in `web/src/app` and
  the warning dialog, and sends its hash and use. Here: while a session runs its dialog
  covers every route, with no mini timer and no "See full plan"; "Terminar y guardar"
  always saves at no cost; X, Esc, back and log out warn ("Seguir" or "Salir y perder
  el tiempo", 2 coins, free in the first minute). What ends alone (cycles or block)
  saves and is free; breaks stay locked; prepare and summary are free to leave; ticked
  plan items stay done after leaving; "Sincronizar calendario" and adding plan items
  stay; closing or reloading the app is not leaving. Keep `useFollowBlock` and the
  notices of `session-runner.tsx`. The text "the session keeps running if you close"
  goes away.
- [ ] `web`: in the test turn of Sessions: types, lint, the unit tests of
  `features/sessions` and `app/layout/session-runner.test.tsx` (its two lint errors,
  found by Vision, were lines 74 and 96 of an earlier version: check them), end-to-end
  and a look at 1280 and 360 px.

### Stopwatch

Everything the owner approved up to 01-01-2027 is written and pushed, and none of
it was ever run: the owner stopped the tests, and nobody has seen the page in a
browser. Flow 09; the lock is in `web/docs/frontend-architecture.md`, "Focus lock".

- [x] `web`: **log time** with the habit in a searchable dropdown, timing from the
  first step, and the size of the form dialogs (`register-time-dialog.tsx`).
- [x] `web`: **page** with the summary of the day, the section menu, "Times of
  today" with the filter button, the month of a monthly habit and a notice when a
  delete fails; and the **History** tab, as the one of Sessions
  (`time-history.tsx`).
- [x] `api`: **leaving without saving costs 2 coins** (R18, `b8c6f50a`):
  `FOCUS_LEAVE_COINS`, reason `focus_left`, session status `abandoned`.
- [x] `web`: **window and lock** of a running stopwatch (`ac7237e0`, `9161e5a6`,
  `app/layout/timer-lock-store.ts`), with the tabs Stopwatch and Today and rules.
  Sessions plugs its dialog into it: see its heading.
- [x] `web`: a dollar amount was stored as if it were cents; fixed in `3c73ebf5`.
  Logs saved before keep the wrong amount: a timed log of a habit in dollars has to
  be corrected by hand.
- [ ] `web`, `api`: **never run**:
  - `web`: types, lint, build and the budget of the first load, which now carries
    the lock; the unit tests of `features/stopwatch`, `features/today`,
    `app/layout` and the header account; `stopwatch.spec.ts` and the "log time"
    case of `dialogs.no-scroll.spec.ts`.
  - `api`: the tests of focus, tracking, gamification and sync, the contract test,
    mypy, Ruff, Black and the coverage gate. Migrations `focus` 0005 and
    `gamification` 0006 change choices only.
  - By hand, on a phone and a computer, in both themes and languages: start from
    the page and from Today, reload, go back, log out, leave before and after the
    first minute, offline, and with the run started on another device.
- [ ] `web`: known limits of the lock:
  - After a reload the page can be used for an instant, until the window loads.
  - Logging out offline with a run open can lose the discard and its charge.
  - A reminder that falls during a run is not shown later if its time passed.
  - No test checks that the milestones and the habit reminders wait.
- [ ] **Owner:** try the page, the window and the lock.

### Vision

What the owner approved on 01-01-2027 and is not finished. Nothing waits for
the owner. Drafts that are not on the branch are only on the owner's computer,
in `.git/vision-drafts/drafts-2027-01-01.tgz`, with a note for each in
`handoff/`; they wait because they need a new `ui/dist`, built once at the end.

| Work | On the branch | Left |
|---|---|---|
| Achieved only when it is met | `0bb19b75`, `d8557369` | Run the `web` tests, types, lint and `vision.spec.ts` |
| Images of an objective with title and description | `19a35372`, `140a053f` | Two browser tests; the notice of old images with the new `ui/dist` |
| New names (objective of the month, quarter, half-year; main objective) | `c06d1399` | Run its unit and end-to-end tests |
| Library pieces of the detail (`Card`, `ListRow`, `CheckpointTimeline`) | `6de3dc63`, `397ea3f7`, `ee4bf958` | 8 failing tests, cause unknown |
| Year as the table of Calendar | `2d94a36c` (`ui`) | `year-web/year-web.patch`, flow 28 and the guide |
| Board: five cards per column, "Coming up" in two columns, main button of the cover | Board and cover in `ui` | The `web` part |

- [ ] `api`, `web`: **monthly objectives and the minimum**. Checkpoints get a
  `month` span (`vision/0008_month_checkpoints`, `month.patch`, never run). At
  least one objective in each quarter and month that has not ended, of any
  objective: saving is never blocked, the page says which are missing and offers
  to complete them, and the last one cannot be deleted. Until 3 days before a
  period starts only its objective can be edited; its tasks, habits, routine and
  goals wait, with the date in a hint (`lock.patch`). Goals of the month keep
  hanging from the quarter. The review counts quarters and half-years.
- [ ] `web`: **detail of an objective**, nine points: order of the header, the
  current value big with its ring, where each plan button lives, a bar and a
  percentage in "How it moves", dialogs of tasks and savings, the periods in a
  coloured card that opens and closes, "What you defined", and the line of the
  progress; bars per area on the main page.
- [ ] `ui`, `web`: **Quarter view**: a card for each main objective (image or
  colour of its area, reason, ring, three bars of its months), and the others in
  a list by area, objective, quarter and months, with a menu per row, a dialog
  with its tasks, habits, savings and goals of the month and the week, and the
  late ones first. `GroupedSection` gets `info` and `details`. Just started.
- [ ] `ui`, `web`: **tasks page, and the plan of a goal with the same list**: no
  subtasks; header with the image and a ring, one column of sections that open
  and close, tasks indented under their section, a soft move by drag, keys and
  menu, done ones at the end, "Add task" in each section, the detail in a dialog,
  filters and order. `TaskRow` and the soft move are in `eadb02ce`; `Card`
  gets an optional `image`.
- [ ] `web`: **create and edit dialogs at 640 x 560**: the objective form
  (Specific in 3 parts, the date with the half-years, and the priority with the
  date when editing), the savings plan and the task dialogs. Not started.
  `compact` leaves the objective form when `StepDialog` drops it.
- [ ] `web`: the history of savings filters with the button of Today, as the one
  of Goals.
- [ ] The owner has not reviewed yet: savings, quarterly review, balance and
  weekly routine.

### Other pages

- [ ] `web`, `ui`: **test the fixed breadcrumb and the info button of a habit**
  (31-12-2026), pushed without all their tests by owner decision:
  `inner-pages.test.ts`, `e2e/breadcrumbs.spec.ts` and `today.spec.ts` on a
  computer and a phone, then look at Today: the button has to stay on the line of
  the last word of a long title, in the list and in the cards. Needs `ui/dist`
  built again.
- [ ] `api`, `web`, `ui`, `docs`: **apply the drafts of Calendar** (all approved by
  the owner, 01-01-2027). Nothing below was ever run or seen on screen: no tests,
  types, lint or build.
  - **On the branch, only `ui`**: `0b493001` (grey circles on `bg-track`),
    `669fa9a4` (`DetailTable` in columns, `Dialog` `2xl`, `TrendLine` with empty
    periods), `78cc5dfc` (`WeekTable` by weeks) and `55d9ffec` (`CalendarGrid`
    without its old list view). Until the drafts go in, the page of Calendar still
    passes the removed props: its types fail and "Ver como lista" does nothing.
  - **Outside the repository**: one folder per draft, each with `draft/` (the new
    files at their paths) and `base/` (what they started from). Copy, only on the
    owner's computer: `.git/calendar-drafts/drafts-2027-01-01.tgz`, with
    `apply.sh` (`check` tries the merge in a copy, `apply` does it). They wait
    because `web` needs `ui/dist` built again and `api` needs its migration:
    half applied, they break the local app. Merge each file three ways, never
    copy it over: the form of habits, `habitForm.json`, `openapi.yaml`,
    `endpoints.md`, `business-rules.md` and `features/today` have changed since.
  - **When**: right after the only build of `ui/dist`, approved by the owner. Order:
    the build, Vision, Calendar with its migration on the local database, then
    Habits, which writes its form and its detail page on top of `due-days`.
  - In this order:
    1. `web-merged` (`week-heat`, `share-dialog` and `trend-gaps` in one): the
       seven days of the week always show a figure and a colour (this undoes the
       blank days of 31-12-2026); one day dialog for the week and the month, with
       four results in one row, habits in a tree by area and "Implementar" and
       "Dejar" over the month; the running month and week in the trend from their
       first day, and empty periods keep their place. Delete
       `features/calendar/day-detail.tsx`.
    2. `month-list`: "Calendario | Lista", with a list by weeks that open.
       `GET /calendar/month` gets `weeks`, and `values` and `weeks` per habit, with
       no migration.
       Also the colours of the bars by weekday and by area, with
       `BarList period` (`0785b045`): red under the minimum in a month that is
       over, yellow while it runs.
    3. `due-days`: a calendar habit is due on the days with an event of its series
       (R14, `habits/0015`, `follows_calendar`). Its streak and coins go per day. A
       day already met keeps them if the event is deleted or moved, and so does a
       session that started before the server knew it. Reminders ring only on days
       with an event. In Today, allowed by the owner: the text "Según su evento"
       (`today-habit-kind.ts`) and "Mientras no estabas" (`missed-reminders.tsx`),
       nothing else. Tell Today and Habits the commit.
  - After applying: `pnpm run web:types`, `db:check`, `api:openapi:check`, the
    `api` suite with its coverage gate, and the list of the next Calendar item.
    Look at the day dialog, the month list and the trend at 360, 768 and 1280 px,
    and at the months before the sign up of a new account.
  - Correct then what says that the running days of the week are blank, in this
    file and in `.claude/CHECKPOINT.md`.
- [ ] `web`, `ui`: close the new Today page, tested on 31-12-2026: the `api`
  suite with its coverage gate, the unit tests, the offline cold start, `today`
  and `soft-changes` end to end on a computer and a phone, and the dialogs of
  Today on a phone. Nobody edits
  `features/today` without asking the owner. Left:
  - The full run of `ui`, with Calendar, which changes it.
  - Never seen on screen: hiding a habit with "Ocultar por hoy", and editing and
    deleting in "Registros de hoy". Their unit tests pass.
  - The shared filter button and window (`use-organize.tsx`, 31-12-2026):
    `today.spec` on a computer and a phone.
  - **Test the filters of Tasks and Savings in Today** (01-01-2027), written and not
    run: types, lint, `today-tasks.test.tsx`, `savings.test.tsx`,
    `today-page.test.tsx` and, of `e2e/`, `today`, `tasks` and `savings`. Look at
    both windows at 360x640. The groups left closed on a device open once again,
    since their keys now say how the section is grouped.
- [ ] `web`, `ui`, `api`: **finish what the owner asked for in Today**
  (01-01-2027). Everything below that is written is pushed, and none of
  it ran: no types, lint, tests, build or end-to-end, only Prettier.
  - **One size for every create and edit dialog with steps** (approved): 640 px
    wide and 560 px high, fixed on every step from 768 px; a sheet in one column
    on a phone. Title, steps and buttons never move, with no scroll on a computer.
    Short fields in pairs, a lone one in half the row; the full row only for
    names, long texts and search; option cards in two columns of one height (the
    7, 30 and 90 days of a habit in three); required first with the asterisk,
    optional last; a step that does not fit is split and one almost empty is
    joined, asking the owner first. A dialog without steps is 640 px wide
    (`size="lg"`) and as tall as its content.
    - Done in `StepDialog`, without its `compact` prop, and its token.
    - Written in `web/docs/frontend-architecture.md`, "Pages and dialogs".
    - To do, each session its own form: Habits, Goals, Vision (objective, savings
      plan, tasks), Stopwatch (log time) and Sessions. `compact` leaves
      `habit-dialog-frame.tsx`, `habit-form-dialog.tsx`,
      `register-time-dialog.tsx` and `objective-form-dialog.tsx` right before the
      build, or the types of `web` fail after it.
    - To measure on screen: that the tallest step of each form fits in 560 px.
  - **Info popovers** of one standard width, 480 px (`info-popover.tsx`,
    `habit-kind.tsx`); the tables of Calendar keep their own. Done; look at them on
    a phone and check that none scrolls sideways.
  - **Lists as wide as their input**, also date, time and number (`b748dcbf`).
    Done; look at every kind after the build.
  - **Areas and categories are text only**, the dots go on the habits
    (`e206b10a`), and habits are no longer grouped by type, only filtered
    (`a358bd97`, `e89fc529`).
  - The ten corrections of the review (approved): list columns at 1280 px, whole
    week in the header, badge of the bell, singular units, "Keep mine", filters
    kept between days, tasks read from the day on screen, names of the streak and
    coins links and the theme without repeated tokens. All written. In
    `web/src/shared/offline/sync-engine.ts`, a log created offline that the server
    rejects with `day_already_logged` also deletes its local row; its tests in
    `sync-engine.test.ts` were never run.
  - The filters of Today are written in flows 22 and 24.
  - In the test turn of Today: types, lint, the unit tests, and `today`, `tasks`,
    `savings`, `soft-changes`, `breadcrumbs` and `dialogs.no-scroll` of `e2e/`.
    Look first at the header at 360 and 390 px, the list at 1280 and 1440 px and
    the casts of `keep-mine.ts`.
  - To finish: the review on screen, about a quarter done (light, Spanish). Left:
    most dialogs, dark, English, other days, keyboard, zoom, animations, the new
    filters and performance. Not checked against the backend: Google blocks, focus
    sessions, connecting Google and the deployed servers.
- [ ] `web`, `ui`, `api`: **finish what the owner asked for in Today**
  (01-01-2027). Everything below is pushed unless it says "to write", and none of
  it ran: no types, lint, tests, build or end-to-end, only Prettier.
  - **One size for every create and edit dialog with steps** (approved): 640 px
    wide and 560 px high, fixed on every step from 768 px; a sheet in one column
    on a phone. Title, steps and buttons never move, with no scroll on a computer.
    Short fields in pairs, a lone one in half the row; the full row only for
    names, long texts and search; option cards in two columns of one height (the
    7, 30 and 90 days of a habit in three); required first with the asterisk,
    optional last; a step that does not fit is split and one almost empty is
    joined, asking the owner first. A dialog without steps is 640 px wide
    (`size="lg"`) and as tall as its content.
    - Done in `StepDialog`, without its `compact` prop, its token, and the rule in
      `web/docs/frontend-architecture.md`.
    - To do, each session its own form: Habits, Goals, Vision (objective, savings
      plan, tasks), Stopwatch (log time) and Sessions. `compact` leaves
      `habit-dialog-frame.tsx`, `habit-form-dialog.tsx`,
      `register-time-dialog.tsx` and `objective-form-dialog.tsx` right before the
      build, or the types of `web` fail after it.
    - To measure on screen: that the tallest step of each form fits in 560 px.
  - **Info popovers** of one standard width, 480 px (`info-popover.tsx`,
    `habit-kind.tsx`); the tables of Calendar keep their own. Done; look at them on
    a phone and check that none scrolls sideways.
  - **Lists as wide as their input**, also date, time and number (`b748dcbf`).
    Done; look at every kind after the build.
  - **Areas and categories are text only**, the dots go on the habits
    (`e206b10a`), and habits are no longer grouped by type, only filtered
    (`a358bd97`, `e89fc529`).
  - The ten corrections of the review (approved): list columns at 1280 px, whole
    week in the header, badge of the bell, singular units, "Keep mine", filters
    kept between days, tasks read from the day on screen, names of the streak and
    coins links and the theme without repeated tokens. Done.
    With them, a log created offline that the server rejects with
    `day_already_logged` leaves the device (`sync-engine.ts`, two tests).
  - In the test turn of Today: types, lint, the unit tests, and `today`, `tasks`,
    `savings`, `soft-changes`, `breadcrumbs` and `dialogs.no-scroll` of `e2e/`.
    Look first at the header at 360 and 390 px, the list at 1280 and 1440 px and
    the casts of `keep-mine.ts`.
  - To finish: the review on screen, about a quarter done (light, Spanish). Left:
    most dialogs, dark, English, other days, keyboard, zoom, animations, the new
    filters and performance. Not checked against the backend: Google blocks, focus
    sessions, connecting Google and the deployed servers.
- [ ] `api`, `web`: **test the new Reports page and the yearly report**
  (30-12-2026, flow 17 decisions 8 and 9), pushed without tests by owner
  decision. Only Prettier, Black and the type generation ran:
  - `web`: types, lint, the unit tests (`features/reports`, `labels`,
    `notifications`, `i18n`), `e2e/reports.spec.ts`,
    `e2e/dialogs.no-scroll.spec.ts` and the build.
  - `api`: the `reports`, `habits` and contract tests, the coverage gate, mypy,
    ruff, `pnpm run db:check` and migration `reports/0004` over stored reports.
  - `docs`: `docs_check.py` and the build of the guide.
  - A sync refreshes the reports (01-01-2027): its test in `sync-engine.test.ts`
    was never run.
  - Approved and written on 01-01-2027, never run nor seen: habits and goals that
    open their summary, goals in pages of 10, the info buttons of the Summary and
    the plainer texts. Build `ui/dist` first; then the tests of `HabitResultRow`,
    `GoalPaceRow`, `GroupResultCard`, `features/reports` and `features/labels`.
  - The header approved on 01-01-2027 (decision 10), never run nor seen: one row
    with the tabs, the period and the filter button, and the horizon as a menu.
    Run `main-pages.test.tsx` too, and look at the row at 768 and 1024 px, where
    four tabs leave less room for the period than in Calendar.
  - **The new look of the four tabs** (approved on 01-01-2027, flow 17 decision
    11): the library (`0785b045`) and the page are written, only Prettier run.
    - Build `ui/dist` first: until then the types of `web` do not know the new
      props of `HabitResultRow`, `BarList` and `PlannedVsLogged`.
    - Run the tests of those three, the types, lint and build of `ui`, and
      `features/reports` (with the new `report-organize.test.ts`),
      `features/labels`, `i18n` and `e2e/reports.spec.ts` of `web`.
    - Look at the three cards in a row at 768 px, the 12 points of the trend on a
      phone, and the filter window with its organizing part at 360x640.
    - The target keeps its dark green bar and gold pill (owner, 01-01-2027).
    - Every habit carries the times it needs (`ReportHabit.required`, approved on
      01-01-2027), so each one has its minimum marked. Never run: the `reports`
      and contract tests, mypy, ruff, `pnpm run web:types` (the types and the
      examples of the mocks were edited by hand) and `report-organize.test.ts`.
      Reports stored before it show no mark until they are rebuilt:
      `manage.py recalculate_reports` previews it (01-01-2027). Left: the owner
      chooses what `--apply` saves, run it on each environment after the deploy,
      and run `test_recalculation.py`, mypy and ruff, never run.
    - `GroupResultCard`, now only in the page of a label, draws not approved in
      red once the period closed and in amber while it runs, with a bar and the
      90% mark (approved on 01-01-2027). That page only reads open periods today,
      so it shows "En curso" in amber. Never run nor seen:
      `group-result-card.test.tsx`, `label-page.test.tsx`, types, lint and build.
  - Look at the page on a computer and a phone. Only a first version of the
    weekly and quarterly Summary was seen, on a computer: Habits, Areas, Time,
    the trend, the year and its vision were never seen on screen.
  - Measure the yearly report of an account with many habits: it carries every
    day of the year per habit (estimated at 1 MB with 50 habits, before
    compression).
  - Fix the filter window on a phone (360 by 640 px): it passes the screen by
    20 px and does not split in parts, in both languages ("the report filters
    fit" in `dialogs.no-scroll.spec.ts`). The cause is not known yet.
- [ ] `ui`, `web`: what is left of the new Calendar page and of the title line of
  every page (30-12-2026). Its tests ran on 31-12-2026, with the week, the month
  and their dialogs seen on a computer and a phone. To finish it:
  - Try the sheets of a phone (`Dialog`, `ConfirmDialog`, `StepDialog`, `Popover`)
    on a real one, with the on-screen keyboard open over a list with a filter.
  - See the sticky title line outside Calendar, and the pages that use
    `PeriodNavigator`, which keeps 160 px for the period, 132 before.
  - The report filters do not fit on a phone in one part
    (`dialogs.no-scroll.spec.ts`): the fault was there before the sheets.
  - The section menu shows on every page with two or more sections. List the
    pages with fewer, and the owner decides what they show, since the menu was
    asked for on all of them.
- [ ] `ui`, `web`, `docs`: **test the last changes of Calendar** (approved by the
  owner, 31-12-2026), committed without their tests by owner decision: the marks
  in circles (a red X, the prohibited sign of a habit to quit), one dialog for
  every percentage (`DetailTable`), the wide info popovers with two tabs, the heat
  fill of the Total column, days blank until they close, "Días cumplidos" at 90%,
  and the soft closing of `Popover`, `Tooltip` and the groups of `WeekTable`. The
  week, the month and their dialogs were only opened, in a preview. In this order:
  - Build `ui/dist` before opening the app: `web` uses exports it does not have yet.
  - `ui`: Prettier, types, lint, the full suite and the build.
  - `web`: Prettier, types, lint, the full suite and the build.
  - `docs`: format, `astro check` and tests; then `docs_check.py`.
  - `e2e/`, on a computer and a phone: `week-calendar`, `soft-panels`,
    `soft-changes`, `vision`, `tasks`, `savings`, `habit-plan`, and `today` last.
  - Look at: the marks in Today, Stopwatch and Goals; opening again a menu that is
    closing; the light theme on a phone and the dark one on a computer.
- [ ] `ui`, `web`: check the soft transitions and the create habit dialog
  (640 by 548 px), pushed without their tests. `soft-changes.spec.ts` has
  never run and `habit-dialog.no-scroll.spec.ts` is missing on both projects.
- [ ] `web`: what the acceptance check of 30-12-2026 found open: the
  Week view does not show an offline log.
- [ ] `web`, `api`, `ui`: **test the new Goals page** (30-12-2026), pushed
  without its tests by owner decision. Never run on this version: types, lint,
  unit, end-to-end and build of `web`; the `GoalPaceRow` test of `ui`; and, on
  its last commit, the goals, vision and contract tests of `api`, the coverage
  gate and `docs_check.py`. Written on 31-12-2026 and not run either: the
  objectives of the quarter in the Quarter view of Vision
  (`quarter-objectives.tsx`, R34), with "Hacerla objetivo del trimestre" and one
  without an objective of the year; the refusal to delete an objective with
  active goals, which names them; the
  `minimumReached` of `GoalPaceRow`; and the several goals per period of the
  demo account. They need the types of `web` generated from the contract, the
  translations of `api` and `ui/dist` built again.
- [ ] `ui`, `web`: **test the list view of Goals** (owner, 31-12-2026), written and
  not run: cards or a list from 1280 px in each section of Week and
  Month (`goals-page.tsx`, `goal-card.tsx`), with its own columns
  (`columns="goal"` of `HabitLogRow`), the days left in colour and the objective
  on its own line. It needs `ui/dist` built again. Look at the columns at 1280 px
  with a long goal title and a long metric title, at the cards at 360 px, and
  check that the list of Today did not change.
- [ ] `web`: what Goals has open since 31-12-2026, besides its tests:
  - **Test the info button of a goal** (owner, 31-12-2026), written and not run:
    types, lint, `goal-measure-info.test.tsx`, `goals-page.test.tsx`, the tests of
    Vision that draw the card and, of `e2e/`, `goal-follow-close`. Look at the
    panel at 360 px with five metrics, and on a quarterly objective in Vision.
  - **Test the tabs Week, Month and History with their single menu** (owner,
    31-12-2026), written and not run: types, lint, `goals-page.test.tsx`,
    `goals-view.test.ts`, `main-pages.test.tsx` and, of `e2e/`, `goals`,
    `goal-follow-close`, `habit-plan` and `shell`. Look at the arrows on a phone, the empty month and a
    full one, each section keeping its own filters and look, and the rows of
    History (`goal-history.tsx`) at 360 px with a long title.
  - **Test the filter button of History and the required category** (owner,
    01-01-2027), written and not run: types, lint, `history-filter.test.tsx`,
    `goals-page.test.tsx`, `goal-draft.test.ts`, `test_seed_demo.py` and, of
    `e2e/`, `goals` and `goal-dialog.no-scroll`. Look at the button and its chip
    at 360 px, and at the form of an older goal without a category.
  - **Add "Goals of this month" to the tab Week**, closed until it is opened
    (approved by the owner, 01-01-2027). It waits for an id of its own, after
    `goalsWeek`, in `section-state.ts` and `section-registry.ts` of Today.
  - **Test the goal form with the notes in the Reason step** (owner, 31-12-2026),
    written and not run: types, lint, `goals-page.test.tsx` and, of `e2e/`,
    `goal-dialog.no-scroll`. Look at that step at 360x640, with both messages:
    its three fields have to fit in one part. With it go each step as tall as its
    content (`StepDialog`, so every form in steps changes), the search of
    `MultiSelectField` and the habits step made with it
    (`goal-form-habits.test.tsx`, `habit-dialog.no-scroll`, `soft-changes`). They
    need `ui/dist` built again.
  - **Test the redesign of the goal detail** (approved by the owner, 31-12-2026
    and 01-01-2027), written and not run: types, lint, `goal-detail-page.test.tsx`,
    `goals-page.test.tsx`, `goals-texts.test.tsx`, `goal-measure-info.test.tsx`
    and, of `e2e/`, `goals`, `goal-follow-close`, `dialogs.no-scroll`,
    `soft-changes`, `tasks`, `drag-order` and `breadcrumbs`. Look at each state on
    a computer and at 360 px, and at the summary of an archived goal. The lock
    texts use the wording of the Shop ("Metas mensuales bloqueadas").
  - **Test the metrics of a goal summary and the chart of computed metrics**
    (owner, 01-01-2027), written and not run: in `api`, `test_metric_history.py`,
    the goals, tracking and contract tests, types and lint; in `web`, types, lint,
    `goal-detail-page.test.tsx`, `goals-page.test.tsx`, `goals-texts.test.tsx` and,
    of `e2e/`, `goal-follow-close` and `dialogs.no-scroll`. Look at the Metrics tab
    at 360x640, which has to fit in one part with the selector, a sentence of two
    lines and the chart.
  - **Test the breadcrumb of a goal** (`useGoalTrail`), written and not run: the
    page and the summary dialog, with no "Volver" and with "Editar".
  - The quarterly form test of `goals-page.test.tsx` needs a fixed date: with
    the 48-hour rule it depends on the day it runs, and should fail now.
  - "opens the summary of a goal over the page, and edits it from there"
    (`goals-page.test.tsx`) failed in the unit run of 31-12-2026 at 13:35 COT:
    look at it first.
  - Deleting an objective with active goals: the API names them, the screen shows
    the general text of `errors.objective_in_use` (`vision.json`).
- [ ] `web`, `api`: **requests of the owner on Goals still open** (01-01-2027,
  paused near 17:40 COT). None of it was tested or seen in a browser:
  - **Order of Week and Month** (approved): to close, the goals of the tab, the
    related ones. Month already has it; Week lacks its third section, see
    "Goals of this month" above. The session of Today has to add the id or allow it.
  - **Metrics of the goal dialog** (approved): one metric at a time, with a
    sentence, its chart as the main piece and one line with its origin; the list
    of values stays on the page of the goal. The API is in `d2093b08`. The web part
    needs the generated types and examples of `GET /goal-metrics/{id}/history`,
    which Vision commits with its own contract lines; until then the types of
    `web` fail on that path.
  - **Objective of the quarter on each goal** (approved, not started). A monthly
    or weekly goal for an objective of the year belongs to that objective's
    checkpoint with span `quarter` that holds its period, never to a stage of a
    month; without one, only the objective of the year shows. Left: a field of the
    API with it (`openapi.yaml`, `endpoints.md`, `api/goals`), "Para: X (trimestre
    1)" in `goal-card.tsx`, the full path with links under "A dónde lleva" in
    `goal-summary-dialog.tsx` and `goal-overview.tsx`, and the form
    (`goal-form-dialog.tsx`), which also offers the main objectives of the quarter
    that come from no objective of the year. Wait for three commits of Vision: the
    rule of Achieved, the objective images and the monthly stages. Vision lists
    the goals of the month and the week in the dialog of each objective of the
    quarter.
  - **One size for the create and edit dialogs** (approved in the session of
    Today, not started here): `goal-form-dialog.tsx` and `goal-form-steps.tsx` at
    640 by 560 px, fixed from 768 px up, short fields in pairs, required first. It
    waits for the change of `StepDialog` by Today. A step to split or join is
    proposed to the owner first.
  - **The filter button in every history** (approved): Goals first
    (`goal-history.tsx`, `shared/filters/history-filter.tsx`), then Shop, Sessions,
    Stopwatch, the savings movements and the histories of habits and labels copy
    it, each in its session, once Goals sends them the hash. Notifications has a
    small menu instead (`c804505d`): run `notifications-dialog.test.tsx` and
    `e2e/notifications.spec.ts`, and look at it at 360 px, where the menu is a
    sheet.
  - **Savings total of a goal linked straight to an objective**: it is not
    refreshed when a saving is recorded (`_goals_of`, `api/plans/services/savings.py`).
    Vision fixes it with a test.
- [ ] `web`: Habits and the other pages open the summary dialog of a goal instead
  of its page, once it is tested.
- [ ] `ui`, `web`: **test the first delivery of the year at a glance in Vision**
  (flow 28), pushed without its tests by owner decision (30-12-2026). Its api
  part ran 366 tests before its commit. Of `YearGrid` and `ObjectiveCard`, their
  tests, the docs rules and the types passed. On 01-01-2027 the lint, unit tests
  and build of `web`, the `api` tests and the coverage gate passed for it.
  Left: `vision.spec.ts` once more, then try the page on a phone and a computer,
  in both themes.
- [ ] `web`: open objectives, goals and habits from Vision in their summary
  dialog, with a link to the full detail (owner, 30-12-2026). Objectives do it
  from the board, the Year and Quarter views and "Needs a decision"
  (`ObjectiveLink`, 31-12-2026); its tests are written and not run. Still open:
  the goals and habits of a checkpoint, once their dialogs are tested, and the
  other pages that link to an objective.
- [ ] `api`, `web`: **test the second delivery of the year at a glance in
  Vision** (flow 28): the projection, the balance of the year and carrying
  objectives. It has a migration (`vision/0005_balance_and_carrying`). With it go
  the filters of Vision as in Today and Calendar and the menu of years
  (`GET /visions`). On 01-01-2027 its unit and `api` tests passed; left,
  `vision.spec.ts` once more.
- [ ] `api`, `ui`, `web`: **test the redesign of the main page of Vision**
  (flows 21, 24, 27 and 28, 31-12-2026). It holds the filter "How it is going",
  "Coming up" with its detail, the title of the cover (migration
  `vision/0007_vision_title`), the cover and objective dialogs, "(optional)" on
  the fields of `@mikairo/ui`, cards of one size, the help of the board and one
  format for every history. Passed on 01-01-2027: the unit tests, lint and build
  of `web` for it, its part of the full `ui` suite, its `api` tests and the
  coverage gate, and the end-to-end specs of tasks, savings, routines and drag
  order. Left: `vision.spec.ts`, corrected and not run again, and
  `dialogs.no-scroll`; and everything again over the changes made after that
  run. Look at every screen at 1280 and 360 px:
  card heights, each step of the objective dialog, the image whose text slides up
  on hover and the fixed breadcrumb. Added on 01-01-2027: five cards per column
  with "Show more", "Coming up" in two columns and "Edit cover" as the main
  button when it is alone.
- [ ] `web`: redesign the weekly routine of a checkpoint (flow 23): the proposal
  waits for the owner, after the other pages of Vision.
- [ ] `web`: **test the base of the new Habits page** (flow 07), pushed without
  its tests by owner decision (30-12-2026). It is in
  `web/src/features/habits/habit-list/` and `habit-summary/`: filters, groups and
  sorts, "To review", the load of every habit in one request, the content of a
  card, the texts (`habitList.json`) and `HabitSummaryDialog`. A first version of
  the lists passed 68 tests and lint, then changed. Never run: types and build of
  the final version, and the tests of the card content and of the dialog. It
  needs `useAllGoals` of Goals and the detail dialog and habit plan of Today on
  the branch: without them `web` does not build.
- [ ] `ui`, `web`: **finish the redesign of Habits** (flows 06 and 07; owner,
  01-01-2027). Everything below is approved. The code is written and has never been
  run: no types, lint, unit tests, end-to-end, build or browser, only Prettier.
  - **Where it is:** in
    `/home/wavival/Projects/luminaw/mikairo-habits-drafts-2027-01-01`, on the
    machine of the owner, with the paths of the repository: `page/`, `form/` and
    `detail/` (the last two with their starting files in `base/`). It stays out of
    `web/src` because the page needs a build of `ui/dist` with `71ad9eda` and
    `f640b75e`, and the other two go on top of the commit of Calendar
    (`follows_calendar`, migration `habits/0015`). `mikairo-habits-patch-2026-12-31`
    is the first version, kept only until this one is on the branch.
  - **Order:** build of `ui/dist`, Vision, Calendar, then Habits. From the root of
    the repository, run `apply.py` of that folder, which merges the three drafts
    with the branch and only reports; with `--write` it writes them and deletes the
    three files nothing uses. Then `docs.py --write` updates flow 07, the web docs
    and the guide. On 01-01-2027 both worked on a copy with the draft of Calendar.
    The owner wants it pushed without tests (01-01-2027).
  - **On the branch:** `HabitCard` and `HabitLogRow` without the day
    (`71ad9eda`), the histories in pages (`899814ea`) and `labelHidden` of
    `SearchField` (`f640b75e`). Never run.
  - **Page (`page/`), written:** tabs Active and Archived. Active has To review,
    Build and Quit, each with cards or a list and its own "Filter and organize",
    then the own labels and subcategories. No views by list, area or label. The
    search is compact, on the line of the tabs. Archived is a history: by archive
    date, ten a page, one filter (Build or Quit), and a row opens the summary with
    Reactivate. It changes three files of Today, allowed by the owner:
    `section-state.ts`, `section-registry.ts` and `today-section.tsx` (ids
    `habitsReview`, `habitsBuild`, `habitsQuit`, `habitsOwn`); run the tests of
    Today after it. Delete `use-habit-list.ts` and `use-habit-organize.ts`.
  - **Page, left:** look at the search, which sits after the tabs and not at the
    right edge, and can be wide on a medium window; group the calendar habits as
    "By its event", never as daily, once Calendar lands.
  - **Create and edit dialogs (`form/`), written:** one size, 640 by 560 px. Create
    keeps its steps. In edit, on a wide screen, the horizon joins the measure page
    and the goal of a calendar habit goes beside the label. Name and description
    take a full row each, also in the onboarding. Days 7, 30 and 90 stay in three
    columns. Two fixes: the horizon shows the dates of the chosen goal, and a habit
    of a checkpoint shows its period, or a sentence without dates when they cannot
    be read.
  - **Dialogs, left:** nothing to write. In the edit of a calendar habit the goal
    goes beside the description and the labels below (approved on 01-01-2027). By
    calculation every page fits up to 8 labels; look on screen at that page and at
    the amounts of a habit to quit with the horizon (350 of 354 px).
  - **Detail (`detail/`), written and reviewed by reading:** tabs Summary,
    Progress, History and Plan (calendar habits). Summary has the state, three
    figures, the horizon, what it feeds and the rules. Progress has the period
    arrows and the filter button, compliance against the period before, total,
    times at the ideal, a chart with axis, minimum and ideal, a day map and the
    best weekdays. History is one list, a row per period, that opens its logs.
  - **Detail, left:** nothing to write. `detail/` also has the final `habit-summary-dialog.tsx` (with Reactivate) and
    the filter button in the page of a label and the session plans. Starting
    files `label-page.tsx` and `router.tsx` had changes of other sessions. The
    detail dialog of Today has to look the same as now. On screen: the row of tabs
    on a phone, the axis with large amounts, the day map beside the weekdays and
    the height of the summary dialog.
  - Take the re-export of `habitPlanPath` out of `habit-plan-overview.tsx` once
    Today and Sessions import it from `habit-plan-path.ts`.
  - Find the 4 failures not identified of the docs rules of `ui` (1093 passed, 8
    failed; 2 were a stray folder and 2 timeouts).
  - Open `HabitSummaryDialog` from Goals, Vision and the page of a label, once it
    is tested. Update flow 07, `web/docs/frontend-architecture.md` and this file.
  - Then types, lint, unit tests, docs rules and the end-to-end specs of Habits,
    and look at every screen on a computer and at 360 px.
- [ ] `repo`: with everything on the branch, run the end-to-end tests, the
  coverage gate, the builds and a code review.
- [ ] **Owner:** try the board of the vision and the dragging of tasks on a
  touch tablet and with a screen reader. They were only tested in Chrome, with
  a mouse and an emulated finger.
- [ ] **Owner:** approve the pull request into `dev`.

### Shop

Flow 19. All the work is on `feature/app-improvements`, pushed without its
tests. Nothing waits for another session.

**What the owner asked (01-01-2027).** The first redesign (three tabs) is
better than the old page, but the page still scrolls too much: the habits that
can be protected and those that cannot take too much room. Show about five
habits with a search, as in the Habits page; redesign "Cómo ganar"; and in the
History put the filter behind a button, as in the other pages. The tabs, the
explanation of a shield and the pages of the History stay.

**Approved proposal (01-01-2027), in full.**

- **Top, in the three tabs:** two cards side by side, also on a phone. Saldo
  (coins variant) with how far the next shield is, in the texts of
  `nextFreeze`; Protectores with "de 3 como máximo". The balance is also said
  in words to a screen reader.
- **Tienda**, in this order: the short purchase card (`FreezeCard` with no
  days); the locks, only when there are any; "Tus hábitos de hoy", one list of
  five a page with a search over all of them that ignores case and accents,
  those that can be protected first, the reason of a refusal in its row, a new
  search back on page 1, and a text each for no habits, no match, loading,
  failed and offline; and "Cómo funciona un protector", beside the list on a
  computer and folded at the end on a phone, never twice for a screen reader.
  The confirmation and the limit of one a day stay. The list keeps its place
  when a search starts.
- **Cómo ganar:** a segmented control, Hábitos, Metas or Reglas. Hábitos picks
  a frequency (daily first) and Metas a length (monthly first), always one
  chosen. Four cards with signed amounts, two a row on a phone, each with a
  line that says when it applies: objetivo, parcial, mínimo and sin cumplir
  for a habit (+6, +4, +2 and -4 a day); approved, not met, sub-goal approved
  and sub-goal not met for a goal (+100, -200, +30 and -60 a month). Every
  amount comes from `GET /wallet`. When coins arrive and what a failed monthly
  goal or main objective locks stay in short texts.
- **Historial:** the dropdown becomes the "Filtrar" button; rows and pages do
  not change.
- Only components of `@mikairo/ui`, no style of its own and no API change.

**Done:**

- The top cards and the three tabs, the filter button of the History, the rule
  "Salir sin guardar descuenta" with its amount from `focus_leave_coins`, and
  the words of `focus_left` in the History.
- Texts in `es` and `en`, mocks, unit tests and `gamification.spec.ts`.
- Flow 19 (decision 13) and the two pages of the guide, `coins.mdx` and
  `streak-shield.mdx`.
- Files: in `web/src/features/gamification/`, `shop-page.tsx`,
  `shop-store.tsx`, `protect-today.tsx` (the list), `shop-earn.tsx`,
  `shop-history.tsx` and `shop-page.test.tsx`; and
  `web/src/shared/i18n/extra/{es,en}/shop.json`.

**Left:**

- [ ] **Owner:** try the three tabs with real data, on a computer and a phone.
  Two doubts to look at, since nobody has seen the page in a browser: "Submeta
  no cumplida" may be cut in its card on a phone of 360 px, and the list gets
  shorter when a search finds fewer than five habits, so what is under it
  moves.

**Never run** on this version. These checks wait for a decision of the owner,
not for a turn:

- [ ] `web` types: `pnpm --filter web run typecheck`. Vision saw five errors in
  the Shop; they were fixed in `6bf48a43` and the types were not run again.
- [ ] `web` lint, unit tests and build: `pnpm --filter web run lint`, `test`
  and `build`.
- [ ] `web` end to end, on a computer and a phone: `pnpm --filter web run
  test:e2e` with `gamification.spec.ts` and the four dialogs of the Shop in
  `dialogs.no-scroll.spec.ts`.
- [ ] `api` tests of `gamification` and the contract test:
  `pnpm --filter api run test` and `pnpm run api:openapi:check`.
  `test_pending_operations` of `core/tests/test_contract.py` failed once, in a
  run of Vision, for `GET /store/streak-freezes/events`.
- [ ] `api` types and coverage: `pnpm --filter api run typecheck` and
  `test:coverage`.
- [ ] `docs`: `docs_check.py --enforce`, and `pnpm --filter docs run lint` and
  `build` for the guide.
- [ ] `ui`: its checks, since `FreezeCard` and `StreakShieldSlots` changed with
  the first redesign: `pnpm --filter @mikairo/ui run test`.

This clone has no git hooks installed (`pnpm run setup`), so nothing checks the
format or the commit messages before a push.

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
