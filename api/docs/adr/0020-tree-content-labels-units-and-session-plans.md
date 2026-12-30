# 0020. Tree content, labels, units, session plans and the stopwatch

- Status: Accepted (owner decisions, 18-12-2026)
- Date: 18-12-2026
- Scope: product rules of `api` and `web`. Amends ADR 0019 sections 1, 2, 5,
  7, 8, 9 and 10, which stay in force where this ADR says nothing. It changes
  rules R9 and R13 of `/docs/product/business-rules.md` and adds R21 to R30.
  Navigation: `/docs/product/navigation.md`. Tree content:
  `/docs/product/life-area-tree.md`.

## Contents

<!-- toc -->
- [Context](#context)
- [Decision](#decision)
  - [1. The tree](#1-the-tree)
  - [2. "Otro": the user's own subcategory](#2-otro-the-users-own-subcategory)
  - [3. Labels (level 4)](#3-labels-level-4)
  - [4. Names in two languages and name keys](#4-names-in-two-languages-and-name-keys)
  - [5. Habit and goal titles](#5-habit-and-goal-titles)
  - [6. Units](#6-units)
  - [7. Editing habits and goals](#7-editing-habits-and-goals)
  - [8. Session plans (amends ADR 0019 sections 7 and 9)](#8-session-plans-amends-adr-0019-sections-7-and-9)
  - [9. Stopwatch for free habits](#9-stopwatch-for-free-habits)
  - [10. Group evaluation](#10-group-evaluation)
  - [11. Streak milestones by frequency (amends R9)](#11-streak-milestones-by-frequency-amends-r9)
  - [12. Offline and reminders](#12-offline-and-reminders)
  - [13. Navigation](#13-navigation)
- [Consequences](#consequences)
- [Alternatives considered](#alternatives-considered)
<!-- tocstop -->

## Context

ADR 0019 brought goals, a fixed life-area tree and plans into the MVP, but
left the content of the tree open and described the plan as a goal-level
syllabus handed out to sessions by the system. Defining the tree with the
owner surfaced more decisions: how to cover what the fixed tree cannot name,
how to group habits of one project across branches, which units exist, how a
habit records a second measure, how a calendar block gets its work, how to
time a free habit and how a group of habits is evaluated.

## Decision

### 1. The tree

- **Eight areas** instead of six: Salud, Relaciones, Trabajo, Educación,
  Dinero, Propósito, **Ocio** and **Hogar**. They hold 27 categories and 138
  factory subcategories (`/docs/product/life-area-tree.md`).
- **Principle:** a subcategory is a repeatable, countable behavior. Emotions,
  states and one-off achievements (a trip, a certification, a legacy) are
  goals or nothing, never subcategories.
- Subcategory names are single nouns. Habit titles are free and verb based
  (section 5).
- Factory nodes have an English key (`health.physical.hydration`) and a name
  in `es` and `en`, shown in the language of the app.

### 2. "Otro": the user's own subcategory

Every category ends with **Otro**, where the user creates a subcategory of
their own. This replaces the user node of ADR 0019 section 1.

- Name: one word, a noun ("Comidas"). The interface explains it with
  examples; the server checks one word, the noun is guidance only.
- Polarity: chosen at creation (build or quit) and fixed afterwards.
- Unique by name key (section 4) inside its category, also against the
  factory names of that category in `es` and `en`.
- Private to its owner and reusable by their other habits.
- Renamable (the key is checked again). Deletable only when no active habit
  uses it.
- It allows every unit.

Example: quit eating six times a day is Salud › Física › Otro, name
"Comidas", polarity quit, limit 6, target 3.

### 3. Labels (level 4)

A **label** is a free, cross-cutting tag that groups habits of one project
or person across branches. It replaces the "one more level below a
subcategory" of ADR 0019.

- Free text up to 30 characters, meant for proper names ("Mikairo",
  "Socio Invisible").
- Created once and reused under any subcategory of any area, "Otro"
  included. Typing an existing name suggests the existing label.
- At most one label per habit. A label has no units and nothing below it.
- Its page shows everything related: the habits carrying it, the goals
  those habits feed, their sessions and compliance.
- Renamable (the key is checked again). Deleting it leaves its habits
  without a label.

### 4. Names in two languages and name keys

- A custom subcategory or label is stored in the language it was created in,
  with an optional second name ("Add the English name" or "Agregar nombre en
  español"). Without it, the original name is shown in both languages.
- There is no machine translation: it would send user data to a third party,
  and AI features are Phase 2.
- The **name key** decides uniqueness of labels and custom subcategories:
  1. lowercase;
  2. strip accents and diaeresis (á to a, ü to u), keeping **ñ** distinct
     from n;
  3. trim and collapse inner spaces to one;
  4. reject digits and special characters with a message, never drop them
     silently.
- The display name keeps the user's casing, trimmed and with single spaces.
- Habit titles use the same key for their duplicate check, but are not
  otherwise normalized.

### 5. Habit and goal titles

- **Habit title:** 3 to 60 characters, digits blocked, an infinitive verb
  suggested with examples ("Tomar agua", "Entrenar cuerpo completo") but
  not enforced. Description optional, up to 280 characters.
- Quantities live in their own fields, and the card composes them: "Tomar
  agua · 2 L / 3 L · diario".
- A habit whose title has the same key as another habit in the same
  subcategory is always blocked, with a message that offers the existing
  one. The same title in another subcategory is allowed.
- **Goal form, SMART:**

  | Letter | Field |
  |---|---|
  | S, specific | Title: infinitive verb and outcome, digits blocked |
  | M, measurable | Metrics, each with a minimum and a target |
  | A, achievable | The range between minimum and target, plus how it is verified |
  | R, relevant | Area, plus a **mandatory** "why it matters" |
  | T, time-bound | Horizon and deadline |

### 6. Units

- Eleven units, stored as integers in a base unit:

  | Unit | Stored as | Shown as |
  |---|---|---|
  | Yes/No | boolean | check |
  | Times | integer | 3 times |
  | Time | minutes | 1 h 30 min |
  | Volume | milliliters | 250 ml, 2 L |
  | Weight | grams | 30 g, 1.2 kg |
  | Steps | integer | 8,000 steps |
  | Distance | meters | 800 m, 5 km |
  | Pages | integer | 20 pages |
  | Words | integer | 500 words |
  | Energy | kilocalories | 2,000 kcal |
  | Money | minor units of COP or USD | $200,000, US$50 |

  Words is new. Goal metrics will also need centimeters and percent, defined
  with the goal contract.
- Each subcategory lists its allowed units and its default
  (`life-area-tree.md`). "Otro" allows every unit, a label none.
- Each subcategory and unit has a **suggested minimum and target**, prefilled
  and editable (water 2,000 / 3,000 ml, steps 6,000 / 8,000, meditation
  10 / 20 min, screens limit 240 / target 120 min, sugar limit 50 / target
  25 g). The full list is content, approved by the owner before seeding.
- **One evaluated unit per habit.** Frequency is not a unit: "train 1 h 30,
  three times a week" is unit Time, minimum 90, weekly three times.
- **Informational extra unit:** optional, one of the other units the
  subcategory allows. Each log may carry its value. It never changes states,
  coins or streaks. Reports show its trend and, for Time with Distance, the
  pace (min/km).
- A calendar habit uses Time only, so it can only sit in a subcategory that
  allows Time.

### 7. Editing habits and goals

- **Habit:** title, description, label, extra unit and frequency (from the
  next period) are editable. The main unit and the subcategory are not: the
  user archives the habit and creates another. Minimum and target follow
  ADR 0019 section 5.
- **Goal:** title, why and notes are always editable. A metric's minimum
  and target are fixed once the period starts. Habits and new metrics can
  be added.

### 8. Session plans (amends ADR 0019 sections 7 and 9)

- A goal no longer owns a plan. Each **calendar habit** has a **backlog**: a
  simple list of items, optionally grouped into stages. It can start empty.
- Before or during a session the user picks the backlog items for that
  session: each session has **its own plan**. System suggestions (three or
  four items) are a later addition.
- Items not done in a session come first in the next session of the same
  habit, marked **moved**.
- Items added during a session go to the backlog and to that session's plan.
- **Session plan progress** is items done divided by items planned for that
  session. A session with no items is allowed: time is the only compliance
  condition, and the plan is a reference that never changes states or coins.
- A goal's **plan progress** process metric is the share of done items in
  the backlogs of its calendar habits. The goal's Plan tab shows those
  backlogs.

### 9. Stopwatch for free habits

- A **Stopwatch** module of its own in the sidebar, separate from Sessions,
  which stays for calendar habits only. It can also start from a habit card
  in Today.
- It serves free habits that use Time, as the main or the extra unit.
- One stopwatch runs at a time, with pause and resume. It is computed from
  timestamps, so it keeps counting offline or with the app closed.
- On stop, a confirmation screen shows the measured minutes and lets the
  user adjust them. The value is rounded to the nearest minute (minimum 1)
  and logged on the day the stopwatch started. When Time is the extra unit,
  it fills the extra value, and the main value is entered on the same
  screen.

### 10. Group evaluation

- A **group** is any set of habits a report can select: all, build, quit, an
  area, a category, a subcategory, a goal or a label.
- A group is approved for a week, a month or a quarter when at least 90% of
  the pooled due occurrences of its habits reached their minimum, rounded up.
  Pooled occurrences prevail: a month can be approved while two of five
  habits failed theirs.
- The average of each habit's compliance percentage is shown next to it,
  informational only.
- Time is reported as a group too: focused minutes against scheduled event
  minutes of calendar habits.
- Group approval is informational: it pays no coins and changes no habit.

### 11. Streak milestones by frequency (amends R9)

| Frequency | Milestones |
|---|---|
| Daily | 7, 14, 30, 90, 180 and 365 days |
| Weekly and biweekly | 4, 12, 26 and 52 weeks |
| Monthly and quarterly | 3, 6 and 12 months |

### 12. Offline and reminders

- Goals, labels, custom subcategories and backlogs are created and edited
  online, like habits. Logging, the stopwatch and ticking the items of a
  session work offline.
- Reminders stay local notifications, also for moments of the day and the
  stopwatch. Server push stays Phase 2.

### 13. Navigation

The sidebar is Today, Goals, Habits, Sessions, Stopwatch, Calendar and
Reports, with Shop and Settings as secondary items. Habits absorbs the
current Categories and Archive views and Calendar absorbs Week. Detail in
`/docs/product/navigation.md`.

## Consequences

- `business-rules.md` adds R21 to R30 and the tree in `life-area-tree.md`;
  R9 and R13 change. Its banner points to both ADRs.
- The data model gains custom subcategories, labels, name keys, the extra
  unit on habits and logs, backlog items, session plan items and stopwatch
  runs. It loses the user node and the goal-level plan of ADR 0019.
- The contract (`api/openapi.yaml`) changes before the code (ADR 0012).
- Content still to write and approve before seeding: the English names of
  the tree, the suggested minimum and target per subcategory and unit, and
  the onboarding copy.
- Design screens still to make: Goals, goal detail, the tree picker with the
  build and quit colors, "Otro" and labels, the session plan, the stopwatch
  and the extra unit.

## Alternatives considered

- **No level 4, names like "Mikairo" in titles only:** rejected by the
  owner, who groups one project across several branches.
- **Labels as a node inside one subcategory:** rejected, because a project
  spans branches.
- **Machine translation of custom names:** rejected for privacy and because
  AI is Phase 2.
- **System-distributed goal plan (ADR 0019 section 9):** replaced, because
  the user decides what each block works on.
- **Group approved only when every habit is approved:** rejected, because
  one failing habit would hide a strong month.
- **A stopwatch inside Sessions:** rejected, because sessions belong to
  calendar blocks and free habits have no event.
