# Glossary

Last updated: 29-12-2026

Terms marked (ADR 0019) follow the owner decision of 17-12-2026 and terms
marked (ADR 0020) those of 18-12-2026; the data model implements them. Terms
marked (ADR 0021) those of 28-12-2026; all of them are built.

Canonical names used in every Mikairo document and in code. Entity and field
names match `api/docs/data-model/erd.md`. A rename happens everywhere in one change.

| Term | Definition |
|---|---|
| **Habit** | Something the user wants to do regularly (positive) or stop doing (negative). Has a kind, a title, a description, a subcategory (required), an optional label and goal, a link type, a unit, a minimum, a target, a frequency, reminders and a status. Entity `Habit`. |
| **Kind** | `positive` (a habit to build) or `negative` (a habit to quit). Field `Habit.kind`, immutable. |
| **Positive habit** | It meets its **minimum** on a period when the logged value reaches it, and its **target** when the value reaches the target. |
| **Negative habit** | A habit to quit, in a subcategory of polarity `quit` (ADR 0019). Its `minimum` is the limit and its `target` a lower value (default 0): a day at or under the target meets the target, at or under the limit the minimum, above the limit it fails. A day with no log counts as at the target once it closes. |
| **Link type** | `free` (done any time, drinking water) or `calendar` (linked to one calendar series). Field `Habit.link_type`. |
| **Linked habit** | A habit with `link_type = calendar`. The only kind of habit that can have focus sessions. |
| **Free habit** | A habit with `link_type = free`. It never has focus sessions. |
| **Area** (ADR 0020) | One of the eight fixed top branches of the life-area tree: Salud, Relaciones, Trabajo, Educación, Dinero, Propósito, Ocio, Hogar (`life-area-tree.md`). |
| **Category** (ADR 0019) | The second level of the fixed tree, inside an area (Salud física). Users cannot create, rename or delete it. Replaces the user-created category. |
| **Subcategory** (ADR 0020) | The third level of the tree: a single noun with one polarity and the units it allows (Hidratación, Nicotina). A repeatable, countable behavior, never an emotion, a state or a one-off achievement. Factory or "Otro". A habit always sits in one. |
| **"Otro" subcategory** (ADR 0020) | A subcategory the user creates in the "Otro" slot of a category: one word, a noun, polarity chosen once, unique by name key, private and reusable, every unit allowed (R22). |
| **Label** (ADR 0020) | Level 4: a free name of up to 30 characters (a project or a person), created once and reused under any subcategory, at most one per habit, with no units (R23). |
| **Name key** (ADR 0020) | The normalized form that decides uniqueness of labels, "Otro" subcategories and habit titles: lowercase, accents stripped except ñ, single spaces. Labels and "Otro" subcategories refuse digits and special characters; a habit title's key ignores punctuation and its digits are refused (R24). |
| **Polarity** (ADR 0019) | Build or quit, fixed per subcategory; it sets the kind of the habits under it. |
| **Limit** (ADR 0019) | The minimum of a negative habit: the most the user allows on a due day; the app calls it "maximum". Exceeding it is a relapse. |
| **Serving** (ADR 0019) | The whole amount a repeatable habit adds per tap (a 250 ml glass). |
| **Horizon** (ADR 0019) | The span a habit or goal is evaluated on: week, biweekly, month or quarter; a habit without a goal gets 30 days by default. |
| **Goal** (ADR 0019) | A SMART objective of a weekly, monthly or quarterly horizon, at most three parent goals per period, with metrics, notes and a plan. The quarterly one is called a quarterly objective in the app (R34). |
| **Sub-goal** (ADR 0019) | A goal inside a parent goal, in one category of the parent's area, with its own metrics. |
| **Metric** (ADR 0019) | A measure of a goal with a minimum and a target: an outcome metric entered by the user or a process metric computed from habits and the plan. |
| **Backlog** (ADR 0020) | The list of work items of a calendar habit, optionally grouped into stages. Replaces the goal plan of ADR 0019 (R27). |
| **Session plan** (ADR 0020) | The backlog items the user picks for one focus session. Its progress is items done over items planned; it never changes compliance (R27). |
| **Moved item** (ADR 0020) | A session plan item not done, placed first in the next session of the same habit. |
| **Plan progress** (ADR 0020) | A goal's process metric: done items over all items of the backlogs of its calendar habits. |
| **Stopwatch** (ADR 0020) | The module that times a free habit using Time, one at a time, computed from timestamps; on stop the user confirms the minutes (R28). |
| **Group** (ADR 0020) | A set of habits a report selects: all, build, quit, an area, a category, a subcategory, a goal or a label. |
| **Group evaluation** (ADR 0020) | A group is approved when 90% of the pooled due occurrences of its habits reach the minimum; the average of the habits' percentages is shown as information; no coins (R29). |
| **Vision** (ADR 0021) | What the user wants from a calendar year: a cover, objectives with images and the overall progress. One per user and year, only read once the year ends, except its last review and its balance (R32). |
| **Task** (ADR 0021) | Something done once for a checkpoint or a goal, with an optional section and date (R35). Not a habit: no logs, streaks or coins. |
| **Objective** (ADR 0021) | One thing the user wants in the vision, in one area and of one type: material, physical, measurable, or experience or achievement (R32). Not a goal: it has no coins and lasts up to a year. |
| **Checkpoint** (ADR 0021) | The part of an objective expected by the end of a half-year, a quarter or a month (R33). In the app it is an objective of its period: "Objetivo del semestre", "Objetivo del trimestre" or "Objetivo del mes". Not a **Milestone**, which is a streak congratulation. |
| **Planning window** (ADR 0021) | The days before a period when what comes from its checkpoint can already be created: 3 for a quarter or a month, 2 for a week (R33). |
| **Action plan** (ADR 0021) | How a checkpoint or a goal is carried out: tasks, sessions (backlog), savings or routine, combined freely. |
| **Task** (ADR 0021) | Something done once, with an optional stage and date (R35). |
| **Savings plan** (ADR 0021) | A total, what is saved, a deadline and a frequency, from which the contribution is computed (R36). |
| **Routine** (ADR 0021) | A typical week with a list per day, each tied to a habit (R37). |
| **Quarterly review** (ADR 0021) | Keeping, adjusting or dropping each objective after a quarter closes (R38). |
| **Unit** (ADR 0020) | How a habit is measured: Yes/No, Times, Time (minutes), Volume (ml), Weight (g), Steps, Distance (m), Pages, Words, Energy (kcal) or Money (COP or USD), stored as integers. One evaluated unit per habit. |
| **Extra unit** (ADR 0020) | An optional second unit of a habit, informational only: its values show a trend and a pace but never change states, coins or streaks (R25). |
| **Minimum** | The value a positive habit must reach in a period (per occurrence for "times per period" habits). Example: water, minimum 1500 ml. |
| **Target** | The mandatory value a positive habit aims for, greater than or equal to the minimum. Example: water, target 2000 ml. |
| **Frequency** | `daily`, `weekly`, `biweekly`, `monthly` or `quarterly`. |
| **Schedule days** | ISO weekdays (`1 = Monday`) on which a daily, weekly or biweekly habit, or a monthly habit by weekdays, is due. |
| **Times per period** | For weekly habits only: number of qualifying days needed in the week. |
| **Period** | The unit of evaluation implied by the frequency: a day, a week (starting on the user's week start day), two weeks, a calendar month or a calendar quarter, in the user's timezone. |
| **Check-in** | Logging a value for a habit on a date. Creates a `HabitLog`. |
| **HabitLog** | One logged value for a habit on a `local_date`, with a source (`manual`, `serving` or `stopwatch`), a client-generated id and `updated_at`. Entity `HabitLog`. |
| **Period result** | The server's evaluation of a closed period: total, met minimum, met target, protected by a freeze. Entity `PeriodResult`. |
| **Config version** | The rule fields of a habit in force from a date; edits apply from the next period. Entity `HabitConfigVersion`. |
| **Streak** | Consecutive due periods met or protected by a streak freeze, counted in the habit's frequency unit. |
| **Relapse** | A day of a negative habit over its limit; for a yes or no habit, any day the user answers "I relapsed". Breaks the streak. |
| **Clean day** | A day on which a negative habit had no relapse. |
| **Streak freeze** | A protector bought with coins and applied by the user to today, until local midnight, on a daily habit due today and not met yet, at most one per habit and week, never two due days in a row, one habit per day: the streak continues. Entity `StreakFreeze`. Price: `STREAK_FREEZE_PRICE`; at most `STREAK_FREEZE_MAX_AVAILABLE` (3) available at a time. |
| **Coins** | The gamification currency. Earned or deducted when a period closes, by frequency and result (`COINS_MINIMUM`, `COINS_PARTIAL`, `COINS_TARGET`, R18), plus goal coins and the horizon bonus; also deducted when an open stopwatch run or focus session is left without saving (`FOCUS_LEAVE_COINS`); spent on streak freezes and goal lock repurchases. Every movement is a `CoinTransaction`. |
| **Wallet** | The user's coin balance, available freezes and their maximum (`GET /wallet`). |
| **Archive** | Freezing a habit, only by the user (the app offers it when a horizon closes approved). An archived habit never appears in the Today view, takes no new logs or sessions and is not evaluated; its streaks resume where they stopped when it is unarchived (R8, ADR 0019). |
| **Milestone** | An in-app congratulation once per threshold and per streak. Entity `Milestone`. With ADR 0020 the thresholds depend on the frequency: 7 to 365 days, 4 to 52 weeks, or 3 to 12 months (R9). |
| **Notification** | An in-app message: milestone, report ready, calendar sync error, calendar link broken, goal closed, goal progress, habit horizon closed, limit proposal, export ready. Entity `Notification`. |
| **Session** (focus session) | A pomodoro-style block of work on a linked habit, always `timer` since flow 16 (`manual` only on older rows); only focused seconds count. Entity `FocusSession`. |
| **Focus preset** | A saved session configuration: the read-only built-in 25/5 and 50/10 plus custom ones. Entity `FocusPreset`. The one chosen in Settings (`User.default_focus_preset`) configures every session. |
| **Calendar connection** | The user's read-only authorization for Google Calendar, with encrypted tokens. Entity `CalendarConnection`. |
| **Calendar source** | One calendar of the connected account, included or not. Entity `CalendarSource`. |
| **Calendar series** | A recurring event, or a single event, a habit can link to. Entity `CalendarEventSeries`. |
| **Calendar block** | One cached occurrence of a series. Entity `CalendarEventInstance`. |
| **Broken link** | A linked habit whose series disappeared (`calendar_link_broken`); history is kept. |
| **Week header** | Week number and date range from the user's week start day. Example: "Week 46 · Nov 9 to 15". |
| **Report** | An in-app summary of a closed week, month, quarter or year, with the R29 group results; the open period is a live preview. Entity `Report` (R11, flow 17). |
| **Outbox** | The client queue of offline operations (logs, sessions, stopwatch runs, session plan items, metric readings, ticked tasks, routine marks, savings movements), replayed through `/sync/push`. |
| **Last-write-wins** | The sync conflict rule: the version with the latest `updated_at` is kept. |
| **Today view** | The main screen: active habits due today in priority order, with quick check-in and the days of the current week (`GET /today`). Archived habits never appear. |
| **Onboarding** | The first-run steps after sign in; finished once per account (`User.onboarding_completed_at`), with a birth date, a minimum age of 18 and six profiling questions (`OnboardingAnswers`). Flow in `api/docs/flows/03-onboarding.md`. |
| **MVP** | The only scope under construction until it is complete. Defined in `mvp-scope.md`. |
| **Phase 2 / Phase 3+** | Everything else, listed only in `ROADMAP.md`. |
| **Lúmina OS** | The internal back-office of Lúmina W. It reads account and activity facts of Mikairo through the internal commercial API; it is not part of the product and users never see it. |
| **Internal commercial API** | The read-only namespace `/internal/commercial/v1/` that only Lúmina OS can call (ADR 0015, `api/docs/reference/internal-commercial.md`). Not the public API. |
