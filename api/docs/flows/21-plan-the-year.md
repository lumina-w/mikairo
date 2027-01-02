# Flow 21. Plan the year

Status: approved by the owner on 28-12-2026. Built on 28-12-2026: the
`vision` app of the API and `src/features/vision/` of `web`.

The user builds the vision of a calendar year: objectives with images in the
eight areas, split into checkpoints ("etapas" in Spanish). When the planning
window of a checkpoint opens, its goal and habits are created from it. Tasks,
routines, savings and the quarterly review are flows 22 to 25. Rules: R32 to
R34 of `api/docs/product/business-rules.md`, item 19 of
`api/docs/product/mvp-scope.md` and ADR 0021 sections 1 to 4.

## Contents

<!-- toc -->
- [Journey](#journey)
- [What exists and what changes](#what-exists-and-what-changes)
- [API](#api)
  - [Validation and errors](#validation-and-errors)
  - [Jobs and notices](#jobs-and-notices)
  - [Tests](#tests)
- [Web](#web)
- [Owner decisions](#owner-decisions)
- [How it is built (28-12-2026)](#how-it-is-built-28-12-2026)
<!-- tocstop -->

## Journey

1. **Start.** Goals opens on the Vision tab. Without a vision for the year it
   offers "Create my vision". The year is the current one or the next one.
2. **Cover.** An image, a title (up to 60 characters) and a description (up to
   160), all optional. Without a title, the description takes its place.
3. **Add an objective.**
   - Area (one of the eight) and type: material, physical, measurable, or
     experience or achievement.
   - Title: 3 to 80 characters, no digits, as goals (R24). Quantities go in
     the measure.
   - "Why it matters": mandatory, up to 500 characters. How it is verified:
     optional, up to 500.
   - Deadline: any day of the year, 31 December by default.
   - Priority: high, normal or low. A high one is marked on its card.
   - Up to 3 images; the first one is the card's image. Each one carries a title
     (up to 80 characters) and a description (up to 280), both mandatory. The
     form takes the first one and the detail the other two. An image saved
     before this rule stays, and its card says what it lacks.
4. **Measure**, by type:

   | Type | Measure |
   |---|---|
   | Material | Model (optional text), price, and amount saved so far |
   | Physical, measurable | Unit, starting value, minimum and target, up or down |
   | Experience or achievement | None: it is marked as achieved, with its date |

   The current value comes from the total of one linked habit or from values
   the user records, one per day, as goal readings do.
5. **Split into checkpoints.** Half-years, quarters and months up to the deadline,
   each with the value expected at its end, or a text for an experience. The
   app proposes an even split of the measure and the user edits it. A
   checkpoint is optional: an objective may have only some of them, as long as
   each quarter and each month of the year has one of any objective (R33).
6. **Wait.** A checkpoint shows "Opens on 28 June" until its planning window.
7. **Plan it.** A quarter or a month offers its habits, tasks and routine from the
   window on, and a quarter can become a main objective only ahead of it:
   - **Create a habit** (flow 06), of any area, build or quit, free or
     calendar. It starts on the first day of the period, or today if the
     period already started.
   - **Link a habit** that already exists.
   - **Make it a main objective** (flow 13), only a quarter, prefilled with the
     objective's area, texts and measure. The quarter takes up to 3, created
     during the quarter before and at least 48 hours before it starts (R34).
8. **Follow.** The board shows each card with its progress against the
   expected pace. The detail shows the reason, how far it has come, how each
   module goes, the checkpoints, the details and the reference images.
9. **Checkpoint ends.** The day after its last day it closes as reached or not
   reached, with its value, and pays nothing.
10. **Achieve, drop or delete.** An objective is achieved once it is met (flow
    27, decision 3), or the user drops it with an optional note. Both leave the count of five and stay
    visible under a filter.

## What exists and what changes

| Today | After this flow |
|---|---|
| Nothing above the quarter | New `vision` app: `Vision`, `Objective`, `ObjectiveReading`, `VisionImage` and `Checkpoint` |
| A habit links to a goal of its branch | `Habit.checkpoint`, exclusive with `Habit.goal`, without the branch rule |
| A calendar habit needs a goal | It needs a goal or an open checkpoint |
| A goal belongs to nothing | `Goal.checkpoint`; its habits skip the branch rule |
| A linked habit's horizon is its goal's period | Also its checkpoint's period |
| A goal is created for the current or next period | A month or a week, unchanged, except one for an objective: the current period, or the next one inside its window. A quarter, only the next one, at least 48 hours before it starts (R34) |
| The profile photo is the only image | Vision images follow the same path: checked, re-encoded as WebP without metadata, kept in the database, served only to their owner |

- **Turning a checkpoint into the goal** moves its habits to that goal. While
  the goal is active the checkpoint shows it and takes no habits of its own.
- **When a checkpoint closes**, free habits start a 30-day horizon and
  calendar habits stay linked and flagged "Choose a new goal", as in flow 14.
- **Achieving or dropping an objective** leaves its open goal running until it
  closes, so a goal cannot dodge its penalty (flow 13, decision 3).

## API

Contract first: `api/openapi.yaml` and `api/docs/reference/endpoints.md`.

| Operation | Purpose |
|---|---|
| `GET /visions/{year}` | The vision with objectives, checkpoints, progress and linked goal and habit ids |
| `PUT /visions/{year}` | Create it or edit its title and description (`phrase`) |
| `POST /visions/{year}/objectives` | Create an objective with its measure and checkpoints (`Idempotency-Key`) |
| `GET`, `PATCH`, `DELETE /objectives/{id}` | Read, edit (`If-Unmodified-Since`) or delete |
| `POST /objectives/{id}/achieve`, `/drop`, `/reopen` | Change its state |
| `GET`, `POST /objectives/{id}/readings`, `DELETE /objective-readings/{id}` | Recorded values, one per day |
| `POST /objectives/{id}/checkpoints`, `PATCH`, `DELETE /checkpoints/{id}` | Checkpoints |
| `POST /objectives/{id}/checkpoints/bulk` | Several checkpoints at once, all or nothing |
| `PUT`, `DELETE /visions/{year}/cover`, `POST /objectives/{id}/images`, `GET`, `PATCH`, `DELETE /vision-images/{id}` | Images, multipart; `PATCH` takes their title and description |
| `POST /goals` | Gains `checkpoint` |
| `POST /habits`, `PATCH /habits/{id}` | Gain `checkpoint` |

Visions, objectives and checkpoints join the sync pull for offline reading.
Every write of this flow is online (R30), and is refused with
`sensitive_consent_required` while that consent is withdrawn.

### Validation and errors

| Case | Answer |
|---|---|
| A year that is not the current or the next one | `422 vision_year_invalid` |
| Any change of an objective, a value, an image, the cover or the savings of a year that ended, except its last review and its balance | `409 vision_year_closed` |
| A sixth active objective in an area, on create, move or reopen | `422 objective_limit_reached` with `limit` |
| Title with digits, values out of order, or a measure that does not fit the type | `400 validation_error` on the field |
| Two checkpoints of an objective for the same period, or one after the deadline | `409 checkpoint_period_taken`, `422 checkpoint_period_invalid` |
| Creating or linking a habit before the window | `422 checkpoint_not_open` with `opens_on` |
| Same, on a half-year, a closed checkpoint or one that already has its goal | `422 checkpoint_not_plannable` |
| Making it a main objective of the quarter before the previous quarter, or less than 48 hours before it starts | `422 goal_period_invalid`, with `closes_on` when it is late (R34) |
| The quarter already has 3 parent goals | `422 goal_limit_reached` (R34) |
| `goal` and `checkpoint` on the same habit | `400 validation_error` on `checkpoint` |
| Changing or deleting a checkpoint that has ended | `409 checkpoint_closed` |
| Deleting the only one of a quarter or a month that has not ended | `409 checkpoint_required` |
| Editing or recording a value on an objective that is not active, except a value from the offline queue on an achieved one | `422 objective_not_active` |
| Achieving one that is not met | `422 objective_not_met` |
| Recording a value on an achievement, or when a habit counts it | `422 objective_computed` |
| Deleting an objective with a calendar habit or an active goal | `409 objective_in_use`, whose `detail` names the goals |
| A fourth image, a wrong file, one too large or one without its title or description | `422 image_limit_reached`, `400 validation_error`, `413 payload_too_large`, `400 validation_error` on `title` or `description` |

### Jobs and notices

- The hourly job closes ended checkpoints once and recomputes progress.
- `checkpoint_window_open` when a window opens, and `checkpoint_unplanned` the
  day before the period if nothing was created. One notice per period groups
  all its checkpoints.

### Tests

- Windows in the user's timezone: 27 June closed, 28 June open; the month and
  week goals under a checkpoint; a week that starts on Sunday.
- Nothing due, logged, paid or shown in Today before the first day.
- The limit of five, freed by achieving, dropping and deleting.
- A habit of another area counts for the checkpoint and is reported in its
  own area.
- Up to 3 parent goals per quarter with several open checkpoints; only they pay.
- Progress up, down and by habit total; closing twice changes nothing.
- Images: owner only (another user gets 404), no metadata left, export and
  purge.
- Every route refuses anonymous callers and answers 404 for another user's
  object.

## Web

- **Routes:** `/goals` opens on the Vision tab, the same on mobile and desktop,
  and `?year=` chooses the year (`/goals/vision/:year?` leads there);
  `/goals/vision/objectives/:id`; and the cover and the objective forms as
  dialogs, like the goal form.
- **Board:** cover, year progress and the cards. Filters by area, type,
  quarter and state.
- **Objective detail:** "Edit" in the title line and achieve, drop, delete or
  save for it in "More actions". The cover carries the reason, the pace and the
  deadline. Below: "Cuánto llevas" beside its values, "Cómo avanza", the
  checkpoints by half-year, the details that have text and up to 3 reference
  images, each with its title and description: three columns on a computer, two
  on a tablet and one on a phone. Adding one opens a dialog with its preview and
  both texts, and nothing is saved until "Add". On a computer the details use two
  columns. A year that ended has no actions.
- **States:** no vision, empty area, checkpoint locked, open or closed, no
  image (area colour and icon), offline (read only).
- **New `@mikairo/ui` components** (approved on 28-12-2026): `VisionCover`,
  `ObjectiveCard`, `ImagesField` and `CheckpointTimeline`. The rest existed: tabs, step dialog, metric row, progress bar, goal pace row,
  habit row, chip group, filter sheet and empty state.

## Owner decisions

Approved on 28-12-2026:

1. The stages of a session backlog are "sección". A checkpoint was called
   "etapa" in Spanish until 01-01-2027; now it is an objective of its period:
   "Objetivo del semestre", "Objetivo del trimestre" or "Objetivo del mes".
2. A calendar habit may link to an open checkpoint, without a goal.
3. Up to 3 images per objective, plus the cover.
4. An objective may end on any day.
5. Planning is online. Ticking tasks and routine items and recording
   contributions work offline (flows 22 to 24).
6. Vision lives inside Goals, as its first tab. Replaced on 28-12-2026 by
   [flow 26](26-vision-module.md): it is its own module.
7. The vision is created for the current or the next year, so at most two
   consecutive years are open.
8. A checkpoint turned into the goal of the quarter moves its habits to it.
   Deleting that goal before its period starts gives them back.
9. An objective may be deleted unless a calendar habit hangs from it or an
   active goal is for it, of any horizon (R34).
10. Images are kept in the database, at most 300 KB each after re-encoding. A
    full year (40 objectives with 3 images and the cover) takes about 36 MB
    per user, which also enters every backup.
11. Dropping or achieving an objective does not close its active goal.
12. The cover has a title and a description in place of one phrase (owner,
    31-12-2026). What was written as the phrase is now the description, and
    shows large while there is no title. In the form the image goes first and
    large, and "Change image" replaces it in one step.

## How it is built (28-12-2026)

- `vision/services/`: `visions.py` (vision, objectives, values),
  `checkpoints.py` (window, planning, closing, notices), `progress.py`,
  `images.py` and `export.py`. `core/images.py` holds the checks shared with
  the profile photo.
- The hourly job (`user_evaluated`) closes ended checkpoints and writes the
  notices; `habit_evaluated` refreshes the objectives a habit counts for.
- A habit created under the vision starts on the first day of its period, so
  Today, the evaluation, the streaks and the coins need no special case.
- `Goal.checkpoint` is inherited by sub-goals, by the goals under it and by the
  goal that reschedules it, which lifts the branch rule for their habits.
- An objective counts from 1 January, or from the day it is created. A habit's
  total is added to the starting value from that day to the deadline.
- An achievement's checkpoint is reached when it is marked `done` or its
  objective was achieved by then; a measured one, when its value reaches the
  expected one.
- The type of an objective never changes, and its unit only while it has no
  recorded values.
- In December, someone with no vision for the year that ends starts at the next
  one. The board starts with the active objectives; the rest is under a filter.
- Images are shrunk on the device to 1280 px and sent one by one after the
  objective is created: one that fails does not undo it.
- `/habits/new` and `/goals/new` take `objective` and `checkpoint`: the form
  then has the period decided, and the goal starts with the objective's area,
  texts and measure.
- Offline, the board and the detail open from the last answer of the API, or
  from the pulled tables when they were never opened, without the images.
