# Navigation

Last updated: 31-12-2026

How the PWA is organized, approved by the owner on 18-12-2026 (ADR 0020
section 13). It replaced the view list of `mvp-scope.md` §12 and the
sidebar web had then (today, week, calendar, sessions, dashboard, archive,
categories, settings, shop); web follows it in
`web/src/app/layout/nav-items.ts` since 24-12-2026. Screens
are designed in `ui/docs/design` before they are built.

## Contents

<!-- toc -->
- [Sidebar](#sidebar)
- [Mobile](#mobile)
- [Breadcrumbs](#breadcrumbs)
- [Goal detail](#goal-detail)
- [Habit detail](#habit-detail)
- [Label page](#label-page)
- [Paths to a goal's plan](#paths-to-a-goals-plan)
- [Creating a habit](#creating-a-habit)
- [Settings and profile](#settings-and-profile)
<!-- tocstop -->

## Sidebar

The items come in titled groups (owner, 28-12-2026). The rail shows a line
between groups instead of the titles, and no group folds.

| Group | Items | For |
|---|---|---|
| **My day** | Today, Calendar | What is due and what was done |
| **My plan** | Vision, Goals, Habits | What the person wants, from large to small |
| **Focus** | Sessions, Stopwatch | Time given to a habit |
| **Progress** | Reports | How it is going |

| Item | Content | Absorbs |
|---|---|---|
| **Today** | Calendar blocks, then the habits due today by area and category (each heading opens all the habits of that branch and kind), quick logging, relapse action, the stopwatch on free Time habits, the days of the current week | |
| **Vision** | The vision of a year (flow 26) with its cover and how the year goes (flow 28) over three views: Board, its objectives in three columns the user moves (flow 27); Year, their checkpoints by quarter; and Quarter, what each objective has in one | |
| **Goals** | Tabs Week and Month, which it opens on the first time, each with a period navigator, and History, the closed goals. Goals of the period with their metrics and read-only progress against the horizon; a quarter is an objective, in Vision | |
| **Habits** | Tabs Active and Archived. Views: list, by area (the tree) and by label | Categories, Archive |
| **Sessions** | Focus sessions of calendar habits only: start, running timer, the session plan, history of the day | |
| **Stopwatch** | The free habits that use Time (main or extra unit) by area and category, whose button opens the window of the stopwatch over the page, "Log time" and the times of today | |
| **Calendar** | Tabs Week and Month: the week header, each day's compliance per habit, calendar blocks | Week |
| **Reports** | Tabs Summary, Habits, Areas and Time, a menu for weekly, monthly, quarterly or yearly, with filters: build or quit, approved or failed, area, category, subcategory, goal and label (R29) | Dashboard |

Secondary item, after a line: **Shop** (streak freezes, goal repurchase).
**Settings** opens from the avatar.

## Mobile

The bottom bar holds Today, Vision, Goals and Reports, plus **More**, which
opens Calendar, Habits, Sessions and Stopwatch under the same group titles,
then Shop (flow 26).

## Breadcrumbs

Rules of the owner, 31-12-2026, with no exception:

- A main page, one the navigation opens, has no breadcrumb. Every page inside a
  module has one.
- It starts at the main page of the module and ends at the page itself, every
  step a link: Metas, the area, the category, the goal.
- It is in the fixed title line, in this order: title, description, breadcrumb.
  It stays in sight while the page scrolls (`breadcrumb` of `PageTemplate`).
- The summary of a habit, a goal or an objective, a dialog over the page, follows
  the same rules (`breadcrumb` of `BottomSheet`); its trail ends at the parent.

| Page | Trail |
|---|---|
| Goal | Goals, area, category, the goals above it, the goal |
| Objective of a quarter | Vision, year, quarter, the objective |
| Habit | Habits, area, category, subcategory, label, the habit |
| Label | Habits, Labels, the label |
| Pages of Vision | Vision, year, objective, the page |
| Session | Sessions, the page |

## Goal detail

Route `/goals/:id`. An objective of the vision has its own detail,
`/vision/objectives/:id` (flow 21), and each checkpoint its tasks,
`/vision/objectives/:id/checkpoints/:checkpointId` (flow 22), and its
weekly routine under `/routine` (flow 23). A savings plan opens at
`/vision/objectives/:id/savings/:planId` (flow 24), and the
balance of a year at `/vision/:year/balance` (flow 28). The addresses these had under
`/goals/vision` lead to the new ones. Each of these pages has a
breadcrumb: Vision, the year, the objective when the page belongs to one, and
the page itself, every step a link. The review of a quarter,
`/vision/review/:year/:quarter` (flow 25), is not a page: its address opens it
as a dialog over the vision of that year, so it has no breadcrumb.

- A breadcrumb: see [Breadcrumbs](#breadcrumbs). The area and the category open
  the tab of Goals the goal is in.
- Tabs:
  - **Summary:** why it matters, its state, its figures, what it leads to and
    its facts.
  - **Metrics:** outcome and process metrics with their minimum and target, and
    their values or what computes them.
  - **Habits:** the habits linked to it and to its sub-goals.
  - **Plan:** its parts, its steps, its tasks, its routine and the backlogs of
    its calendar habits, with done and moved items (R27).
  - **Closing:** how it would end today; once closed, its result and what comes
    next.
- What can be done with the whole goal (record, edit, close, archive,
  reschedule, restore) is in the title line, one main action per state (flow 14).

## Habit detail

Route `/habits/:id`.

- A breadcrumb from Habits down its tree branch (area › category › subcategory, and the
  label when it has one), plus a link to its goal.
- Tabs:
  - **Summary:** rules, current horizon, streaks, the extra unit trend.
  - **History:** logs and period results.
  - **Plan:** the backlog and past session plans, for calendar habits only.

## Label page

Route `/labels/:id`: the habits carrying the label, the goals they feed,
their latest sessions and their compliance in the open week, month or quarter
(R23), with Rename and Delete. Labels are also a view of Habits, which opens
this page, and a filter of Reports.

## Paths to a goal's plan

1. Goals › Month › the goal › Plan.
2. Today › a calendar block › its habit › its goal › Plan.
3. A running session › "See full plan".

## Creating a habit

1. Place it in the tree: area, category, subcategory (or "Otro"), and an
   optional label.
2. Free or calendar. Calendar needs a subcategory that allows Time, a goal
   and a series.
3. Unit and minimum and target, prefilled with the suggested values, plus
   an optional extra unit.
4. Frequency.
5. Horizon, or a goal. Only goals of the same branch are offered.

## Settings and profile

Settings has six tabs: **General** (profile, preferences, onboarding answers
with the starting point, app and sync), **Notifications**, **Focus**,
**Calendar**, **Privacy and data** and **Security** (password, sessions,
account deletion). The side menu stays in place while the tab scrolls; a phone
lists the tabs in General. The avatar opens the profile of General.

Editing an answer changes nothing already created: it recomputes the
starting point and shows suggestions (`onboarding.md`).
