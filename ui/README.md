# Mi Kairo UI

The `ui/` component of the Mi Kairo monorepo: the product design system package `@mikairo/ui`. It is the source of truth for Mi Kairo's design tokens, brand assets, fonts and reusable React components. Repository-wide rules (agent standard, git flow, commits, CI, CD, release, deploy) live in the root `CLAUDE.md` and `AGENTS.md`; the rules of this component, including the Docs page standard, are in `CLAUDE.md` here.

## Contents

<!-- toc -->
- [Scope](#scope)
- [Consuming the package](#consuming-the-package)
- [Tokens](#tokens)
- [Fonts, brand and icons](#fonts-brand-and-icons)
- [Development](#development)
- [Tests](#tests)
- [References](#references)
<!-- tocstop -->

## Scope

- Tokens come from `src/tokens/tokens.json`; brand masters and generated files live in `src/brands/`, and other assets and fonts in `src/assets/`.
- `src/styles/tokens.css` is generated from the token source. Do not edit it by hand.
- Components live in `src/components/`, one level per folder (`atoms`, `molecules`, `organisms`, `templates`) and one folder per component with its stories, Docs page and test. A component is built only after the owner approves it. Storybook is the catalog of what exists.
- No product or business logic belongs in this package.
- The package is a private workspace package: it is not published to npm or GitHub Packages. It follows the `dev -> stg -> main` flow of the repository and is released by `release.yml` with tags `ui-vX.Y.Z` and the changelog in `ui/CHANGELOG.md`.

## Consuming the package

Web depends on it with `"@mikairo/ui": "workspace:*"` and imports components from the package root:

```tsx
import { Button } from '@mikairo/ui';
```

Web also wraps the app in `PartsProvider` with its words, so every Dialog and BottomSheet that does not fit shows its content in parts instead of scrolling (`src/lib/parts-words.tsx`, `src/lib/fit-parts.tsx`).

Page and docs take only the brand files during their builds. The entry points (`styles.css`, `tokens.css`, `theme.css`, `base.css`, `fonts.css`, `assets`, `brands/*`, `icons/*`, `illustrations/*`), the Tailwind setup and the Astro islands are described in Storybook's Installation guide. React and React DOM 19 are peer dependencies; `lucide-react`, `tailwind-merge` and the Radix primitives (alert dialog, dialog, popover, radio group, slot, switch, tabs, tooltip) are dependencies.

## Tokens

Token source groups are `color`, `font`, `space`, `gap`, `inset`, `offset`, `size`, `radius`, `borderWidth`, `shadow`, `opacity`, `motion`, `timing`, `breakpoint`, `layout` and `zIndex`. Generated CSS variables use the `--mk-` prefix and kebab case:

- `--mk-color-action`, `--mk-color-fg-muted`
- `--mk-font-family-sans`, `--mk-font-size-lg`, `--mk-font-weight-semibold`
- `--mk-space-4`, `--mk-gap-inline`, `--mk-inset-card`, `--mk-size-tap`, `--mk-radius-card`
- `--mk-shadow-float`, `--mk-opacity-disabled`, `--mk-motion-duration-base`
- `--mk-breakpoint-md`, `--mk-container-page`, `--mk-z-index-modal`

Color roles are named by purpose, never by appearance or rank (`action`, `fg-muted`, `streak`, not `teal`, `primary` or `secondary`); `action` holds the Mi Kairo teal. Every color value is hexadecimal (`#RRGGBB`, or `#RRGGBBAA` with transparency). Light and dark values are selected through `data-theme="light|dark"`; without an explicit theme, the operating-system preference applies. The older `--k-*` names are still emitted as compatibility aliases.

Run `pnpm --filter @mikairo/ui run tokens:build` after editing the JSON source. Breakpoints are mapped to Tailwind's `sm`, `md`, `lg` and `xl`; CSS media queries use their literal values because custom properties cannot be used in media conditions. Each token group is documented on its Foundations page in Storybook.

## Fonts, brand and icons

Fonts are self-hosted WOFF2 files for Inter 400/500/600, Plus Jakarta Sans 600/700 and JetBrains Mono 500, loaded by `@mikairo/ui/fonts.css` (or `styles.css`) without a font CDN.

The Logo atom draws the product mark in an interface. The `@mikairo/ui/brands/*` subpath publishes the browser and installation icons, the scalable mark and the two Open Graph share cards; `pnpm --filter @mikairo/ui run brand:build` generates them from the master in `src/brands/source/` and `brand:check` verifies them. The sync script copies them into each consumer's ignored `public/brands/` folder. See Storybook's Brand files guide.

Lucide is the only icon family for interface icons. Render a glyph with the Icon atom and an icon-only control with IconButton; both apply the library's size scale and 1.75 stroke. Brand and vendor logos, illustrations and data visualizations use their own artwork (the Illustration atom and `@mikairo/ui/assets`).

## Development

Requires Node 24 and pnpm 11, pinned at the repository root. Run from the repository root after `pnpm run setup`; each script runs in the `ui` service of `compose.yml` (`scripts/node-container.sh`):

```sh
pnpm --filter @mikairo/ui run tokens:build
pnpm --filter @mikairo/ui run tokens:check
pnpm --filter @mikairo/ui run brand:check
pnpm --filter @mikairo/ui run format:check
pnpm --filter @mikairo/ui run lint
pnpm --filter @mikairo/ui run typecheck
pnpm --filter @mikairo/ui run test
pnpm --filter @mikairo/ui run build
pnpm --filter @mikairo/ui run storybook:build
pnpm --filter @mikairo/ui run test:a11y
```

`pnpm --filter @mikairo/ui run storybook` serves the catalog at `http://ui.mikairo.localhost:6007`; after `storybook:build`, `preview-storybook` serves the built catalog at `http://ui.mikairo.localhost:6009`, which `test:a11y` uses. The root `pnpm run lint`, `typecheck`, `test`, `build` and `format:check` run every component through Turborepo. CI runs the `ui / verify` job of `.github/workflows/ci.yml` (format, lint, types, tests, build) and, outside `gate`, `ui / storybook accessibility` (`storybook:build` and `test:a11y`).

`pnpm --filter @mikairo/ui run new:component <atoms|molecules|organisms|templates> <kebab-name>` scaffolds a component folder (`name.tsx`, `index.ts`, stories, test and a Docs page with every H2 section and the H3 blocks of Variants, Sizes, States and Responsive in place); the component is then exported from its level's `index.ts` and every `TODO` replaced.

## Tests

- Vitest: each component's `*.test.tsx`, and `tests/foundations.test.ts` for the tokens (contrast of every pair in `src/foundations/contrast-pairs.ts` in both modes, color role names and Tailwind utilities, control heights and touch target, layer order, reduced motion, components on semantic roles only), the brand files and the icon catalog; `tests/component-docs.test.ts` for every Docs page (the H2 sections in order, one Playground preview in Anatomy, a link to every library component the source uses, Variants, Sizes, States and Responsive as H3 blocks with their previews and tokens, WCAG criteria cited by test titles, centred and unbroken table cells, and every tooltip bubble rendered outside its story root), with the rules in `tests/docs-rules.ts`, proven against the bad pages of `tests/fixtures/` by `tests/docs-rules.test.ts`; `tests/new-component.test.ts` checks that the scaffold writes a page that follows them.
- Playwright (`e2e/`): every Foundations, Guides and component Docs page has its sections and passes axe; every component story passes axe in light and dark, shows a focus outline on keyboard focus, and every floating surface keeps a border under forced colors.

## References

- Corporate standard: [React Design System Standard](https://github.com/lumina-w/engineering-standards/blob/main/docs/engineering-standard/react-design-system-standard.md)
- Product design handoff: [`docs/design/`](docs/design/), the first delivery, kept as it was received. Where it disagrees with the product rules or the library, [`docs/design/decisions.md`](docs/design/decisions.md) wins.
- Pending work: the root [`ROADMAP.md`](../ROADMAP.md), "Component library".
