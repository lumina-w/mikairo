# Accessibility spec (WCAG 2.2 AA)

## Contents

<!-- toc -->
- [Contrast](#contrast)
- [Focus](#focus)
- [Tab order (per screen)](#tab-order-per-screen)
- [ARIA & semantics](#aria--semantics)
- [Targets, zoom, language](#targets-zoom-language)
<!-- tocstop -->

## Contrast
- **Text:** body text ≥ 4.5:1 and large text (≥ 18.66 px bold or ≥ 24 px) ≥ 3:1, in both themes. Icons and focus rings ≥ 3:1.
- **Accent base colors** (`ember`, `gold`, `success`, `warning` in light mode) **fail at small text sizes.** Use them only for fills, icons and large numerals. Small text uses the `*-text` tokens.
- **Category colors** are non-text indicators (≥ 3:1) and are always paired with the category name.
- **Status:** always an icon plus text (`StatusPill`); never color alone. Week grid cells carry an icon and an `aria-label`.

## Focus
- **Global style:** `:focus-visible { outline: 2px solid var(--k-primary); outline-offset: 2px; }`.
- **Inputs:** `border-primary` plus `shadow-focus` (3 px ring at 28–35 % alpha).
- **Buttons on colored backgrounds:** double ring, `0 0 0 2px var(--k-bg), 0 0 0 4px var(--k-primary)`.
- **Never** remove the outline without a replacement. Mouse clicks don't show the ring (thanks to `:focus-visible`).
- **Dialogs and sheets:**
  - Trap focus inside.
  - On open, focus the heading (`tabIndex={-1}`) or the least destructive action.
  - On close, return focus to the trigger.
- **Route change:** move focus to the page `<h1>` (`tabIndex={-1}`) and announce the page title.

## Tab order (per screen)
| Screen | Order |
|---|---|
| Shell | header (sync, coins, mini-timer pause) → main → nav (sidebar before main in DOM on desktop; bottom nav after main on mobile) |
| Today | h1 greeting → report banner → summary → blocks (each row: start button) → "Crear" → each card in visual order (title → list of the week → answers or stepper −/+ → quick-adds → segments → clean day / relapse → start session) → next section |
| Week | prev → next → "Ir a esta semana" → table (row headers announced; cells are not focusable individually; each row's counter is read) |
| Calendar | prev month → next month → day grid (roving tabindex: arrow keys move by day/week, Home/End jump to week start/end, Enter opens detail) → "Ver como lista" → streak strips |
| Habit form | close → type → title → description → category → new category → link radio → block → unit → min → goal → frequency → days → logs per day → reminders → save |
| Session running | phase/time (live region, not focusable) → End → Pause/Resume → Skip break. Space toggles pause anywhere on the page except in inputs |
| Dashboard | period tabs (arrow keys) → prev/next → type radios → category chips → KPI cards (not focusable) → each chart's "Ver como tabla" → heatmap (roving tabindex, tooltip on focus) |
| Dialog | heading → body → actions (least destructive first in DOM) |

## ARIA & semantics
| Element | Markup |
|---|---|
| App regions | `<header>`, `<nav aria-label="Principal">`, `<main id="main">`, `<aside>` (Today desktop) |
| Headings | One `h1` per route (greeting on Today, screen title elsewhere); section titles are `h2`; card titles are `h3` |
| BottomNav / Sidebar item | `<a aria-current="page">` on the active one; rail items have `aria-label` |
| SyncIndicator | `<button aria-label="Sincronizado" / "Sin conexión, 2 registros pendientes">` plus a `role="status"` region for changes |
| CoinCounter | `aria-label="120 monedas"` |
| Habit status control | `<span role="img" aria-label="Agua: En progreso">`: it only shows the status; the buttons of the card log |
| Stepper buttons | `aria-label="Sumar 250 ml"` / `"Restar 250 ml"`; the value has `aria-live="polite"` |
| Segments | `<button aria-pressed>` with a visible label (Mañana / Tarde / Noche) |
| ProgressBar | `role="progressbar" aria-valuemin aria-valuemax aria-valuenow aria-valuetext` |
| StreakFlame | `aria-label="Racha: 14 días"`; icon `aria-hidden` |
| StatusPill | Plain text; icon `aria-hidden` |
| SegmentedControl | `role="radiogroup"` + `role="radio" aria-checked` (or `tablist`/`tab aria-selected` when switching views); arrow keys move selection |
| Switch | `<button role="switch" aria-checked>` with a visible `<label>` |
| DayPicker | `<button aria-pressed aria-label="Lunes">` |
| ColorPicker | `role="radiogroup" aria-label="Color"`; options `role="radio" aria-checked aria-label="Azul"` |
| Week grid | `role="table"`, `role="rowheader"` / `columnheader` / `cell`; cell `aria-label="Agua, martes 3: mínimo cumplido"` |
| Calendar month | `role="grid"` with roving tabindex; days `aria-selected`, `aria-label="27 de octubre: 71 % de cumplimiento"` |
| Heatmap | `role="img" aria-label="Mapa de calor: 247 días con registro"` plus an adjacent data table (visually hidden or toggled) |
| Charts | SVG `aria-hidden="true"` + visible title + `<table>` alternative ("Ver como tabla") |
| FocusTimer | Container `role="timer" aria-label="Enfoque, quedan 31 minutos 18 segundos, ciclo 2 de 4"` updated **once per minute**; phase changes announced through `aria-live="polite"` |
| Toast region | `<div role="status" aria-live="polite">` (errors: `role="alert"`) |
| Banners | Offline/sync: `role="status"`; auth errors: `role="alert"` |
| Form errors | `aria-invalid="true"` + `aria-describedby` → message id; on submit, focus the first invalid field |
| ConfirmDialog | `role="alertdialog" aria-modal="true" aria-labelledby aria-describedby` |
| BottomSheet | `role="dialog" aria-modal="true" aria-labelledby`; close button `aria-label="Cerrar"` |
| Icon-only buttons | Always `aria-label`; icons `aria-hidden="true"` |
| Skeleton | Container `aria-busy="true"` with an `aria-label` such as "Cargando dashboard" |
| Milestone modal | `role="dialog" aria-modal="true" aria-labelledby` → title; decorative sparks `aria-hidden` |

## Targets, zoom, language
- **Hit targets:** ≥ 44 × 44 CSS px. Small visual pieces (12 px remove icon, 26 px swatch) sit inside a 44 px button.
- **Zoom:** text scales to 200 % without loss. Spacing uses px tokens, but containers have no fixed heights.
- **Language:** `<html lang>` follows the active locale. Mixed-language strings such as "Socia invisible" in EN are proper nouns and need no `lang` attribute.
- **Time and numbers:** format with `Intl` per locale. Screen readers get unambiguous durations ("2 horas 10 minutos") through `aria-label` where the visual text is abbreviated ("2 h 10 min").
