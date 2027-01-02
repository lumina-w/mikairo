# Flow 28. The year at a glance

Status: approved by the owner on 30-12-2026. Both deliveries are built. The `web`
part of the first (steps 1 to 6) and the whole second (steps 7 and 8) are not
tested yet.

Vision is where the user decides where the year goes and checks whether what
they do takes them there. It has three jobs: remind them what they want and
why, tell them the truth about the direction, and help them decide. Flows 21 to
27 built the first and most of the third. This flow adds the second: today no
view answers "how is my year going, and what needs a decision?".

## Contents

<!-- toc -->
- [What belongs in Vision](#what-belongs-in-vision)
- [Journey](#journey)
- [Rules](#rules)
  - [Progress and pace of the year](#progress-and-pace-of-the-year)
  - [What needs a decision](#what-needs-a-decision)
  - [The year view](#the-year-view)
  - [Projection](#projection)
  - [Closing the year and carrying objectives](#closing-the-year-and-carrying-objectives)
- [What exists and what changes](#what-exists-and-what-changes)
- [API](#api)
  - [Tests](#tests)
- [Web](#web)
- [Owner decisions](#owner-decisions)
<!-- tocstop -->

## What belongs in Vision

Something enters the page only if it can change a decision about the year.

| Page | Question | What the user does |
|---|---|---|
| Today | What do I do today? | Records |
| Calendar | How do my week and month go? | Looks |
| Goals | What did I commit to in this period? | Commits |
| Reports | What happened in the period? | Analyzes |
| **Vision** | What do I want from this year, why, and am I going there? | Decides |

Late tasks, the habits of the day, streaks, coins and weekly charts stay out.
Late tasks still show in the plan of the quarter (flow 26).

## Journey

First delivery, steps 1 to 6; second delivery, steps 7 and 8.

1. **Open.** The cover comes first, in every view: image, title,
   description, days left and the progress of the year against the expected
   pace.
2. **How it is going.** A filter of the board, in its window: "On pace (4)",
   "Behind pace (2)", "To decide (3)" and "Dropped (1)", several at once. The
   dropped ones only show when they are chosen.
3. **Needs a decision.** Up to two objectives, each with its reason and a link
   to where it is decided. "See all" opens the board with them. With none, the
   section does not show.
4. **Coming up.** The next four events of the year, in two columns from a tablet on: checkpoints
   that close (flag), quarters that open for planning (open lock) and deadlines
   (calendar). A row says its date and how long is left: "31 December · Today",
   "Tomorrow" or "12 days left"; from seven days before, its icon has the warning
   colour. A row with one objective opens its summary. With several, it opens a
   dialog with each one, its area and what it expects against what it has; a
   quarter to plan also leads to the Quarter view. With more than four events,
   "See everything coming up" opens all of them by month. A dialog closes before
   the summary of an objective opens. The checkpoints of a month close with the
   name of their month, and no event says that a month opens.
   **What is missing:** the quarters and the months without a checkpoint (R33), each
   with the way to add one. "Complete all" shows the missing ones an objective
   with a measure reaches, each with its proposed amount, to change, leave out
   and save at once. Without any, it does not show.
5. **Areas.** In the Year view: the line of each area has its percentage of each
   quarter and of the year, the hint of the last one says its pace, and the
   areas without objectives are listed under the table, each with the way to add
   one.
6. **Views.** Board, **Year** (new) and Quarter (the Plan of flow 26, renamed).
   Year is a table like the one of Calendar: a row per objective, in areas that
   open and close, a column per quarter and the total of the year. A cell has
   the mark of its state over what it expects, or how it ended against it. Its
   hint says how much is done and when the quarter ends; pressing it opens the
   detail, with the one of the half-year and a link to the objective. Pressing a
   percentage opens the objectives behind it. The info button explains how to
   read the table and works out an example, and a legend names the marks:

   | Cell | Meaning |
   |---|---|
   | Reached or missed | The checkpoint closed |
   | In progress | Its quarter is open |
   | Pending | Its quarter has not opened |
   | Dash | Nothing expected in that quarter |

   The heading of each quarter counts its objectives, which shows a year loaded
   into one quarter, and opens the Quarter view. A row opens the summary of its
   objective, as the board, the Quarter view and "Needs a decision" do.
7. **Projection.** The page of a measured objective says where it leads: "At
   this pace, by 15 October", or "At this pace, 71 kg by the deadline".
8. **Close the year.** From 1 December a banner opens the balance of the year:
   its progress and checkpoints beside a text for what the user learned, the areas
   beside what is still open, what was achieved, with images and dates, and what
   was dropped and why. Each objective still open can be carried to the next year.
   Each pair is one column on a phone, and a part whose pair is empty takes the
   whole row. The banner sits beside the one of the quarterly review, and below it
   where both do not fit.

## Rules

### Progress and pace of the year

- Progress is the average of the objectives in progress and achieved. Those to
  start and dropped do not count, so writing down a wish never lowers it. With
  none in progress or achieved, the cover says that nothing has started.
- The expected pace is the average over the same objectives; an achieved one
  expects 100 %.
- The quarterly review (flow 25) uses the same two figures.
- Pace counts from the day an objective was started, not from the day it was
  written. Today one written in January and started in July would be born 50 %
  behind.
- An objective is **behind** when it is more than 10 points under its pace. The
  card, the summary and the areas use this one answer, given by the API.
- An achievement without tasks has no pace: it is never behind, and only its
  checkpoints speak for it.

### What needs a decision

One reason per objective, the first that applies. Only objectives in progress.

| Order | Reason | When | Leads to |
|---|---|---|---|
| 1 | Its deadline passed | The day after it | The objective: achieve it if it is met, change the date or drop |
| 2 | It missed its checkpoint of the quarter or the half-year | While the review of that quarter is open and the objective has no decision in it | The review, at that objective |
| 3 | It is behind | As defined above | The objective |
| 4 | Nothing recorded for four weeks | Since the last record, or since it started | The objective |

- A record is a log of its habits, a value, a contribution or a done task.
- Inside a reason: priority first, then the widest gap or the longest silence.
- It leaves the list when its cause ends. There is no "hide" and no notice.

### The year view

- A half-year checkpoint has no cell: it is in the detail of its last quarter.
- **Percentage of a quarter:** with a number, the way from the start value to the
  expected one, up or down, between 0 and 100, with the current value or the
  final one once closed. Without a number, 100 when it is done; otherwise its
  done tasks over all, or the progress of the goal it became.
- An area and the line of every objective are the plain average of the objectives
  that expect something in that quarter. Total averages their progress of the
  year, the number of the cover.
- Only objectives in progress and achieved count, and an achieved one counts 100.
  A quarter counts from its first day; before it, and with nothing to count, the
  percentage is blank. With filters on, only what is on screen counts.
- It keeps the filters of area, type and status. Past years can be read.

### Projection

- It needs a measured objective in progress, four weeks since it started and two
  values on different days. It uses the average change per day since it started.
- Without change, or going the other way, it says there is no estimate yet. A
  target already reached, or a deadline that passed, needs none.
- Savings plans keep their own projected date (flow 24).

### Closing the year and carrying objectives

- The balance can be written from 1 December to 31 March and read afterwards.
  Until 31 December its figures still move. The review of the fourth quarter
  stays as it is and links to it.
- Carrying copies the area, type, title, reason, verification, model, "what you
  count on", priority, measure and images to a new objective, to start, in the
  next year. Its starting value is the current one; the user confirms the target
  and the deadline.
- The minimum stays when it still falls between that value and the target;
  otherwise it is the target.
- Checkpoints, habits, goals, tasks, routines and savings plans are not copied,
  and the screen says so. Habits keep going on their own.
- The original keeps its status and history, and says where it went. An
  objective is carried once; an achieved or dropped one is not.
- The limit of five per area applies in the next year.
- No coins, streaks or reports change.

## What exists and what changes

| Today | After this flow |
|---|---|
| The cover shows only in Board | Above the views |
| The progress of the year counts the ones to start as 0 % and has no pace | It counts what started, against its pace |
| A card is behind by a single point, worked out by the component | More than 10 points, given by the API |
| What is behind in pace is only a colour in the board; Plan puts first only late tasks and savings | "Needs a decision", with the reason |
| The area is a label and a filter | It also has its own summary |
| Board and Plan | Board, Year and Quarter |
| Only savings plans project a date | Every measured objective |
| Carrying an objective to the next year is in Phase 2 | It is here |

It is in item 19 of the MVP scope, in R32 and R38, and in section 2 of
`ROADMAP.md`. `navigation.md` changes when the views are built.

## API

| Operation | Change | Delivery |
|---|---|---|
| `GET /visions/{year}/overview` | New: `progress_pct`, `expected_pct`, `counts`, `attention` (all, in order), `upcoming` (three) and `areas` (eight) | 1 |
| `GET /visions/{year}` | Each objective gains `pace` (`on_pace`, `behind` or null) and `started_on` | 1 |
| `GET /objectives/{id}/progress` | Gains `projection` (`date`, `value` or null) and `carried_to` | 2 |
| `GET /visions/{year}/balance` | New: the balance of the year | 2 |
| `PUT /visions/{year}/balance` | New: `{learned}`, up to 1,000 characters | 2 |
| `POST /objectives/{id}/carry` | New: `{target, deadline}`; answers the new objective | 2 |

The Year view needs no operation: `GET /visions/{year}` already answers every
checkpoint.

New columns in `vision`:

| Column | Use | Delivery |
|---|---|---|
| `Objective.started_on` | First day in progress. Existing ones in progress or achieved take `first_day`. Going back to "To start" clears it | 1 |
| `Vision.learned` | The text of the balance; it joins the export and the deletion | 2 |
| `Objective.carried_from` | The objective it comes from | 2 |

| Case | Answer |
|---|---|
| No vision for that year | `404 not_found` |
| Another user's objective | `404 not_found` |
| Writing the balance or carrying outside its dates | `409 balance_closed` |
| Carrying one that is achieved or dropped | `422 objective_not_active` |
| Carrying it twice | `409 objective_already_carried` |
| The area is full in the next year | `422 objective_limit_reached` |
| No vision for the next year | It is created, without title, description or image |

### Tests

- Progress and pace: with ones to start, dropped, achieved, and nothing started.
- Behind at 10 and at 11 points; an achievement with and without tasks; one
  started in July.
- Each reason, its order, and that it goes away when its cause ends.
- Dates and the four weeks in the user's timezone.
- The number of queries does not grow with the objectives.
- Several events of one kind on one day are one event; the web shows one row each.
- Projection up, down, without change and with too few values.
- Carrying: what is copied, what is not, twice, and with the area full.
- Every route refuses anonymous callers; another user's data never appears.

## Web

- **Routes:** `/vision?view=board|year|plan`; `plan` keeps its address and
  changes its name. `/vision/:year/balance` in the second delivery.
- **Order on a phone:** cover, needs a decision, coming up, views. From a tablet on the order
  is the same, and the rows of "Needs a decision" and "Coming up" go in two
  columns.
- **Year on a phone:** the names stay in place, the quarters scroll inside the
  card, and areas open and close, so 40 objectives stay readable.
- **States:** no vision and no objectives (only the cover and the way to start),
  nothing started, past year (no decisions or dates to come), next year (only
  counts, dates and areas), and offline (the last answer read, without actions).
- **Words:** neutral. Behind is a fact to decide on, not a fault. Every cell and
  state has text, never only a colour.
- **Components:** the cover, the tabs, list rows and sections, status pills and
  progress bars exist. Two changes in `@mikairo/ui`, each proposed to the owner
  before it is built:
  - new: a **year grid**, with rows by area and four cells;
  - `ObjectiveCard` takes `behind` from outside instead of working it out.

## Owner decisions

Approved on 30-12-2026:

1. **Purpose:** Vision is where the year is decided, not recorded.
2. **What enters:** only what can change a decision about the year. Late tasks
   stay in Today.
3. **The page** has a summary, what needs a decision, what is coming, the areas
   and a Year view. Changed on 31-12-2026: the summary became quick filters
   over the board and the areas moved to the Year view. Later that day the
   owner moved the quick filters into the filter window, as "How it is going".
   Also on 31-12-2026, "Coming up" changed from one line per date to one row per
   event with its detail in a dialog. The web takes them from the objectives of
   `GET /visions/{year}`, with the rules of `upcoming`, which stays as it is.
4. **Objectives to start do not count** in the progress of the year.
5. **Carrying an objective to the next year** leaves Phase 2.
6. **Two deliveries:** the year at a glance first; projection and closing after.
7. **Behind** means more than 10 points under the pace.
8. **Quiet** means four weeks without a record.
9. **Pace counts from the day it was started,** which adds `started_on`.
10. **Plan is renamed Quarter,** next to Year.
11. **Quarter keeps one quarter at a time** (flow 26, decision 4). Year does not
    replace it: it has no tasks, routines or savings.
12. **The balance opens on 1 December,** because the next year is planned then.
13. **Carrying copies the definition, not the plans.**
