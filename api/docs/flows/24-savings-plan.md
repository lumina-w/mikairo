# Flow 24. Savings plan

Status: approved by the owner on 28-12-2026 (decisions 1 to 14 and the
component). The API, the `SavingsPlanCard` component and the screens are
built and were walked against the real API.

An objective measured in money says how much and by when. A savings plan says
how much to put aside each week, fortnight or month to get there, records what
was put aside and works out the rest again. The app only records amounts: it
never moves money and never advises where to keep it. Rules: R36 of
`api/docs/product/business-rules.md`, item 20 of
`api/docs/product/mvp-scope.md` and ADR 0021 section 5.

## Contents

<!-- toc -->
- [Journey](#journey)
- [How the contribution is computed](#how-the-contribution-is-computed)
- [What exists and what changes](#what-exists-and-what-changes)
- [API](#api)
  - [Validation and errors](#validation-and-errors)
  - [Tests](#tests)
- [Web](#web)
- [Owner decisions](#owner-decisions)
- [How it is built (28-12-2026)](#how-it-is-built-28-12-2026)
<!-- tocstop -->

## Journey

1. **Create.** On the detail of an objective measured in money, "Create a
   savings plan" (in "More actions" when it is not something to buy): a name (1
   to 40 characters, such as "Down payment"), the
   total, what is already saved, the deadline, how often and on which day.
   The form starts with the target, the current value and the deadline of the
   objective.
2. **See the plan before saving.** The form shows the contribution ("$200,000
   a month, 12 contributions") and what each open checkpoint would expect with
   it. The user accepts those amounts or keeps the ones the checkpoints have.
3. **Its day.** On the day of the contribution Today shows it with its amount,
   under the tasks, until the period has it or ends.
4. **Contribute.** The amount comes filled in and can be any other. A day up to
   today and a note are optional. It works offline.
5. **Take money out.** A withdrawal is recorded the same way and lowers what is
   saved, never below zero.
6. **Ahead or behind.** After each movement and when a period ends, the next
   contributions are worked out again with what is missing and the periods
   left. The plan says it plainly: "You are $300,000 ahead".
7. **Projection.** With two periods closed, the plan says when it would be
   complete at the current pace.
8. **Several funds.** An objective may have more than one plan. Its value is
   the sum of what they have.
9. **Complete.** At the total the plan says so and asks for nothing more. When
   what is saved reaches the target of the objective, the objective is achieved
   (flow 27, decision 3).
10. **Change or delete.** The name, the total, the deadline, the frequency and
    the day can change at any time. Deleting a plan deletes its movements, after
    a confirmation.

## How the contribution is computed

`contribution = (total - saved at the start of the period) / periods left`,
the current one included, rounded up (decision 4). The last one is only what
is missing.

Example: a guitar of $2,400,000 with nothing saved, monthly, from January to
December:

| Moment | Saved | Months left | Contribution |
|---|---|---|---|
| January | $0 | 12 | $200,000 |
| February, after contributing nothing in January | $0 | 11 | $219,000 |
| February, after contributing $500,000 in January | $500,000 | 11 | $173,000 |

During a period its contribution does not move: what is recorded counts
towards it, and the difference changes the next ones.

## What exists and what changes

| Today | After this flow |
|---|---|
| The value of a money objective is typed or comes from a habit | It can also come from its savings plans |
| The user works out how much each checkpoint should have | The plan proposes it |
| A goal that comes from the checkpoint repeats the amounts by hand | It can read what was saved |
| Today shows habits and tasks | It also shows the contributions of the day |

New tables in the `plans` app:

- **`SavingsPlan`:** user, objective, name, total, starting amount, deadline,
  frequency (`weekly`, `biweekly`, `monthly`), day, first day. The currency is
  the one of the objective.
- **`SavingsMovement`:** user, plan, amount (positive or negative),
  `local_date`, note.

The contribution of each period is computed, never stored.

## API

Contract first: `api/openapi.yaml` and `api/docs/reference/endpoints.md`.

| Operation | Purpose |
|---|---|
| `GET`, `POST /objectives/{id}/savings-plans` | The plans with their amounts, or create one; `fill_checkpoints` accepts the proposed amounts |
| `POST /objectives/{id}/savings-plans/preview` | The contribution and what each checkpoint would expect, without saving |
| `POST /objectives/{id}/savings-plans/checkpoints` | Open checkpoints take the proposed amounts |
| `PATCH`, `DELETE /savings-plans/{id}` | Edit or delete with its movements |
| `GET`, `POST /savings-plans/{id}/movements` | List or record a contribution or a withdrawal |
| `PATCH`, `DELETE /savings-movements/{id}` | Correct or remove one |
| `GET /today` | Gains `contributions` |

Each plan answers `saved`, `missing`, `contribution`, `contributed` in the
period, `periods_left`, `balance` (ahead or behind) and `projected_on`. Plans
and movements join the sync pull; `savings_movement` joins the push.

### Validation and errors

| Case | Answer |
|---|---|
| Another user's objective, plan or movement | `404 not_found` |
| An objective that is not measured in money, or that goes down | `422 savings_not_available` |
| An objective whose value comes from a habit | `422 objective_computed` |
| A total not above the starting amount, or a deadline outside the objective | `400 validation_error` on the field |
| A sixth plan | `422 savings_limit_reached` with `limit` |
| A movement of zero, in the future or before the plan | `400 validation_error` on the field |
| A withdrawal that leaves less than zero | `422 savings_balance_negative` |
| Recording a value by hand on an objective with a plan | `422 objective_computed`, as with a habit |
| Any change when the objective is not active, except a movement from the offline queue on an achieved one | `422 objective_not_active` |

### Tests

- Contribution: from zero, from a starting amount, ahead, behind, the last
  period, a plan that starts in the middle of a period, and both currencies.
- Periods in the user's timezone and week start; a month without the chosen
  day.
- Two devices offline add one contribution each: both stay.
- The value and the progress of the objective, with one and several plans, and
  after deleting them.
- Checkpoints: only open ones are filled, and never by themselves later.
- No coins, streaks, habits or reports change.
- Limits, export, deletion of the account and `404` for another user.

## Web

- **Objective detail:** the plans replace the list of values: saved of the
  total, this period's contribution, ahead or behind and the projected date.
- **Plan page:** "Edit" in the title line and "Delete plan" in "More actions".
  Then two columns on a computer: what is saved, with the contribution and the
  buttons to contribute and take out, and the facts of the plan. Below, its
  movements in one list, newest first, ten a page, with a filter once there are
  withdrawals, also offline (owner, 31-12-2026: every history looks the same).
- **Today:** the section "Savings", by area and objective, with the amount,
  "Contribute" and how many plans are up to date. With 2 plans or more, "Filter
  and organize" (flow 08, "Sections") offers:
  - filters: area and status (to contribute, up to date);
  - group by: area and objective (the default), objective, status, none;
  - sort by: contribution date (the default), name, progress (highest first).
- **States:** no plan, not started, on time, ahead, behind, complete, past its
  deadline, offline (only recording) and closed (read only), also once the year
  of the objective ended.
- **Words:** neutral. Being behind changes the next contribution and nothing
  else.
- **Components:** the forms, the progress bar and the rows exist. One new
  `@mikairo/ui` component: a **savings plan card** with the
  name, saved of the total, the contribution of the period and its state.

## Owner decisions

Approved on 28-12-2026, with the component:

1. **Where it lives.** In an objective of the vision measured in money whose
   value goes up. Not in goals or checkpoints: they read it.
2. **The plan gives the value.** With a plan, the objective's value is the sum
   of its plans and no value is typed. The values recorded before stay in the
   history and the last one is offered as the starting amount.
3. **A plan or a habit, not both.** An objective whose value comes from a
   saving habit has to let it go first. A habit may still exist apart, without
   adding money.
4. **Rounding up** to $1,000 in COP and to $1 in USD, so the amounts are easy
   to transfer. This changes R36, which rounds to one peso.
5. **Frequency:** weekly, every two weeks or monthly, with a day. A month
   without that day uses its last one.
6. **A missed contribution does not pile up.** When its period ends it leaves
   Today and is shared among the ones left.
7. **Checkpoints are filled once,** when the plan is created and the user
   accepts. Later changes do not move them by themselves, because a checkpoint
   that lowers itself measures nothing; "Update checkpoints" does it.
8. **Withdrawals are allowed,** since an emergency fund is there to be used.
9. **Goals can read it.** A goal that comes from a checkpoint of that objective
   gains the metric "Saved", so nothing is typed twice.
10. **Projection** from the average of the closed periods, only after two of
    them. With nothing saved it says no date.
11. **A complete plan is not an achieved objective.** What counts is the target
    of the objective: the contribution that reaches it achieves it (owner,
    01-01-2027; before, the app never did).
12. **Offline:** recording movements. Creating and editing plans is online.
13. **Up to 5 plans** per objective, all in its currency. No interest, no
    conversion and no connection with banks.
14. **No coins, streaks, reports or notifications** in the MVP.

## How it is built (28-12-2026)

- `plans/savings.py` holds the arithmetic, with no database access;
  `plans/services/savings.py` the plans, their movements and what reads them;
  `plans/selectors/savings.py` the contributions of Today.
- "Every two weeks" counts pairs of weeks from the one the plan starts in. It
  is not the 15th and the last day of the month.
- A withdrawal does not undo the contribution of its period: that one stays
  as made and the next ones ask for more.
- Behind is only said once a period has closed below the even pace.
- Deleting a plan erases its movements. Without plans the objective goes back
  to its last recorded value.
- The metric "Saved" (`savings_total`) counts what was put aside in the days
  of the goal, withdrawals taken off, so a quarter starts at zero. A sub-goal
  may use it too.
- A plan of next year's vision starts on 1 January and is `not_started` until
  then.
- Web: `features/savings/`. `savings-math.ts` repeats the arithmetic of
  `plans/savings.py` with the same test cases, so a contribution shows at once
  and a plan can be read offline.
- A movement goes through the outbox, with or without a connection. One that
  never reached the server can be deleted offline. One the server refuses
  leaves the device and goes to the sync report.
- A movement is corrected by deleting it and recording it again; the API also
  takes `PATCH`.
- The form writes whole amounts, without cents.
- The goal of a checkpoint starts with the metric "Saved" when its objective
  has plans, for what the period still needs.
