# 0019. Goals, life areas and evaluation horizons in the MVP

- Status: Accepted (owner decision, 17-12-2026)
- Date: 17-12-2026
- Scope: product rules of `api` and `web`. Makes an exception to ADR 0009
  (no Phase 2 before the MVP is complete): the Phase 2 item "projects and
  tasks module connected to calendar blocks and focus sessions" moves into
  the MVP as goals and plans. It changes rules R2 to R6, R8, R11 and R15 to
  R20 of `/docs/product/business-rules.md`.

## Contents

<!-- toc -->
- [Context](#context)
- [Decision](#decision)
  - [1. Life areas](#1-life-areas)
  - [2. Habits](#2-habits)
  - [3. Frequency](#3-frequency)
  - [4. Evaluation](#4-evaluation)
  - [5. Habit horizon](#5-habit-horizon)
  - [6. Coins and streak freezes](#6-coins-and-streak-freezes)
  - [7. Calendar habits and sessions](#7-calendar-habits-and-sessions)
  - [8. Goals](#8-goals)
  - [9. Plans](#9-plans)
  - [10. Reports](#10-reports)
- [Consequences](#consequences)
- [Alternatives considered](#alternatives-considered)
<!-- tocstop -->

## Context

The MVP tracked habits, each in an optional, flat, user-created category,
with a period evaluation and a weekly report. The owner's own use case needs
more:

- quarterly SMART goals, broken into sub-goals and the habits that feed
  them;
- one main goal per month, for example a skill to learn;
- study and work blocks of the calendar that carry a syllabus or an
  implementation roadmap, where unfinished items move to the next block;
- an evaluation of every habit on the day, the week, the month and the
  quarter, with stored percentages, so that a habit that fails a week can
  still pass its month.

## Decision

### 1. Life areas

- The classification is a fixed tree of three levels, the same for every
  user: **area**, **category** and **subcategory**. Users cannot create,
  rename or delete any of them. Names are translated (`es`, `en`).
- There are six areas, each with a description of what it covers:
  - **Salud** (Health): physical, mental and emotional health.
  - **Relaciones** (Relationships): romantic, family, friendships, work
    relationships and the relationship with oneself.
  - **Trabajo** (Work): employment, entrepreneurship, freelancing and
    business.
  - **Educación** (Education): school, university, bootcamps, academies and
    self-taught learning.
  - **Dinero** (Money): personal finances and investments.
  - **Propósito** (Purpose).
- Every category has subcategories. A subcategory is a single noun and has
  exactly one **polarity**: build or quit. The polarity sets the kind of every
  habit under it: a quit subcategory (for example tobacco) only takes
  negative habits.
- Under a subcategory the user may create one more level (for example
  "Running" or a product name). It inherits the polarity, and nothing can be
  created below it.
- Every habit and every goal sits in the tree. A habit sits in a subcategory
  or in a user node, never higher.
- Each subcategory defines the units it allows, its default unit and,
  optionally, a suggested serving, minimum and target. There are no
  predefined habits. Sleep is a yes or no habit whose minimum equals its
  target.
- The content of the tree is owned by the business rules, not by this ADR.

### 2. Habits

- A habit has a subcategory (or a user node), a title, a unit, a minimum, a
  target, a frequency, an optional goal, a link type (`free` or `calendar`)
  and optional personal notes. Free habits never carry tasks.
- Minimum and target are mandatory. A "minimum equals target" option
  disables the target and copies the minimum into it.
- Positive habits: minimum greater than 0, target greater than or equal to
  the minimum.
- Negative habits have a unit, a **limit** (the minimum, named "limit" in the
  interface) and a target, with `0 <= target <= limit`. The target defaults
  to 0.
- Units are a fixed list of the system, stored as integers in a base unit and
  never as decimals: check, times, minutes, milliliters, grams, steps,
  meters, pages, kilocalories and money. Time is shown as hours and minutes
  (1 h 30 min), and seconds are never shown. Money is COP or USD, chosen on
  each habit, with the account default from Settings.
- **Repeatable** habits (set by the user until 30-12-2026; since then every
  free habit that is measured, by owner decision):
  - The habit is logged several times a day, and the day's logs are summed.
  - With a serving (a 250 ml glass), the minimum and the target are set in
    whole servings, and each tap adds one serving. An "other amount" log
    covers a one-off different size.
  - Without a serving (steps), each log is a free amount.
  - Optional moments of the day (morning, afternoon, evening) are labels and
    reminders only and never change the evaluation.
- **Non-repeatable** habits (yes or no) take one log a day.

### 3. Frequency

- Daily, on chosen weekdays (all by default).
- Weekly, X times on chosen weekdays.
- Biweekly, on chosen weekdays. The first occurrence is the next chosen
  weekday after the creation date.
- Monthly, in one of three forms:
  - on weekdays (every Monday);
  - on the nth weekday (the first Monday);
  - on days of the month (1, 15 and 30). A day the month lacks moves to its
    last day, after the user confirms.
- Quarterly, on calendar quarters (January to March, and so on).
- Recurrence ends never, on a date, after N occurrences, or after one
  occurrence, as in Google Calendar.
- A log on a day that is not planned asks whether to move the planned day,
  for this week only or for every future week.
  - If the user declines, the log counts once per horizon.
  - After that, logs on unplanned days are refused with an explanation.

### 4. Evaluation

**Day.** Each due day ends in one of four states.

| Positive habit | State |
|---|---|
| value < minimum | failed |
| value = minimum | minimum |
| minimum < value < target | partial |
| value >= target | target |

| Negative habit | State |
|---|---|
| value > limit | failed (a relapse) |
| value = limit | limit |
| target < value < limit | partial |
| value <= target | target |

- When the minimum equals the target, only failed and target exist.
- A relapse resets the streak and keeps the history.

**Week and biweekly.** Approved when the habit's own minimum holds:

- every due day reached the minimum, for a habit due on given days;
- X days reached the minimum, for an "X times" habit.

No percentage applies.

**Month and quarter.** Approved when at least 90% of the due occurrences of
the habit reached the minimum, rounded up. A month of 31 daily occurrences
needs 28, and a quarter of 90 days needs 81. They are counted in occurrences,
not in approved weeks.

**Levels above the day.**

| Level | When |
|---|---|
| failed | the approval rule does not hold |
| approved | the approval rule holds |
| approved at target | the same rule holds counting the occurrences that reached the target |

- The compliance percentage of every horizon is stored, failed or not.
  Example: 2 of 3 training days is 66.7%, a failed week.
- Streaks are kept per horizon: days, weeks, months and quarters.

### 5. Habit horizon

- Every habit has an implementation horizon.
  - Linked to a goal, it is the goal's period.
  - Without a goal, it lasts one month by default: 30 days from its start. It
    can be 7 days or 90 days instead.
  - At creation the user starts it today (default) or on the first day of the
    next month.
- When the horizon closes:
  - **Approved:** the app shows the result and offers to archive the habit.
    It never archives a habit by itself.
  - **Not approved:** a habit without a goal continues into a new horizon,
    and a habit with a goal follows its goal (section 9).
- Archiving freezes a habit:
  - it leaves the Today view;
  - it refuses logs and sessions and is not evaluated;
  - its streaks are kept, and unarchiving resumes them where they stopped.

  The automatic archive after 30 met periods and the "keep logging" switch
  are removed.
- Rule changes:
  - A positive habit's minimum and target can go up at any time, from the
    next period, with a notice. They go down only when a horizon renews.
  - A negative habit's limit and target never go up. After each approved
    week the app proposes a lower limit, and the user confirms it.

### 6. Coins and streak freezes

| Habit result | Daily habit | Weekly habit |
|---|---|---|
| Minimum | 2 | 6 |
| Partial | 4 | 12 |
| Target | 6 | 18 |
| Failed | -4 | -12 |

- A failure always deducts twice the minimum reward, at any frequency.
- A habit pays per period of its own frequency. Approving its horizon adds a
  bonus: a streak freeze while the user holds fewer than three, coins
  otherwise.
- Goals pay 20 (weekly), 100 (monthly) and 300 (quarterly) when approved,
  and a failed goal deducts twice that. A sub-goal pays 30% of its parent's
  reward.
- Manual goal metrics never pay.
- The balance never goes below zero. When the penalty of a failed monthly or
  quarterly goal cannot be covered, creating a goal of that horizon is
  locked until the user repurchases it, at the price of the uncovered
  penalty. Habits, weekly goals and sub-goals never lock.
- Streak freezes:
  - They cost 100, and a user holds at most three.
  - A freeze applies only to today, on a daily habit due today (owner,
    30-12-2026; before, a closed day of a habit due every weekday), on one day
    per week. Two due days in a row are never frozen, also across weeks.
  - Only one freeze can be used per day across all habits.
  - The frozen day keeps the week and the streak alive but adds no streak
    day, and the failure still deducts its coins.

### 7. Calendar habits and sessions

- A calendar habit requires:
  - a goal;
  - a subcategory;
  - exactly one calendar series, which no other active habit holds;
  - a plan (section 9).

  The series is freed when the habit is archived.
- Its unit is minutes. Its target is at most the duration of the series
  events and defaults to it.
- Its due days are the days with events of its series. They are never
  chosen by hand: changing them means editing Google Calendar and syncing.
  Built with `follows_calendar` and `HabitCalendarDay`, which fixes each day
  when it closes (R14, approved on 30-12-2026).
- Its time comes only from focus sessions. Manual sessions and logs do not
  exist for it.
  - A session starts at most 5 minutes before an event of its series, and
    only while that event is current.
  - Counting stops when the event ends. To work longer the user extends the
    event in Google Calendar and syncs.
- Compliance is the focused time only. The plan is a reference:
  - The session shows its plan progress: items done divided by the items
    expected for the focused time.
  - That progress is stored and reported, and never changes the habit's
    state or coins.

### 8. Goals

- **Horizons:** weekly, monthly (calendar month) and quarterly (calendar
  quarter).
  - At most three parent goals per period of each horizon (one until
    30-12-2026).
  - The deadline falls inside the period and defaults to its last day.
- **Hierarchy:** a weekly goal may be a child of a monthly one, and a monthly
  one of a quarterly one. A child shares its parent's area. Independent
  goals are allowed.
- **Parent goal:**
  - a SMART title
  - one area (level 1)
  - metrics
  - how it is verified
  - optional notes
  - a plan
- **Sub-goals:** live inside a parent and count within its limit of one. Each
  sits in one category (level 2) of the parent's area and has its own
  metrics.
- A habit may link to one goal or sub-goal of its branch.
- **Metrics:** each has a minimum and a target. Two kinds:
  - **Outcome metrics:** entered by the user for facts the app cannot see,
    such as followers.
  - **Process metrics:** computed and never editable. They are a habit's
    compliance percentage, a habit's accumulated total, or the plan's
    progress.
- A goal's progress is the average of its metrics' progress, each capped at
  100%. The goal is approved when every metric reaches its minimum.
- **Closing a goal:** the app shows its result and its report.
  - **Approved:** it offers to archive the goal and its habits. Nothing is
    archived by itself.
  - **Failed:** the coin penalty applies, and the app offers to reschedule
    the goal into the next free period of the same horizon. Metrics, habits
    and pending plan items are copied, and the user can edit them before
    confirming.
- Weekly motivational messages report each active goal's progress against
  its horizon.

### 9. Plans

- A plan belongs to a goal. Its levels are stage, topic, subtopic (optional)
  and micro-task, in order.
- Each item has estimated minutes and an optional date. Progress is the
  percentage of leaf items done.
- Each session of a calendar habit of the goal receives the next pending
  items that fit the event's duration, dated items on their date first.
- Unfinished items move to the next event of the same series, never to
  another series.
- Items added during a session are saved in the plan.

### 10. Reports

- Weekly, monthly and quarterly reports are generated when each period
  closes, with a notification. They cover every habit and every branch of
  the tree, whatever the habit's horizon.
- They show:
  - compliance
  - compliance per area and category
  - the heatmap
  - planned against focused time
  - focus per habit and category
  - each goal's progress against its expected pace
  - read-only progress bars of each horizon
  - plan items done and moved
- The monthly report breaks down its weeks and days. The quarterly report
  breaks down its months, weeks and days.
- Filters: build or quit, approved or failed, branch of the tree, goal.

## Consequences

- The business rules R2 to R6, R8, R11 and R15 to R20 are rewritten, and new
  rules cover the tree, horizons, goals, metrics and plans.
- The data model gains:
  - the factory tree and user nodes
  - goals, sub-goals and metrics with their readings
  - plan items and their assignment to sessions
  - horizon results per habit
  - monthly and quarterly reports
- The data model loses:
  - user categories
  - `keep_logging`
  - manual sessions
  - check-in slots and quick adds, replaced by servings and moments of the
    day
- The contract (`api/openapi.yaml`) changes before the code, as ADR 0012
  requires. The CSV import takes the subcategory instead of a category name
  and the kind.
- The app is not in production, so no user data migrates. The development
  database is rebuilt.
- The MVP grows. The roadmap removes the Phase 2 item this ADR absorbs.

## Alternatives considered

- **Keep goals and plans in Phase 2 (ADR 0009):** rejected by the owner,
  because the goal and block workflow is the product's core use case.
- **User-defined categories:** rejected, because a shared fixed tree makes
  reports comparable and forces each habit into a precise place.
- **Automatic archive:** rejected, because the user confirms every archive
  after seeing the result.
- **Plan completion as a compliance condition:** rejected, because time is
  the only condition of a calendar habit and the plan is a reference.
