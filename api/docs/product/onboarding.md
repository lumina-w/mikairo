# Onboarding redesign

Status: definition closed by the owner on 18-12-2026, except the exact copy
of each screen (es and en), which is written and approved with the screen
designs. Not implemented. `mvp-scope.md` §1 and rule R31 already carry it;
the contract (`api/openapi.yaml`) changes before the code.

## Contents

- [Current onboarding](#current-onboarding)
- [Goal](#goal)
- [Decisions taken](#decisions-taken)
- [Proposed flow](#proposed-flow)
- [Under 18](#under-18)
- [Answers after onboarding](#answers-after-onboarding)
- [Starting point rules](#starting-point-rules)
- [Dependency on the life-area tree](#dependency-on-the-life-area-tree)
- [Changes by layer](#changes-by-layer)
- [Verification](#verification)
- [Still to write](#still-to-write)

## Current onboarding

After sign up (email or Google), `RequireOnboarded` sends an account with
`onboarding_completed_at` null to `/welcome/preferences`. The flow is:
preferences (language, timezone, week start), first category and habit (or
CSV import), and the optional calendar connection
(`ui/docs/design/docs/screens.md`, artboards 3h to 3n).

## Goal

An onboarding in the style of nutrition apps such as Fitia: personal data
plus a short set of profiling questions that get to know the user and
personalize how they start. Answers only drive deterministic suggestions; no
AI (the AI chatbot is Phase 2).

## Decisions taken

Owner decisions of 18-12-2026:

- **No phone number.** No MVP feature uses it (no SMS, no WhatsApp), and
  Law 1581 requires a purpose for every data item. It comes back only with a
  feature that needs it.
- **Birth date is mandatory**, the age is computed from it and the minimum
  age is 18. Habits may be health data (sensitive), and data of minors in
  Colombia needs the authorization of a parent or guardian.
- **Password twice, also for Google accounts.** An account created with
  Google sets a password during onboarding.
- **Profiling questions:** intent (build, quit or both), experience from 1
  to 10, areas to focus on, main obstacle, daily time available and how the
  user tracks habits today.
- **Every step except the calendar is mandatory.** Steps 1 to 11 have no
  skip action.
- **Answers stay editable** in Settings › Profile, which also shows the
  starting point again. Editing never changes existing habits or goals: it
  only recomputes the starting point and its suggestions.
- **The whole flow is bilingual** (es and en), like the rest of the app.

## Proposed flow

One question per screen, a progress bar at the top and "Continue" at the
bottom. Each screen saves when the user continues, so leaving and coming
back resumes at the first incomplete step.

| # | Route | Screen | Skippable |
|---|---|---|---|
| 1 | `/welcome/profile` | **Your details**: name (prefilled from `display_name`, editable), email (read only, already verified), birth date (native date picker) with the computed age next to it | No |
| 2 | `/welcome/password` | **Create your password**: password and repeat, with `PasswordRequirements`. Only when `has_password` is false (Google accounts). Uses allauth `authPasswordChange`, which already lets a Google-only account set its first password without the current one | No |
| 3 | `/welcome/preferences` | Language, timezone and week start (the current step, unchanged) | No |
| 4 | `/welcome/intent` | **What do you want to do?**: build habits, quit habits or both (`RadioCard`) | No |
| 5 | `/welcome/areas` | **Which areas do you want to focus on?**: 1 to 3 of the eight areas: Salud, Relaciones, Trabajo, Educación, Dinero, Propósito, Ocio and Hogar (`CheckboxListRow`, at most 3) | No |
| 6 | `/welcome/experience` | **How much experience do you have building or quitting habits?**: a 1 to 10 scale in a 5 by 2 grid (each option at least 44 px), anchored "I have never kept one" (1) and "I have several stable habits" (10) | No |
| 7 | `/welcome/obstacle` | **What has held you back the most?**: lack of time, motivation, forgetting or consistency | No |
| 8 | `/welcome/time` | **How much time a day can you give it?**: 5, 15, 30 or more than 60 min | No |
| 9 | `/welcome/tracking` | **How do you track your habits today?**: I do not, on paper or in another app | No |
| 10 | `/welcome/plan` | **Your starting point**: personalized summary ([rules](#starting-point-rules)) | No (only "Continue") |
| 11 | `/welcome/first-habit` | First habit (the current step). Done when at least one habit is created or imported by CSV. If step 9 is "another app", the import is highlighted | No |
| 12 | `/welcome/calendar` | Connect the calendar (the current step). Finishing it sets `onboarding_completed` | Yes |

"Continue" stays disabled until the answer is valid, and "Back" lets the user
change an earlier answer. Only the calendar is skippable, because it needs a
Google account.

The email sign up form also gets a "Repeat password" field (today only the
password reset has it).

## Under 18

An underage birth date is rejected by the API with 422 `age_below_minimum`
and is not stored. The screen explains that the app is for adults and offers
"Sign out" or "Delete account" (the existing `DELETE /me`). No habit exists
yet, because step 1 cannot be skipped. Settings can correct the birth date
later with the same check.

## Answers after onboarding

Settings › Profile lists the personal details, the six answers and the
starting point. Each answer can be edited with the same validation as its
step. Saving recomputes the starting point and shows its suggestions (for
example, with 5 minutes a day, to lower a minimum). Nothing already created
changes.

## Starting point rules

Fixed rules in a pure web module (`starting-plan.ts`) with tests:

- **Level** from the experience answer: 1 to 3 is beginner (start with one
  habit and a very small minimum), 4 to 7 intermediate (two habits), 8 to 10
  advanced (up to three).
- **Daily time:** with 5 or 15 min the suggested minimum is 2 to 5 min; more
  time suggests a higher minimum. It is helper text in the first habit form
  only: the app proposes no predefined habits (owner decision of
  17-12-2026).
- **Obstacle:** forgetting suggests turning on reminders, time suggests
  connecting the calendar, motivation highlights coins and streaks, and
  consistency explains the streak freeze.
- **Intent and areas:** set which polarity and which areas come first in the
  first habit step.

Every question is mandatory, so the summary always has complete data.

## Dependency on the life-area tree

The first habit step uses the life-area tree (`life-area-tree.md`), whose
content the owner approved on 18-12-2026. It is seeded once its English
names and suggested values are approved. Steps 1 to 10 can be built first
and keep the intent and areas stored; step 11 filters the tree by the chosen
areas and polarity in the tree work.

## Changes by layer

Contract first, in this order.

1. **Docs**
   - Done on 18-12-2026: `mvp-scope.md` §1 (minimum age 18, password for
     Google accounts, mandatory questions, editable answers) and rule R31 of
     `business-rules.md`.
   - `glossary.md` and `api/docs/data-model/erd.md`.
   - `api/docs/privacy/privacy-requirements.md`: a row for the birth date
     (age verification) and one for the answers (personalized start).
     Neither is sent to Lúmina OS.
   - `ui/docs/design/docs/screens.md`, the strings in `ui/docs/design/i18n`
     (es and en) and the decision in `ui/docs/design/decisions.md`.
2. **Contract** (`api/openapi.yaml`, `api/docs/reference/endpoints.md`)
   - `birth_date` in `Me` and `MeUpdate`, with the problem
     `age_below_minimum`.
   - A new resource, `GET/PATCH /me/onboarding-answers`: `intent`,
     `focus_areas[]` (enum of the eight areas, 1 to 3), `experience_level`
     (1 to 10), `main_obstacle`, `daily_minutes` and `current_tracking`.
     Nullable while the flow is in progress, since each step saves one
     answer.
   - `onboarding_completed: true` is rejected with 422
     `onboarding_incomplete` when the birth date, the password, any answer
     or at least one habit is missing, so the steps cannot be skipped through
     the API.
3. **API** (`api/accounts/`)
   - `User.birth_date` (date, null) and an `OnboardingAnswers` model one to
     one with the user, in one migration with a descriptive name.
   - Age check in `services/profile.py`, computed in the user's timezone.
   - A thin view scoped to `request.user`.
   - An export section in `services/export.py` and the registry; deletion
     cascades.
   - Tests in `accounts/tests/`.
4. **Web**
   - `pnpm run web:types`.
   - Split `web/src/features/onboarding/onboarding-page.tsx` into one file
     per step.
   - Routes in `web/src/app/routing/router.tsx`: a step is complete when its
     answer exists on the server; the app resumes at the first incomplete
     step.
   - A configurable step count in `OnboardingTemplate`.
   - Screens composed from existing components (`RadioCard`,
     `CheckboxListRow`, `TextField`, `PasswordRequirements`, `ProgressBar`).
     The 1 to 10 scale becomes a new molecule in `@mikairo/ui`, with its
     story, if `RadioGroup` cannot compose it.
   - The pure module `starting-plan.ts` and its tests.
   - The repeat password field in `register-page.tsx` and `schemas.ts`.
   - The birth date in Settings.
   - Mocks in `web/src/mocks/handlers/me.ts`.

## Verification

- `pnpm --filter api run test` (age check, answers scoped to their owner,
  export) and `pnpm --filter api run test:coverage`.
- `pnpm run db:check` and `pnpm run api:openapi:check`.
- `pnpm --filter web run api:check`, `test` and `test:e2e`: extend
  `web/e2e/auth.spec.ts` with the whole flow, the underage block and axe.
- `pnpm run lint`, `format:check`, `typecheck`, `test` and `build` for the
  whole repository.
- Manual run on the local stack: email sign up (verification through
  Mailpit), complete the onboarding, leave midway and come back, and try an
  underage birth date. Google sign up needs the OAuth client registered for
  `http://localhost:5174`.

## Still to write

- The exact copy of each screen, question and option, in es and en: written
  by the team and approved by the owner with the screen designs.
