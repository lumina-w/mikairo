# Flow 10. Period evaluation and closing

Status: approved by the owner on 18-12-2026. Built in
the API with flows 06, 07 and 08 in the habit core block; it has no screen
of its own (Today, Calendar, the habit detail and the reports read it).

The server judges every closed period of every habit, keeps the streaks,
pays coins, closes horizons and grants milestones. Rules: R3 to R6, R8, R9,
R18 and R19 of `api/docs/product/business-rules.md` and ADR 0019 sections 3
to 5. Code: `tracking/services/evaluation.py`, `tracking/scoring.py`,
`habits/schedule.py`.

## Contents

<!-- toc -->
- [Horizons](#horizons)
- [Day and period states](#day-and-period-states)
- [Streaks](#streaks)
- [Coins and freezes](#coins-and-freezes)
- [Implementation horizon](#implementation-horizon)
- [Archived days](#archived-days)
- [Milestones](#milestones)
- [When it runs](#when-it-runs)
- [Tests](#tests)
- [Owner decisions (approved on 18-12-2026)](#owner-decisions-approved-on-18-12-2026)
<!-- tocstop -->

## Horizons

Each frequency is judged on several horizons, the first being its own
(primary): it pays coins, takes freezes and drives milestones.

| Frequency | Horizons, primary first |
|---|---|
| Daily | day, week, month, quarter |
| Weekly | week, month, quarter |
| Biweekly | biweekly, day, month, quarter |
| Monthly | month, day, quarter |
| Quarterly | quarter |

Weeks follow the user's week start; months and quarters are calendar ones;
a biweekly period is anchored on the habit's first week.

## Day and period states

- **Day.** Positive habit: below the minimum `failed`, at the minimum
  `minimum`, between `partial`, at or above the target `target`. Quit habit
  (the minimum is the limit): above the limit `failed`, at the limit
  `minimum`, between `partial`, at or under the target `target`.
- **Above the day.** Every due occurrence counts. Days, weeks and biweekly
  periods need all of them at the minimum; months and quarters need 90%,
  rounded up (31 need 28). The period is `approved_target` when the rule
  holds at the target too, `approved` when it holds at the minimum, else
  `failed`.
- A weekly "X times" or quarterly habit counts the days of its period that
  reached each level, capped at the times it requires.
- Each closed period stores a `PeriodResult` with its state, totals,
  compliance and the streak after it; nothing due means no row.

## Streaks

Kept per streak horizon (day, week, month, quarter) in `HabitStreak`; a
biweekly period adds two weeks. A met period adds to the streak; a failed
one resets it; a day protected by a freeze neither adds nor resets it. The open period of a build habit
adds once met; no open period breaks it. The habit caches the streak of its own horizon.

## Coins and freezes

- A closed primary period pays its coins by frequency and level (minimum,
  partial, target) or deducts them when failed (R18, flow 19); a
  re-evaluation that changes the amount writes one adjustment, never below
  zero. An approved horizon gives its bonus once.
- A freeze is applied to today, before the day closes (R19, flow 19). If the
  day closes unmet it is protected: the frozen day counts as met for its week and month,
  keeps the day streak without adding to it and still deducts its coins.

## Implementation horizon

Every habit has a horizon of 7, 30 or 90 days, or the rest of its goal's
period when linked to a goal (flow 13) (`HabitHorizon`). When it
ends, it closes on the 90% rule over its due occurrences. Approved: the app
offers to archive the habit. Failed or approved, an active habit opens the
next horizon at once.

## Archived days

A period that touches a day the habit was archived is not evaluated: no
result, no coins, and its streaks neither grow nor break. Those days do not
count toward milestones, and a horizon whose due occurrences were all
archived stays open (R8).

## Milestones

A run of met or protected primary periods reaching a threshold grants one
milestone per threshold and run (R9); a later edit that breaks the run
revokes it. The unit follows the frequency (days, weeks or months, flow 18).

## When it runs

- After every log, session or freeze change of the habit (R5).
- Hourly at :05 for every user whose local midnight passed, after copying
  the rule changes whose period started (R6).
- It is idempotent: a second run or a late run converges on the same rows.

## Tests

`api/tracking/tests/test_scoring.py`, `api/habits/tests/test_schedule.py` and
`api/tracking/tests/test_evaluation.py`: the day states of both kinds, the 90% rule, every
frequency and horizon, biweekly anchors, streaks per horizon, coins and
adjustments, freezes, horizon closing and reopening, archived days and
milestones with their revocation.

## Owner decisions (approved on 18-12-2026)

- Every horizon of the table is stored, and `GET /habits/{id}/history`
  returns all of them.
- A biweekly period counts as two weeks of streak.
- The catalog's `consolidation_periods` stays at a constant 30 until the
  catalog drops it.
