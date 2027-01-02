# Flow 19. Shop

Status: approved by the owner on 19-12-2026 (decisions 1 to 7 as
recommended), on 30-12-2026 (decisions 8 and 9, built the same day) and on
01-01-2027 (decisions 10 to 13, built the same day; of decision 12, the API
and what the Shop says of it); API built on 19-12-2026; web
built on 23-12-2026 with `@mikairo/ui`.

How the user earns and spends coins: habit coins by frequency and result,
the horizon bonus, streak freezes with the rules of ADR 0019 section 6, the
repurchase of a locked goal horizon, and the Shop screen that shows it all.
Rules: R18 and R19 of `api/docs/product/business-rules.md`, ADR 0019 section 6,
item 14 of `api/docs/product/mvp-scope.md` and the `CoinTransaction` and
`StreakFreeze` entities of `api/docs/data-model/redesign.md`. Goal coins and
the lock come from flow 14; period results and horizons from flow 10.

## Contents

<!-- toc -->
- [Journey](#journey)
- [What exists and what changes](#what-exists-and-what-changes)
- [Habit coins](#habit-coins)
- [Leaving without saving](#leaving-without-saving)
- [Horizon bonus](#horizon-bonus)
- [Streak freezes](#streak-freezes)
- [Goal lock repurchase](#goal-lock-repurchase)
- [API](#api)
  - [Operations](#operations)
  - [Validation and errors](#validation-and-errors)
  - [Settings](#settings)
  - [Tests](#tests)
- [Web](#web)
- [How it is built (19-12-2026)](#how-it-is-built-19-12-2026)
- [Owner decisions (approved on 19-12-2026)](#owner-decisions-approved-on-19-12-2026)
<!-- tocstop -->

## Journey

1. **Earn.** When a period of a habit's own frequency closes, the hourly job
   pays its coins by result (minimum, partial or target) or deducts them
   when it failed (decision 1). An approved implementation horizon gives a
   streak freeze, or coins when the user already holds three (decision 3).
   Goals pay and deduct as flow 14 says.
2. **Open the Shop** (`/shop`, secondary navigation): balance, how coins are
   earned, the freezes held (x of 3) with "Buy", the locked goal horizons
   with "Unlock", and the activity list (decision 7), in three tabs
   (decisions 9 and 10).
3. **Buy a freeze.** 100 coins, at most three held; online, with an
   `Idempotency-Key`.
4. **Protect today.** A daily habit that is due today and not met yet can be
   protected until local midnight (decision 8). The Shop lists the habits
   that can be protected and folds the rest, each with its reason (decision 10).
5. **Repurchase a horizon.** A monthly or quarterly horizon locked by an
   uncovered goal penalty is unlocked by paying that penalty (decision 6);
   then a goal of that horizon can be created or rescheduled again.

## What exists and what changes

| Today | After this flow |
|---|---|
| A met period pays `COINS_PER_MINIMUM` (5) plus `COINS_PER_TARGET` (5) at the target, whatever the frequency | Amounts by frequency and result; a failed period deducts twice the minimum (decision 1) |
| Reasons `minimum_met`, `target_met`, `streak_freeze_purchase`, `adjustment`, `goal_approved`, `goal_failed` | `habit_minimum`, `habit_partial`, `habit_target`, `habit_failed`, `horizon_bonus`, `freeze_purchase`, `goal_lock_repurchase`, `adjustment`, `goal_approved`, `goal_failed` (decision 2) |
| No horizon bonus | A freeze, or coins at three held (decision 3) |
| A freeze protects any failed primary period of any habit | Only today, on a daily habit due today, one per week, never two due days in a row, one per day across habits (decisions 4 and 8) |
| A protected period adds to the streak and earns nothing | It keeps the week and the streak alive, adds no streak day and still deducts its coins (decision 4) |
| Locks are listed (`GET /goals/locks`) but cannot be lifted | `POST /store/goal-locks/{horizon}/repurchase` (decision 6) |
| The Shop of the earlier design (balance, shield card, activity) | The Shop of the redesign, with locks (decision 7) |

## Habit coins

A habit pays once per closed period of its own frequency (the primary
horizon), by the period's result:

| Frequency | Minimum | Partial | Target | Failed |
|---|---|---|---|---|
| Daily | 2 | 4 | 6 | -4 |
| Weekly | 6 | 12 | 18 | -12 |
| Biweekly | 12 | 24 | 36 | -24 |
| Monthly | 24 | 48 | 72 | -48 |
| Quarterly | 72 | 144 | 216 | -144 |

- Daily and weekly come from ADR 0019; the others scale the weekly amounts by
  the period's length (2, 4 and 12 weeks).
- A day is minimum, partial or target by its day state (R2). A longer period
  is target when it is `approved_target`, partial when it is `approved` with
  at least half of the needed occurrences at the target, and minimum
  otherwise (decision 1).
- A failure deducts twice the minimum. The balance never goes below zero: the
  uncovered part of a habit penalty is dropped (only goal penalties lock).
- A quit habit's clean period counts by the same states (at the target when
  at or below its target).
- A re-evaluation settles the difference once, as today: a single
  `adjustment` keyed by habit, period and attempt.
- Periods that touch an archived day are not evaluated and pay nothing (R8).

## Leaving without saving

An open stopwatch run or focus session left without saving, after its first
minute, deducts `FOCUS_LEAVE_COINS` (2) with the reason `focus_left` and the
habit (decision 12, R18).

## Horizon bonus

When a habit's implementation horizon first closes **approved**, the user
gets one streak freeze (`StreakFreeze.source = bonus`, no transaction) while
holding fewer than three; otherwise `STREAK_FREEZE_PRICE` coins
(`horizon_bonus`, keyed by the horizon). Once per horizon: a later edit that
turns the horizon failed takes nothing back. The `habit_horizon_closed`
notice of flow 18 carries `bonus` (`freeze`, `coins` or null).

## Streak freezes

- Price 100 coins, at most three `available` (bought or bonus), as today.
- **Eligible habit:** daily frequency, whatever its weekdays. A habit counted
  by week ("3 times a week" with no set days), biweekly, monthly or quarterly
  has no day of its own to protect.
- **Eligible day:** only today in the user's timezone, until local midnight,
  when the habit is due and not met yet, with:
  - no other frozen day of the habit in the same week (the user's
    `week_start_day`);
  - the previous due day of the habit not frozen;
  - no other habit of the user frozen today.
- Past days, future days and days the habit is not due can never be protected.
- The freeze is spent for good, even when the habit is met later that day.
- **Effect:**
  - the day stays failed and its coins are still deducted (-4);
  - it neither adds to nor breaks the day streak, and it is not counted
    toward milestones (flow 18);
  - the week counts it as met, so the week result and the week streak stay
    alive;
  - the implementation horizon (90% rule) still counts it as failed.
- The request keeps `period_start` (the day). `StreakFreeze.used_on_date`
  replaces `used_for_period_start`.
- Protected periods stored before this flow (test accounts) stay protected.

## Goal lock repurchase

- `GoalLock` rows are written by flow 14 when a failed monthly or quarterly
  parent goal's penalty was not covered.
- `POST /store/goal-locks/{horizon}/repurchase` (`Idempotency-Key`) pays the
  sum of the open locks of that horizon in one `goal_lock_repurchase`
  transaction and sets their `repurchased_at`. All or nothing: a balance
  below the price answers `422 insufficient_coins` and charges nothing; a
  horizon with no open lock answers `404 not_found`.
- Then `POST /goals` and the reschedule of flow 14 accept that horizon again.

## API

Contract first: `api/openapi.yaml` and `api/docs/reference/endpoints.md`.

### Operations

| Operation | Change |
|---|---|
| `GET /wallet` | `coins_per_minimum` and `coins_per_target` give way to `habit_coins` (by frequency: `minimum`, `partial`, `target`, `failed`) and `horizon_bonus_coins`; `goal_coins` by goal horizon (decision 9); `focus_leave_coins`, what leaving costs (decision 12) |
| `GET /wallet/transactions` | New reasons (decision 2); `horizon` (implementation horizon id) on `horizon_bonus`; numbered pages with `count` and the filter `kind` (`habits`, `goals`, `purchases`, `bonuses`) (decision 9); `focus_left` is in `habits` (decision 12) |
| `GET /store/streak-freezes/today` | New (decision 8): today, when it closes, and every active habit with `can_protect` and the `reason` when it cannot |
| `GET /store/streak-freezes/events` | New (decision 10): numbered pages of what happened to the freezes, `purchase`, `bonus` or `used`, with the habit and the day of a used one |
| `POST /store/streak-freezes/purchase` | Unchanged (reason `freeze_purchase`) |
| `POST /habits/{id}/streak-freeze` | Rules of decisions 4 and 8; answers the freeze and the current streak |
| `POST /store/goal-locks/{horizon}/repurchase` | New (decision 6); answers the wallet |
| `GET /goals/locks` | Unchanged |
| `GET /meta/enums` | `gamification` carries `habit_coins` and `horizon_bonus_coins` instead of the two old amounts |
| `GET /sync/pull` | Period results keep `protected_by_freeze` |

### Validation and errors

| Code | When |
|---|---|
| `freeze_habit_not_eligible` (422) | The habit is not daily |
| `freeze_not_today` (422) | `period_start` is not today in the user's timezone |
| `freeze_day_not_due` (422) | The habit is not due today |
| `freeze_week_used` (422) | The habit already has a frozen day that week |
| `freeze_consecutive_day` (422) | The previous due day of that habit is frozen |
| `freeze_day_taken` (422) | Another habit already has a frozen day on that date |
| `insufficient_coins` (422) | Also on repurchase |

Existing codes stay: `freeze_not_available`, `period_not_failed` (today is
already met), `period_already_protected` and `freeze_limit_reached`.

### Settings

`COINS_PER_MINIMUM` and `COINS_PER_TARGET` give way to `COINS_MINIMUM` (2),
`COINS_PARTIAL` (4) and `COINS_TARGET` (6), the daily amounts; the
frequency multipliers (1, 3, 6, 12, 36) are a constant of the settings. The
failure is twice the minimum. `STREAK_FREEZE_PRICE` and
`STREAK_FREEZE_MAX_AVAILABLE` stay; the window setting is gone (decision 8).
`FOCUS_LEAVE_COINS` (2) is new (decision 12).

### Tests

- Coins by frequency and result, the partial rule above the day, the
  failure deduction capped at the balance, a re-evaluation settling once.
- The migration of the old reasons keeps every balance.
- The horizon bonus: a freeze below three, coins at three, once per horizon.
- Freezes: eligible habit, the week, consecutive days, one per day across
  habits, only today, only when due; the frozen day keeps the week approved, the day
  streak unchanged and still deducts.
- The history of freezes: one event when obtained and one when used, newest
  first, paged, never those of another user.
- Repurchase: pays the sum, lifts every lock of the horizon, allows a new
  goal, refuses without coins, replays with the same key.

## Web

- **Shop** (`/shop`): two cards, the balance with the coins missing for the
  next freeze or that no more can be held, and the freezes held of the most
  allowed, over three tabs kept in the address
  (`?tab=earn`, `?tab=history`).
  - **Shop:** the freeze card (held of three, price, Buy); the locked goals,
    when there are any, with their price and "Unlock", and a notice with a retry
    when they cannot be read; the habits of today, five a page, with a search
    over all of them that ignores case and accents, those that can be protected
    first and the others with their reason in the row; how a freeze works,
    beside the list from 1024 px and folded after it below. Buying, protecting
    and unlocking ask first; buying and unlocking show the balance before and
    after.
  - **How to earn:** one part at a time. Habits: what each result moves, for one
    frequency. Goals: what a goal and its sub-goals move when they close
    (`goal_coins`), for one length, and what a failure locks. Rules: those of
    the balance, and what leaving without saving takes (`focus_leave_coins`).
  - **History:** the filter button by kind, ten rows a page and, for each movement,
    a dialog with what happened, why, the start of the period, when it was
    recorded, the balance before and after, and the link to the habit or goal.
    The filter "Shields" lists the freezes bought, earned and used, with no
    coins, and its dialog links to the protected habit.
- **Habit detail:** offers no freeze; a closed day can no longer be protected.
- Offline: the Shop reads the last wallet and the last pages read from the persisted
  query cache; buying, protecting and repurchasing need the network and say
  so.
- The app says "locked goals and objectives" and "unlock", and calls the
  quarterly goal a main objective (decision 11); the API keeps `goal-locks`,
  `repurchase` and `quarterly`.
- Components from `@mikairo/ui`, proposed after this flow is approved:
  coin table (frequency by result), freeze card with the protectable days,
  locked horizon row with its price, activity row by reason.

## How it is built (19-12-2026)

- `COINS_MINIMUM`, `COINS_PARTIAL` and `COINS_TARGET` hold the daily
  amounts; `COIN_FREQUENCY_MULTIPLIER` (1, 3, 6, 12, 36) is a constant of
  the settings and `gamification.services.coins.habit_coins()` builds the
  table served by `GET /wallet` and `GET /meta/enums`.
- `settle_period` runs on `period_evaluated` for primary results.
  `PeriodResult.coins` keeps the amount last settled: an unchanged result
  moves nothing, and a penalty capped by an empty balance is not chased
  later. The first movement of a period has the level's reason (key
  `habit:<habit>:<period>`); later changes write one `adjustment`. Keys of
  the old `earn:` and `adjust:` movements count towards the net, so an old
  period re-evaluated settles once (decision 2).
- Migration `gamification` 0004 renames the old reasons in place, adds
  `CoinTransaction.horizon`, `StreakFreeze.source` and renames
  `used_for_period_start` to `used_on_date`; `habits` 0009 adds
  `HabitHorizon.bonus` and `tracking` 0006 adds `PeriodResult.coins`.
- The horizon bonus is a receiver of the new synchronous `horizon_closing`
  signal, sent inside the evaluation the first time a horizon closes, so the
  `habit_horizon_closed` notice (on commit) already carries `bonus`.
- A frozen day counts as met for the week and month outcomes
  (`slot_outcome(frozen=...)`), never at the target; it neither adds to nor
  breaks the day streak and day milestones skip it. Horizons ignore it, and
  its coins stay `habit_failed`.
- `takes_freezes(version)` is true for the daily frequency.
  `gamification.services.freezes` holds every rule: `freeze_day` lists the
  habits of today with their reason, and `apply_freeze` checks the same
  `refusal` under a lock. An open day has no period result, so the protection
  lives in `StreakFreeze.used_on_date` until the evaluation closes the day and
  sets `protected_by_freeze` when it was not met (30-12-2026).
- `POST /store/goal-locks/{horizon}/repurchase` is idempotent
  (`repurchaseGoalLock`), throttled with the purchase scope, locks the open
  `GoalLock` rows and answers the wallet.
- The web Shop of 23-12-2026 (replaced by the tabs of decision 9) showed the coin table of every
  frequency, the freeze card with the protectable days, the locked horizons
  with Repurchase and the cursor activity naming every reason, and mapped the
  four freeze errors; the offer it had in the habit detail is gone.

## Owner decisions (approved on 19-12-2026)

1. **Coins by frequency and result:** the table above. Daily and weekly as
   ADR 0019; biweekly, monthly and quarterly scale the weekly amounts by
   the period's weeks (2, 4 and 12). Above the day, partial means approved
   with at least half of the needed occurrences at the target. A failure
   deducts twice the minimum, never below zero.
2. **Existing coins:** the old reasons are renamed (`minimum_met` to
   `habit_minimum`, `target_met` to `habit_target`, `streak_freeze_purchase`
   to `freeze_purchase`) and every balance is kept; a later re-evaluation of
   an old period settles it to the new amounts with one adjustment.
3. **Horizon bonus:** one freeze while holding fewer than three, otherwise
   coins equal to the freeze price (100); once per horizon, never taken back.
   The horizon notice says which bonus it gave.
4. **Freezes as ADR 0019** (the eligible habit and day are replaced by
   decision 8)**:** daily habits with every weekday due; a closed,
   failed day within 48 hours; one per habit and week, never two
   consecutive days of a habit, one per date across habits. The frozen day
   keeps the week and the streak alive, adds no streak or milestone day,
   still deducts its coins and still counts as failed for the horizon.
5. **Four error codes** for the freeze rules (`freeze_habit_not_eligible`,
   `freeze_week_used`, `freeze_consecutive_day`, `freeze_day_taken`), so
   the app can say exactly why a day cannot be protected.
6. **Repurchase by horizon:** one payment of the sum of the open locks of a
   horizon lifts them all; no partial payments.
7. **The Shop screen** of the redesign at `/shop`, with locks and the coin
   table; readable offline from the cache, every purchase online only.
8. **Only today, only when due** (30-12-2026): a freeze protects the current
   day of a habit due that day, never tomorrow nor a past day. The 48 hour
   window is gone, and a daily habit with set weekdays can be protected on
   them. A habit that does not apply today shows disabled with the reason in
   a tooltip.
9. **Three tabs** (30-12-2026): Shop, How to earn and History under the
   balance. The history has numbered pages of ten, a filter by kind and a
   detail of each movement, in place of the endless list.
10. **Review of the Shop** (01-01-2027): the balance says how far the next
    freeze is; locked goals go first and say when they cannot be read; buying
    and unlocking ask first, with the balance before and after; only the
    habits that can be protected stay in sight; a goal shows what it pays and
    what it deducts; the latest protected days move to the History as a filter
    of the freezes bought, earned and used; "locked goals" and "unlock"
    replace "locked horizons" and "repurchase" in the app.
11. **The quarterly goal is the main objective** (01-01-2027): the Shop says
    "Objetivo principal del trimestre" where it pays and "Objetivos principales
    bloqueados" when it is locked, under "Metas y objetivos bloqueados". Each
    horizon has its own full texts. The filter "Goals" of the History covers
    both, and a closed one reads "Cierre aprobado" or "Cierre no cumplido".
    Only words change, never coins, rules or the API.
12. **Leaving without saving costs 2 coins** (01-01-2027): an open stopwatch run
    or focus session left after its first minute (flows 09 and 16). One
    `focus_left` movement per run or session, never below zero, in the
    "Habits" filter of the History and with its habit.
13. **One thing at a time in the Shop** (01-01-2027): the page still scrolled
    too much. The balance and the freezes held are two cards side by side, also
    on a phone. The habits of today are one list of five a page with a search,
    in place of the protectable ones in the freeze card and the rest folded
    (decision 10), and the purchase goes before the locks. How to earn is split
    in Habits, Goals and Rules, each amount in its own card for one frequency
    (daily first) or one length (monthly first), in place of the coin table.
    The filter of the History is the button of every history. Only components of
    `@mikairo/ui`, and no change of the API.
