# Handoff: Mi Kairo PWA, MVP frontend

## Contents

<!-- toc -->
- [Overview](#overview)
- [About the design files](#about-the-design-files)
- [Fidelity](#fidelity)
- [Package contents](#package-contents)
- [Suggested stack and setup](#suggested-stack-and-setup)
- [Key decisions (read before building)](#key-decisions-read-before-building)
- [Design tokens (summary — full list in `tokens/`)](#design-tokens-summary--full-list-in-tokens)
- [Screens](#screens)
- [Interactions & behavior](#interactions--behavior)
- [State management](#state-management)
- [Assets](#assets)
- [Translations](#translations)
<!-- tocstop -->

## Overview
Mi Kairo (working name, by Lúmina W) is a PWA for building, tracking and measuring habits. Its principle is **"minimum consistency, real progress"**: what counts is hitting a habit's *minimum* every period, not perfection.

The MVP scope:
- **Habits to build:** check, quantity, multi-log or calendar-linked.
- **Habits to quit:** clean days and relapses.
- **Google Calendar–linked habits** with a pomodoro-style **Sessions** module.
- **Dashboard** with week, month and quarter views.
- **Weekly report.**
- **Milestones**, **coins and a streak shield.**
- **Offline-first logging.**
- **ES/EN from day one.**
- **Light, dark and system themes.**

Out of scope (phase 2): garden, AI chatbot, PDF report, tasks and projects, paid plans, Google Fit, Microsoft Calendar.

The app starts empty: no seed data. Example data in the designs (Agua, Socia invisible, Lectura, Dejar de fumar…) is only for illustration.

## About the design files
The files in `design-references/` are **design references built in HTML**. They are prototypes that show the intended look and behavior, not production code to copy. Rebuild them in **React + Vite + TypeScript + Tailwind** using the tokens, specs and strings in this package.

To view them, open any `.dc.html` file in a browser, with `support.js` next to it. Each file is a pan/zoom canvas of labelled artboards; ids like `1b` and `9d` are referenced throughout the docs.

## Fidelity
**High-fidelity.** Colors, type, spacing, radii, states, copy and interactions are final for the MVP. Recreate them exactly. Every value is listed in `tokens/` and `docs/`.

## Package contents
```
README.md                 ← you are here
tokens/
  tokens.json             all tokens (color per theme, type, space, radius, shadow, motion, breakpoints, z-index)
  tokens.css              CSS variables: :root (light), [data-theme="dark"], prefers-color-scheme fallback, reduced-motion
  tailwind.config.ts      Tailwind theme mapped to the CSS variables + keyframes/animations
assets/
  logo/                   isotype + lockup (default, dark, mono, on-primary) — SVG
  illustrations/          empty states, locked calendar, verify email, notifications blocked, 3 milestone discs — SVG (colors via CSS vars with fallbacks)
  icons/                  legacy reference artwork and progress-marker graphics. All interface icons use lucide-react.
  pwa/                    icon-192/512 (any), icon-maskable-192/512, apple-touch-icon (180), favicon-32/16 PNG, favicon.svg, SVG sources, manifest.webmanifest, head-snippet.html
i18n/
  es/*.json, en/*.json    15 namespaces, one per screen area (react-i18next format, {{var}} interpolation, _one/_other plurals)
  i18n.ts                 ready-to-use init file
docs/
  components.md           component inventory: name, variants, states, props, behavior
  screens.md              routes, data model, data per screen, offline/sync, validation
  motion.md               every animation: trigger, property, duration, easing; reduced-motion rules
  responsive.md           breakpoints and per-screen layout changes
  accessibility.md        contrast, focus, tab order per screen, ARIA per component
design-references/        HTML artboards + interactive prototype (open in a browser)
```

## Suggested stack and setup
- **Core:** Vite + React 18 + TypeScript, React Router v6, Tailwind 3.4+.
- **Data and state:** TanStack Query for server state, Zustand for UI and session state, Dexie (IndexedDB) for the offline store and outbox.
- **PWA:** `vite-plugin-pwa` (Workbox). Precache the app shell; use runtime caching for fonts and calendar blocks.
- **Libraries:** `lucide-react` (stroke 1.75), `react-i18next`, `date-fns` with the `es` locale. Use `Intl` for numbers and dates.
- **Charts:** hand-rolled SVG components (see `docs/components.md`). A chart library isn't needed.

Setup steps:
1. Copy `tokens/tokens.css` into `src/styles/` and import it in `main.tsx`. Use `tokens/tailwind.config.ts` as your Tailwind config.
2. Copy `assets/pwa/*` into `public/icons/`, then move `favicon.svg` and `manifest.webmanifest` to `public/`. Paste `assets/pwa/head-snippet.html` into `index.html` (it includes the fonts).
3. Copy `i18n/` into `src/i18n/` and import `i18n.ts` before rendering.
4. Theme: store the preference in `localStorage['mikairo.theme']`. Apply `data-theme="light|dark"` to `<html>`, or leave the attribute off for "system". Set it before first paint, with an inline script in `index.html`, to avoid a flash.

## Key decisions (read before building)
- **Two color layers per accent:** the base token for fills and icons, and a `-text` token for any text under 18 px. This is required for AA (Ember on white is 3.0:1).
- **Elevation in dark mode** comes from surface color (`surface` → `elevated` → `overlay`), not from shadows.
- **Focus is Ember, break is Teal.** The timer's color, label and icon change together.
- **No guilt.** "Registrar recaída" is a neutral button; red appears only in its confirmation and in system errors. Misses read "Hoy no se pudo. Mañana cuenta de nuevo."
- **Status is never color-only:** each status has its own icon (○, clock, ✓, ✓✓, –, shield, cloud-off) plus text.
- **Offline-first:** every log is optimistic, written locally and synced later. Pending items show a "Sin sincronizar" pill and the header indicator changes. Details in `docs/screens.md`.
- **The session timer is timestamp-based** (`startedAt`, pause accumulation) so it survives navigation and reloads, and keeps running across routes (`MiniTimer`).

## Design tokens (summary — full list in `tokens/`)
| Role | Light | Dark |
|---|---|---|
| bg / surface / elevated | `#F7F8FA` / `#FFFFFF` / `#FFFFFF` | `#0B1220` / `#121A2B` / `#18233A` |
| border / sunken | `#E4E7EC` / `#F1F3F6` | `#24314D` / `#1C2840` |
| text / text-2 / text-3 | `#101828` / `#475467` / `#667085` | `#F2F4F7` / `#98A2B3` / `#7D8799` |
| primary (Mi Kairo Teal) | `#0E7C7B` | `#2DB7B1` (text `#4FD1CB`) |
| ember (streaks, active session) | `#F26B3A`, text `#B8441A` | `#FF8A5C`, text `#FF9C75` |
| gold (coins, shield) | `#F2B53A`, text `#8A5A00` | `#F5C35C` |
| success (minimum) / achieve (goal) | `#2FA36B` / `#0B7D49` | `#4CC38A` / `#3BD98F` |
| warning / danger / info | `#D9902B` / `#E5484D` / `#3E7BFA` | `#E9A949` / `#F2666A` / `#6E9BFF` |
| heatmap 0–4 | `#EEF1F4 #C4E4E1 #82C9C4 #34A19C #0E7C7B` | `#1C2840 #123F3F #17676A #1F9692 #43CCC6` |

- **Type:** Plus Jakarta Sans 600/700 for headings and display; Inter 400/500/600 for UI and body. Numbers use tabular figures; JetBrains Mono is optional for the timer.
- **Type scale:** 12/16, 14/20, 16/24, 18/26, 20/28, 24/32, 30/38, 36/44.
- **Spacing:** 4-px base (4, 8, 12, 16, 20, 24, 32, 40, 48).
- **Radii:** 8 control, 12 card, 16 sheet, full chip.
- **Hit target:** 44 px minimum.
- **Motion:** 150, 200 or 250 ms with `cubic-bezier(.2,0,0,1)`.

## Screens
The full route table, with the data each screen shows, is in `docs/screens.md`. Primary destinations: `/today`, `/calendar`, `/sessions`, `/dashboard`, with More → `/week`, `/archive`, `/categories`, `/settings` and `/shop`. Desktop adds Week to the sidebar.

| Area | Artboards |
|---|---|
| Style guide | `mikairo-direccion-visual` 1a |
| Today, Sessions (mobile) | `mikairo-direccion-visual` 1b–1k |
| Today, Sessions (desktop/tablet) | `mikairo-escritorio-hoy-sesiones` 3o–3q, 8a–8b |
| Component library | `mikairo-componentes` 2a (light), 2b (dark) |
| Auth + onboarding | `mikairo-auth-onboarding` 3a–3n |
| Week, Calendar, Habit form, Habit detail | `mikairo-semana-calendario-habito` 4a–7c |
| Dashboard, Report, Milestones | `mikairo-dashboard-reporte-hitos` 9a–11c |
| Archive, Categories, Shop, Settings, Global states | `mikairo-archivo-ajustes-estados` 12a–16e |
| Connected flows (interactive) | `mikairo-prototipo-flujos`: onboarding; create + log; session start → finish; offline log + sync; weekly report |

## Interactions & behavior
These are summarized here; specs are in the docs.
- **Logging (Today):** answer check habits with two buttons (the status circle only shows the status, 30-12-2026), use the stepper or quick-adds for quantity habits, and toggle segments for multi-log habits. Crossing the minimum gives +2 coins, a toast, and the check and flame animations. Crossing the goal gives +5. Negative habits: "Día limpio" logs a clean day; "Registrar recaída" asks for confirmation, then resets the streak and keeps the best streak.
- **Sessions:** only calendar-linked habits can be picked. A live block is suggested, with a "link to block" switch on by default. Setups: 25/5, 50/10 or custom. While running you can pause, resume, skip the break or end. Finishing adds the focused minutes to the habit as a `session` log, gives +10 coins and opens the summary. Manual logs are tagged `manual`.
- **Weekly report:** becomes available on the last day of the user's week, at 19:00. It shows as a banner in Today, plus a notification if permitted.
- **Milestones** fire at 7, 14, 30, 90, 180 and 365 days. At 30 consecutive days a habit is consolidated and moves to the Archive; the user can keep logging it or reactivate it.
- **Loading:** skeletons. **Errors:** inline field errors, error banners with retry, 404 and the general error boundary. **Session expiry:** a modal that keeps the offline queue.

## State management
- **Server:** user, categories, habits, logs, sessions, focus configs, calendar blocks, coin transactions.
- **Local:** Dexie tables that mirror the server tables, plus an `outbox`.
- **Global UI (Zustand):**
  - `theme`, `locale`
  - `sync { state, pendingCount, lastSyncedAt, error }`
  - `activeSession { id, habitId, phase, startedAt, pausedAt, accumulatedPauseMs, cycle, config }`
  - `toastQueue`, `milestoneQueue`
- **Derived, as pure functions:** status per habit and day, streaks, period progress, heat levels, week number from `weekStart`, report lines, milestone detection.

## Assets
- **Logo and illustrations:** original, provided as SVG in `assets/`.
- **Icons:** Lucide for everything else.
- **Google button:** the design shows a placeholder "G". Replace it with Google's official sign-in mark, following their branding guidelines.
- **Fonts:** Google Fonts (Inter, Plus Jakarta Sans, JetBrains Mono).

## Translations
- **Format:** `i18n/es/*.json` and `i18n/en/*.json` share identical keys. Spanish is the source language; English was checked for length in Today, Sessions and Dashboard.
- **Rich text:** keys containing `<link>` or `<b>` are meant for `<Trans>` components.
- **Missing keys:** if a string you need is missing, add it to both locales, keeping the same no-guilt tone (Spanish uses "tú").
