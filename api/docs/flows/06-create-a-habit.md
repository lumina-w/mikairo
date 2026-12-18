# Flow 06. Create a habit

Status: approved by the owner on 18-12-2026. Built in the habit core block
with flows 07, 08 and 10, which share the habit model.

The user places a habit in the life area tree, names it, sets how it is
measured, how often it is due and its horizon. Rules: R21 to R26 of
`/docs/product/business-rules.md`, ADR 0019 sections 2, 3 and 5, ADR 0020
sections 2 to 6, the model in `/docs/data-model/redesign.md` and the content
in `/docs/product/life-area-tree.md`.

Calendar habits keep today's behavior (a calendar series, unit minutes)
until goals exist (flow 13), which makes a goal mandatory for them.

## Contents

- [Journey](#journey)
- [API](#api)
- [Web](#web)
- [Changes from today](#changes-from-today)

## Journey

1. **Place it.** Area, category and subcategory. The list shows the factory
   subcategories of the category, then the user's own, then "Otro", which
   creates a subcategory: one word, letters only, and a polarity (build or
   quit) fixed from then on. Then an optional label: pick one or create one.
   The polarity of the subcategory decides the kind of habit: build is
   positive, quit is negative.
2. **Name it.** Title of 3 to 60 characters without digits, unique by name
   key inside the subcategory (archived habits count). An infinitive verb is
   suggested, never enforced. Optional description, up to 280 characters.
3. **Free or calendar.** Calendar needs a connected calendar, a series no
   other active habit holds and a subcategory that allows Time.
4. **Measure it.**
   - The unit, from the subcategory's list, its default first. Money asks
     for the currency, prefilled with the account default.
   - Minimum and target, prefilled with the suggested values of the
     subcategory and unit; a quit habit calls the minimum "limit". "Minimum
     equals target" disables the target and copies the minimum.
   - Repeatable or not. A repeatable habit takes several logs a day, summed,
     an optional serving (each tap adds one; minimum and target become whole
     servings) and optional moments of the day.
   - An optional extra unit: another unit of the same list, informational.
5. **Frequency.**
   - Daily, on chosen weekdays (all by default).
   - Weekly, X times on chosen weekdays.
   - Biweekly, on chosen weekdays.
   - Monthly: every chosen weekday, the nth weekday, or days of the month. A
     day above 28 asks to confirm that shorter months use their last day.
   - Quarterly, once per calendar quarter.
   - Ends never, on a date, after N occurrences or after one.
6. **Horizon.** 7, 30 (default) or 90 days, starting today (default) or on
   the first day of next month.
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
| 3 | `GET /integrations/calendar/series` | As today |
| 2 to 7 | `POST /habits` | Creates the habit, its first configuration version, its first horizon and its reminders |

### Data of `POST /habits`

| Field | Required | Rule |
|---|---|---|
| `subcategory` | Yes | A factory subcategory or a live one of the user |
| `label` | No | A live label of the user |
| `title` | Yes | 3 to 60 characters after trimming, no digits (`title_has_digits`), unique by name key among the user's habits of the subcategory, deleted ones aside (`habit_title_taken`) |
| `description` | No | Up to 280 characters |
| `link_type` | Yes | `free` or `calendar` |
| `calendar_series` | Calendar | As today; refused for free habits |
| `unit` | Yes | In the subcategory's `allowed_units` (`unit_not_allowed`); `minutes` for calendar habits |
| `currency` | Money | `cop` or `usd`; refused for other units; defaults to the account's |
| `extra_unit` | No | In `allowed_units`, different from `unit` |
| `minimum` | Yes | Positive habit: > 0. Negative habit (the limit): >= 0. `yes_no`: 1 for positive, 0 or 1 for negative |
| `target` | Yes | Positive: >= `minimum`. Negative: 0 to `minimum` |
| `repeatable` | No | Default false. Not for `yes_no` or calendar habits |
| `serving` | No | Repeatable only, > 0; `minimum` and `target` are multiples of it |
| `moments` | No | Repeatable only: 1 to 3 of `morning`, `afternoon`, `evening` |
| `frequency` | Yes | `daily`, `weekly`, `biweekly`, `monthly`, `quarterly`. Calendar habits take one too, like today; due days from the series events arrive with goals (flow 13) |
| `schedule_days` | Depends | ISO weekdays 1 to 7. Daily (default all), weekly and biweekly: required. Monthly `weekdays`: required. Monthly `nth_weekday`: exactly one |
| `times_per_period` | Weekly | 1 to the number of `schedule_days` |
| `monthly_mode` | Monthly | `weekdays`, `nth_weekday`, `month_days` |
| `nth_week` | `nth_weekday` | 1 to 5; 5 means the last |
| `month_days` | `month_days` | 1 to 31, distinct |
| `month_days_confirmed` | When a month day is above 28 | Must be true (`month_day_confirmation_required`) |
| `recurrence_end` | No | `never` (default), `on_date`, `after_count`, `once` |
| `end_date` | `on_date` | After the start date |
| `end_count` | `after_count` | 2 to 365 |
| `start` | No | `today` (default) or `next_month`; the server turns it into `start_date` in the user's timezone |
| `horizon_days` | No | 7, 30 (default) or 90 |
| `reminders` | No | Up to 10, as today |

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
| Created | `201` with the habit, its current horizon and reminders |
| Digits or symbols in a name | `400` `validation_error`, field code `name_invalid_characters` |
| Digits in a title | `400` `validation_error`, field code `title_has_digits` |
| Unit outside the subcategory | `400` `validation_error`, field code `unit_not_allowed` |
| Any other field rule | `400` `validation_error` on the field |
| Title taken in the subcategory | `409` `habit_title_taken` |
| Subcategory or label name taken | `409` `subcategory_name_taken` or `label_name_taken` |
| Deleting a subcategory in use | `409` `subcategory_in_use` |
| Month day above 28 not confirmed | `422` `month_day_confirmation_required` |
| Calendar without connection or with a held or foreign series | `422` as today |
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

`/habits/new`, a stepped form in the order of the journey; the onboarding
step 11 reuses it filtered by the chosen areas and intent (flow 03).

### States

- Saving disables the form; field errors go to their field and `409` to the
  title or name field.
- Offline: creating is disabled with a notice (R30).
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
