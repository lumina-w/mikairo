# Roadmap

Pending work on the ui component. Each item says what is missing and who it
depends on; a closed item is deleted (its history stays in git and the pull
requests). Work that spans the monorepo, including the audit of this library
against the React Design System Standard, is in `api/docs/roadmap.md`.

## Contents

<!-- toc -->

- [Storybook accessibility failures](#storybook-accessibility-failures)
- [Documentation site](#documentation-site)
- [DTCG token source](#dtcg-token-source)
- [Logo clear space and minimum size](#logo-clear-space-and-minimum-size)
- [Size tokens without a component](#size-tokens-without-a-component)
- [Atom verification](#atom-verification)
- [Open-room previews and adapted layouts](#open-room-previews-and-adapted-layouts)
- [Progress fill contrast](#progress-fill-contrast)
- [Atom rule fixes after the fix batch](#atom-rule-fixes-after-the-fix-batch)
- [Library work left by the orchestrator](#library-work-left-by-the-orchestrator)

<!-- tocstop -->

## Storybook accessibility failures

`test:a11y` runs in the `ui / storybook accessibility` job of CI, outside
`gate` since 24-12-2026 (owner): about 30 minutes for 1275 checks, it reports
and never blocks a merge. Its first complete CI run on `feature/app-improvements`
(24-12-2026) left these failures, each failed on its retry too. Popover,
Tooltip and Icon are frozen atoms: fixing them needs the owner's approval.

- [ ] `atoms-popover--playground keeps a border in forced colors`.
- [ ] `atoms-tooltip--playground keeps a border in forced colors`.
- [ ] `atoms-icon fits 800 px` (docs overflow check).
- [ ] `organisms-heatmap fits 390 px` (times out after 35 s).
- [ ] Put `ui / storybook accessibility` back in `gate` once it is green and
  fits its timeout.

## Documentation site

`rules/repo-metadata.json` in engineering-standards names `ui.mikairo.co` as
the website of `mikairo-ui`, the repository this component came from; the
published Storybook goes there.

- Missing: a Vercel project serving the built Storybook, and the DNS record
  in Cloudflare.
- Depends on: the owner for the Vercel project and the DNS record.

## DTCG token source

The React Design System Standard asks for the token source in the DTCG
format, with primitives and aliases. `src/tokens/tokens.json` is a plain
nested JSON object read by `scripts/generate-tokens.mjs`.

- Missing: the DTCG source and a generator that reads it.
- Depends on: nothing; it is library work.

## Logo clear space and minimum size

The Brand foundation states a proposed baseline: clear space equal to one
quarter of the symbol width, an isotype at least 24 CSS px wide and a full
lockup at least 144 CSS px wide.

- Missing: the owner's approval of that baseline, or other values.
- Depends on: the owner.

## Size tokens without a component

`src/tokens/tokens.json` defines sizes no component uses yet: `iconStatus`,
`dayStatus`, `dayStatusSm` and `iconDayStatus` (checked on 22-12-2026). The
Spacing foundation marks them as having no component.

- Missing: a decision to keep them for the components the handoff lists, or
  to delete them until a component needs them.
- Depends on: the owner.

## Atom verification

Every atom runs its Vitest folder, its docs page checks and its Playwright
specs (`components.a11y.spec.ts`, `docs-overflow.spec.ts`), a few atoms at a
time with one worker so the shared machine holds. Stopped on 23-12-2026
(owner) after batch 4 of 14.

- Done: batches 1 to 4 (Button, CalendarCell, Card, CategoryDot, Checkbox;
  Chip, CoinAmount, ColorSwatch; CountBadge, CycleDots, DayDot; Divider,
  DragHandle, IconButton). Vitest and docs checks all green; no real
  Playwright failure.
- To rerun: the "stories pass axe" tests of Checkbox and Chip, which timed
  out at 120 s under load, and DragHandle "props all have a type and a
  description", which passed only on retry.
- Missing: batches 5 to 13 (Icon, Illustration, Input; Label, Link, Logo;
  Option, Popover, ProgressBar; ProgressRing, Radio, Segment; Skeleton,
  Spinner, Stack; StatusControl, StatusPill, StreakFlame; Switch, Tab, Text;
  Textarea, TimeDisplay, TimeOption; Tooltip, VisuallyHidden), then every
  atom the owner-approved fix batch of 23-12-2026 changes again.
- Depends on: nothing; it is library work, run after the fix batch lands.

## Progress fill contrast

Against the `track` colour (#EBEEF2) the `success` fill reaches 2.75:1 and
the `warning` fill 2.26:1, under the 3:1 of WCAG 1.4.11 for a graphical
object needed to understand the content (`action` reaches 4.31:1). The
owner chose on 23-12-2026 to keep the brand colours, which many other
components use, and to make the bar supplementary instead: its value is
always written as visible text, so the bar is not needed to read it.
`valueText` today reaches only assistive technology.

- Missing: check that each of the 11 components that render a ProgressBar
  (MetricRow, HabitResultRow, GoalPaceRow, PlanCountsRow,
  BacklogSummaryRow, HorizonCard, SessionSummaryCard, StopwatchPanel,
  HabitCard, OnboardingTemplate, SteppedFormTemplate) shows the value as
  visible text next to the bar, StopwatchPanel first, and add it where it is
  missing; state the rule in the Accessibility section of ProgressBar and
  ProgressRing with a test titled with WCAG 1.4.11. A component that cannot
  show the text uses a darker fill, only there. The decorative ring of
  FocusTimer already writes its time in the centre.
- Depends on: the atom fix batch of the UI session, which edits ProgressBar.

## Atom rule fixes after the fix batch

Rule slips found by the atom review of 23-12-2026 in files the UI session's
fix batch edits, so they wait for its commits. The owner approved fixing
them.

- Missing: ProgressBar's marker halo as a hand-written shadow instead of
  `--mk-shadow-marker`; `font-medium` instead of the weight token in
  CalendarCell; `h-[1em]` in Skeleton; backticks inside `<td>` in the
  Popover and Segment docs pages. `atoms/button/button.mdx` has backticks in
  its cells too, but it is the frozen reference and waits for the owner.
- Depends on: the UI session's commits of those atoms.

## Open-room previews and adapted layouts

The UI session stopped on 23-12-2026 (owner order) after the owner-approved
atom fix batch and the docs previews in two columns (`cards`) for every
narrow component.

- Done: the atom fix batch except the items below (Tab and the Tabs
  molecule with `disabledReason`, Popover focus outline and anchor width,
  CalendarCell, Skeleton, Stack, Tooltip, ProgressBar, the Icon `strong`
  weight used by Checkbox, ColorSwatch and the `milestone-consolidated`
  illustration deleted, stale and unbacked docs claims corrected); the
  CalendarGrid square days on container queries and the SideNav rows.
- Missing: StatusControl drawing its glyph through Icon `lg` (24 px, from
  22 px) and StreakFlame through Icon at the nearest size of each tier
  (from 14 and 26 px), each with screenshots before and after; the Button
  1.4.13 claim ("stays open while the pointer is over it", only Escape is
  tested), on a page the owner froze.
- Missing: the open-room audit. The stories of NumberWithUnit,
  VolumeField, ServingField and the sheets that hold them (LogSheet,
  ReadingSheet, StopwatchStopSheet), SyncIndicator and the menus of LogRow
  and StageHeading reserve the room of what they open.
- Missing: real tablet and desktop layouts, on container queries
  (`@tablet:`, `@desktop:`), for about 20 organisms and the templates;
  window breakpoints stay only for frame-level switches (AppShell, SideNav,
  BottomSheet to modal). The orchestrator session took this over on
  23-12-2026, flow by flow from flow 01.
- Missing: AppHeader, PageLoading and SteppedFormTemplate still switch on
  the window (`md:`, `lg:`), so their docs previews show the desktop layout
  in a wide column; they move to container queries with the rest.
- Done late on 23-12-2026: the FilterSheet scroll the owner saw in docs. The
  44 px hit areas of its chips reached 4 px past the BottomSheet body, which
  now holds them (70957217).
- Depends on: nothing; it is library work.

## Library work left by the orchestrator

- [ ] `tests/foundations.test.ts` "lists every Lucide icon a component or its
  stories import in the catalog" fails since 28-12-2026: a new component or
  story imports an icon that `IconCatalog` in `src/foundations/blocks.tsx`
  does not list. Add it there. The other 2856 tests, lint and types pass.

The orchestrator session and its library agent stopped on 23-12-2026 (owner
order). Everything under "Done" is pushed; the rest is for
24-12-2026.

- Done: ListRow, FeatureList, CoinTable, FreezeCard, WeekTable (container
  queries, row link, legend), Banner (icon, dismiss union), SplitTemplate,
  SideNav (collapse and profile), the `offline` illustration, the
  flow-alignment fixes the owner approved (ColorPicker removed,
  MilestoneDialog without the consolidated state, CoinCounter, Dialog,
  ChipGroup, HabitRow frozen streak), PeriodResultRow `action` and
  CalendarGrid `detail`; SettingsTemplate switches its sub-navigation on its
  own width.
- Missing: screenshots and the centring check of ChipGroup, HabitRow,
  CalendarGrid and PeriodResultRow; their gates are green, but the
  Storybook went down during the run.
- Missing: the owner-approved flow-alignment fixes of BottomSheet (C7) and
  HorizonCard (C11), not started.
- Missing: docs previews in two columns (`cards`) for ListRow, FeatureList,
  CoinTable and FreezeCard.
- Done on 24-12-2026 for the pieces web drew itself
  (`web/docs/library-pending.md`): SyncIndicator `onOpen` (a plain trigger
  with no panel), the new UpdateNotice molecule (floating, non-modal, Later
  and Update now, `updateDisabledReason` while a focus session runs),
  PeriodResultRow `note` (the freeze deadline), SplitTemplate
  `asideBelowDesktop="hide"` (the calendar day detail only beside the grid
  from 1024 px) and `heatmapLevel(share)` with the API's thresholds (the
  Heatmap docs said 40 and 70 %; the API uses 25 and 50 %). Web uses them
  since 58544961 and has no components of its own left; its calendar picks
  the day detail aside or dialog on the window width in code, so it does not
  pass `asideBelowDesktop`.
- Fixed on 24-12-2026 (b3515bd6): WeekTable, CoinTable and CalendarGrid
  position their horizontal scroll container, so the sr-only texts of their
  cells no longer widen the page (web `/calendar` scrolled 130 px sideways at
  360 px).
- Fixed on 24-12-2026 (6c294ab5): `tests/component-docs.test.ts` "menu shows
  its tooltips outside the component" found no trigger because the Menu
  renders its items outside the story root; the check now looks for triggers
  in the whole document.
- Depends on: nothing; it is library work.
