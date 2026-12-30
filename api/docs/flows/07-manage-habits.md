# Flow 07. Manage habits

Status: approved by the owner on 18-12-2026. The API
was built with flows 06, 08 and 10 in the habit core block; the web screens
are built on `@mikairo/ui` by 24-12-2026 (`web/src/features/habits/`).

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
  - [States](#states)
  - [Components from `@mikairo/ui`](#components-from-mikairoui)
- [Owner decisions (approved on 18-12-2026)](#owner-decisions-approved-on-18-12-2026)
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
   the user creates another habit instead.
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
7. **Own names.** The view by area lists the user's "Otro" subcategories
   (R22) and the view by label the labels (R23), each label opening its page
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
| 2 | `GET /habits/{id}/history`, `GET /habits/{id}/stats` | Closed results of every horizon; stats of a week, month or quarter, with the extra unit total per period for the Summary trend |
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

`/habits` (list inside the life-area screens), `/habits/:id` (detail with
history and stats) and `/habits/:id/edit` (the dialog of flow 06 over
the habit, with every tab open, the fixed fields read-only and Save on every
page).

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
