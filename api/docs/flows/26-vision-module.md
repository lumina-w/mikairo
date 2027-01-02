# Flow 26. Vision as its own module

Status: approved by the owner on 28-12-2026. The API and the screens are
built. It is built before flow 25, whose review opens from here.

Flow 21 put the vision inside Goals, as its first tab. With tasks, routines and
savings it holds more than a tab, and there is no place that shows the plans of
every objective together. This flow gives Vision its own place in the
navigation, like Today, and a second view with everything by quarter. The owner
approved on 28-12-2026 that it is a module and that Sessions goes to "More" on
mobile. It replaces decision 6 of
[flow 21](21-plan-the-year.md#owner-decisions).

## Contents

<!-- toc -->
- [Journey](#journey)
- [What exists and what changes](#what-exists-and-what-changes)
- [API](#api)
  - [Tests](#tests)
- [Web](#web)
- [Owner decisions](#owner-decisions)
- [How it is built (28-12-2026)](#how-it-is-built-28-12-2026)
<!-- tocstop -->

## Journey

1. **Open.** Vision is in the bottom bar and in the sidebar, after Today. It
   opens on the current year, with the cover and its views. The year is a button
   beside "Add objective" that opens a menu (owner, 31-12-2026): the next year,
   the current one and the earlier ones with a vision, which are only read.
2. **Board.** What flow 21 built: the objectives with their image and progress.
3. **Plan** (the view Quarter). One quarter at a time, the current one first. It
   starts with its dates, the days left or until it starts, and until when it
   takes main objectives. Then, the main objectives of the quarter, up to 3, as
   cards (owner, 01-01-2027):
   - the image of its objective of the year, or the colour and icon of its area;
   - its title, why it matters and the objective of the year it is for (R34);
   - its progress, what it should have today and the progress of each of its
     three months: its monthly goals or, without them, the objective of the month;
   - what is late, and the button to record it or to close it.

   One can be created there without an objective of the year, while the quarter
   takes them. Below, the other objectives of the quarter, by area and under
   their objective of the year, each in one row: what it expects, its state,
   what it has and what is late. Its months are inside it, closed at first.
   Areas open and close, one by one or all at once.
4. **Open one.** A row opens its plan over the page: a summary (progress, dates,
   half-year, routine, savings), its tasks, its habits and its goals of the
   months and weeks, with the link to its page. Its menu has "Make it a main
   objective", "Add tasks" and "Edit"; what cannot be done yet is disabled and
   says why. A main objective opens the summary of its goal.
5. **Filter.** The filters of the board work in both views and are kept when
   changing from one to the other. In Plan the quarter comes from the selector,
   and there is one more filter: with tasks, with a routine or with savings.
6. **What is missing.** An objective with nothing of its own in the quarter goes
   last in its area, with what it expects in the half-year and a button to add
   it. An open one without any plan says so.

## What exists and what changes

| Today | After this flow |
|---|---|
| Goals has the tabs Vision, Quarter, Month and Week | Quarter, Month and Week, and it opens on Quarter |
| Mobile bar: Today, Goals, Sessions, Reports, More | Today, Vision, Goals, Reports, More; Sessions is the first item of More |
| Sidebar: Today, Goals, Habits, Sessions and the rest | Vision goes between Today and Goals |
| `/goals?year=` and `/goals/vision/*` | `/vision` and `/vision/objectives/*`; the old addresses lead to the new ones |
| The plans of an objective are seen by opening it | Also together, by quarter |

A session still starts from Today, on the card of the habit. No table changes.

## API

| Operation | Purpose |
|---|---|
| `GET /visions/{year}/plan?quarter=` | The objectives with what each has in that quarter, in one read |

Each line answers the objective (id, title, area, type, status, progress), its
checkpoint or null, the goal or null, `tasks` (`done`, `total`, `late`),
`routine_lists` and `savings` (what is pending, balance and state) or null.
When the checkpoint became the goal of the quarter, its tasks and its routine
are read from the goal.

| Case | Answer |
|---|---|
| No vision for that year | `404 not_found` |
| A quarter outside 1 to 4 | `400 validation_error` on `quarter` |

### Tests

- A checkpoint with its own plans, one that became a goal and an objective
  without a checkpoint in the quarter.
- Late tasks in the user's timezone.
- The number of queries does not grow with the objectives.
- Another user's data never appears.

## Web

- **Routes:** `/vision?year=&view=plan&quarter=`, `/vision/edit`,
  `/vision/objectives/new`, `/vision/objectives/:id` and, under it,
  `/edit`, `/checkpoints/:checkpointId`, `/checkpoints/:checkpointId/routine`
  and `/savings/:planId`. Notices and saved links to the old addresses keep
  working.
- **States:** no vision, a quarter without anything, no match for the filters,
  offline (read only, from what was pulled to the device). The main objectives
  need a connection: without it, or when they fail, their section says so and the
  ones that come from a checkpoint stay in the list, marked as main.
- **Components:** the main objectives are `MainObjectiveCard` and the rest a
  `GroupedSection` of `ListRow`, all of `@mikairo/ui`. `ObjectivePlanCard` stays
  in the review of the quarter (flow 25).

## Owner decisions

Approved on 28-12-2026:

1. **Order:** Today, Vision, Goals, Reports and More on mobile. On the sidebar
   Vision opens the group My plan (`navigation.md`, 28-12-2026).
2. **Goals opens on Quarter,** the horizon a checkpoint becomes.
3. **Vision opens on Board,** and remembers the last view on the device.
4. **Plan shows one quarter,** not the whole year: four quarters of up to 40
   objectives do not read well on a phone.
5. **Half-year checkpoints** belong to both of their quarters. Since 01-01-2027
   they show in the plan of a row, not as a row of their own.
6. **Only active objectives** by default, as on the board.
7. **Plan only reads** the tasks, the routine and the savings. Ticking tasks and
   contributing stay in Today and in each page. Since 31-12-2026 the main
   objectives are created and recorded here (R34), and since 01-01-2027 the
   objective of a quarter or a month is added and edited here.
8. **Order inside Plan:** by area, as in the life tree. Inside an area, late tasks
   or savings behind first, then by priority and by deadline, and last what has
   nothing in the quarter.
9. **Plans outside the vision** (a month or a week with its own tasks) do not
   show here; they are in Goals.
10. **Old addresses** lead to the new ones and are not removed.

## How it is built (28-12-2026)

- `vision/selectors/plan.py`, in a fixed number of queries.
- An objective may have up to five checkpoints in a quarter: the one of the
  half-year, its own and those of its three months, in that order.
- `savings` adds up the plans that run in the quarter, with their numbers of
  today, and takes the state that most needs a look.
- The screens are `web/src/features/vision/vision-page.tsx`, `vision-board.tsx`
  and `vision-plan.tsx`, which joins `main-objectives.tsx` and `plan-list.tsx`.
  `goals/quarter-goals.ts` finds the goals of a quarter by the `quarter` of each
  goal or, when it has none, by its objective and its dates. The view is remembered in `kairo.visionView` of the
  device.
- A checkpoint with only linked habits counts as planned: its habits are in its
  plan.
- The savings of a plan open the objective, which lists its plans.
