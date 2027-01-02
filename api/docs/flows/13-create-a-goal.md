# Flow 13. Create a goal

Status: approved by the owner on 18-12-2026. API built on 18-12-2026 (the
`goals` app); the screens are built on `@mikairo/ui` by 24-12-2026 (`web/src/features/goals/`).

The user sets a SMART goal for a week, a month or a quarter, places it in a
life area, measures it with metrics, splits it into sub-goals and links the
habits that feed it. Following the goal during its period and closing it
are flow 14. Rules: R21, R24 and R26 of `api/docs/product/business-rules.md`,
item 17 of `api/docs/product/mvp-scope.md`, ADR 0019 sections 6 and 8, ADR 0020
sections 5 to 7, the goal entities of `api/docs/data-model/redesign.md` and the
Goals screen of `api/docs/product/navigation.md`.

## Contents

<!-- toc -->
- [Journey](#journey)
- [What exists and what changes](#what-exists-and-what-changes)
- [API](#api)
  - [Operations](#operations)
  - [Validation and errors](#validation-and-errors)
  - [Tests](#tests)
- [Web](#web)
  - [Routes](#routes)
  - [States](#states)
  - [Components from `@mikairo/ui`](#components-from-mikairoui)
- [Owner decisions (approved on 18-12-2026)](#owner-decisions-approved-on-18-12-2026)
<!-- tocstop -->

## Journey

1. **Start.** From Goals (the tab of a horizon, on a period of its
   navigator), from a parent goal ("Add a weekly goal" on a monthly one, or
   "Add a sub-goal"), or from the habit form when a calendar habit needs a
   goal and none fits (flow 06).
2. **Horizon and period.** Weekly, monthly or quarterly, and the period:
   the current one or the next one (decision 1). A period takes up to 3
   parent goals of that horizon (decision 8).
   A monthly or quarterly horizon that is locked by an unpaid penalty
   (ADR 0019 section 6) shows the lock and its repurchase price, with a
   link to the Shop (flow 19); the form does not open.
3. **Area.** One of the 8 areas. A goal under a parent (a weekly goal under
   a monthly one) takes the parent's area and does not ask.
4. **SMART fields** (ADR 0020 section 5):
   - **Title** (S): 3 to 80 characters, no digits, an infinitive verb and
     the outcome suggested ("Lanzar la tienda en línea").
   - **Why it matters** (R): mandatory, 1 to 500 characters.
   - **How it is verified** (A): 1 to 500 characters.
   - **Deadline** (T): a day inside the period, its last day by default.
   - **Notes:** optional, up to 2,000 characters, asked under the why and
     the verification.
5. **Metrics** (M): at least one (decision 2). Each one is:
   - **Outcome:** a title, a unit (the habit units plus centimeters and
     percent), a direction (up or down), a starting value (decision 6), a
     minimum and a target. Example: "Seguidores", up, from 1,200, minimum
     1,500, target 2,000.
   - **Process:** computed by the app, never typed. A linked habit's
     compliance percentage, a linked habit's accumulated total in its unit,
     or the plan progress of the goal's calendar habits. Each with a minimum
     and a target. Only habits already linked to the goal or to one of its
     sub-goals can be chosen (decision 4).
   - Up: `0 <= start < minimum <= target`. Down: `start > minimum >=
     target >= 0`. Percentages run from 0 to 100.
6. **Sub-goals** (optional, decision 2). Each one is a category of the
   goal's area, a title, its own metrics and the same why, verification and
   deadline rules. A sub-goal belongs to its parent's period and counts
   inside the parent's place in the limit of its period.
7. **Habits** (optional). The user links existing habits of the same branch
   (decision 4) or creates one from here (flow 06, with the goal already
   chosen). A calendar habit needs a goal, so this is where a user with
   calendar blocks comes after flow 12.
8. **Save.** The goal opens in its detail (`/goals/:id`, Summary tab).

**Editing** (R26). Title, why, verification and notes are always editable.
Until the period starts everything can change, and the goal and its
metrics can be deleted (decision 3). From the first day of the period:
- a metric's minimum, target, starting value and direction are fixed;
- metrics, sub-goals and habits can still be added;
- metrics and sub-goals cannot be removed, and the goal cannot be deleted:
  it can only be closed (flow 14);
- the deadline can only move later, inside the period.

## What exists and what changes

| Today | After this flow |
|---|---|
| No `goals` app; `Habit` has no goal | New `goals` app with `Goal`, `GoalMetric` and `MetricReading` (`redesign.md`); `Habit.goal` and `HabitHorizon.goal` |
| A calendar habit needs only a series | A calendar habit also needs a goal of its branch (ADR 0019 section 7); creating or editing one without it is refused |
| Every habit horizon lasts 7, 30 or 90 days | A linked habit's horizon is its goal's period (decision 4) |
| `GoalLock` does not exist | `GoalLock` in `gamification`, only read here: a locked horizon refuses new goals. Writing the lock (a failed goal's penalty) is flow 14, repurchasing it flow 19 |
| A horizon closes with a result | A horizon cut short by linking the habit to a goal closes with result `dropped`: no streak, coins or bonus, and the evaluation skips it |

Calendar habits keep a frequency until their due days come from the series
events, which belongs to the focus session flow (16).

## API

Contract first: `api/openapi.yaml` and `api/docs/reference/endpoints.md`.

### Operations

| Operation | Purpose |
|---|---|
| `GET /goals?horizon=&period_start=&status=` | Parent goals with their sub-goals, metrics and linked habit ids, not paginated. Without filters, the live goals of the current periods; with `status` (repeatable), those of every period |
| `POST /goals` | Create a parent goal (`horizon`, `period_start`, `area`, optional `parent`) or a sub-goal (`subgoal_of` and `category`; it takes the parent's horizon, period and area), with its metrics and optional `habits` in the same body |
| `GET /goals/{id}` | One parent goal with sub-goals, metrics and linked habits. The id of a sub-goal answers its parent |
| `PATCH /goals/{id}` | Edit under R26: texts, the deadline, the category and, in a month or a week, the objective, which brings its area. Horizon and period are fixed at creation. Uses `If-Unmodified-Since` with the goal's `updated_at`, like habits |
| `DELETE /goals/{id}` | Only before the period starts (decision 3) |
| `POST /goals/{id}/metrics` | Add a metric |
| `PATCH /goal-metrics/{id}`, `DELETE /goal-metrics/{id}` | Edit or remove, under R26. A metric's title is always editable |
| `GET /goals/locks` | The horizons locked by an unpaid penalty and their price |
| `POST /habits`, `PATCH /habits/{id}` | Gain `goal` (nullable for free habits, required for calendar habits). Habits and their horizons return `goal` |

The goal routes are online only, like habits (R30); goals and their metrics
join the sync pull (entities `goal` and `goal_metric`) so the device can read
them offline.

### Validation and errors

| Case | Answer |
|---|---|
| Missing or out-of-range fields: `horizon`, `period_start` or `area` of a parent goal, title length, empty why or verification, a deadline outside the period | `400 validation_error` on the field |
| Period not current or next, or `period_start` not the first day of a week (by `week_start_day`), month or quarter | `422 goal_period_invalid` |
| A quarter that started or starts in less than 48 hours (R34) | `422 goal_period_invalid` with `closes_on` |
| A fourth parent goal in that horizon and period | `422 goal_limit_reached` with `limit` |
| The objective is achieved or dropped | `422 objective_not_active` |
| An objective in a quarterly goal, or of another period | `400 validation_error` on `objective` |
| Horizon locked by an unpaid penalty | `409 goal_creation_locked` with `price` |
| `parent` not one horizon above, not a parent goal, another area, or a period that does not hold this one (decision 5); `subgoal_of` a sub-goal, or a closed or past goal | `422 goal_parent_invalid` |
| Category outside the goal's area, or a sub-goal of a sub-goal | `422 subgoal_category_invalid` |
| A sixth metric or sub-goal | `422 goal_limit_reached` with `limit` (decision 2) |
| No metric, or more than 5, in the create body | `400 validation_error` on `metrics` |
| Removing the last metric | `409 goal_metric_required` |
| Metric values out of order for their direction, or a process metric on a habit not linked to the goal | `400 validation_error` on `metrics.{i}.{field}` |
| Title with digits | `400 validation_error` with code `title_has_digits` on `title` (R24) |
| Changing fixed values, removing a metric or sub-goal, or deleting the goal after the period started | `409 goal_started` |
| Deleting a goal with a calendar habit linked | `409 goal_has_calendar_habits` |
| Habit linked to a goal of another branch | `422 goal_branch_mismatch` |
| Habit linked to a closed goal or one whose period is over | `422 goal_not_open` |
| Calendar habit without a goal, or unlinking one | `400 validation_error` on `goal` |
| Stale `updated_at` or `If-Unmodified-Since` | `409 stale_update` as everywhere |

### Tests

- Up to 3 parent goals per horizon and period; sub-goals do not count against
  it; a deleted goal frees its place.
- A goal for an objective: its area, checkpoint and goal above, and what
  follows when it changes, and what it is for in its quarter
  (`goals/tests/test_goal_objective.py`).
- Current and next period accepted, past and later periods refused, for the
  three horizons and both week start days.
- A locked monthly horizon refuses monthly goals and accepts weekly ones.
- Hierarchy: weekly under monthly by the week's first day, monthly under
  quarterly, the parent's area enforced.
- Metric order rules for up and down; process metrics only on linked
  habits.
- Before and after the first day of the period: what can be edited, added,
  removed and deleted.
- Habit linking: branch rule, horizon replaced by the goal's period,
  unlinking starts a new 30-day horizon, calendar habits cannot unlink.
- Scoping: another user's goal, metric or habit answers 404; `user` never
  comes from the body.
- Export and account deletion include goals, metrics and readings.

## Web

### Routes

- `/goals`: the tabs Week, Month and History (`?view=week`, `month`, `past`). It
  opens on the last one used on the device, Month the first time. A quarter is
  an objective, in Vision.
  - Week and Month step through periods (`?period_start=`), any past one and up
    to the next one. Month shows its goals and then the weekly goals of the
    weeks that start in it (decision 5), each with "n of 3". Week shows its
    goals and then the ones of its month, closed until they are opened: the
    month the week starts in, as in Month. That section is left out when the
    month has no goal, and counts neither for the limit nor for the empty week.
    A past period keeps its goals with their result, archived ones included.
  - The goals to close come first in the current period, whatever their period.
  - A card or a line says what the goal is for: "For: Run 21 km (quarter 1)",
    from `quarter` (R34); only the objective of the year when the quarter says
    nothing; "No objective" without either. A checkpoint with a number is named
    after its objective ("Run a marathon: 21 km").
  - Each section has its own filters, grouping, order and, from 1280 px, cards
    or a list, as each section of habits in Today.
  - "Create goal" opens the form with the horizon and the period on screen, or
    with the current period from a past one.
  - History lists the closed goals as every history of the app does
    (`web/docs/frontend-architecture.md`, "History"), filtered by result with
    the filter button.
  - `?area=`, `?category=` and `?horizon=` start the filters of Month or Week.
    The older `?view=now`, `next` and `archived` still work.
- `/goals/new?horizon=&period_start=&parent_id=&subgoal_of_id=`: the form, a
  dialog over the screen the person is on; its address opens it over `/goals`.
  Six steps that never scroll, in a card of 640 by 560 px on every one (a
  sheet as tall as its step on a phone): period, area and category (an
  objective of the quarter may leave it empty), goal (title and deadline), reason (why, verification and the optional
  notes), habits (optional) and metrics, one metric at a time. The habits are
  found by name in one list, and the chosen ones stay under the field, each
  with a button that removes it. A step opens once the earlier ones are
  complete, and closing with something filled in asks first.
  - No step is left with a single thing to read or choose (owner, 01-01-2027).
    Under another goal or from a checkpoint the period is already decided, so
    the step of the area and category tells it. A sub-goal asks for its category
    beside its deadline.
  - "Objective" offers the open objectives of the year and, in a month, the
    quarterly objectives of its quarter that come from none. Those are sent as
    `parent`. Editing cannot change to one of them: the API has no `parent` in
    `PATCH`.
- `/goals/:id/edit`: the same dialog over the goal, with only what an edit can
  change (goal and reason) and a note that says why once the period started.

### States

| State | What the user sees |
|---|---|
| Period full | Why no more goals fit in it; in Goals the button is disabled with the reason |
| Period without goals | "Create goal"; in a past one, that goals are only created for the current period or the next one |
| Horizon locked | The lock, its price and a link to the Shop |
| Offline | The form is disabled and says it needs the connection (R30) |
| No habit of the branch | The habits step offers to create one |
| Period started | Fixed fields read-only with the reason; delete hidden |

### Components from `@mikairo/ui`

Tabs, a period navigator, a segmented control for the horizon, select for
area and category, text field, text area, date field, a metric editor row
(title, unit, direction, start, minimum, target), list rows for sub-goals
and habits, banner, dialog and buttons. To be requested from the UI Mikairo
session once this flow is approved.

## Owner decisions (approved on 18-12-2026)

1. **Which periods.** A goal is created for the current period or the next
   one of its horizon, never a past one or one further ahead. Creating it
   mid-period is allowed; its process metrics count from the day it is
   created.
2. **Limits.** A goal or sub-goal has 1 to 5 metrics, and a parent goal up
   to 5 sub-goals. A parent goal always has at least one metric of its own.
   Two sub-goals may share a category.
3. **Deleting.** A goal, a sub-goal or a metric can be deleted only before
   the period starts. After that the goal can only be closed (flow 14), so
   a failing goal cannot dodge its penalty. Deleting a goal unlinks its
   free habits (each starts a new 30-day horizon) and is refused while a
   calendar habit is linked to it (`409 goal_has_calendar_habits`).
4. **Linking habits.** A habit links to a goal of its area, or to a sub-goal
   of its category. Linking replaces the habit's current horizon with the
   goal's period from that day; the rest of the old horizon closes without
   a result, coins or bonus. Unlinking or changing goal starts a new 30-day
   horizon. A calendar habit can change goal but never unlink.
5. **Weeks inside months.** A weekly goal belongs to the monthly goal of
   the month in which its week starts (by the user's week start day).
6. **Starting value.** Every outcome metric has a starting value, saved as
   its first reading. Progress is measured from it: (current − start) /
   (target − start), capped at 100%. Without it, a goal of "reach 2,000
   followers" starting at 1,200 would open at 60%.
8. **Three per period (30-12-2026).** Each period of a horizon takes up to 3
   parent goals instead of one, and each pays and deducts its full coins. A
   goal may have a category of its area and be for an objective of the vision;
   both can change while it is open. The app asks for the category of a month
   or a week (01-01-2027); the API keeps it optional, and an older goal without
   one is asked when it is edited. Names: a quarter is a quarterly objective,
   of Vision; Goals keeps months and weeks (R34).
