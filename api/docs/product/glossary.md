# Glossary

Last updated: 17-12-2026

Terms marked (ADR 0019) follow the owner decision of 17-12-2026; the data
model adopts them in its redesign.

Canonical names used in every Mikairo document and in code. Entity and field
names match `/docs/data-model/erd.md`. A rename happens everywhere in one change.

| Term | Definition |
|---|---|
| **Habit** | Something the user wants to do regularly (positive) or stop doing (negative). Has a kind, a title, a description, an optional category, a link type, a unit, a minimum, an optional target, a frequency, reminders and a status. Entity `Habit`. |
| **Kind** | `positive` (a habit to build) or `negative` (a habit to quit). Field `Habit.kind`, immutable. |
| **Positive habit** | It meets its **minimum** on a period when the logged value reaches it, and its **target** when the value reaches the target. |
| **Negative habit** | Unit `check`; each day is **clean** or has a **relapse** (`HabitLog.negative_status`). A day with no log counts as clean once it closes. Minimum and target do not apply. Changes with ADR 0019. |
| **Link type** | `free` (done any time, drinking water) or `calendar` (linked to one calendar series). Field `Habit.link_type`. |
| **Linked habit** | A habit with `link_type = calendar`. The only kind of habit that can have focus sessions. |
| **Free habit** | A habit with `link_type = free`. It never has focus sessions. |
| **Area** (ADR 0019) | One of the six fixed top branches of the life-area tree: Salud, Relaciones, Trabajo, Educación, Dinero, Propósito. |
| **Category** (ADR 0019) | The second level of the fixed tree, inside an area (Salud física). Users cannot create, rename or delete it. Replaces the user-created category. |
| **Subcategory** (ADR 0019) | The third level of the fixed tree: a single noun with one polarity and the units it allows (Hidratación, Tabaco). A habit sits in a subcategory or in the one user node below it. |
| **Polarity** (ADR 0019) | Build or quit, fixed per subcategory; it sets the kind of the habits under it. |
| **Limit** (ADR 0019) | The minimum of a negative habit: the most the user allows in a period. Exceeding it is a relapse. |
| **Serving** (ADR 0019) | The whole amount a repeatable habit adds per tap (a 250 ml glass). |
| **Horizon** (ADR 0019) | The span a habit or goal is evaluated on: week, biweekly, month or quarter; a habit without a goal gets 30 days by default. |
| **Goal** (ADR 0019) | A SMART objective of a weekly, monthly or quarterly horizon, at most one parent goal per period, with metrics, notes and a plan. |
| **Sub-goal** (ADR 0019) | A goal inside a parent goal, in one category of the parent's area, with its own metrics. |
| **Metric** (ADR 0019) | A measure of a goal with a minimum and a target: an outcome metric entered by the user or a process metric computed from habits and the plan. |
| **Plan** (ADR 0019) | The ordered stages, topics, subtopics and micro-tasks of a goal, with estimated minutes, handed out to the sessions of its calendar habits. |
| **Unit** | How a habit is measured: `check`, `times`, `minutes`, `hours`, `liters`, `milliliters` or `grams`. Changes with ADR 0019. |
| **Minimum** | The value a positive habit must reach in a period (per occurrence for "times per period" habits). Example: water, minimum 1.5 L. Changes with ADR 0019. |
| **Target** | Optional value a positive habit aims for, greater than or equal to the minimum. Example: water, target 2 L. Changes with ADR 0019. |
| **Frequency** | `daily` (optionally on `schedule_days`), `weekly` or `monthly` (optionally "times per period"). Changes with ADR 0019. |
| **Schedule days** | ISO weekdays (`1 = Monday`) on which a daily habit is due. |
| **Times per period** | For weekly and monthly habits: number of qualifying days needed in the period. |
| **Check-ins per day** | For unit `check`: number of check-in slots per day (`checkin_index`). Each slot can have a label (`Habit.checkin_labels`). Changes with ADR 0019. |
| **Quick add** | One of up to four values of a positive habit that Today offers as one-tap logs (`Habit.quick_adds`). Presentation only. Changes with ADR 0019. |
| **Period** | The unit of evaluation implied by the frequency: a day, a week (starting on the user's week start day) or a calendar month, in the user's timezone. Changes with ADR 0019. |
| **Check-in** | Logging a value for a habit on a date. Creates a `HabitLog`. |
| **HabitLog** | One logged value for a habit on a `local_date`, with a source (`manual` or `quick`), a client-generated id and `updated_at`. Entity `HabitLog`. |
| **Period result** | The server's evaluation of a closed period: total, met minimum, met target, protected by a freeze. Entity `PeriodResult`. |
| **Config version** | The rule fields of a habit in force from a date; edits apply from the next period. Entity `HabitConfigVersion`. |
| **Streak** | Consecutive due periods met or protected by a streak freeze, counted in the habit's frequency unit. |
| **Relapse** | A logged day on a negative habit meaning the user did what they want to quit. Breaks the streak. |
| **Clean day** | A day on which a negative habit had no relapse. |
| **Streak freeze** | A protector bought with coins and applied by the user to a closed, failed period within 48 hours: the streak continues. Entity `StreakFreeze`. Price: `STREAK_FREEZE_PRICE`; at most `STREAK_FREEZE_MAX_AVAILABLE` (3) available at a time. Changes with ADR 0019. |
| **Coins** | The gamification currency. Earned when a period closes meeting the minimum (`COINS_PER_MINIMUM`) and the target (`COINS_PER_TARGET`), spent on streak freezes. Every movement is a `CoinTransaction`. Changes with ADR 0019. |
| **Wallet** | The user's coin balance, available freezes and their maximum (`GET /wallet`). |
| **Archive** | Where a habit goes after 30 consecutive met periods (`archived_reason = auto_consolidated`) or by hand (`manual`). It never appears in the Today view. With **keep logging** on (default) it stays loggable and evaluated; with it off it is paused (R8). Changes with ADR 0019. |
| **Keep logging** | `Habit.keep_logging`, the Archive switch that decides whether an archived habit still accepts logs and sessions and is evaluated (R8). Changes with ADR 0019. |
| **Milestone** | An in-app congratulation at 7, 14, 30, 90, 180 and 365 streak days, once per threshold and per streak. Entity `Milestone`. |
| **Notification** | An in-app message: milestone, habit consolidated, weekly report, calendar sync error, calendar link broken. Entity `Notification`. |
| **Session** (focus session) | A pomodoro-style block of work on a linked habit, `timer` or `manual`; only focused seconds count. Entity `FocusSession`. Changes with ADR 0019. |
| **Focus preset** | A saved session configuration: the read-only defaults 25/5 and 50/10 plus custom ones. Entity `FocusPreset`. |
| **Calendar connection** | The user's read-only authorization for Google Calendar, with encrypted tokens. Entity `CalendarConnection`. |
| **Calendar source** | One calendar of the connected account, included or not. Entity `CalendarSource`. |
| **Calendar series** | A recurring event, or a single event, a habit can link to. Entity `CalendarEventSeries`. |
| **Calendar block** | One cached occurrence of a series. Entity `CalendarEventInstance`. |
| **Broken link** | A linked habit whose series disappeared (`calendar_link_broken`); history is kept. |
| **Week header** | Week number and date range from the user's week start day. Example: "Week 46 · Nov 9 to 15". |
| **Weekly report** | An in-app summary generated when the user's week closes. Entity `WeeklyReport`. Changes with ADR 0019. |
| **Outbox** | The client queue of offline log and session operations, replayed through `/sync/push`. |
| **Last-write-wins** | The sync conflict rule: the version with the latest `updated_at` is kept. |
| **Today view** | The main screen: active habits due today in priority order, with quick check-in and the days of the current week (`GET /today`). Archived habits never appear. |
| **Onboarding** | The first-run steps after sign in; finished once per account (`User.onboarding_completed_at`). |
| **MVP** | The only scope under construction until it is complete. Defined in `mvp-scope.md`. |
| **Phase 2 / Phase 3+** | Everything else, listed only in `/docs/roadmap.md`. |
| **Lúmina OS** | The internal back-office of Lúmina W. It reads account and activity facts of Mikairo through the internal commercial API; it is not part of the product and users never see it. |
| **Internal commercial API** | The read-only namespace `/internal/commercial/v1/` that only Lúmina OS can call (ADR 0015, `/docs/api/internal-commercial.md`). Not the public API. |
