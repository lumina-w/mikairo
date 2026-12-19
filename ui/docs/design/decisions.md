# Design decisions

Last updated: 19-12-2026

Where the visual design handoff of this folder (first delivery, 09-11-2026)
differs from the product rules, the owner decided which one wins. Each entry
names the design text, the decision, its date and the source that rules. The
handoff files themselves are not edited: when they disagree with an entry
below, the entry wins. Rules are in `/docs/product/business-rules.md`, the
contract in `/docs/api/openapi.yaml`.

## 1. Coins and the streak freeze

- **Design:** `docs/screens.md` ("Coins"): "+2 when the minimum is reached",
  "+5 when the goal is reached", "+10 per completed session", coins per
  milestone (7 → +20 up to 365 → +250), "Shield: costs 50, max 3. It is
  consumed automatically when the period closes with a miss."; `README.md`
  and `docs/components.md` repeat +2, +5 and +10; `StreakShield` buttons
  "Comprar por 50".
- **Decision:** the rules stay. Coins are `COINS_PER_MINIMUM` (5) for a
  period that closes with its minimum and `COINS_PER_TARGET` (5) extra when it
  also closes with its target, granted when the period closes; sessions and
  milestones earn no coins. The freeze costs `STREAK_FREEZE_PRICE` (100) and
  is applied by the user to a closed, failed period within 48 hours, never
  automatically. The design's maximum is kept: at most
  `STREAK_FREEZE_MAX_AVAILABLE` (3) available freezes
  (`freeze_limit_reached`). The PWA reads every amount from `GET /meta/enums`
  and `GET /wallet` instead of the design numbers.
- **Date:** 10-11-2026.
- **Source:** R18, R19, `/docs/VARIABLES.md`.

## 2. Onboarding completion

- **Design:** `docs/screens.md`, `User.onboardingDone`.
- **Decision:** adopted as `User.onboarding_completed_at` (date-time,
  nullable), set with `PATCH /me` `{"onboarding_completed": true}`. A user
  without it is sent to `/welcome/preferences` after sign in.
- **Date:** 10-11-2026.
- **Source:** `/docs/api/openapi.yaml` (`User`, `UserUpdate`).

## 3. Category colors

- **Design:** the 12 swatches of `ColorPicker` (`docs/components.md`) and the
  category tokens of `tokens/`.
- **Decision:** the contract follows the design. `CategoryColor` is `blue`,
  `indigo`, `violet`, `fuchsia`, `rose`, `orange`, `amber`, `lime`, `green`,
  `teal`, `cyan`, `slate`, each mapped to the token of the same name. Stored
  colors of the earlier palette move `red` to `rose`, `yellow` to `indigo`
  and `pink` to `fuchsia`.
- **Date:** 10-11-2026.
- **Source:** `/docs/api/openapi.yaml` (`CategoryColor`).
- **Superseded 19-12-2026:** user categories left the product with the
  life-area tree (ADR 0020), `CategoryColor` is no longer in the contract and
  the twelve category tokens were removed from `tokens.json`.

## 4. Check-in segments and quick adds

- **Design:** `docs/components.md`, `HabitCard` props `segments` (labels such
  as "Mañana", "Tarde", "Noche") and `quickAdds` (for example 250 and 500 ml).
- **Decision:** adopted as presentation fields of the habit, outside the
  versioned rule fields: `Habit.checkin_labels` (one label per check-in, 1 to
  24 characters) and `Habit.quick_adds` (1 to 4 values, positive habits only).
- **Date:** 10-11-2026.
- **Source:** R3, `/docs/api/openapi.yaml` (`Habit`, `HabitCreate`,
  `HabitUpdate`).

## 5. Weekly report: best streak and share of days

- **Design:** `docs/screens.md`, `/report/:isoWeek`: "best streak" and the
  share of days with the minimum; `README.md`: the report "becomes available
  on the last day of the user's week, at 19:00".
- **Decision:** the payload gains `best_streak` per habit and in the summary,
  plus `days_due` and `days_met` of the daily habits. The report keeps the
  timing of R11: generated right after the week closes, at local midnight,
  never at 19:00 of the last day (see entry 9 for the alert).
- **Date:** 10-11-2026.
- **Source:** R11, `/docs/api/openapi.yaml` (`WeeklyReportPayload`,
  `WeeklyReportHabit`).

## 6. Today week strip

- **Design:** the "Esta semana" aside of the desktop Today screen.
- **Decision:** `GET /today` returns `week_days` (seven days with `due`,
  `met` and `completion_rate`), so the PWA needs no extra `GET /week` call.
- **Date:** 10-11-2026.
- **Source:** R12, `/docs/api/openapi.yaml` (`Today`).

## 7. Events this week per calendar

- **Design:** `i18n/*/settings.json`, `eventsThisWeek`
  ("{{count}} eventos esta semana").
- **Decision:** adopted as `CalendarSource.events_this_week`.
- **Date:** 10-11-2026.
- **Source:** `/docs/api/openapi.yaml` (`CalendarSource`),
  `/docs/architecture/calendar-integration.md`.

## 8. Account deletion confirmation

- **Design:** `i18n/es/settings.json`, `delete2Body` "Escribe ELIMINAR para
  confirmar." and `confirmWord` "ELIMINAR"; `docs/screens.md` "type
  ELIMINAR/DELETE".
- **Decision:** superseded. The user types the account email
  (`confirm_email` of `DELETE /me`) after a recent reauthentication.
- **Date:** 10-11-2026.
- **Source:** `/docs/product/mvp-scope.md` item 15,
  `/docs/privacy/privacy-requirements.md`, `/docs/api/openapi.yaml`
  (`AccountDeletionRequest`).

## 9. Device alerts

- **Design:** the Settings alert toggles of `mikairo-archivo-ajustes-estados`
  (end of focus and break, "Reporte semanal" with the label "Domingo, 19:00").
- **Decision:** the two toggles are synced account preferences,
  `User.notify_focus_phase_end` and `User.notify_weekly_report` (default on).
  The alerts are still fired locally by the PWA (no server push in the MVP).
  The weekly report alert fires at 09:00 local time on the first day of the
  new week, when the report already exists; its label follows the user's week
  start day instead of "Domingo, 19:00".
- **Date:** 10-11-2026.
- **Source:** R11, `/docs/api/openapi.yaml` (`User`),
  `/docs/architecture/frontend-architecture.md`.

## 10. Archived habits and "keep logging"

- **Design:** `i18n/es/archive.json`, `keepLogging` "Seguir registrando" with
  `keepLoggingHelp` "Sigue sumando a la racha, sin aparecer en Hoy";
  `i18n/es/milestones.json`, button `keepLogging` "Seguir registrándolo en
  Hoy" of the consolidated habit modal.
- **Decision:** the Archive switch is adopted as `Habit.keep_logging`
  (default on): an archived habit never appears in Today; with the switch on
  it is still logged and evaluated, with it off its evaluation is paused and
  new logs answer `habit_logging_off`. The milestone button text that keeps
  the habit "en Hoy" is superseded: the button is reworded, or wired to the
  same switch, so it never promises a place in Today. A habit with the switch
  on is logged from the Archive view, with the same controls as Today (the
  design has no logging control there; composed from the existing ones).
- **Date:** 10-11-2026.
- **Source:** R7, R8.

## 11. Password requirements

- **Design:** `i18n/es/auth.json`, `length` "Al menos 8 caracteres" and `mix`
  "Una letra y un número" (en: "At least 8 characters", "A letter and a
  number").
- **Decision:** superseded. Passwords need at least 12 characters and no
  composition rules; the signup and reset screens show only the length rule.
- **Date:** 10-11-2026.
- **Source:** SR-3 in `/docs/security/security-requirements.md`.

## 12. Calendar disconnect help

- **Design:** `i18n/es/settings.json`, `calendar.disconnectHelp` "Si lo
  desconectas, tus hábitos vinculados pasan a libres y Sesiones queda
  bloqueado hasta reconectar." (en: "linked habits become free habits").
- **Decision:** superseded. Disconnecting breaks the link of the linked
  habits: they keep their link type and history and show the broken link
  state until the user relinks them or makes them free. The PWA overrides the
  string (es: "Si lo desconectas, tus hábitos vinculados pierden su bloque,
  conservan su historial y Sesiones queda bloqueado hasta reconectar.").
- **Date:** 10-11-2026.
- **Source:** R14.

## 13. Sensitive data consent in Settings

- **Design:** none. `/settings/privacy` (15g) has export, policy and the
  account deletion; the signup help says the consent can be withdrawn in
  Settings.
- **Decision:** the privacy screen gains a switch row for the sensitive data
  consent (`User.sensitive_data_consent`), composed from the existing
  `ListRow` and `Switch`, with a short explanation that withdrawing deletes
  no data. Withdrawing opens a `ConfirmDialog` first; giving it again saves
  at once. No new tokens or components.
- **Date:** 10-11-2026.
- **Source:** `/docs/privacy/privacy-requirements.md` (consent flow, item 5),
  `/docs/api/openapi.yaml` (`UserUpdate`).

## 14. Cancelling an account deletion at sign-in

- **Design:** none; the handoff only has the two deletion steps.
- **Decision:** a sign-in on an account pending deletion opens a dialog on
  the auth screen, composed from `ConfirmDialog`: "Tu cuenta se eliminará el"
  and the date, with **Cancelar la eliminación** and **Salir**. It reuses the
  auth template, buttons and dialog of the handoff.
- **Date:** 10-11-2026.
- **Source:** `/docs/privacy/privacy-requirements.md` ("Account deletion and its
  cancellation"), `/docs/api/openapi.yaml` (`/auth/restore`).
