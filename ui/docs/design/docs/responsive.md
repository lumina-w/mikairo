# Breakpoints & responsive behavior

| Token | Min width | Design frame |
|---|---|---|
| (base) | 0 | 390 × 844, verified at 360 |
| `md` | 768 | 768 × 1024 tablet |
| `lg` | 1024 | — |
| `xl` | 1440 | 1440 × 900 desktop |

## Contents

<!-- toc -->
- [Shell](#shell)
- [Per screen](#per-screen)
- [Fluid rules](#fluid-rules)
<!-- tocstop -->

## Shell
| | < md | md – < lg | ≥ lg |
|---|---|---|---|
| Navigation | `BottomNav` (5 items, "More" sheet) | `SideRail` 72 px, icons + `aria-label` | `Sidebar` 240 px with labels; Week visible |
| Header | 56 px, isotype + stacked week label | 64 px, single-line week label, `bg-surface` + bottom border | same |
| Mini timer | floating 8 px above `BottomNav` | in header | in header |
| Page padding | 8 px top, 16 px sides, 24 px bottom (+ nav and mini-timer clearance) | 24 px | 28–32 px top, 40 px sides |
| Modals | Sheets / full-screen | centered dialog, max 480 px | same |

## Per screen
| Screen | Mobile | Tablet | Desktop |
|---|---|---|---|
| Today | 1 column; summary → blocks → sections | 2-column card grid, no aside | `minmax(0,1fr) 360px`: cards in a 2-column grid; sticky aside with summary, blocks and week strip |
| Week | Grid `92px repeat(7,1fr) 32px`, 30 px cells, horizontal scroll if needed | `200px …` | `240px repeat(7,1fr) 72px`, 44 px cells |
| Calendar | 48 px day cells (number + %), streak strips below; day detail in a sheet | same, larger cells | `minmax(0,1fr) 400px`: 96 px cells (number top-left, % below) with the detail panel on the right |
| Habit form | Full-screen modal, sections stacked, sticky top bar (close / title / Guardar) | 1 column, centered max 640 | `minmax(0,1fr) 360px`; the left side splits into 2 sub-columns (identity + link / measure + frequency + reminders); sticky preview |
| Habit detail | KPIs 2×2, heatmap 10 px cells, history | same | `1.2fr 1fr`: KPIs 4 across + heatmap 14 px + planned on the left, history + actions on the right |
| Sessions start | Stacked | same | `minmax(0,1fr) 400px`: setup (max 640) on the left, today and this-week history on the right |
| Session running | 280 px ring | 320 px | 400 px ring centered + 360 px info aside |
| Dashboard | KPIs 2-col (coins full width), charts 1-col, year heatmap 5 px cells | KPIs 3-col, charts 2-col | KPIs 5-col, charts 3-col, heatmap spans 2 columns at 13 px cells |
| Report | Stacked | same | `1fr 1.2fr`: summary + stats on the left, per-habit + planned + CTAs on the right |
| Settings | Grouped list; sub-pages push | same | Sub-nav 220 px + content max 720 px |
| Auth | Single column, padding 24 | centered max 400 | `1fr 1fr`: teal brand panel (tagline 48/56, heatmap motif) + form column centered at 400 px |
| Onboarding | Single column | centered card max 560 | centered card max 560, padding 32 × 40 |

## Fluid rules
- No fixed heights on anything that holds text. Fixed heights apply only to controls (44 / 48 / 52) and pills (24 / 28 / 36).
- Pills and badges use `white-space: nowrap; flex: none`, and their parent rows use `flex-wrap`.
- Grid tracks use `minmax(0, 1fr)` to prevent overflow.
- Long titles truncate with ellipsis in compact rows (week grid, bar lists) and wrap everywhere else.
- The layout has to work at 200 % text zoom: buttons grow in height, grids stack below `md`, and nothing gets clipped.
- Safe areas: `BottomNav` adds `padding-bottom: max(22px, env(safe-area-inset-bottom))`.
