# Screen map, routes and data

**Router:** React Router v6 with lazy-loaded routes.
- **Unauthenticated users:** redirected to `/login`, except on `/register`, `/verify-email`, `/forgot-password` and `/reset-password`.
- **Signed in, onboarding incomplete:** redirected to `/welcome/preferences`.
- **Overlays:** routes with `(modal)` render over the previous route on mobile (sheet or full-screen) and as a dialog on desktop. Use `location.state.background` to achieve this.

i18n namespace per screen is in brackets. Reference ids (e.g. `1b`) point to the artboards in `design-references/`.

## Data model (client)

```ts
type ID = string;
interface User { id: ID; name: string; email: string; emailVerified: boolean; locale: 'es' | 'en'; timeZone: string; weekStart: 1 | 0 | 6; theme: 'light' | 'dark' | 'system'; coins: number; shields: number; onboardingDone: boolean; }
interface Category { id: ID; name: string; color: CategoryColor; }
type CategoryColor = 'blue'|'indigo'|'violet'|'fuchsia'|'rose'|'orange'|'amber'|'lime'|'green'|'teal'|'cyan'|'slate';
interface Habit {
  id: ID; type: 'build' | 'quit'; title: string; description?: string; categoryId: ID | null;
  link: { kind: 'free' } | { kind: 'calendar'; calendarId: string; seriesId: string; summary: string };
  unit: 'times' | 'L' | 'ml' | 'g' | 'min' | 'h'; min: number; goal: number;
  frequency: { period: 'day' | 'week' | 'month'; mode: 'days'; days: number[] } | { period: 'week' | 'month'; mode: 'count'; count: number };
  logsPerDay: 'single' | 'multi'; segments?: string[];   // multi → e.g. ['morning','afternoon','evening']
  quickAdds?: number[]; reminders: string[];             // 'HH:mm'
  status: 'active' | 'archived'; consolidatedAt?: string; keepLoggingWhenArchived: boolean;
  createdAt: string;
}
interface HabitLog { id: ID; habitId: ID; date: string /* YYYY-MM-DD in user TZ */; amount: number; segment?: number; source: 'manual' | 'session'; sessionId?: ID; note?: string; kind?: 'clean' | 'relapse'; createdAt: string; syncState: 'synced' | 'pending' | 'error'; }
interface FocusSession { id: ID; habitId: ID; blockEventId?: string; config: { focusMin: number; breakMin: number; cycles: number; longBreakMin: number }; startedAt: string; endedAt?: string; focusedSec: number; status: 'running' | 'paused' | 'done' | 'cancelled'; }
interface FocusConfig { id: ID; name: string; focusMin: number; breakMin: number; cycles: number; longBreakMin: number; builtIn: boolean; isDefault: boolean; }
interface CalendarBlock { eventId: string; seriesId: string; calendarId: string; title: string; start: string; end: string; }
interface CoinTx { id: ID; amount: number; reason: 'min' | 'goal' | 'session' | 'milestone' | 'shield-purchase'; habitId?: ID; createdAt: string; }
interface DaySummary { date: string; scheduled: number; metMin: number; pct: number; level: 0|1|2|3|4; }
```

**Derived values** (pure functions, unit-tested):
- `statusFor(habit, value, dayClosed, shieldUsed)`
- `streakFor(habit, logs)`: counts consecutive periods with the minimum met; protected days count; days the habit isn't scheduled are skipped.
- `periodProgress`
- `heatLevel(pct)`
- `weekNumber(date, weekStart)`
- `nextMilestone(streak)`, over the milestones 7, 14, 30, 90, 180, 365.

**Coins:**
- +2 when the minimum is reached (once per habit per period).
- +5 when the goal is reached.
- +10 per completed session (≥ 1 full focus cycle).
- Milestones: 7 → +20, 14 → +30, 30 → +50 (consolidated → +100), 90 → +100, 180 → +150, 365 → +250.
- Shield: costs 50, max 3. It is consumed automatically when the period closes with a miss.

## Offline & sync

- **Storage:** all writes go to IndexedDB first (Dexie recommended) and then to an outbox.
- **Sync worker:**
  - Retries the outbox when the browser goes `online`, when the app becomes visible, and on an interval.
  - Uses exponential backoff, capped at 2 minutes.
  - Marks a record as `error` after 5 failures; the user can then press Retry.
- **UI states** (`SyncIndicator`, banners and `PendingSyncPill`):
  - `synced`
  - `syncing`: at least one request in flight
  - `pending`: offline with at least one outbox item
  - `error`: at least one item in `error`
- **Offline scope:**
  - Works offline: logging habits and running sessions.
  - Read-only offline: calendar blocks (cached for 7 days).
  - Online only: Auth, CSV import, calendar connect and data export. Show a disabled state with the reason.

## Routes

| Route | Screen | Ref | NS | Data shown |
|---|---|---|---|---|
| `/login` | Sign in | 3a–3c, 3l | auth | form; errors: `invalid-credentials`, `email-not-verified` (warning banner + resend) |
| `/register` | Register | 3d | auth | name, email, password with live rules, terms checkbox |
| `/verify-email` | Verify email | 3e | auth | email; resend cooldown 60 s; "Cambiar correo" |
| `/forgot-password` | Recover | 3f | auth | email; neutral success banner (never reveals whether the account exists) |
| `/reset-password?token=` | Reset | 3g | auth | new password + repeat; mismatch error; expired-token error → link to recover |
| `/welcome/preferences` | Onboarding: language, time zone, week start | 3h | onboarding | locale, detected TZ (`Intl.DateTimeFormat().resolvedOptions().timeZone`), week start |
| `/welcome/first-habit` | First category + habit | 3i, 3m | onboarding | category name + color, type, title, unit, min/goal, period (days, times per period), check-ins per day, live preview card |
| `/welcome/first-habit/import` | CSV import | 3j | onboarding | parsed rows, per-row errors |
| `/welcome/calendar` | Connect calendar (optional) | 3k, 3n | onboarding | 3 value points + info note; OAuth start |
| `/today` | Today (home) | 1b–1e, 3o–3q | today | greeting by local time; day summary (met / total, pending count, ring %); today's calendar blocks linked to habits; habit sections (build: pending, then done today; quit); report-ready banner; empty state. Desktop adds an aside with summary, blocks and a week strip. |
| `/week` and `/week/:isoWeek` | Week grid | 4a–4c | week | rows = habits (build, then a separator, then quit); columns = 7 days with a status cell each; per-row counter "met/scheduled"; per-day % footer; week total; nav ±1 week + "Ir a esta semana" |
| `/calendar` and `/calendar/:yyyy-mm` | Month | 5a, 5c | calendar | month grid with `DaySummary` per day (heat bg + %), legend, "Ver como lista"; per-habit streak strips for the month (31 segments, best streak) |
| `/calendar/:date` (modal) | Day detail | 5b, 5c | calendar | that day's habits with status/value, logs and sessions (time, title, source), calendar blocks |
| `/habits/new` (modal on mobile) | Create habit | 6a, 6b | habitForm | see Validation below |
| `/habits/:id/edit` | Edit habit | 6c | habitForm | same; desktop shows 2 columns + sticky preview |
| `/habits/:id` | Habit detail | 7a–7c | habitDetail | KPIs (current streak, best streak with dates, completion over the last 90 days, next milestone); 26-week heatmap (unscheduled days dashed); planned vs logged for the current week (calendar habits); history grouped by day with source; Archive / Delete (delete → dialog with log count and "Archivar en su lugar") |
| `/sessions` | Sessions start | 1f, 1k, 8a | sessions | locked state if no calendar; live-block suggestion + "link to block" switch; habit radio (calendar-linked only, required); focus setup chips (25/5, 50/10, custom); history today and this week |
| `/sessions/active` | Running session | 1g, 1h, 8b | sessions | `FocusTimer`, habit chip, block hint, today's habit progress live (logged + running focus), cycle strip (desktop) |
| `/sessions/:id/summary` | Session summary | 1i | sessions | focus minutes, cycles, habit progress vs min/goal, +10 coins, CTA back to Today / another session |
| `/sessions/manual` (sheet) | Manual log | 2a (BottomSheet) | sessions | date, habit, duration, note; notice that it's marked "manual" |
| `/dashboard?period=week|month|quarter&offset=0&cat=&type=` | Dashboard | 9a–9d | dashboard | period tabs + nav; type filter; category chips; KPIs (completion %, longest streak + habit, at-risk count + names, focus minutes, coins earned); bars per habit; donut by category; weekly trend line (8 periods); planned vs logged per calendar habit; year heatmap; loading skeleton; empty state |
| `/report/:isoWeek` | Weekly report | 10a, 10b | report | opens automatically on the last day of the user's week at 19:00 (or the next app open after that), as a banner in Today plus an optional notification; contents: global %, habits meeting their weekly minimum, coins this week, focus hours, best streak, one line per habit (template by kind; see i18n `report.byHabit`), planned vs focus per calendar habit, CTA "Empezar la semana N+1" |
| — (modal, global) | Milestone | 11a–11c | milestones | triggered when a streak crosses 7/14/30/90/180/365; variants: build, quit, consolidated (30 consecutive days → archived as consolidated, CTA to Archive or keep logging in Today); shown once per milestone, queued if several fire on the same day |
| `/archive` | Archive | 12a | archive | consolidated habits: streak, date, "keep logging" switch, Reactivate |
| `/categories` | Categories | 13a | categories | list with habit counts; "Nueva categoría" |
| `/categories/:id` (sheet) | Edit category | 13b | categories | name + color; delete → reassignment dialog (13c) listing other categories + "Sin categoría" |
| `/shop` | Coin shop | 14a, 14b | shop | balance, ways to earn, shield card (owned/max, price, buy), activity list (`CoinTx`) |
| `/settings` | Settings index | 15a, 15h | settings | profile, preferences (language, TZ, week start, theme segmented), calendar status, notifications, focus setups, data/privacy, install app, version, sign out |
| `/settings/calendar` | Google Calendar | 15b | settings | account, included calendars (checkbox + event count), last sync, "Sincronizar", disconnect (with consequence note) |
| `/settings/notifications` | Notifications | 15c, 15d | settings | permission state `default` (ask card) / `granted` / `denied` (instructions); reminder toggles per habit; session phase-end and weekly-report toggles |
| `/settings/focus` | Focus setups | 15e | settings | built-ins + custom; edit sheet (name, focus, break, cycles, long break) |
| `/settings/import` | CSV import | 15f | settings | 3 steps: template download, upload, preview with per-row errors, then confirm "Importar N" |
| `/settings/privacy` | Privacy | 15g | settings | export, policy, delete account (2-step: confirm, then type ELIMINAR/DELETE) |
| `*` | 404 | 16c, 16e | errors | CTA Today |
| Error boundary | General error | 16d | errors | reload, report, reference code |
| — (global modal) | Session expired | 16b | errors | sign in again; local queue preserved |

## Form validation (habit)

| Field | Rule | Message key |
|---|---|---|
| title | required, 1–40 chars, trimmed | `habitForm.errors.titleRequired` / `titleTooLong` |
| min | > 0 for quantity units | `minRequired` |
| goal | ≥ min | `goalBelowMin` |
| days | at least 1 when mode = days | `daysRequired` |
| calendar link | series required when link = calendar | `blockRequired` |

- **When errors show:** validate on blur and on submit; show errors only after the first interaction.
- **Mobile header button:** "Guardar" stays enabled. On press, it scrolls to and focuses the first invalid field.

## CSV format

**Columns:** `title,type,category,unit,min,goal,frequency,days,link`.
- `type`: `positivo|negativo` (also accepts `build|quit`).
- `unit`: `veces|minutos|horas|litros|gramos` (EN equivalents accepted).
- `days`: e.g. `L,X,V` / `M,W,F`.

**Validation:**
- Rows are validated client-side and the preview shows each row's status.
- Valid rows import; invalid rows are skipped and listed.
- Max 500 rows.
