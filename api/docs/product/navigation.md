# Navigation

Last updated: 28-12-2026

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
| **Goals** | Tabs Quarter, which it opens on, Month and Week, each with a period navigator, and Archived. Goals of the period with their sub-goals, metrics and read-only progress against the horizon | |
| **Habits** | Tabs Active and Archived. Views: list, by area (the tree) and by label | Categories, Archive |
| **Sessions** | Focus sessions of calendar habits only: start, running timer, the session plan, history of the day | |
| **Stopwatch** | The free habits that use Time (main or extra unit) by area and category, the stopwatch of the one picked or running, "Log time" and the times of today | |
| **Calendar** | Tabs Week and Month: the week header, each day's compliance per habit, calendar blocks | Week |
| **Reports** | Tabs Weekly, Monthly, Quarterly and Yearly, with filters: build or quit, approved or failed, area, category, subcategory, goal and label (R29) | Dashboard |

Secondary item, after a line: **Shop** (streak freezes, goal repurchase).
**Settings** opens from the avatar.

## Mobile

The bottom bar holds Today, Vision, Goals and Reports, plus **More**, which
opens Calendar, Habits, Sessions and Stopwatch under the same group titles,
then Shop (flow 26).

## Goal detail

Route `/goals/:id`. An objective of the vision has its own detail,
`/vision/objectives/:id` (flow 21), and each checkpoint its tasks,
`/vision/objectives/:id/checkpoints/:checkpointId` (flow 22), and its
weekly routine under `/routine` (flow 23). A savings plan opens at
`/vision/objectives/:id/savings/:planId` (flow 24), and the
balance of a year at `/vision/:year/balance` (flow 28). The addresses these had under
`/goals/vision` lead to the new ones. Each of these pages starts with a
breadcrumb: Vision, the year, the objective when the page belongs to one, and
the page itself, every step a link. The review of a quarter,
`/vision/review/:year/:quarter` (flow 25), is not a page: its address opens it
as a dialog over the vision of that year, so it has no breadcrumb.

- A breadcrumb: horizon and period, then the parent goal when it is a
  sub-goal.
- Tabs:
  - **Summary:** SMART fields, why it matters, progress against the
    expected pace.
  - **Plan:** the backlogs of its calendar habits, with done and moved
    items (R27).
  - **Habits:** the habits linked to it and to its sub-goals.
  - **Metrics:** outcome and process metrics with their minimum and target.
  - **Closing:** the result when the period ends, archive or reschedule.

## Habit detail

Route `/habits/:id`.

- A breadcrumb of its tree branch (area › category › subcategory, and the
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

1. Goals › Quarter › the goal › Plan.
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
