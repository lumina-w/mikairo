# Component inventory

Every visual value below maps to a token in `tokens/`. Tailwind class names in `code` use the theme from `tokens/tailwind.config.ts`. Icons come from `lucide-react` with `strokeWidth={1.75}` unless the entry says otherwise. Reference: `design-references/mikairo-componentes.dc.html` shows light (2a) and dark (2b) versions.

Conventions:
- Every interactive element has a hit area of at least 44 × 44 px (`min-h-tap min-w-tap`).
- Every status is shown with an icon **and** text, never with color alone.
- Numbers use `tabular-nums`.
- For any text under 18 px, use the `-text` color variant (`text-ember-text`, `text-success-text`, …).

---

## Contents

<!-- toc -->
- [Layout / shell](#layout--shell)
  - [`AppShell`](#appshell)
  - [`Header`](#header)
  - [`BottomNav` (mobile)](#bottomnav-mobile)
  - [`Sidebar` / `SideRail` (≥ 768)](#sidebar--siderail--768)
- [Habit](#habit)
  - [`HabitCard`](#habitcard)
  - [`ProgressBar`](#progressbar)
  - [`StatusPill`](#statuspill)
  - [`StreakFlame`](#streakflame)
  - [`PeriodCounter`](#periodcounter)
- [Gamification](#gamification)
  - [`CoinCounter`](#coincounter)
  - [`StreakShield`](#streakshield)
- [Data viz](#data-viz)
- [Focus timer](#focus-timer)
  - [`FocusTimer`](#focustimer)
  - [`MiniTimer`](#minitimer)
- [Inputs](#inputs)
- [Feedback](#feedback)
- [Buttons](#buttons)
- [Brand](#brand)
  - [`Logo` / `Isotype`](#logo--isotype)
<!-- tocstop -->

## Layout / shell

### `AppShell`
Wraps every authenticated route.

| Breakpoint | Structure |
|---|---|
| < 768 | `Header` (56 px) → scroll area → optional `MiniTimer` (floating) → `BottomNav` (84 px incl. 22 px safe area) |
| 768–1023 | `SideRail` (72 px, icons only) + column with `Header` (64 px) + content |
| ≥ 1024 | `Sidebar` (240 px) + column with `Header` (64 px, contains `MiniTimer`) + content |

Props: `children`. Reads the global stores (session, sync, coins).

### `Header`
- **Content:** left, week label "Semana {{n}}" (14/600) and range (12/500 `text-ink-2`). Mobile stacks the two lines; desktop puts them on one baseline. Right, `MiniTimer` (desktop, only during a session), `SyncIndicator`, `CoinCounter`.
- **Mobile:** shows the 28 px isotype at the left.
- **Desktop:** `bg-surface` with `border-b border-border`.

### `BottomNav` (mobile)
- **Destinations:** 5 equal columns, in order Today, Calendar, Sessions, Dashboard, More. "More" opens a sheet with Week, Archive, Categories, Settings and Shop.
- **Item:** a 56 × 30 pill behind a 22 px icon, with an 11 px label underneath.
- **Active item:** `bg-primary-soft text-primary-text`, weight 600, `aria-current="page"`.
- **Inactive item:** `text-ink-2`, weight 500.

### `Sidebar` / `SideRail` (≥ 768)
- **Content:** logo (26 px isotype + "Mi Kairo" 18/700 display), then items Today, Week, Calendar, Sessions, Dashboard, a divider, then Archive, Categories, Settings.
- **Items:** 44 px high, 8 px radius, 20 px icon, 14 px label. Active state is the same as `BottomNav`.
- **Rail variant:** hides labels; each item keeps its `aria-label`.

---

## Habit

### `HabitCard`
Container: `bg-surface border border-border rounded-card p-4 flex flex-col gap-3` (padding 12 px in compact density).

Props:
```ts
type HabitKind = 'check' | 'quantity' | 'multi' | 'negative' | 'calendar';
type HabitStatus = 'pending' | 'in-progress' | 'min-met' | 'goal-met' | 'missed' | 'protected';
interface HabitCardProps {
  habit: {
    id: string; title: string; kind: HabitKind;
    category: { name: string; color: CategoryColor };
    unit?: 'L' | 'ml' | 'g' | 'min' | 'h' | 'times';
    min: number; goal: number; value: number;          // value = today's logged total
    streak: number;
    period?: { type: 'week' | 'month'; target: number; done: number; scheduledDays: number[] }; // 0 = Monday
    segments?: { label: string; done: boolean }[];      // kind 'multi'
    quickAdds?: number[];                               // kind 'quantity', e.g. [250, 500] ml
    calendarBlock?: { start: string; end: string; live: boolean };
    nextMilestone?: number;                             // kind 'negative'
  };
  status: HabitStatus;
  pendingSync?: boolean;
  inSession?: boolean;                                  // calendar habit with a running session
  onLog(delta: number): void;                           // quantity/check/multi
  onToggleSegment?(index: number): void;
  onCleanDay?(): void; onRelapse?(): void;              // negative
  onStartSession?(): void; onOpenSession?(): void;      // calendar
  onOpen(): void;                                       // title click → /habits/:id
}
```

**Header row** (`flex gap-3 items-start`):
- **Status control:** 44 px circle. See the status table below.
- **Title block:** title 16/22 600, then a meta row (12/16 500 `text-ink-2`, `flex-wrap gap-x-2.5 gap-y-1`) with the category dot (8 px) and name, the calendar badge (`text-info-text`, 13 px calendar icon, "Hoy 8:00–12:00") when it applies, and the description when it applies.
- **`StreakFlame`:** aligned right, `flex-none`.

**Variant bodies:**

| Kind | Body |
|---|---|
| `check` | Two answers, done and not done; the status circle does not log. |
| `quantity` | Stepper: a 44 px group with border, holding a − button (44 × 42), the value (16/600, min-w 60) and a + button (`text-primary-text`). Then the quick-add chips (44 px high, full radius, `bg-sunken border`). Row is `flex-wrap gap-2`. |
| `multi` | 3-column grid of 44 px segment buttons. Done segment: `bg-success-soft text-success-text` with a check icon. Pending segment: dashed border `border-border`, `text-ink-2` and a plus icon. `aria-pressed`. |
| `negative` | The number "12" (30/36 display 700 `text-success-text`) plus "días sin fumar". Below, a row with a primary button "Día limpio" (flex 1, min-w 140, check icon) and a secondary outline button "Registrar recaída" (`text-ink-2`). The relapse button opens `ConfirmDialog`. The danger color appears only in the dialog. |
| `calendar` | Full-width 44 px button at the bottom of the card. When the block is live: primary "Empezar enfoque" with a play icon. When the block is upcoming: outline with `text-primary-text`. During a session: `bg-ember-soft text-ember-text` "Ver sesión en curso" with a timer icon. |
| `period` (any kind with `period`) | Row with 7 day dots (28 px, gap 3 px) and the label "2/3 esta semana" (13/600, `nowrap flex-none`). Day dot states: done = `bg-success` with `text-success-on`; scheduled = 1.5 px `border-ink-3`; not scheduled = `text-ink-3` with no border. |

**Footer:**
- `ProgressBar`.
- Then a row (`flex justify-between flex-wrap gap-2`): the value in **bold** followed by "· mín X · obj Y" (12/16), and the pills (`PendingSyncPill` when it applies, `StatusPill`) with `nowrap`.

Optional note line (13/18 `text-ink-2`) for the `missed`, `protected` and `goal-met` messages.

**Status → visuals:**

| Status | Control | Pill | Progress fill |
|---|---|---|---|
| pending | 2 px `border-border`, empty | `bg-sunken text-ink-2`, circle icon | primary |
| in-progress | 2 px `border-primary`, plus icon `text-primary-text` | `bg-primary-soft text-primary-text`, clock icon | primary |
| min-met | `bg-success`, check `text-success-on` | `bg-success-soft text-success-text`, check | success |
| goal-met | `bg-achieve`, check-check `text-achieve-on` | `bg-achieve text-achieve-on`, check-check | achieve |
| missed | `bg-danger-soft`, x `text-danger-text` | `bg-danger-soft text-danger-text`, x | ink-3 |
| over-limit (habit to quit) | `bg-danger-soft`, ban `text-danger-text` | `bg-danger-soft text-danger-text`, ban | ink-3 |
| protected | `bg-gold-soft`, shield `text-gold-text` | `bg-gold-soft text-gold-text`, shield | gold |
| pendingSync (additive) | — | extra pill `bg-info-soft text-info-text`, cloud-off "Sin sincronizar" | — |

**Behavior:**
- **Ordering in Today:** pending and in-progress cards first, then cards done today (sub-header "Cumplidos hoy"). Habits to quit sit in their own section. Archived habits are never shown.
- **Logging:** optimistic. The card updates immediately and the log is queued for sync (see `screens.md` → Offline).
- **Crossing the minimum:** `check-pop` on the control, `flame-grow` on `StreakFlame`, a +2 coins toast and `coin-rise` on `CoinCounter`.
- **Crossing the goal:** +5 coins.
- **Subtracting below a threshold:** the status reverts. Coins are not removed in the MVP, so the UI must not animate a loss.

### `ProgressBar`
- **Shape:** 8 px track `bg-track` with rounded ends. The fill width is `min(value/goal, 1)`.
- **Minimum marker:** 2 × 14 px `bg-ink` at `min/goal`, with a 2 px `surface` halo (box-shadow) and centered vertically (`top:-3px`). Hidden when `min === goal`, and for the `negative` kind.
- **Goal marker:** same shape in `bg-ink-3`, at the right end.
- **Accessibility:** `role="progressbar"`, `aria-valuenow={value}`, `aria-valuemin={0}`, `aria-valuemax={goal}`, and an `aria-valuetext` such as "1,2 L de 2 L, mínimo 1,5 L".
- **Animation:** width 200 ms `ease-mikairo`.

### `StatusPill`
- 24 px high, horizontal padding 8 px, full radius, 12/500 text, 13 px icon, `whitespace-nowrap flex-none`.
- Variants as in the table above.

### `StreakFlame`
- **Size by streak:**

  | Streak | Icon | Pill |
  |---|---|---|
  | 0 | 14 px, `text-ink-3`, no background | — |
  | 1–6 | 14 px, Ember | none |
  | 7–29 | 16 px | `bg-ember-soft` |
  | 30–89 | 20 px, number 16 px | `bg-ember-soft` |
  | 90+ | 26 px, number 20 px | `bg-ember-soft` |

- **Number:** `text-ember-text` 600, tabular.
- **Accessibility:** `aria-label="Racha: N días"`.

### `PeriodCounter`
- Standalone form of the period row.
- **Weekly:** 36 px day dots.
- **Monthly:** 8-segment bar (8 px high, 4 px gap), filled segments in `bg-success`.
- Label "5/8 este mes".

---

## Gamification

### `CoinCounter`
- **Shape:** 36 px pill with `border-border bg-surface`, holding the Lucide `Coins` icon (18 px) and the balance (14/600 tabular).
- **On earn:** the pill turns `bg-gold-soft border-gold` for 600 ms, a "+N" label (13/700 `text-gold-text`) runs `coin-rise` above it, and the number counts up over 250 ms.
- **Accessibility:** `aria-label="{{count}} monedas"`. Coin changes are announced through the toast region, not the counter.

### `StreakShield`
- **Card:**
  - 48 px icon tile `bg-gold-soft text-gold-text` with the shield icon, title "Protector de racha" and body copy.
  - Owned indicator: 3 slots of 22 px, radius 6. Filled `bg-gold`, empty dashed `border-ink-3`.
  - Primary buttons "Comprar por 50" and "Comprar otro · 50". Disabled with the reason as helper text when the max (3) is reached or coins are insufficient.
- **Used banner:** `bg-gold-soft` row with the shield icon and "Protector usado el {{date}}…".

---

## Data viz

All charts render a visually hidden `<table>` (or one toggled with "Ver como tabla") with the same data. They are not interactive except for the `Heatmap` tooltip.

| Component | Spec |
|---|---|
| `KpiCard` | `bg-surface border rounded-card px-4 py-3.5`. Label row 12/500 `text-ink-2` with a 14 px icon, `nowrap` and ellipsis. Value 28/34 600 tabular, tracking −0.02em. Delta 12/500 (`text-success-text` for improvement, `text-warning-text` for risk). Coins variant: `bg-gold-soft`, label `text-gold-text`. |
| `BarList` | Rows: name (12/500, ellipsis) and value "86 %" (`text-ink-2`, with an alert icon in `warning-text` when at risk). 10 px bar `bg-track`. Fill: `achieve` at 100 %, `success` at ≥ 70 %, `warning` below that. |
| `Donut` | 132 px SVG, radius 56, stroke 20, `track` behind. Segments in category colors, starting at 12 o'clock and running clockwise, with a 2 px gap between segments. Center shows the value (20/600) and the label "global" (11/500). Legend on the side: 10 px dot, name, value. |
| `TrendLine` | 140 px high SVG with `preserveAspectRatio="none"`. Dashed gridlines at 80 % and 50 % (`stroke-border`, dash 3 3). Area `fill-primary-soft`, line `stroke-primary` 2.5 px with round joins. X labels 11 px "S38 … S45". |
| `PlannedVsLogged` | Per habit: name and "17 h de 20 h". The planned bar is 10 px with a dashed `ink-3` border at 100 % width. The logged bar below has width logged/planned and splits into a session part (`bg-primary`) and a manual part (`bg-manual`). Caption "14 h sesión · 3 h manual". Legend: dashed = planned, primary = session, manual = manual. |
| `Heatmap` | CSS grid with 7 rows; columns are weeks (`grid-auto-flow: column`). Cell size: 5 px with a 1 px gap on mobile (year view), 13–14 px with a 3 px gap on desktop, 10 px on habit detail. Radius 2–3 px. Levels: 0 for no log, 1 for 1–39 %, 2 for 40–69 %, 3 for 70–99 %, 4 for 100 %. Unscheduled days: transparent with a dashed `border`. Each cell has `aria-label="{{date}}: {{pct}}"`. Tooltip on hover or focus: `bg-ink text-bg` (inverted), 8 px radius, `nowrap`, showing "Martes, 3 de nov" and "5 de 7 con el mínimo · 71 %". Legend: "Menos", 5 swatches, "Más". |

---

## Focus timer

### `FocusTimer`
```ts
interface FocusTimerProps {
  phase: 'focus' | 'break'; paused: boolean;
  remainingSec: number; phaseLengthSec: number;
  cycle: number; cycles: number;
  size?: 150 | 280 | 400;
  onPause(): void; onResume(): void; onSkipBreak(): void; onEnd(): void;
}
```

**Ring:**
- 280 px on mobile (radius 124, stroke 14) and 400 px on desktop. The ring starts at 12 o'clock.
- `stroke-dashoffset = C × (1 − remaining/length)`, updated every second without a CSS transition. With reduced motion, only the text updates.

**Color by phase:**

| Phase | Ring | Phase label | Main button |
|---|---|---|---|
| Focus | `ember` | `ember-text` | `bg-ember`, icon `on-ember` |
| Break | `primary` | `primary-text` | `bg-primary`, icon `on-primary` |
| Paused | `ink-3` | "En pausa" | play icon |

**Center content:**
- Phase label: 14/600 uppercase, tracking 0.08em, with an icon (timer for focus, coffee for break).
- Time `mm:ss`: 60/68 (or 88/1 on desktop) 600 tabular, tracking −0.03em. Optional JetBrains Mono.
- Cycle: "Ciclo 2 de 4", 14/500 `text-ink-2`.

**Controls:**
- **End:** 60 px outline circle with a square icon, labelled "Terminar".
- **Pause / Resume:** 80 px circle (88 px on desktop) in the phase color.
- **Skip break:** 60 px outline with a skip-forward icon. Shown only during a break.
- Each button has a 12 px label below it.
- **Keyboard:** Space toggles pause, while focus is not inside a text field.

**Behavior:** the session model lives in a store (see `screens.md`). It keeps running while the user navigates to other routes, survives a reload (persist `startedAt`, `pausedAt` and `accumulatedPauseMs` in IndexedDB), and computes the remaining time from timestamps, not from a decrementing counter.

### `MiniTimer`
- **Floating (mobile):** `fixed` left and right 12 px, 8 px above `BottomNav`, 60 px high, `bg-elevated border rounded-card shadow-float`. Content: 10 px phase dot with a 4 px soft halo, habit title (14/600) and "Enfoque · ciclo 2 de 4" (12/500 in the phase-text color), the time (20/600 tabular) and a 44 px pause button (`bg-sunken`). Tapping anywhere except the button goes to `/sessions/active`.
- **Header (desktop):** 40 px pill `bg-ember-soft text-ember-text` with the dot, "Socia invisible · Enfoque", the time (15 px `text-ink`) and a 32 px pause button (`bg-surface`).

---

## Inputs

| Component | Spec |
|---|---|
| `TextField` | Label 14/500 above, 6 px gap. Input 48 px high (44 px in dense forms), 8 px radius, `border-border bg-surface`, 15–16 px text, 14 px horizontal padding. **Focus:** 1.5 px `border-primary` plus `shadow-focus`. **Error:** 1.5 px `border-danger`, with a message below (12/500 `text-danger-text` and an alert icon) and `aria-invalid` plus `aria-describedby`. Helper text 12 px `text-ink-2`, with an optional counter "15/40" aligned right. |
| `PasswordField` | `TextField` with a 44 px trailing eye toggle labelled "Mostrar contraseña" / "Ocultar contraseña". Its `aria-pressed` reflects visibility. |
| `NumberWithUnit` | Input plus a unit suffix segment (`bg-sunken border-l`, 12 px padding, chevron when the unit can be picked). Decimal separator follows the locale. |
| `Stepper` | Used in the onboarding and prototype forms: −, value, + inside a 48 px bordered group. Steps: L 0.25, min 5, h 0.25, times 1. |
| `TimeChip` | 44 px pill showing a bell or clock icon, the time "07:50" and a 32 px remove button labelled "Quitar recordatorio 07:50". Plus a "+ Agregar horario" dashed chip. |
| `DayPicker` | 7 circles of 40–44 px. Selected: `bg-primary text-primary-on`. Unselected: `border-border`. `aria-pressed`, `aria-label` with the full day name. |
| `SegmentedControl` | Track `bg-sunken p-1 rounded-[10px]`. Options 36–40 px high, 8 px radius. Selected: `bg-surface shadow-sm text-ink` 600. Others: `text-ink-2`. Uses `role="radiogroup"` or `tablist` with arrow-key navigation. |
| `Chip` / `FilterChip` | 36 px (filters) or 44 px (setup) pill. Selected: `bg-primary-soft text-primary-text`, with a 1.5 px `border-primary` for category filters and an optional check icon. |
| `Switch` | 44 × 26 track, 20 px white thumb with a shadow. On: `bg-primary`, thumb at x = 21. Off: `bg-ink-3`. Disabled: 45 % opacity. `role="switch"` with `aria-checked`. |
| `Checkbox` | 22 px, 6 px radius. On: `bg-primary` with a 14 px check. Off: 2 px `border-ink-3`. |
| `Radio` / `RadioCard` | 22 px ring with a 10 px dot. The card variant has a 2 px `border-primary` when selected and 1 px `border-border` otherwise, 12 px radius, min height 64 px. |
| `ColorPicker` | 12 swatches (26–28 px) inside 44 px hit areas, 6 per row. Selected: ring `0 0 0 3px surface, 0 0 0 5px {color}` plus a white check. `role="radiogroup"`, `aria-label` with the color name. |
| `Textarea` | Same as `TextField`, min height 76–88 px, 22 px line height. |
| `Select` | Field-styled button with a chevron. Opens a `BottomSheet` on mobile and a popover on desktop. |

---

## Feedback

| Component | Spec |
|---|---|
| `Toast` | `fixed`, 12 px from the sides. Mobile: above `MiniTimer` or `BottomNav` (bottom 96 px, or 160 px when the mini timer is visible). Desktop: bottom-right. Inverted surface `bg-toast-bg text-toast-fg`, 12 px radius, `shadow-float`. Content: 18 px icon (success `#4CC38A` on light, warning, info), message 14/20 500, optional action (`text-primary-hover`, 600) such as "Deshacer", optional "+N" in `text-gold`. Auto-dismiss after 3.2 s, pausing on hover or focus. Lives in an `aria-live="polite"` region. Max 1 visible; new toasts replace the current one. |
| `Banner` | Full-width inline block, 8–12 px radius, padding 10–12 × 12–14. Variants: `offline` (`bg-warning-soft`, cloud-off), `info` (`bg-info-soft`), `success`, `error` (`bg-danger-soft` with a "Reintentar" outline button), `report-ready` (button styled `bg-primary-soft` with a chart tile and chevron). Body text always `text-ink`; the icon takes the variant's -text color. |
| `SyncIndicator` | 44 px icon button in the header. States: `synced` (cloud-check `text-ink-2`), `syncing` (refresh icon spinning 1.4 s linear, `text-info-text`), `pending` (cloud-off `text-warning-text`, label "Sin conexión, 2 pendientes"), `error` (alert `text-danger-text`). Clicking opens a popover or sheet listing pending items and the Retry action. Desktop shows the label next to the icon. |
| `ConfirmDialog` | Scrim `bg-scrim`. Card max 340–360 px, `bg-elevated`, 16 px radius, 24 px padding, `shadow-lg`. Optional 44 px icon disc (danger-soft for destructive actions). Title 18/26 display 700, body 14/20 `text-ink-2`. Actions: side by side for 2, stacked for 3. The destructive button is `bg-danger-strong` with white text and sits last on mobile. `role="alertdialog"`, focus trap, initial focus on the **least destructive** action, Esc closes. |
| `BottomSheet` | Mobile only; becomes a centered modal on ≥ 768. `bg-elevated`, radius 16 16 0 0, padding 20 / 20 / 32. Handle 36 × 4 `bg-border`. Title row with a 44 px close button. Enters with `sheet-in` 250 ms. Swipe-down or Esc dismisses. Focus trap. |
| `EmptyState` | Centered column: illustration (`assets/illustrations/*`, 72–120 px), title (16–20 display 600–700), body (13–15 `text-ink-2`, max-w 280–300), **one** primary CTA, optional ghost secondary. |
| `Skeleton` | Blocks of `bg-skeleton`, 4–6 px radius, animated with `animate-skeleton` (static with reduced motion). Habit card skeleton: 44 px circle, 2 lines (55 % and 30 % width), 36 × 22 pill, 8 px bar. Container has `aria-busy="true"`. |

---

## Buttons

| Variant | Rest | Hover | Disabled |
|---|---|---|---|
| `primary` | `bg-primary text-primary-on` | `bg-primary-hover` | 45 % opacity |
| `secondary` | `bg-surface border-border text-ink` | `bg-sunken` | 45 % opacity |
| `ghost` | `text-primary-text` | `bg-primary-soft` | 45 % opacity |
| `danger` | `bg-danger-strong text-white` | `bg-danger` | 45 % opacity |
| `dangerGhost` | `text-danger-text` outline | — | 45 % opacity |

- **Sizes:** 40, 44, 48 and 52 px high. Radius 8 px, weight 600, 13–16 px text.
- **All variants:**
  - Focus: `shadow-[0_0_0_2px_var(--k-bg),0_0_0_4px_var(--k-primary)]`.
  - Loading: label "Guardando…", 80 % opacity, `aria-busy`.
  - Disabled: use `aria-disabled` with a visible reason. Primary form submits stay focusable and show validation on press.
- **Icon button:** 44 px square or circle, always with an `aria-label`.

---

## Brand

### `Logo` / `Isotype`
- Inline the SVGs from `assets/logo/`.
- The isotype is a 286° arc (stroke 2.6 in a 24 grid, round caps, starting at −53°) with an Ember dot (r 2.4) at 12 o'clock.
- Variants: default, dark, mono (`currentColor`) and on-primary.
