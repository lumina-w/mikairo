# 0021. Yearly vision, checkpoints and action plans in the MVP

- Status: Accepted (owner decisions, 28-12-2026)
- Date: 28-12-2026
- Scope: product rules of `api` and `web`. Makes an exception to ADR 0009:
  the vision, the action plans and the quarterly review enter the MVP. Amends
  ADR 0019 sections 3, 7 and 8 and ADR 0020 section 8, which stay in force
  where this ADR says nothing. Adds rules R32 to R38 to
  `/docs/product/business-rules.md`.

## Contents

<!-- toc -->
- [Context](#context)
- [Decision](#decision)
  - [1. Vision](#1-vision)
  - [2. Checkpoints](#2-checkpoints)
  - [3. Planning window](#3-planning-window)
  - [4. Checkpoints and goals](#4-checkpoints-and-goals)
  - [5. Action plans](#5-action-plans)
  - [6. Flexible monthly frequency](#6-flexible-monthly-frequency)
  - [7. Quarterly review](#7-quarterly-review)
  - [8. OKroot](#8-okroot)
  - [9. Scope and order](#9-scope-and-order)
- [Consequences](#consequences)
- [Details settled with the owner (28-12-2026)](#details-settled-with-the-owner-28-12-2026)
- [Alternatives considered](#alternatives-considered)
<!-- tocstop -->

## Context

The longest horizon of the product is the quarter, and a goal is created only
for the current or the next period. A user can record what they do, but cannot
see where the year is going, nor plan it in January and work on it later.

The owner needs one visual place that holds the year (images, material,
physical and measurable objectives), from which goals, habits, sessions and
metrics start, for any of the eight life areas.

ADR 0020 replaced the goal plan with a backlog per calendar habit. That leaves
objectives without calendar blocks, such as buying something or saving for it,
without a plan of execution.

## Decision

### 1. Vision

- A user has one vision per calendar year, created for the current or the next
  one (at most two consecutive years): a cover (image, phrase), the
  objectives and the overall progress.
- An **objective** sits in one of the eight areas of the tree. It has a title,
  a mandatory "why it matters", how it is verified, a deadline inside the
  year, a priority, and images.
- Four types:

  | Type | What it measures |
  |---|---|
  | Material | An item with its model, price and amount saved |
  | Physical | A starting, current and wanted value |
  | Measurable | A unit, a minimum and a target |
  | Experience or achievement | Done or not, with a date |

- At most **five active objectives per area**. Achieved and dropped ones do
  not count.
- Progress comes from what the user already records (habits, readings,
  contributions, tasks). Only what the app cannot see is typed.
- The vision, its objectives and its checkpoints never pay or deduct coins.

### 2. Checkpoints

- An objective is split into **checkpoints**, one per half-year or per
  quarter, each with its expected value or result. The checkpoints of a
  half-year may hold those of its two quarters.
- Every checkpoint of the year can be written from the first day. The
  half-year exists only as a checkpoint; it is not a goal horizon, so coins,
  goal locks and reports do not change.
- Nothing is executed before its time: goals, habits and routines of a
  checkpoint can be created only once its **planning window** opens. Until
  then it shows as locked, with its opening date.

### 3. Planning window

- It opens **3 days** before a quarter or a month and **2 days** before a
  week. For the quarter that starts on 1 July, on 28 June.
- During the window the user creates, edits and deletes the goal, habits and
  plans freely. Nothing is due: no logs, streaks, coins or compliance, and the
  habits do not appear in Today.
- On the first day everything becomes active by itself, and metric values are
  fixed as R26 says.
- A user who did not plan in the window can still do it until the period ends.
- Two notices: one when the window opens, and one the day before the period
  starts if the checkpoint has no plan yet.
- The rule covers only goals and habits that come from the vision. Every
  other goal keeps the current or next period (flow 13, decision 1).
- A failed goal of the vision can be rescheduled to the next free period, like
  any other.

### 4. Checkpoints and goals

- The limit of parent goals per period stays (ADR 0019 section 8), three since
  30-12-2026.
- An open quarterly checkpoint works by itself, with its own plans and
  habits. The user may turn **one** of them into the parent goal of the
  quarter: only that one pays or deducts goal coins. The monthly and weekly
  goals under it follow ADR 0019.
- Habits linked to a checkpoint keep earning their own habit coins (R18).
- A habit linked to a checkpoint, or to a goal that comes from one, may
  belong to **any area**. It is still reported in its own area. Example: an
  objective of Ocio fed by a saving habit of Dinero.
- The checkpoint's period is the implementation horizon of its habits, as a
  goal's period is today.

### 5. Action plans

A checkpoint or a goal of any horizon may have plans, combined freely:

| Plan | For | Content |
|---|---|---|
| **Tasks** | What is done once | Items in optional stages, each with an optional date |
| **Sessions** | Calendar blocks | The backlog of a calendar habit, unchanged (R27) |
| **Savings** | Reaching an amount | Total, starting amount, deadline and frequency |
| **Routine** | What repeats every week | A typical week with a list per day |

- **Tasks:** dated tasks appear in Today on their day. An overdue task stays
  pending and is marked late. Tasks never have streaks or coins.
- **Savings:** the app computes the contribution per period, fills the
  expected amount of each checkpoint, records contributions and recalculates
  the rest when the user is ahead or behind. It projects the date at the
  current pace. An objective may hold several savings plans, one per fund.
  The app only records amounts: it never moves money and never advises where
  to put it.
- **Routine:** each day's list is tied to one habit. In the MVP an item has a
  text and a done mark. Sets, repetitions, weights and nutrition values are
  not part of it. A change of the typical week applies from the next week and
  leaves past weeks as they were.

### 6. Flexible monthly frequency

A habit may be due **X times a month, on any day**, as the weekly "X times"
form. It is approved when X days reach the minimum. This is the fourth
monthly form of ADR 0019 section 3.

### 7. Quarterly review

- When a quarter closes, the app opens a review of the vision: for each
  objective, **keep**, **adjust** or **drop**.
- For each checkpoint not reached, the user moves what is missing to a later
  checkpoint, adjusts the objective or accepts the result.
- Past checkpoints keep their values and result. The review is offered, never
  forced, and changes no coins.

### 8. OKroot

Connecting OKroot is **Phase 2**, next to Google Fit: optional, read-only,
with the user's authorization, and limited to water, meals and calories.
Health conditions, symptoms and scans never leave OKroot.

### 9. Scope and order

The MVP scope closes with this ADR: every new idea goes to Phase 2. Order of
construction:

1. vision, checkpoints and planning window;
2. tasks;
3. routine, with the flexible monthly frequency;
4. savings;
5. quarterly review.

## Consequences

- The data model gains the vision, objectives and their images, checkpoints,
  tasks, savings plans with their contributions, routines and reviews. A
  habit and a goal may point at a checkpoint.
- The contract (`api/openapi.yaml`) changes before the code (ADR 0012), flow
  by flow, once each flow of `/docs/flows/` is approved.
- Images are user files: private storage, type and size limits, removal of
  metadata, and their place in the export, the deletion and the privacy policy
  are designed first, reusing what the profile photo of flow 04 sets up.
- Rule R21 keeps every goal in one area; only the habit link is relaxed.
- Goals gains the Vision tab, and its screens need new `@mikairo/ui`
  components.
- The MVP grows by five blocks and its release moves back.

## Details settled with the owner (28-12-2026)

1. A checkpoint is called "etapa" in Spanish, because "hito" already names the
   streak milestones of R9. The stages of a session backlog become "sección".
2. A calendar habit needs a goal or an open checkpoint (amends ADR 0019
   section 7).
3. Up to three images per objective, plus the cover.
4. An objective may end on any day of the year.
5. Planning is online, like goals. Ticking a task or a routine item and
   recording a contribution work offline (R30).
6. Vision is the first tab of Goals. Replaced on 28-12-2026: it is its own
   module (`flows/26-vision-module.md`).

## Alternatives considered

- **A vision board outside the product:** rejected by the owner, who wants
  everything in one place and fed by real data.
- **Half-year and year as goal horizons:** rejected, because they would change
  coins, locks and reports for what a checkpoint already solves.
- **Goals and habits created months ahead:** rejected by the owner: they are
  created when their period arrives.
- **Opening on the first day, with no window:** rejected by the owner, because
  the first days would go to planning.
- **The window for every goal:** rejected, because planning the next week and
  rescheduling a failed goal need the next period.
- **Several parent goals per quarter:** rejected, because one main goal keeps
  the focus and the coin rules.
- **Training and nutrition plans as tasks:** rejected, because a task is done
  once and these repeat.
- **OKroot in the MVP:** rejected, because the connection between accounts
  does not exist yet.
