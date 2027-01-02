# Flow 06. Create a habit

Status: approved by the owner on 18-12-2026 and built in the habit core
block with flows 07, 08 and 10, which share the habit model. Revised on
19-12-2026 (decisions 1, 2 and 4 to 7 approved on 20-12-2026, decision 3
dropped); the revision's API built on 20-12-2026.

The user places a habit in the life area tree, names it, sets how it is
measured, how often it is due and its horizon. Rules: R21 to R26 of
`api/docs/product/business-rules.md`, ADR 0019 sections 2, 3 and 5, ADR 0020
sections 2 to 6, the model in `api/docs/data-model/redesign.md` and the content
in `api/docs/product/life-area-tree.md`.

Calendar habits count minutes, hold a calendar series and need an open goal
of their branch (flow 13).

## Contents

<!-- toc -->
- [Journey](#journey)
- [API](#api)
  - [Operations](#operations)
  - [Data of `POST /habits`](#data-of-post-habits)
  - [Other resources](#other-resources)
  - [Answers and errors](#answers-and-errors)
  - [Tests](#tests)
- [Web](#web)
  - [Route](#route)
  - [States](#states)
  - [Components from `@mikairo/ui`](#components-from-mikairoui)
  - [Tests](#tests-1)
- [Changes from today](#changes-from-today)
- [Revision of 19-12-2026](#revision-of-19-12-2026)
  - [What later flows already changed](#what-later-flows-already-changed)
  - [Gaps found](#gaps-found)
  - [Owner decisions (approved on 20-12-2026)](#owner-decisions-approved-on-20-12-2026)
  - [How it is built (20-12-2026)](#how-it-is-built-20-12-2026)
<!-- tocstop -->

## Journey

1. **Place it.** Area, category and subcategory. The list shows the factory
   subcategories of the category, then the user's own, then "Otro", which
   creates a subcategory: one word, letters only, and a polarity (build or
   quit) fixed from then on. A search field finds a subcategory by its name
   or its keywords (`keywords_es`, `keywords_en`), ignoring case and
   accents: "tomar agua" finds Hidratación. Then an optional label: pick
   one or create one. The polarity of the subcategory decides the kind of
   habit: build is positive, quit is negative.
2. **Name it.** Title of 3 to 60 characters without digits, unique by name
   key inside the subcategory (archived habits count). An infinitive verb is
   suggested, never enforced. Optional description, up to 280 characters.
3. **Free or calendar.** Calendar needs a connected calendar, a series no
   other active habit holds, a subcategory that allows Time and an open goal
   of its branch: the form lists the goals that fit and offers to create one
   when none does (flow 13). A free habit can join a goal too, optionally.
   A free habit counted in minutes (unit or extra unit) gets the stopwatch
   (flow 09).
4. **Frequency** (how often). A calendar habit is not asked: the step shows the
   days of its series and only asks when it ends (R14).
   - Daily, on chosen weekdays (all by default).
   - Weekly, X times on chosen weekdays; the times are asked right after
     "weekly", before the days.
   - Biweekly, on chosen weekdays.
   - Monthly: every chosen weekday, the nth weekday, or days of the month. A
     day above 28 asks to confirm that shorter months use their last day.
   - Quarterly, once per calendar quarter.
   - Ends never, on a date, after N occurrences or after one.
5. **Measure each day.** Minimum and target are per due day, at every
   frequency: "train 3 days a week, 60 to 90 minutes" judges each training
   day by 60 and 90, and the week by the days that reached 60 (ADR 0019
   section 4). The form says that rule in one sentence with the person's own
   numbers, and on a weekly habit it names the fields "minimum each time"
   and "target each time" ("maximum each time" and "ideal each time" to quit). A yes or no habit
   asks for neither.
   - The unit, from the subcategory's list, its default first. Money asks
     for the currency, prefilled with `cop`, the API default, until the
     account currency (`User.default_currency`, redesign) exists.
   - Minimum and target, prefilled with the suggested values of the
     subcategory and unit; a quit habit calls the minimum "maximum" and
     the target "ideal" (owner, 30-12-2026). "Minimum
     equals target" disables the target and copies the minimum.
   - Whatever is measured takes several logs a day, summed, without asking for
     it (owner, 30-12-2026), with an optional serving (each tap adds one; minimum and target become whole
     servings) and optional moments of the day. "Measure in glasses" is the
     serving of a volume habit, prefilled with the subcategory's suggested
     serving (250 ml for Hidratación).
   - Milliliters are typed and shown in ml or L (2,000 ml is "2 L"); the
     stored value stays whole milliliters.
   - An optional extra unit: another unit of the same list, informational.
6. **Horizon** (for how long). 7, 30 (default) or 90 days, starting today
   (default) or on the first day of next month. A habit linked to a goal takes the goal's
   period as its horizon instead, from the goal's first day at the
   earliest.
7. **Reminders.** Optional, as today.

## API

All paths are under `/api/v1/`, session authentication, scope `user`.
Quantities are integers in the unit's base unit: minutes, milliliters,
grams, meters, kilocalories and money in minor units (cents for USD, pesos
for COP); `yes_no` is 0 or 1.

### Operations

| Step | Method and path | Notes |
|---|---|---|
| 1 | `GET /life-areas/tree` | Areas, categories and subcategories (factory and the user's own, live), each with its polarity, units and one suggestion per unit |
| 1 | `POST /subcategories` | Create an "Otro" subcategory |
| 1 | `PATCH /subcategories/{id}`, `DELETE /subcategories/{id}` | Rename or delete one of the user's own (flow 07 uses them too) |
| 1 | `GET /labels`, `POST /labels` | List and create labels |
| 1 | `PATCH /labels/{id}`, `DELETE /labels/{id}` | Rename or delete a label |
| 3 | `GET /calendar/series` | As today |
| 2 to 7 | `POST /habits` | Creates the habit, its first configuration version, its first horizon and its reminders |

### Data of `POST /habits`

| Field | Required | Rule |
|---|---|---|
| `subcategory` | Yes | A factory subcategory or a live one of the user |
| `label` | No | A live label of the user |
| `title` | Yes | 3 to 60 characters after trimming, no digits (`title_has_digits`), unique by name key among the user's habits of the subcategory, deleted ones aside (`habit_title_taken`) |
| `description` | No | Up to 280 characters |
| `link_type` | Yes | `free` or `calendar`; a habit to quit is always `free` (`not_allowed`; owner, 30-12-2026) |
| `goal` | Calendar | An open goal of the habit's branch (`goal_branch_mismatch`, `goal_not_open`); required for calendar habits, optional for free ones |
| `calendar_series` | Calendar | As today; refused for free habits |
| `unit` | Yes | In the subcategory's `allowed_units` (`unit_not_allowed`); `minutes` for calendar habits |
| `currency` | Money | `cop` or `usd`; refused for other units; defaults to `cop` (the account currency is not built yet) |
| `extra_unit` | No | In `allowed_units`, different from `unit` |
| `minimum` | Yes | Positive habit: > 0. Negative habit (the limit): >= 0. `yes_no`: 1 for positive, 0 for negative |
| `target` | Yes | Positive: >= `minimum`. Negative: 0 to `minimum` |
| `serving` | No | Measured free habits only, > 0; `minimum` and `target` are multiples of it |
| `moments` | No | Measured free habits only: 1 to 3 of `morning`, `afternoon`, `evening` |
| `frequency` | Free habits | `daily`, `weekly`, `biweekly`, `monthly`, `quarterly`. Ignored for a calendar habit: it is due on the days of its series (R14) |
| `schedule_days` | Depends | ISO weekdays 1 to 7. Daily (default all), weekly and biweekly: required. Monthly `weekdays`: required. Monthly `nth_weekday`: exactly one |
| `times_per_period` | Weekly | 1 to the number of `schedule_days` |
| `monthly_mode` | Monthly | `weekdays`, `nth_weekday`, `month_days`, `any_day` (flow 23, with `times_per_period` from 1 to 28) |
| `nth_week` | `nth_weekday` | 1 to 5; 5 means the last |
| `month_days` | `month_days` | 1 to 31, distinct |
| `month_days_confirmed` | When a month day is above 28 | Must be true (`month_day_confirmation_required`) |
| `recurrence_end` | No | `never` (default), `on_date`, `after_count`, `once` |
| `end_date` | `on_date` | After the start date |
| `end_count` | `after_count` | 2 to 365 |
| `start` | No | `today` (default) or `next_month`; the server turns it into `start_date` in the user's timezone. A weekly habit's first week is prorated (R2) |
| `horizon_days` | No | 7, 30 (default) or 90 |
| `sort_order` | No | Integer, default 0; the order of the habit in its lists |
| `reminders` | No | Up to 10: `local_time` (required), `days` (ISO weekdays, all by default) and `enabled` |

The habit's `kind` comes from the subcategory: build is `positive`, quit is
`negative`.

### Other resources

- **Subcategory** (`POST /subcategories`): `category` (key), `name` (one
  word, 1 to 40 letters, in the user's language), `name_alt` (optional, the
  other language) and `polarity`. Unique by name key inside the category,
  also against the Spanish and English names of its factory subcategories
  (`subcategory_name_taken`). Every unit is allowed. Renaming checks the key
  again. Deleting is refused while an active habit uses it
  (`subcategory_in_use`); an archived habit keeps it.
- **Label** (`POST /labels`): `name` (1 to 30 letters and spaces) and
  `name_alt`. Unique by name key per user (`label_name_taken`, which
  carries `existing_id` so the web offers the existing label). Deleting
  removes it from its habits.

### Answers and errors

| Case | Answer |
|---|---|
| Created | `201` with the habit, its current horizon and reminders; a repeated `Idempotency-Key` answers the stored result |
| No `Idempotency-Key` | `422` `idempotency_key_required` |
| 100 live habits (archived included), 30 own subcategories or 50 labels | `422` `habit_limit_reached`, `subcategory_limit_reached` or `label_limit_reached`, with `limit` |
| Digits or symbols in a name | `400` `validation_error`, field code `name_invalid_characters` |
| Digits in a title | `400` `validation_error`, field code `title_has_digits` |
| Unit outside the subcategory | `400` `validation_error`, field code `unit_not_allowed` |
| Before onboarding ends, a subcategory outside the chosen areas or intent (flow 03) | `400` `validation_error`, field code `area_not_chosen` or `polarity_not_chosen` on `subcategory` |
| Any other field rule | `400` `validation_error` on the field |
| Title taken in the subcategory | `409` `habit_title_taken` |
| Subcategory or label name taken | `409` `subcategory_name_taken` or `label_name_taken` |
| Deleting a subcategory in use | `409` `subcategory_in_use` |
| Month day above 28 not confirmed | `422` `month_day_confirmation_required` |
| Calendar without connection or with a held or foreign series | `422` `calendar_connection_required`, `calendar_series_invalid` or `409` `calendar_series_taken`, `calendar_series_overlaps` |
| Calendar habit without a goal | `400` `validation_error`, field code `required` on `goal` |
| Goal of another branch, closed or over | `422` `goal_branch_mismatch` or `goal_not_open` |
| Sensitive data consent withdrawn | `422` `sensitive_consent_required` (flow 05) |
| Another user's subcategory, label or habit | `404` |

### Tests

- Tree: factory rows for everyone, own rows only for their owner, a
  suggestion for every allowed unit (override first, then the unit default,
  else null values).
- Subcategory and label: name key rules, duplicates against factory names
  in both languages, rename, delete in use, scoping.
- Habit: each field rule above, kind from the polarity, units outside the
  list, serving multiples, each frequency form, the month day confirmation,
  start today and next month around midnight in the user's timezone, the
  first horizon, the title duplicate across archived habits and in another
  subcategory.

## Web

### Route

`/habits/new`, a dialog over the current screen since 29-12-2026 (owner), with
five steps: category; name and kind; frequency; measure and horizon; reminders
and review. A step that does not fit without scrolling goes in parts, and so do
the subcategories and the calendar series. Next stays disabled, with its reason,
until the part is complete. Saving or closing leaves the person on the same screen; closing keeps
the draft. The onboarding step 11 reuses the form in its own frame, filtered by
the chosen areas and intent (flow 03).

### States

- Saving disables the form; field errors go to their field and `409` to the
  title or name field.
- Offline: creating is disabled with a notice (R30).
- Consent withdrawn: the form asks for it in place, in a dialog that opens
  from Create, saves it with `PATCH /me` and goes on
  (flow 05). It never leaves the form, because Settings is out of reach in
  the onboarding.
- The month day confirmation is a dialog before saving.

### Components from `@mikairo/ui`

Stepper or stepped template, tree picker (area, category, subcategory),
option cards, text field, text area, select, segmented control, number field
with unit, switch, checkbox, weekday picker, chip group, date field, dialog,
banner, buttons. Requested level by level once the owner approves.

### Tests

- Unit: the form schema per step, the frequency forms, serving multiples,
  the suggested values per unit.
- End to end with axe: create a build habit, a quit habit, an "Otro"
  subcategory and a label.

## Changes from today

- Habits move from user categories to the tree; categories, check-in slots,
  quick adds, `keep_logging` and the automatic archive leave the API.
  Archiving freezes the habit instead (R8).
- Quantities become integers in base units (liters and hours go away).
- The migration deletes the existing habits and everything that hangs from
  them (logs, sessions, period results, milestones, coins and freezes),
  because only test accounts exist (owner decision of 18-12-2026), and drops
  the categories.
- The current web habit screens are disabled until the new ones are built
  with `@mikairo/ui`.

## Revision of 19-12-2026

### What later flows already changed

Built and in the contract; this file now says it:

- Flow 13: `goal` on `POST /habits`, required for calendar habits; a linked
  habit's horizon is its goal's period.
- Flow 09: a free habit counted in minutes gets the stopwatch (`timed`).
- Flow 05: `sensitive_consent_required` while the consent is withdrawn.
- The CSV import left the MVP: step 11 of the onboarding (flow 03) is only
  this form, without an import entry.

### Gaps found

- `POST /habits` has no `Idempotency-Key`: a save repeated after a timeout
  answers `409 habit_title_taken` for a habit that was in fact created.
- The first week of a weekly habit created mid-week requires `times`
  capped only by the chosen weekdays left: "3 times, every day" created on
  a Saturday asks for 2 of 2 days, while the transition week of flow 04
  prorates (`ceil(X × days / 7)`). R2 says the creation week is evaluated
  "whole", which is not what the code does.
- A weekly habit can only start today or next month, so a habit created on
  a Sunday starts with a one-day week.
- There is no cap on habits, own subcategories or labels, unlike goals,
  backlogs and plans.
- The form is long (seven steps) and online only; leaving it loses
  everything.

### Owner decisions (approved on 20-12-2026)

Decision 3 was dropped: with decision 2 a short first week asks for what
fits in it, so a later start option is not needed.


1. **Retry-safe creation:** `POST /habits` takes an `Idempotency-Key`
   (`core.idempotency`); a repeated key answers the same `201`, so a retry
   never shows "title taken".
2. **Prorated first week:** the first week of a weekly habit created
   mid-week requires `ceil(X × days left / 7)`, at least 1 and at most the
   chosen weekdays left, the same rule as the transition week. R2 is
   rewritten to say so.
3. **Start next week (dropped):** `start` stays `today` or `next_month`.
4. **Limits:** at most 100 live habits (active and archived), 30 own
   subcategories and 50 labels per user (`habit_limit_reached`,
   `subcategory_limit_reached`, `label_limit_reached`), served in
   `GET /meta/enums` limits.
5. **Draft on the device:** the form keeps a draft in IndexedDB while it is
   open, offers to resume it on the next visit and clears it on save or
   discard; never synced, wiped on sign-out.
6. **After saving:** the app opens Today with the new habit highlighted
   when it is due today, else the habit detail; in the onboarding it goes
   to step 12.
7. **Calendar habit without a goal:** the goal step opens inside the form
   (flow 13 in a sheet, the branch and the series already set) and comes
   back to the habit with the new goal chosen; the habit is never saved
   without it.

### How it is built (20-12-2026)

- `POST /habits` is wrapped in `core.idempotency.idempotent("createHabit")`
  after the consent check; the key is required. The web keeps one key per
  attempt: a network failure reuses it, any answer from the server renews
  it (`useCreateHabit`).
- `habits.schedule` prorates a weekly slot from `max(week start, start
  date)`, so the first week and a transition week share one rule.
- The limits count live rows (`deleted_at` null); archived habits count.
  They are `HABITS_MAX`, `SUBCATEGORIES_MAX` and `LABELS_MAX` in
  `core.enums`, served as `habits_max`, `subcategories_max` and
  `labels_max` in `GET /meta/enums` limits. The count is not locked: two
  concurrent creates at the limit can pass it by one, an accepted margin
  for a guard against runaway clients.
- Decisions 5, 6 and 7 are web only and wait for the form's components
  (`ROADMAP.md`).
