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
   takes objectives. Then, the objectives of the quarter, up to 3, with their progress and the
   objective of the year each is for (R34); one can be created there without an
   objective of the year. Each list says whether it gives or takes coins. Below,
   with the filter button in the row of its title, each objective with another checkpoint in that
   quarter shows:
   - its checkpoint: what it expects, what it has and its state;
   - "Make it an objective of the quarter", ahead of the quarter (R34) and while
     there is room;
   - its tasks: done of the total, and the late ones;
   - its routine: how many lists its typical week has;
   - its savings: what this period asks for and whether it is ahead or behind.
4. **Open one.** A goal opens its summary over the page. Each other line opens the
   page it already has: the tasks, the routine or the savings plan. Only the objectives of the quarter are
   created and recorded in this view.
5. **Filter.** The filters of the board work in both views and are kept when
   changing from one to the other. In Plan the quarter comes from the selector,
   and there is one more filter: with tasks, with a routine or with savings.
6. **What is missing.** An objective without a checkpoint in the quarter goes
   in a group at the end, "Without a checkpoint this quarter", closed and with
   how many there are, with a link to add one. An open checkpoint without any plan says so.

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
  offline (read only, from what was pulled to the device).
- **Components:** the navigation, the tabs, the period navigator and the filter
  sheet exist. One new `@mikairo/ui` component: an
  **objective plan card**, with the objective, its checkpoint and one line per
  plan.

## Owner decisions

Approved on 28-12-2026:

1. **Order:** Today, Vision, Goals, Reports and More on mobile. On the sidebar
   Vision opens the group My plan (`navigation.md`, 28-12-2026).
2. **Goals opens on Quarter,** the horizon a checkpoint becomes.
3. **Vision opens on Board,** and remembers the last view on the device.
4. **Plan shows one quarter,** not the whole year: four quarters of up to 40
   objectives do not read well on a phone.
5. **Half-year checkpoints** show in both of their quarters, marked as such.
6. **Only active objectives** by default, as on the board.
7. **Plan only reads** what an objective of the year has. Ticking tasks and
   contributing stay in Today and in each page. Since 31-12-2026 the objectives
   of the quarter are created and recorded here (R34).
8. **Order inside Plan:** late tasks or savings behind first, then by priority
   and by deadline.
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
  and `vision-plan.tsx`. The view is remembered in `kairo.visionView` of the
  device.
- A checkpoint with only linked habits says "No goal, tasks or routine": the
  habits are in the page of the objective.
- The savings line opens the objective, which lists its plans.
