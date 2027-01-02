# Flow 27. The vision as a board and a compass

Status: approved by the owner on 28-12-2026 and built the same day.

Vision is a compass: a place to write down what the user wants, see it and
move it as it advances, in the look of a vision board. The daily
records stay in Today, Goals, Habits and Sessions, and their progress reaches
the vision by itself. Flows 21 to 26 built the data and its connections; this
flow changes how the vision looks, how an objective is defined and where its
values are recorded.

## Contents

<!-- toc -->
- [Journey](#journey)
- [What exists and what changes](#what-exists-and-what-changes)
- [Where each thing is recorded](#where-each-thing-is-recorded)
- [API](#api)
  - [Tests](#tests)
- [Web](#web)
- [Owner decisions](#owner-decisions)
- [How it is built](#how-it-is-built)
<!-- tocstop -->

## Journey

1. **Open.** The cover with the title and the description of the year on top, then
   the board: three columns, To start, In progress and Achieved, with a card for
   each objective. The card shows its image, area, title, key figure, progress, next
   checkpoint with its last day (or that it has none) and deadline. Every
   card has the same size, and a high priority is a label over its image. "How to read the board", closed at first, explains the
   columns, the pace and "to decide". A column shows its first five cards;
   "Show more" opens the rest in place, and it opens by itself when a card the
   user moves lands among them.
2. **Move.** The user drags a card to another column or to another place in its
   column. Each card also has a "Move to" menu, which is the way on a phone and
   with a keyboard. Achieved takes only an objective that is met; any other goes
   back to its place and a toast says what is missing. An achievement asks to
   confirm. A measured one moves there by itself when a record reaches its
   target (decision 3).
3. **Define.** The form of an objective has five steps, named after SMART (a
   step that does not fit the screen goes in parts, never in tabs):

   | Step | Question | Fields |
   |---|---|---|
   | Specific | What exactly do you want? | Title and area; type, with the model of something bought (beside the area when it is edited); its cover image |
   | Measurable | How do you measure it? | Unit, target, how it is verified |
   | Achievable | Where do you start? | Starting value, minimum and what you count on (new) |
   | Relevant | Why does it matter? | Why, priority (next to the deadline when it is edited) |
   | Time-bound | When do you want it? | Deadline, with the days left and the pace it takes, such as "about 200,000 each month", and the half-years; then the quarters, already split |

4. **Ground it.** From an open quarter or month of the objective: a habit, a goal, tasks,
   a routine or savings. They are created there and live in their own module.
5. **Follow.** The page of the objective is read only below its definition:
   - progress against the expected pace;
   - each habit with its days done of the ones due, each goal with its
     progress, the tasks done and the savings with their state;
   - the checkpoints, reached and next;
   - the last thing recorded. A habit or a goal opens its summary over the page;
     every other line leads to where it is changed.
6. **Review.** The quarterly review (flow 25) and Plan (flow 26) stay.

## What exists and what changes

| Today | After this flow |
|---|---|
| The board is a grid ordered by priority, active ones only | Three columns that the user orders; dropped ones wait under a filter |
| The statuses are active, achieved and dropped | A new one, `planned` (To start) |
| `Objective.sort_order` exists in the database, but no screen or operation changes it | It is the order inside a column |
| The form has six steps: area and type, objective, reason, measure, checkpoints and images | The same fields in five SMART steps, plus one optional text |
| Values by hand and contributions are recorded in the objective | In Today |
| The objective lists its habits by name | It also says how each one goes |

## Where each thing is recorded

| What | Where it is recorded | In the vision |
|---|---|---|
| Habits, sessions, routine items | Today, Sessions | Days done, read only |
| Goals and their metrics | Goals | Progress, read only |
| Tasks with a date | Today | Done of the total |
| Tasks without a date | Today, last in the group of its objective or goal, marked "No date", only those of open checkpoints | Done of the total |
| Savings | Today, in a section with every plan that runs, not only the one due | Balance and state |
| A value by hand, such as a weight | Today, in the section "Your objectives' measurements" | The last value and its date |

"Your objectives' measurements" lists the active objectives whose value nobody
counts, by area. It always shows, and its title says how many have a value this
week (owner, 30-12-2026). The pages of tasks, routine and savings keep their lists to plan and to
correct a mistake.

## API

| Operation | Change |
|---|---|
| `POST /visions/{year}/objectives` | Starts as `planned`; takes `resources` (what you count on, up to 500, optional) |
| `POST /objectives/{id}/move` | New: `{status, before}` with `planned`, `active` or `achieved`, and the card it goes before. Dropping keeps its own operation |
| `GET /objectives/{id}/progress` | New: habits with days done and due, goals, tasks, savings and the last record |
| `GET /today` | Adds `measures`, the undated tasks and every running savings plan |
| `POST /objectives/{id}/readings` | Also through the sync outbox, so it works offline |

Rules that change:

- `planned` counts for the limit of five per area (R32), has progress but is
  never late, and enters the review as an active one does.
- Creating a habit, a goal or a savings plan from a planned objective moves it
  to In progress.
- Existing objectives stay active. Nothing is lost.

| Case | Answer |
|---|---|
| `before` is not in that column | `400 validation_error` on `before` |
| Another user's objective | `404 not_found` |
| An achieved objective goes back while its area is full | `422 objective_limit_reached` |
| To `achieved` without being met, here, in `/achieve` or in the review | `422 objective_not_met`, whose `detail` says how far it is |

`met` of an objective says it before asking: true or false for a measure
(against its target) or for an achievement with tasks, and null for an
achievement without tasks, which only the user can tell.

### Tests

- Moving inside a column and between columns keeps every other card in order.
- Achieved sets its date, and leaving it takes the date away.
- Only a met objective is achieved, upwards and downwards; the minimum is not
  enough. A value, a contribution, a habit and the offline queue achieve it on
  the day of the record; editing the target, a taken back one and an
  achievement do not move by themselves.
- The days of a habit match the ones of its own page.
- A measure recorded offline arrives once; the section counts the ones with a
  value since the first day of the user's week.
- No coins, streaks or reports change when a card moves.

## Web

- **Sketch:** <https://claude.ai/artifact/SasCdWgLjqSPNKq2UatiVG> (private to
  the owner). Its pictures are examples; the cards show the user's own images.
- **Phone:** one column at a time, with the three as tabs and "Move to".
- **Dragging:** pointer, touch and keyboard, with the change announced. It is
  saved at once and goes back if the API refuses it.
- **Offline:** the board is read only, as today; Today records.
- **Components** of `@mikairo/ui`: one new, the **vision board** (columns, drag
  and "Move to"). The objective card and the vision cover change their look: a
  bigger image, the area over it and the phrase as the title.

## Owner decisions

Approved on 28-12-2026:

1. **Columns by status:** To start, In progress, Achieved. The quarter stays in
   Plan.
2. **Dropped has no column.** It is in the menu of the card and in the filters.
3. **Achieved only when it is met** (owner, 01-01-2027; before, a percentage
   never moved a card). To start and In progress are free by hand. Achieved
   refuses what is not met. A measured objective moves there by itself when a new
   record reaches its target, dated on the day of that record and last in the
   column. An achievement never moves by itself: with tasks it needs them all
   done, and the user confirms. Once achieved it stays, even if its value
   changes, and the user can take it back: it waits for the next record.
4. **One exception:** creating its first habit, goal or savings plan moves it
   to In progress.
5. **Order:** the one the user gives. A new card goes last in To start.
6. **To start counts** for the five objectives per area, so the board stays a
   compass and not a list of wishes.
7. **SMART form** with the five names. The checkpoints go in Time-bound,
   because they need the deadline.
8. **"What you count on"** is new and optional. It is the only new text.
9. **Values by hand go to Today,** in "Your objectives' measurements",
   and leave the objective.
10. **Savings and undated tasks** can also be recorded from Today.
11. **Checkpoints of an achievement** are still marked in the vision: it is a
    decision, not a record.
12. **Habits and goals** are still created only when their quarter opens (R33).

## How it is built

- **Board:** `VisionBoard` of `@mikairo/ui`, filled by
  `web/src/features/vision/vision-columns.tsx`. Dragging uses the drag and drop
  of the browser; the menu of each card does the same with a keyboard and on a
  phone, and a live region says where the card landed.
- **A move** is shown at once by `useMoveCard` with `board-order.ts`, goes out
  one at a time and is read again from the API when the last one ends, so a
  refused card goes back.
- **Filters:** the board starts with its three columns and Plan with what is
  still going (To start and In progress), with no status chosen. Each view keeps
  its own status filter. They look as in Today and Calendar (owner, 31-12-2026):
  a button with an icon, a dropdown per filter and a chip for each value that is
  on, which takes it off. The board has no status filter, its columns are the
  status: "How it is going" has the pace, what needs a decision and the dropped
  ones, several at once (flow 28).
- **Form:** `paceOf` in `objective-draft.ts` works out the pace by month, or by
  week with less than 60 days left. From 1,000 on it is rounded to two figures,
  because it is said as "about". It is in a card next to the deadline and
  changes with it; an objective that already has a value counts from that value.
- **Layout of the form** (owner, 31-12-2026): the dialog is 640 px wide. Short
  fields go in pairs; a long text, or a field with no pair, takes the whole row.
  Every field says if it is required (asterisk) or "(optional)" next to its name,
  with `optionalLabel` of `@mikairo/ui`. The dialog of the cover does the same.
- **Currency** (owner, 29-12-2026): a price is in COP or USD, and any other
  measure in money chooses "Money (COP)" or "Money (USD)" in the list of units,
  as the metrics of a goal do. Amounts are typed in whole units and dollars are
  stored in cents (`unitScale` in `goal-metric-format.ts`).
- **Images:** the form that creates an objective takes one, its cover, and asks
  for its title and description once it is chosen. The other two are added in its
  page (owner, 01-01-2027).
- **Same size for every card** (owner, 31-12-2026): the image is 16:9, the title
  and the next checkpoint keep two lines and the figure one, also when empty.
  Priority no longer changes the size; a high one says so over the image, and
  the priority still orders the Quarter view. The other images of the Vision are
  16:9 too, except the covers of the year and of an objective's page.
- **How to read a view** (owner, 31-12-2026): the help of Board and of Year sits
  on the information colour, closed and open, so it does not read as content; open,
  its three parts are side by side, and one under another on a phone.
- **Cover of an objective** (owner, 31-12-2026): its page shows only the image,
  and all its words with the bar on hover and focus. They always show on a touch
  screen and without an image.
- **Measures:** `web/src/features/vision/measure-writes.ts` writes them to the
  Dexie table `objective_readings` and the outbox (`objective_reading`). The API
  never sends that table back: Today and the objective bring the value.
  The title of a measurement in Today opens its detail, which says that it is an
  objective of the Vision and lists its values (flow 08).
  Values are listed newest first in pages (owner, 31-12-2026: every history looks
  the same): six in that dialog and ten in the page of the objective.
- **A mistaken value** can still be deleted from the objective, online, as the
  page of a savings plan lets a movement be deleted. A second value on the same
  day replaces the first.
- **Contributions** can also be made in the page of the savings plan.
- **How each module goes** needs a connection the first time; after that the
  last answer read is shown.
