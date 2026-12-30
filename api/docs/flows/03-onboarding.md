# Flow 03. Onboarding

Status: approved, 18-12-2026. API built; the web steps are built on `@mikairo/ui` by 24-12-2026 (`web/src/features/onboarding/`). Built from the definition the owner closed in
`api/docs/product/onboarding.md`; that file keeps the reasons and the starting
point rules.

What a new account goes through after its first sign in (flow 01): personal
details, a password for Google accounts, preferences, six profiling
questions, the starting point, the first habit and the optional calendar.
Rules: `api/docs/product/mvp-scope.md` §1, R31 in
`api/docs/product/business-rules.md` and `api/docs/privacy/privacy-requirements.md`.

## Contents

<!-- toc -->
- [Journey](#journey)
- [API](#api)
  - [Operations](#operations)
  - [Data](#data)
  - [Answers and errors](#answers-and-errors)
  - [Security and privacy](#security-and-privacy)
  - [Tests](#tests)
- [Web](#web)
  - [Routes](#routes)
  - [Fields, in order](#fields-in-order)
  - [States](#states)
  - [Accessibility and language](#accessibility-and-language)
  - [Components from `@mikairo/ui`](#components-from-mikairoui)
  - [Tests](#tests-1)
- [Changes from today](#changes-from-today)
<!-- tocstop -->

## Journey

One question per screen, a progress bar and "Continue". Each step saves when
the user continues, so leaving and coming back resumes at the first
incomplete step. "Back" changes an earlier answer.

| # | Route | Step | Saved with | Complete when |
|---|---|---|---|---|
| 1 | `/welcome/profile` | Name, email (read only), birth date and the computed age | `PATCH /me` `display_name`, `birth_date` | `birth_date` is set and, when Google gave it, the step was seen |
| 2 | `/welcome/password` | Password and repeat. Only when `has_password` is false (Google accounts) | allauth `POST /auth/browser/v1/account/password/change` without `current_password` | `has_password` is true |
| 3 | `/welcome/preferences` | Language, timezone, week start | `PATCH /me` | Visited (the values always have defaults) |
| 4 | `/welcome/intent` | Build, quit or both | `PATCH /me/onboarding-answers` `intent` | `intent` is set |
| 5 | `/welcome/areas` | 1 to 3 of the eight areas | `focus_areas` | `focus_areas` is set |
| 6 | `/welcome/experience` | Experience from 1 to 10 | `experience_level` | `experience_level` is set |
| 7 | `/welcome/obstacle` | Time, motivation, forgetting or consistency | `main_obstacle` | `main_obstacle` is set |
| 8 | `/welcome/time` | 5, 15, 30 or more than 60 minutes a day | `daily_minutes` | `daily_minutes` is set |
| 9 | `/welcome/tracking` | I do not, on paper, in another app | `current_tracking` | `current_tracking` is set |
| 10 | `/welcome/plan` | The starting point, computed on the device | Nothing | Visited |
| 11 | `/welcome/first-habit` | Create a habit (flow 06) | `POST /habits` | One habit exists |
| 12 | `/welcome/calendar` | Connect the calendar (flow 12) or skip | `PATCH /me` `onboarding_completed: true` | The account is onboarded |

Steps 3 and 10 have nothing the server can check, and neither has step 1 when
Google gave the birth date, so the web keeps their progress on the device; losing it only shows those screens again.

**Google data.** What Google gave at sign up (`google_profile_fields` of `User`:
name, birth date) is read only in step 1, with its reason, as the email is. A
field Google did not send stays editable, and "Continue" works with every field
locked. Settings can change them later, which takes the field out of the list.

**Under 18.** Step 1 refuses the date and stores nothing. The screen says the
app is for adults and offers "Sign out" and "Delete account" (flow 05).

**Afterwards.** Settings › Profile shows the birth date, the six answers and
the starting point, each editable with the same rules (flow 04). Editing
never changes existing habits or goals.

## API

All paths are under `/api/v1/`, session authentication, scope `user`.

### Operations

| Step | Method and path | Notes |
|---|---|---|
| Start, resume | `GET /me` | `birth_date`, `google_profile_fields`, `has_password`, `onboarding_completed_at` |
| Start, resume | `GET /me/onboarding-answers` | Every answer, `null` while unanswered |
| 1, 3 | `PATCH /me` | `birth_date` joins the writable fields |
| 2 | `POST /auth/browser/v1/account/password/change` | allauth headless; a Google-only account sends only `new_password` |
| 4 to 9 | `PATCH /me/onboarding-answers` | Partial: one answer per step |
| 5 | `GET /life-areas` | The eight area keys and their names in both languages |
| 12 | `PATCH /me` with `onboarding_completed: true` | Refused while anything is missing |

### Data

| Field | Where | Rule |
|---|---|---|
| `birth_date` | `User` | ISO date, not in the future, from 1900-01-01; age 18 or more on today's date in the user's timezone (R31). Writable, never cleared |
| `intent` | answers | `build`, `quit`, `both` |
| `focus_areas` | answers | 1 to 3 distinct area keys (`health`, `relationships`, `work`, `education`, `money`, `purpose`, `leisure`, `home`), stored in the order sent |
| `experience_level` | answers | Integer 1 to 10 |
| `main_obstacle` | answers | `time`, `motivation`, `forgetting`, `consistency` |
| `daily_minutes` | answers | `5`, `15`, `30`, `60_plus` |
| `current_tracking` | answers | `none`, `paper`, `other_app` |

An answer, once set, can be changed but not cleared (`null` is refused). The
answers row is created on the first `PATCH`; before it, `GET` answers every
field `null` and `updated_at` `null`.

### Answers and errors

| Case | Answer |
|---|---|
| Birth date under 18 | `422` `age_below_minimum`; nothing stored |
| Birth date in the future or before 1900, malformed | `400` `validation_error` on `birth_date` |
| Unknown area, more than 3, none or repeated | `400` `validation_error` on `focus_areas` |
| Any other value outside its enum or range, or `null` | `400` `validation_error` on that field |
| Step 11 `POST /habits` in an area not in `focus_areas` | `400` `validation_error`, field code `area_not_chosen` on `subcategory` |
| Step 11 `POST /habits` with a polarity the intent excludes (`build` or `quit`) | `400` `validation_error`, field code `polarity_not_chosen` on `subcategory` |
| `onboarding_completed: true` with something missing | `422` `onboarding_incomplete` with `missing`: any of `birth_date`, `password`, `answers`, `habit` |
| `onboarding_completed: true` on an onboarded account | `200`, the first time is kept (accounts onboarded before this flow keep working) |
| No session | `401` |

### Security and privacy

- Both resources belong to `request.user`; no id is taken from the request.
- The birth date and the answers are personal data with a stated purpose
  (age check, personalized start). They are in the data export (section
  `profile` and a new section `onboarding_answers`), deleted with the
  account, and never sent to Lúmina OS.
- No new audit action: these are profile edits.

### Tests

- R31: 18 today is accepted, one day short is refused with nothing stored,
  computed in the user's timezone around midnight; a future and a pre-1900
  date are refused.
- Answers: `GET` before any answer; partial `PATCH` per step; each enum and
  range rule; `focus_areas` with 0, 4, repeated and unknown keys; `null`
  refused; another user's answers are never reachable.
- Completion: each missing item is listed in `missing`; complete data sets
  `onboarding_completed_at`; an already onboarded account stays onboarded.
- Export: the birth date and the answers are in the ZIP.

## Web

### Routes

The twelve routes of the journey, under the onboarding template, only while
`onboarding_completed_at` is null. The router sends the account to the first
incomplete step; a later step opened by URL sends it back there.

### Fields, in order

| Step | Field | Control | Validation |
|---|---|---|---|
| 1 | Name | Text field, prefilled; read only when Google gave it | 1 to 80 characters after trimming |
| 1 | Email | Read only text | |
| 1 | Birth date | Native date field, with "N years" next to it; read only when Google gave it | Required, the age rule above, shown on change |
| 2 | Password, repeat password | Password fields with toggle and the live checklist | As sign up (flow 01) |
| 3 | Language, timezone, week start | Select fields | Prefilled from the device |
| 4 | Intent | Three option cards | One |
| 5 | Areas | Eight checkbox rows in three parts (three, three and two) with the total and the number chosen; the rest are disabled after three | 1 to 3 |
| 6 | Experience | A 1 to 10 scale, 5 by 2, each option at least 44 px, anchors at 1 and 10 | One |
| 7, 8, 9 | Obstacle, time, tracking | Option cards | One |
| 10 | Starting point | Summary cards | |
| 11 | First habit | The habit form of flow 06 (the CSV import left the MVP), one part at a time, never in tabs; a long list of subcategories goes in parts too, and Next waits for the part on screen | One habit |
| 12 | Calendar | Connect or skip; what connecting does, then what the app never does with the two answers, in two parts | |

"Continue" is disabled until the step is valid; its tooltip says what is
missing. Steps never use tabs (owner, 29-12-2026): a step that does not fit
one screen goes in parts, shown as "Part 1 of 2" after the step.

### States

- Saving: "Continue" shows progress; a failed save keeps the screen with an
  error banner and retry.
- Under 18: the blocking screen with "Sign out" and "Delete account".
- Offline: the step is disabled with a notice (onboarding needs the
  network).
- No scroll: every step fits a 360x640 phone and a desktop window in both
  languages (`web/e2e/no-scroll.spec.ts`). A notice takes the place of the logo
  and the subtitle while it shows. The on-screen keyboard and enlarged text may
  still scroll.
- `onboarding_incomplete` at the end: the router goes to the first missing
  step.

### Accessibility and language

- Each question is the page heading; option groups are radio or checkbox
  groups with a legend; the scale is a radio group whose anchors are part of
  the accessible name of 1 and 10.
- The progress bar has a text equivalent ("Step 4 of 12").
- Spanish and English; the copy is approved with the screen designs.

### Components from `@mikairo/ui`

Onboarding template (progress, back, content, footer action), text field,
date field, password field and checklist, select field, option card group,
checkbox row group with a maximum, the 1 to 10 scale, summary card, banner,
primary and secondary buttons, the blocking screen. They are requested level
by level once the owner approves the list.

### Tests

- Unit: the step resolver (first incomplete step from `GET /me`, the
  answers and the device progress), the age computation, the starting point
  rules (`starting-plan.ts`).
- Component: each step's validation and its disabled "Continue"; the under
  18 screen; the maximum of three areas.
- End to end (`web/e2e/auth.spec.ts`, with axe): the whole flow, leaving
  midway and resuming, the under 18 block, a Google account setting its
  password.

## Changes from today

- API: `birth_date` in `User` and `UserUpdate`; the new
  `/me/onboarding-answers` and `/life-areas`; the completion check; the
  export section. Built.
- Web: today's three steps become twelve; built once the components exist.
  Until then the current web cannot finish the onboarding of a new account
  against the real API, because it sends no birth date or answers; the
  mocked web (`pnpm run dev:web`) and its tests are not affected.
