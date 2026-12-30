# CLAUDE.md

Guidance for Claude Code when working in `ui/`, the `@mikairo/ui` design
system package of the Mi Kairo monorepo by Lúmina W. Repository-wide rules
(agent standard, git flow, commits, CI, CD, release, deploy) live in the root
`CLAUDE.md` and `AGENTS.md` and are not repeated here; the root file wins
where they overlap. Paths below are relative to `ui/`.

## Contents

<!-- toc -->
- [Status](#status)
- [Read before acting](#read-before-acting)
- [Scope](#scope)
- [Rules](#rules)
- [Docs pages](#docs-pages)
- [Stories](#stories)
- [Commands](#commands)
- [Done criteria](#done-criteria)
<!-- tocstop -->

## Status

Build phase. The library holds the tokens, brand files, fonts and the
components every Mi Kairo screen uses; `web` builds its screens only from
them. The visual handoff in `docs/design/` is the first delivery, kept as
received; `docs/design/decisions.md`, the product rules in `api/docs/` and
the library itself win where they disagree.

## Read before acting

1. The root `CLAUDE.md`.
2. `README.md` (scope, tokens, commands, tests).
3. The flow the component serves, in `api/docs/flows/`, and the operations it
   shows in `api/openapi.yaml`.
4. The Docs page of every library component it uses, and of the component
   closest to it: a new component copies their structure to the letter.
5. The root `ROADMAP.md`, "Component library", for pending work of the library.

## Scope

- Tokens (`src/tokens/tokens.json`, never the generated `src/styles/tokens.css`),
  brand files, fonts, foundations and guides, and the components in
  `src/components/{atoms,molecules,organisms,templates}`.
- Never product or business logic, data fetching, routing or translations:
  every text comes in through props, in the product's language.
- **Guides are frozen** (owner, 23-12-2026): no agent edits `src/guides/`
  (Installation, Brand files) or any style, block or rule that changes how
  those pages render. If a change needs to touch them, stop and ask the owner
  first, saying what would change and why. Styles meant for Foundations are
  scoped to `[data-docs-section='foundations']`, never to every docs page.
- **Atoms are finished** (owner, 23-12-2026): no agent edits an existing atom
  in `src/components/atoms/` (code, stories, docs page or tests). The only
  allowed atom work is adding a new atom. If a change needs to touch an
  existing atom, stop and ask the owner first, saying what would change and
  why.

## Rules

- **One folder per component** with `name.tsx`, `index.ts`,
  `name.stories.tsx`, `name.mdx` and `name.test.tsx`. Built atoms first, then
  molecules, organisms and templates, and only after the owner approves it.
- **Imports** use the `@/` alias, never an absolute filesystem path. A
  component imports other library components from their own folder
  (`@/components/atoms/button/button`).
- **Tokens only.** No colour, size or spacing written by hand: Tailwind
  utilities on the theme or `var(--mk-*)`. Colour roles are named by purpose.
- **Disabled** is `aria-disabled` on a control that stays focusable, with its
  reason in a Tooltip (`disabledReason`), never as visible text.
- **Focus** is the global 2 px `action` outline of `:focus-visible`; never
  override its offset.
- **Icons** are Lucide only, through the Icon atom or IconButton. Every icon a
  component or its stories import is listed in both lists of
  `src/foundations/blocks.tsx` (the import list and the IconCatalog);
  `tests/foundations.test.ts` checks it. Primary and secondary Buttons carry
  an icon; ghost Buttons never do.
- **Buttons run right to left.** In a row the `primary` is at the far right, the
  secondary to its left, then `ghost` or `dangerGhost`, the group aligned to the end
  (`justify-end`); the DOM order is ghost, secondary, primary, never reversed
  with CSS; stacked full-width buttons keep the primary on top (owner, 30-12-2026).
- **Loading** is the still blocks of SkeletonRegion with the bar after 400 ms;
  PageLoading is the only whole-layout loader.
- **Router links** come from the product: a `link` element rendered with
  `cloneElement`, or `asChild` with the Radix Slot.

## Docs pages

Every `name.mdx` follows the docs standard the owner approved with the Button
pilot (22-12-2026; `atoms/button/button.mdx` is the frozen reference, never
edited). Its H2 sections, in order: Overview (with `**Status:** \`beta\``),
When to use, Anatomy, Variants, Sizes, States, Responsive, Shared tokens,
Props, Accessibility, Content, Do and don't. An always-visible Contents list
at the right (from 1024 px) lists every H2 and the H3s of the section being
read.

- Anatomy: the numbered parts and one light-only preview of the default,
  `<ThemePreview of={…Stories.Playground} layout="light" />`.
- Variants, Sizes, States and Responsive are H3 blocks, never tables. Each
  block: a one-line description, **When to use:** and **When not to use:**
  (Responsive: **Applies:** a container range on the named container sizes,
  Phone below 768 px, Tablet 768 to 1023 px (`@tablet`), Desktop from 1024 px
  (`@desktop`), and **Behaviour:** `fixed`, `fill` or
  `reflow`), a light and dark preview, and a `ComponentTokens componentColumn`
  table with only that block's tokens. Pairs used by several blocks go to
  Shared tokens.
- Previews: `cards` (light and dark side by side) for small components;
  `layout="rows"` (full width, light above dark) for organisms, templates and
  wide molecules that need the width. Any small or narrow component, one that
  fits half the docs column (about 480 px), such as the 320 px BottomSheet,
  takes `cards` (owner, 23-12-2026). A desktop layout is drawn on the shared 1280 px
  `DesktopFrame` (`src/foundations/desktop-frame.tsx`) and shown as a
  `DesktopPreview` in the Desktop block of Responsive, never scaled with
  `zoom`.
- Docs tables take the full width, center everything both ways and never cut
  or break a word: code wraps only at its separators (`BreakableCode`).
  Column widths are fixed per table kind in `blocks.tsx` and `docs.css`.
  Below 720 px of window a ComponentTokens or Props table stacks: each row a
  card, each filled cell its column name above its value. No table cell
  spills into the next (`docsOverflowProblems`, checked at 390, 800 and 1440 px).
- Foundations tables follow the same rules: below 720 px of window they stack
  the same way (`data-label` from `src/foundations/docs-table-labels.ts`),
  and `e2e/docs-overflow.spec.ts` checks every Foundations page at the same
  three widths with `tests/foundations-rules.ts`: no page, table or code
  block scrolls sideways and no cell spills.
- Tooltip bubbles render in a portal, so no card, cell or overflow clips them.
- Accessibility lists the WCAG criteria and a Key and Action table, never
  "Verified by": every criterion it claims is cited in the title of a test
  of the component, as in `it('… (WCAG 2.1.1)')` (owner rule, 22-12-2026). Foundations pages follow the
  same rule with the tests of `tests/foundations.test.ts` and
  `e2e/foundations.a11y.spec.ts`; a criterion still without its test says
  "Not yet verified by a test:" and what will check it, never a path.
- Do and don't is a two-column table with four rows, each with a centered
  PracticeExample. Inside a `<td>`, use `<code>`, not backticks.
- The page links every library component the source imports.

Every new component starts with `pnpm --filter @mikairo/ui run new:component
<level> <name>`, which writes the folder with every H2 section and the H3
blocks in place. `tests/component-docs.test.ts` checks every page with the
rules in `tests/docs-rules.ts` (proven against the bad pages of
`tests/fixtures/`); pages not yet migrated are listed in `legacyPages` there
and keep the earlier rules (Sizes and States as tables) until their
migration removes them. The lefthook pre-commit runs them on every staged ui
change.

## Stories

`export const Playground: Story = {};` is the only story listed in the
sidebar; every other story carries `tags: ['!dev']` and is shown by the Docs
page. No `play` functions. A component with union props takes a typed
`Decorator` constant instead of an inline one.

## Commands

From the repository root (each runs in the `ui` service):
`pnpm --filter @mikairo/ui run <lint|typecheck|test|build|format:check>`,
or for one folder inside the container:
`bash scripts/node-container.sh ui -- sh -c "npx vitest run <folder> tests/component-docs.test.ts"`.
Playwright (`test:a11y`) and the Storybook build run in CI, not locally.
Exports of a new component go into the level's `index.ts` in the same change.

## Done criteria

The root done criteria for `ui`: lint, format, typecheck, the full Vitest
suite and the build green; the component's Docs page complete; and this
file, `README.md` and the root `ROADMAP.md` updated when the change makes them
false.
