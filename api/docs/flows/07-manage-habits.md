# Flow 07. Manage habits

Status: approved by the owner on 18-12-2026. The API
was built with flows 06, 08 and 10 in the habit core block; the web screens
are built on `@mikairo/ui` by 24-12-2026 (`web/src/features/habits/`). The new
structure of the list ([The list page](#the-list-page)) and of the detail
([The habit page](#the-habit-page)) was approved on 30-12-2026 and 01-01-2027: it
is written and was never run (`ROADMAP.md`, section 2).

The user lists, edits, archives, unarchives and deletes habits, and manages
their reminders. Rules: R6, R7, R8, R14, R21 to R26 of
`api/docs/product/business-rules.md`, ADR 0019 sections 3 and 5, ADR 0020
sections 2 to 6 and the model in `api/docs/data-model/erd.md`.

## Contents

<!-- toc -->
- [Journey](#journey)
- [API](#api)
  - [Operations](#operations)
  - [Answers and errors](#answers-and-errors)
  - [Tests](#tests)
- [Web](#web)
  - [Routes](#routes)
  - [The list page](#the-list-page)
  - [The habit page](#the-habit-page)
  - [States](#states)
  - [Components from `@mikairo/ui`](#components-from-mikairoui)
- [Owner decisions (approved on 18-12-2026)](#owner-decisions-approved-on-18-12-2026)
- [Owner decisions (approved on 30-12-2026)](#owner-decisions-approved-on-30-12-2026)
- [Owner decisions (approved on 01-01-2027)](#owner-decisions-approved-on-01-01-2027)
<!-- tocstop -->

## Journey

1. **List.** Active habits by default, filtered by status, kind, area,
   category, subcategory, label, link type or title search.
2. **Edit.** Title, description, label, extra unit, moments, horizon
   length, end of the recurrence, reminders and, for a calendar habit, its
   series and its goal apply at once. A habit whose series is gone opens the
   form on the series (R14). Rule fields (minimum, target, frequency,
   weekdays, times per week, monthly form, month days) apply from the next
   period (R6), and the habit shows the pending change. Subcategory, kind,
   unit, currency, link type, repeatable and serving never change (R26):
   the user creates another habit instead. A calendar habit shows the days of
   its series in place of the frequency (R14).
3. **Limits.** A quit habit never raises its limit or its target. A build
   habit can raise them at any time; lowering either waits for the next
   horizon.
4. **Archive.** Freezes the habit (R8): it leaves Today, takes no new or
   edited logs and no sessions, is not evaluated and frees its calendar
   series. The app offers it when a horizon closes approved; it never
   archives by itself.
5. **Unarchive.** The habit returns to Today from that day; the archived
   days are never evaluated and its streaks resume where they stopped. A new
   horizon starts that day when the last one has closed.
6. **Delete.** Soft delete (R7): the habit disappears from every view; its
   history stays for the export until the account is purged.
7. **Own names.** The end of the Active tab lists the user's labels (R23) and
   "Otro" subcategories (R22), each label opening its page
   (`/labels/:id`). Both are renamed and deleted there: a subcategory with
   active habits is refused (`subcategory_in_use`), and deleting a label
   leaves its habits as they are.

## API

All paths are under `/api/v1/`, session authentication, scope `user`.

### Operations

| Step | Method and path | Notes |
|---|---|---|
| 1 | `GET /habits?status=&kind=&category=&area=&subcategory=&label=&link_type=&search=` | Paginated; ordered by `sort_order`, then creation |
| 2 | `GET /habits/{id}`, `PATCH /habits/{id}` | `If-Unmodified-Since` for `stale_update`; the answer carries `scheduled_config` while a change waits |
| 2 | `GET /habits/{id}/history`, `GET /habits/{id}/stats` | Closed results of every horizon, page-numbered (the page reads them all and keeps the habit's own horizon, `is_primary`); stats of a week, month or quarter, with the running period and the extra unit total per period, for the Progress tab |
| 2 | `GET /logs?habit=&from=&to=` | The logs of one period, when its row of the History opens |
| 2 | `GET`, `POST /habits/{id}/reminders`, `PATCH`, `DELETE /reminders/{id}` | Up to 10 per habit |
| 4 | `POST /habits/{id}/archive` | Idempotent |
| 5 | `POST /habits/{id}/unarchive` | Idempotent |
| 6 | `DELETE /habits/{id}` | `204` |

### Answers and errors

| Case | Answer |
|---|---|
| Field rule of flow 06 broken | `400` `validation_error` on the field |
| A quit habit raises its limit or target | `400` `validation_error`, field code `limit_cannot_increase` |
| Moments on a habit that is not repeatable | `400` `validation_error`, field code `requires_repeatable` |
| Title taken in the subcategory | `409` `habit_title_taken` |
| Edit based on an old copy | `409` `stale_update` with `current` |
| Month day above 28 not confirmed | `422` `month_day_confirmation_required` |
| Series problems of a calendar habit | `422` as in flow 06 |
| Another user's habit | `404` |

### Tests

`api/habits/tests/test_habits_api.py`: each editable field, the rule
changes scheduled from the next period and applied at once on the creation
day, the limit rules of quit and build habits, the archive and unarchive
with their frozen range, a new horizon after an unarchive, the soft delete,
the filters and the scoping.

## Web

### Routes

`/habits` (the list), `/habits/:id` (Summary, Progress, History and, for a
calendar habit, Plan; the tab is in `?tab=`) and `/habits/:id/edit` (the dialog of flow 06 over
the habit, with every tab open, the fixed fields read-only and Save on every
page).

### The list page

`/habits` holds every habit of the user; Today shows only those with a place on
the day. Logging stays in Today.

It has the tabs Active and Archived, with the title search on their line (under
them on a phone). The Active tab has these
sections, listed with their areas and counts in the section menu beside "New
habit", the one of Today:

1. **To review**, only when it has something: a broken calendar link (R14), a
   calendar habit whose goal or checkpoint closed, or a horizon that offers to
   archive (R8).
2. **Build**, by area and category.
3. **Quit**, the same way.
4. **Own labels and subcategories**, to rename or delete them (R22, R23).

Each habit shows its title, area, measure, frequency, minimum and target (or its
limit), the goal or vision objective it feeds or "No goal", its streak, the end
of its horizon and a pending rule change. It shows as a card or a line, like in
Today, with no log buttons. Its title opens the summary dialog of the habit, with
Edit and the link to `/habits/:id`.

Build and Quit each have the "Filter and organize" button, modal and chips of
Today:

| Filter by | Group by | Sort by |
|---|---|---|
| Goal, "No goal" included | Area and category (default) | Title (default) |
| Vision objective | Goal | Streak |
| Area, category and subcategory | Vision objective | End of the horizon |
| Link type | Label | Newest |
| Frequency | Frequency | |
| Label | None | |

The Archived tab is a history (`web/docs/frontend-architecture.md`, "History"): a
row per habit with the day it was archived, the newest first, ten a page, with one
filter, Build or Quit. A row opens the summary dialog with Unarchive in the place
of Edit, and it asks for confirmation.

An account holds at most 100 habits, so the page loads them in one request and
filters on the device. The addresses other pages link to (`kind`, `area`,
`category`, `subcategory`, `label`, `link_type`, `view`, `tab`) keep working:
`kind` moves to its section and filters only that one, `view=label` moves to the
labels, and the Archived tab takes only `kind`.

### The habit page

Approved on 01-01-2027. It has the format of the goal page, the Calendar and the
Reports.

- **Summary:** the state, kind and frequency; the current streak, the best one and
  the compliance of the horizon (while it runs, worked out from its results so far,
  since the API gives it on closing); the horizon with its offer to archive; what
  the habit feeds (goal, objective, label), each opened from its row; and its rules.
- **Progress:** a period with arrows, and its length behind the filter button. Daily
  habits start on the month (week and quarter too); weekly and biweekly ones on the
  quarter (month too). Monthly and quarterly ones show their last 12 periods, with
  no arrows, filter or comparison.
  - **Figures:** compliance with its change in points against the range before, total
    with its average, and periods at the target (the ideal of a habit to quit). A
    range that still runs is compared with the same days of the one before.
  - **Charts:** what was logged, and for a daily habit a map of days and its best
    days of the week (from 14 closed days, never for a week). A yes or no habit has
    the map in place of the chart.
- **History:** one list with a row per period from the first day, the running one
  first, filtered by result, ten a page. A row opens the logs of its period.
- **Summary dialog:** the same chart over the last 14 days (8 periods for other
  frequencies, 28 days of map for a yes or no) and the last 6 rows of the same list,
  only to read.

### States

- Saving disables the form; `stale_update` reloads the habit and keeps the
  user's changes for review.
- Offline: editing, archiving and deleting are disabled with a notice.
- Archive and delete ask for confirmation.

### Components from `@mikairo/ui`

List row, filter chips, search field, the flow 06 form fields, banner for
the pending change, confirm dialog, buttons. Requested once the owner
approves.

## Owner decisions (approved on 18-12-2026)

- Lowering a build habit's minimum or target waits for the next horizon.
- Editing a log of an archived habit is refused like a new one; deleting
  it is allowed.
- `ScheduleMove` (moving one day of a week) is deferred; a move for every
  week is a rule change (R6).

## Owner decisions (approved on 30-12-2026)

- The list page takes the structure of [The list page](#the-list-page), "To
  review" included.
- Its habits start grouped by area and category, not by goal: a free habit may
  have no goal.
- A habit opens in its summary dialog, also from this page
  (`web/docs/frontend-architecture.md`, "Pages and dialogs").
- `HabitCard` and `HabitLogRow` of `@mikairo/ui` grow for this page, with
  optional parts only, so Today does not change: no status of the day, a line
  with the rule, a line with the goal or objective it feeds, and notices.

## Owner decisions (approved on 01-01-2027)

- The list has no views by list, area or label: they are filters and groupings of
  each section. Archived habits are a history.
- The habit page follows the goal page, Calendar and Reports, and Progress starts on
  the month.
- The period is a filter, not three tabs, and the result is a filter, not a dropdown
  on the page.
- Results and logs are one history; the logs of a period open from its row.
- The dialog to create and edit has one size. Editing on a wide screen joins the
  horizon to the measure page and puts the goal of a calendar habit beside the
  description, with the labels below; the 7, 30 and 90 days stay in three columns.
- In an edit, the horizon shows the dates of the chosen goal, and a habit of a
  checkpoint shows the period of its checkpoint.
