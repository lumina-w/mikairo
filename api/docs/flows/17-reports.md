# Flow 17. Reports

Status: approved by the owner on 19-12-2026 (decisions 1 to 7 as
recommended), on 30-12-2026 (decisions 8 and 9) and on 01-01-2027
(decisions 10 and 11); API built on 19-12-2026. The Reports screen is
built on `@mikairo/ui` by 24-12-2026 (`web/src/features/reports/`).

Reports tell the user how a week, a month, a quarter or a year went: habits, branches
of the tree, goals, focus time and session plans, with any filter of the
tree evaluated as a group. Reports replace the Dashboard. Rules: R11, R17,
R25, R27 and R29 of `api/docs/product/business-rules.md`, ADR 0019 (reports
section) and ADR 0020 section 10, section 8 of `api/docs/product/mvp-scope.md`,
the `Report` entity of `api/docs/data-model/redesign.md` and the Reports item
of `api/docs/product/navigation.md`. Period results come from flow 10.

## Contents

<!-- toc -->
- [Journey](#journey)
- [What exists and what changes](#what-exists-and-what-changes)
- [Report content](#report-content)
- [API](#api)
  - [Operations](#operations)
  - [Generation](#generation)
  - [Validation and errors](#validation-and-errors)
  - [Tests](#tests)
- [Web](#web)
- [How it is built (19-12-2026)](#how-it-is-built-19-12-2026)
- [Owner decisions](#owner-decisions)
<!-- tocstop -->

## Journey

1. **Open.** Sidebar **Reports** (`/reports`), a menu for **Weekly**,
   **Monthly**, **Quarterly** or **Yearly** and a period navigator ("Week 46"
   with "Nov 9 to 15" under it, "November 2026", "Q4 2026", "2026"). It opens
   on the latest closed period; the current period is a live preview marked
   "in progress" (decision 4).
2. **Notified.** When a period closes, the job builds its report and a
   `report_ready` notification announces it (decision 7); with the device
   alert on, the PWA also alerts at 09:00 local time the next day.
3. **Read the summary.** The group result of the current filter: approved
   or failed by pooled occurrences at 90% (R29), approved at target, the
   compliance percentage, the average of the habits' percentages
   (informational), habits due and met, coins earned, freezes used and the
   best streak.
4. **Filter.** Build or quit, approved or failed, area, category,
   subcategory, goal and label. The chosen filters form one group: every
   section below recomputes for it at once, offline too (decision 3).
5. **Sections.** Habits, branches of the tree, heatmap, time, goals, plans
   and the extra unit (see [Report content](#report-content)).
6. **Breakdown.** A monthly report breaks down into its weeks and days, a
   quarterly one into its months, weeks and days (decision 5), a yearly one
   into its quarters, months and days; choosing one opens its report.
7. **Read.** Opening a report marks it read; the unread ones carry a dot in
   the navigator.

Group results are information only: they pay no coins and change no habit,
goal or streak (R29).

## What exists and what changes

| Today | After this flow |
|---|---|
| `WeeklyReport` with a weekly payload (R11) | `Report` for weeks, months and quarters (decision 1); weekly reports stored before are dropped |
| `/reports/weekly`, `/reports/weekly/{week_start}`, `.../read` | `/reports`, `/reports/{horizon}/{period_start}`, `.../read`, `/reports/{horizon}/current` |
| Seven `/dashboard/*` endpoints and the Dashboard screen | Removed: the current period's live report replaces them (decision 4) |
| `weekly_report` notification and `User.notify_weekly_report` | `report_ready` with the horizon, and `notify_reports` for the three horizons (decision 7) |
| Focus split `timer` and `manual` | Focused against scheduled minutes (R29); the past manual minutes count as focused |
| No group evaluation, no plan or goal sections | R29 groups, goals against their pace, session plans, extra unit trend |

## Report content

Every figure is stored per habit in the payload, so any filter is computed
from the habits it selects.

| Section | Content |
|---|---|
| Habits | Each habit of the period (decision 2): its result (`approved_target`, `approved`, `failed`, or "not evaluated" for a habit whose frequency is longer than the report), compliance percentage, due, met and target occurrences, those it needs to be approved (`required`), total and average in its unit, best streak, freeze used, and its tree branch, goal and label |
| Branches | The group result of every area, category and subcategory with habits in the period, in tree order, with their average percentage |
| Heatmap | Each day of the period with the share of due day occurrences met (levels 0 to 4 from the rounded percentage, R3) |
| Time | Per calendar habit and per group: focused minutes against the scheduled minutes of its series (R17, R29) |
| Goals | The goals of the period and of the shorter horizons inside it (decision 6), with their status, progress and expected pace at the period's end |
| Plans | Per calendar habit: sessions, items planned, done and moved in its sessions, and backlog items done in the period (R27) |
| Extra unit | Per habit with an extra unit: its total and its average per log, per day of a week, per week of a month or quarter and per month of a year; the pace (minutes per kilometer) when the pair is Time and Distance, over the logs that carry both (R25) |
| Coins | Coins earned in the period (net, freezes excluded, as R11), freezes used |

Group rule (R29): approved when the met occurrences reach 90% of the due
occurrences of its habits, rounded up; approved at target when the target
occurrences do. The average of the habits' compliance percentages is shown
next to it.

## API

Contract first: `api/openapi.yaml` and `api/docs/reference/endpoints.md`.

### Operations

| Operation | Purpose |
|---|---|
| `GET /reports?horizon=` | The user's reports of a horizon, newest first, cursor paginated: period, week number, `generated_at`, `read_at` and the summary of all habits |
| `GET /reports/{horizon}/{period_start}` | One stored report, whole payload |
| `GET /reports/{horizon}/current` | The open period, built on request and never stored (decision 4) |
| `POST /reports/{horizon}/{period_start}/read` | Mark read (idempotent) |

`horizon` is `week`, `month`, `quarter` or `year`; `period_start` is the first
day of a week of the user (R12) or of a calendar month, quarter or year.

### Generation

- The hourly job builds the report of every period that closed for the user
  (local midnight after its last day, R12), once its period results exist,
  and queues the notification (decision 7).
- A later change of a period result, a session or a goal closing inside a
  reported period rebuilds that report (same row, new `generated_at`), as
  R11 does today.
- Reports are not pulled by sync: the client caches the ones it opened
  (query cache) and filters them offline.

### Validation and errors

| Case | Answer |
|---|---|
| Unknown horizon | `400 validation_error` on `horizon` |
| `period_start` not the start of a period of that horizon | `400 validation_error` on `period_start` |
| No report for that period (not closed yet, or nothing was due) | `404 not_found` |
| Another user's report | `404 not_found` |

### Tests

- Group rule: pooled occurrences approve a group while some habits failed;
  90% rounded up; approved at target; the average is informational.
- Habits per horizon (decision 2): a monthly habit in a weekly report uses
  its due days; a quarterly habit in a monthly report is "not evaluated" and
  stays out of the pooling.
- Breakdown: the weeks of a month follow R12 (decision 5); days and months.
- Time, plans (planned, done, moved), goals of the period and inside it,
  extra unit trend and pace, coins.
- Generation once per period, rebuild after a late edit, `report_ready`
  once, the current preview never stored, read marking, scoping (404).
- Removed endpoints answer 404; the migration drops the weekly reports.

## Web

- **Reports** (`/reports/:horizon?/:periodStart?`): the horizon is a menu in
  the title line. The tabs, the period navigator with its unread dots and the
  filter button share one row, as in Calendar (decision 10).
- The filters use the button, window and chips of every page (owner,
  31-12-2026); the category shows once an area is chosen and the subcategory
  once a category is. They and the part stay when the horizon changes. In
  Habits, Areas and Time the same window also organizes the part (decision 11),
  remembered on the device.
- The report shows one part at a time, a tab each, kept in the address
  (`?section=`):
  **Summary** (group result, build, quit and approved habits, days, goals and
  the breakdown links), **Habits** (by area and category, or by result or type,
  in groups that open and close, and the extra unit),
  **Areas** (compliance of each area with its branches) and **Time** (focused
  against scheduled, and session plans). Every part recomputes for the filters.
- The minimum marked on a habit is its `required`, which the server computes with
  the rule that judged it (R3). A habit not evaluated has no mark, nor has a
  report saved before that field existed, on the server or on the device.
- The name of a habit or a goal opens its summary dialog over the report. Goals
  are plain rows, the newest first, 10 a page. The result, the compliance and
  the average each have an info button that explains them (owner, 01-01-2027).
- The Summary of a closed report compares its compliance with the report before
  it, in points and with the same filters, and draws the compliance of the last
  12 closed reports (decision 9). The trend reads the summaries of
  `GET /reports`, which cover every habit, so it shows without filters only.
- The Summary of a year adds the vision of that year, read from
  `GET /visions/{year}/overview` (flow 28) and shown without filters: its
  progress against the pace, the achieved objectives and the areas. It is not
  part of the stored report, so it always tells the vision as it is.
- A pure module mirrors R29 (`r29-group.ts`) and pools the habit lines of
  the payload for any filter, tested with shared fixtures; the server's
  stored groups are used as they are when no filter is set.
- Removed: the Dashboard screen (`/dashboard`) and the weekly report screen
  (`/report/:weekStart`); the Calendar absorbs Week (navigation).
- States: loading, offline with the cached report, offline without it, no
  report yet for a period, a filter that leaves no habits, a habit not
  evaluated in the period.
- Components from `@mikairo/ui`, proposed after this flow is approved:
  period navigator, filter chips and sheet, group result card, habit result
  row, branch table, heatmap, planned against focused bars, goal pace row,
  plan counts row, extra unit trend chart.

## How it is built (19-12-2026)

- `reports/services/builder.py` builds the payload of one period: closed
  periods read the stored period results (the horizon's result, or the day
  results inside the period); the live preview evaluates the plans of the
  open period with day results up to yesterday. The same `group` function
  pools the summary and every stored group (R29).
- `required` of a habit comes from the due occurrences of its evaluation and
  the rule of its configuration in that period (`evaluation.rule_of`): all of
  them, or 90% rounded up; a result pooled from days or from the quarters of a
  year always takes 90%. Reports stored before 01-01-2027 lack it and answer
  `null` until something rebuilds them; no migration fills it.
- `manage.py recalculate_reports [--user <id>]` builds the stored reports again
  (`reports/services/recalculation.py`) and prints what would change, without
  saving. `--apply required` only fills `required` from the figures each report
  already tells, and leaves it `null` where it would contradict the stored
  result; `--apply all` saves the rebuilt report. Both keep `read_at`, send no
  notice and never delete a report.
- A habit whose horizon has no result and no day results in the period
  (archived, ended or not started) is left out; only a habit whose
  frequency has neither horizon is listed as `not_evaluated`.
- `reports/services/reports.py` generates the report of the last closed
  period of each horizon when the hourly job finishes a user who has none and
  has results in it, so a missed run is caught up, and rebuilds every stored
  report overlapping a changed primary period result, a changed session
  (`focus.signals.session_changed`) or a goal that closed
  (`goals.signals.goal_closed`). A period with no habit line stores no
  report; `report_ready` is sent only when the row is created.
- Group coins add the coins of the group's habits; the summary and
  `payload.coins` count every coin of the period (goals included, freeze
  purchases excluded, never below zero).
- `GET /reports/{horizon}/current` answers `id: null` and
  `in_progress: true`. A path horizon other than week, month, quarter or year
  answers `400`, so the old `/reports/weekly/{date}` answers `400` while
  `/reports/weekly` and `/dashboard/*` answer `404`.
- The migrations drop `WeeklyReport` and the `weekly_report` notices and
  rename `User.notify_weekly_report` to `notify_reports`. The habit stats
  period parameter is `StatsPeriod` (renamed from `DashboardPeriod` for the
  1.0.0-beta.1 contract).
- The web drops the Dashboard and weekly report screens; `/reports/*`
  shows the redesign placeholder until the components are approved, the
  notices and the local alert follow `report_ready` and `notify_reports`,
  and opened reports stay in the persisted query cache for offline reading.

## Owner decisions

1. **One `Report` table** for the three horizons replaces `WeeklyReport`,
   as the redesign says. The weekly reports stored before (test accounts)
   are dropped, not converted: their payload has no groups or occurrences.
2. **Habits in a report.** Each habit counts with its result of the report's
   horizon. When it has none (flow 10: a monthly habit has no week result),
   it counts with its day results inside the period. A habit that has
   neither (a quarterly habit in a weekly or monthly report) is listed as
   "not evaluated" and stays out of the group.
3. **Filters are computed on the device** from the stored habit lines, so
   any combination works offline and instantly; the server stores the
   groups of all habits, build, quit and every branch, goal and label, and
   the device pools only combined filters with the same rule.
4. **Reports replace the Dashboard**: the current period shows a live
   preview built on request with the same builder, never stored, and the
   seven `/dashboard/*` endpoints and their screen are removed.
5. **Weeks of a month** are the weeks whose numbering day (the fourth day of
   the user's week, R12) falls in that month, so each week belongs to one
   month; a quarter's weeks follow its months.
6. **Goals in a report**: the goals of the report's period and those of the
   shorter horizons that end inside it (a quarter shows its months' and
   weeks' goals), each with its status and progress at the period's end.
7. **One notification type**, `report_ready` with the horizon and period,
   replaces `weekly_report`; `notify_weekly_report` becomes `notify_reports`
   and covers the device alert of the three horizons. R11 is rewritten as
   the rule of the three reports.
8. **Yearly report** (30-12-2026), part of the MVP. No habit is evaluated on a
   year, so each habit adds its four quarters, each one as its quarterly report
   counts it (its result, or its days when it has none), and the R29 rule gives
   the result. It lists the goals of its months and quarters; up to three a week
   would bury them.
9. **Comparison and trend** (30-12-2026): a closed report says how much its
   compliance changed since the one before it. The open period does not: its
   days ahead count as not met, so it would always look worse.
10. **One row of tabs** (01-01-2027): the parts of the report are the only tabs
    and the horizon is a menu. The period shows its name and dates, with "in
    progress" when it is open and no generation date. Areas carry no colour
    dot; habits do.
11. **Look and order of the four parts** (01-01-2027). Red is not approved once
    the period closed, amber is under the minimum while it is open ("in
    progress"), green is approved. The Summary shows build, quit and the habits
    approved in cards, the first two against the report before when the period
    closed; the trend and the days of a week mark the 90% minimum. Areas count
    the times at target. Time has no red or green: one bar with a mark at the
    scheduled time, under its totals. The filter window groups habits by area,
    result or type and sorts them by the lowest compliance inside each group,
    shows areas with or without their branches, and time by habit, by area or
    both.
