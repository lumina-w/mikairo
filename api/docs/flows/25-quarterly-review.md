# Flow 25. Quarterly review

Status: approved by the owner on 28-12-2026. Built: the API and the
screens. It is built after [flow 26](26-vision-module.md).

When a quarter closes, the app offers to look at each objective of the vision
and decide: keep it, adjust it or drop it, and what to do with what a checkpoint
did not reach. It is optional, never blocks anything and changes no coins.
Rules: R38 of `api/docs/product/business-rules.md`, item 21 of
`api/docs/product/mvp-scope.md` and ADR 0021 section 7.

## Contents

<!-- toc -->
- [Journey](#journey)
- [What is missing and where it goes](#what-is-missing-and-where-it-goes)
- [What exists and what changes](#what-exists-and-what-changes)
- [API](#api)
  - [Tests](#tests)
- [Web](#web)
- [Owner decisions](#owner-decisions)
- [How it is built (28-12-2026)](#how-it-is-built-28-12-2026)
<!-- tocstop -->

## Journey

1. **It opens.** The day after a quarter ends, once its checkpoints have
   closed, there is one notice and a banner in Vision: "Review your first
   quarter".
2. **The summary.** How many checkpoints were reached and how many were not,
   and how the year goes against its expected pace.
3. **One objective at a time.** Its image, its checkpoint with what it expected
   and what it got, its pending tasks and, with savings, whether it is ahead or
   behind. The ones that did not reach their checkpoint come first.
4. **Decide.**
   - **Keep:** nothing changes.
   - **Adjust:** choose what to do with what is missing, or edit the objective
     (its target, its deadline or its checkpoints).
   - **Drop:** as in its detail, with an optional note.
5. **Pending tasks.** If the closed checkpoint has some, they can go to a later
   checkpoint of the same objective.
6. **Leave and come back.** Each decision is saved when it is made. Closing the
   review keeps the rest for later.
7. **Months.** The review counts the quarter and the half-year. A month closes by
   itself; its pending tasks are among those of its quarter, and "Spread it" also
   fills the later months.
8. **End.** A summary of what was decided. The review can be read again from
   the closed checkpoint of each objective.

## What is missing and where it goes

The value a checkpoint expects adds up from the start of the year. If the
first quarter expected $600,000 and got $400,000, and the second expects
$1,200,000, that amount already contains the $200,000 that are missing. Adding
them again would count them twice. So for an objective with a measure the
choices are:

| Choice | What it does | In the example, with $2,400,000 by the fourth quarter |
|---|---|---|
| **Catch up in the next one** | Later checkpoints stay as they are | $1,200,000 in the second: $800,000 to go in that quarter |
| **Spread it** | Later checkpoints, months included, are split evenly from today's value to the target | $1,067,000, $1,733,000 and $2,400,000: $667,000 each |
| **Change the objective** | Opens its form: another target or deadline | As the user writes it |

With savings plans, "Spread it" uses the amounts of the plans. An experience or
achievement has no amount: its text can be copied to a later checkpoint, which
is created when that period has none.

## What exists and what changes

| Today | After this flow |
|---|---|
| A checkpoint closes as reached or missed and nothing else happens | The app offers to decide what follows |
| Editing, dropping and moving tasks are in each objective | The review uses the same operations, one objective after another |
| Nothing says what was decided | The decision of each quarter is kept |

New table in `vision`: **`ObjectiveReview`**, with the user, the objective, the
first day of the quarter, the decision (`keep`, `adjust`, `drop`), what was
done with the missing part and an optional note. One per objective and quarter.

## API

| Operation | Purpose |
|---|---|
| `GET /visions/{year}/reviews/{quarter}` | The summary and each objective with its result, its pending tasks, the amounts each choice would leave and the decision, if any |
| `PUT /objectives/{id}/reviews/{quarter}` | Save the decision `{decision, missing, note}` and apply it |

`missing` is `catch_up`, `spread` or `copy_text` with its target checkpoint.
Editing the objective and moving tasks use the operations of flows 21 and 22.
Reviews join the export, the deletion and the sync pull.

| Case | Answer |
|---|---|
| A quarter that has not closed | `422 review_not_open` with `opens_on` |
| A quarter whose review time is over | `409 review_closed` |
| A choice that does not fit the objective, such as `spread` on an achievement | `400 validation_error` on `missing` |
| `spread` without a later open checkpoint | `400 validation_error` on `missing` |
| An objective that is not active and has no decision yet | `422 objective_not_active` |
| `achieve` for an objective that is not met | `422 objective_not_met` (flow 27, decision 3) |

A new notice, `review_open`, once per quarter.

### Tests

- It opens the day after the quarter in the user's timezone, and never before
  its checkpoints have closed.
- `spread` going up, going down, with savings plans, after the deadline and
  with half-year and month checkpoints.
- Past checkpoints keep their value and result whatever is decided.
- Deciding again replaces the decision; no coins, streaks or goals change.
- One notice per quarter, and none for someone without a vision.
- Another user's objective answers `404`.

## Web

- **Route:** `/vision/review/:year/:quarter`, from the notice, the banner and
  the closed checkpoints. It is a dialog, not a page: the address opens it over
  the vision of its year, and a link inside the app over the current screen.
- **Views:** the summary with three figures and the objectives, one objective
  at a time, how to adjust it, and its pending tasks. All of them are in the same
  dialog, which never opens another one over itself except to ask before
  unsaved changes are lost.
- **States:** nothing to review, in progress ("3 of 8"), done, read only, and
  offline (reading only).
- **Words:** neutral. A missed checkpoint is a fact to decide on, not a fault.
- **Components:** the dialog, the step progress, the figure cards, the radio
  cards and the objective card exist. No new component.

## Owner decisions

Approved on 28-12-2026:

1. **What is missing is not added twice:** catch up, spread or change the
   objective, as in the table above. This makes R38 precise.
2. **When:** from the day after the quarter ends until the end of the next one.
   Afterwards it can only be read.
3. **Which objectives:** the active ones that existed before the quarter ended,
   with or without a checkpoint in it.
4. **Optional and in parts.** Each decision is saved on its own.
5. **A decision can change** while the review is open. What it already did to
   later checkpoints is not undone: the new choice is applied on top.
6. **"Spread it" only changes open checkpoints** that have not started or are
   in progress, never closed ones.
7. **Pending tasks** are offered to a later checkpoint without a date, as in
   flow 22. The routine offers its copy where flow 23 already does.
8. **Dropping** does not close its active goal, as today.
9. **The fourth quarter** offers achieve, drop or leave as it is, since there is
   no later checkpoint. Carrying an objective to the next year is in
   [flow 28](28-vision-year-overview.md) (30-12-2026).
10. **One notice** the first day and the banner while it is open. No more
    reminders.
11. **Online.** Offline it can be read.
12. **No coins, streaks or effect on reports.**

## How it is built (28-12-2026)

- `vision/services/reviews.py`. Opening a review closes the checkpoints of the
  quarter if the hourly job has not done it yet.
- `achieve` is a fourth decision, not only of the last quarter.
- "Spread it" counts quarters, up to the one of the deadline, and rounds money
  to 1,000 COP or 1 USD.
- "Catch up" and "Spread it" need a later checkpoint; copying the text of an
  achievement to a quarter that has one adds it to what that one says.
- The notice only goes out in the first week of the review.
- `/vision-reviews/current` says which review is open, because the one of the
  fourth quarter belongs to the vision of the year before.
- The window is `web/src/features/vision/review-dialog.tsx`, with
  `review-summary.tsx`, `review-step.tsx` and `review-draft.ts`. It opens through
  `FormDialogHost`, as the forms do (31-12-2026; it was a page before). The
  objective on screen (`?objective=`) is in the state of the history entry: a
  reload keeps it and Back closes the review.
- Closing it, or going to another objective, with an unsaved choice or note asks
  first.
- "Achieve" shows in the fourth quarter and once the objective reached 100%.
  The fourth quarter offers no "adjust".
- "Change the objective" saves the decision and opens the form in place of the
  review, which comes back at that objective when the form closes.
- Without a connection the review is read from `objective_reviews`, without the
  amounts of each choice.
