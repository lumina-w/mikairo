# Roadmap

Pending work on the ui component. Each item says what is missing and who it
depends on; a closed item is deleted (its history stays in git and the pull
requests). Work that spans the monorepo, including the audit of this library
against the React Design System Standard, is in `api/docs/roadmap.md`.

## Contents

<!-- toc -->

- [Documentation site](#documentation-site)
- [DTCG token source](#dtcg-token-source)
- [Logo clear space and minimum size](#logo-clear-space-and-minimum-size)
- [Size tokens without a component](#size-tokens-without-a-component)
- [Atom verification](#atom-verification)

<!-- tocstop -->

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
