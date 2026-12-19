# Mi Kairo UI

The `ui/` component of the Mi Kairo monorepo: the product design system package `@mikairo/ui`. It is the source of truth for Mi Kairo's design tokens, brand assets, font files, and future approved reusable UI components. Repository-wide rules (agent standard, git flow, commits, CI, CD, release, deploy) live in the root `CLAUDE.md` and `AGENTS.md`.

## Scope

- Tokens come from `src/tokens/tokens.json`; brand masters and generated files live in `src/brands/`, and other assets in `src/assets/`.
- `src/styles/tokens.css` is generated from the token source. Do not edit it by hand.
- The catalog contains the two Guides pages (Brand files, Installation), the eight Foundations pages and the components in `src/components/`, one level per folder (`atoms`, `molecules`, `organisms`, `templates`) and one folder per component with its stories, Docs page and test. A component is built only after the owner approves it.
- No product or business logic belongs in this package.
- The package is a private workspace package: it is not published to npm or GitHub Packages. It follows the `dev -> stg -> main` flow of the repository and is released by `release.yml` with tags `ui-vX.Y.Z` and the changelog in `ui/CHANGELOG.md`.
- Web, page and docs consume the shared brand files during development and build. Component adoption will use the workspace dependency `"@mikairo/ui": "workspace:^1.1.0"`.

## Naming

Token source groups use `color`, `font`, `space`, `size`, `radius`, `shadow`, `motion`, `breakpoint`, `layout`, and `zIndex`. The spacing base is 4 px. Breakpoints are 360, 768, 1024, and 1440 px; the page, reading-content, modal, and onboarding container widths are 1200, 720, 480, and 560 px. Generated CSS variables use the `--mk-` prefix and kebab case:

- `--mk-color-action`, `--mk-color-fg-muted`
- `--mk-font-family-sans`, `--mk-font-size-lg`, `--mk-line-height-lg`, `--mk-font-weight-semibold`
- `--mk-space-4`, `--mk-size-header`, `--mk-radius-card`
- `--mk-shadow-md`, `--mk-motion-duration-base`, `--mk-motion-easing-standard`
- `--mk-breakpoint-md`, `--mk-container-page`, `--mk-z-index-modal`

Color roles are named by purpose, never by appearance or rank (`action`, `fg-muted`, `streak`, not `teal`, `primary` or `secondary`); `action` holds the Mi Kairo teal. The category swatches are the exception: their names are the `CategoryColor` codes of the API contract, because the user picks a hue. Every color value is hexadecimal (`#RRGGBB`, or `#RRGGBBAA` with transparency). Light and dark values are selected through `data-theme="light|dark"`; if no explicit theme exists, the operating-system preference applies. Existing `--k-*` names are emitted as compatibility aliases during migration.

Run `pnpm --filter @mikairo/ui run tokens:build` after editing the JSON source. Breakpoints are also mapped to Tailwind's `sm`, `md`, `lg`, and `xl`; CSS media queries must use their literal values because custom properties cannot be used in media conditions.

## Fonts and assets

Fonts are self-hosted WOFF2 files for Inter 400/500/600, Plus Jakarta Sans 600/700, and JetBrains Mono 500. Import `@mikairo/ui/fonts.css` to load them without a font CDN, or import `@mikairo/ui/styles.css` for fonts, tokens and Tailwind theme together.

Brand marks, graphics, illustrations, and PWA icons are exported as URL strings, so consumers import named assets instead of maintaining handwritten SVG markup:

```ts
import { mikairoIsotype } from '@mikairo/ui/assets';

const navbarMark = mikairoIsotype;
```

The `@mikairo/ui/brands/*` subpath publishes the five shared browser and installation icons and the scalable interface mark. `pnpm --filter @mikairo/ui run brand:build` generates them from the single SVG mark master and `pnpm --filter @mikairo/ui run brand:check` verifies the output. The sync script materializes these files in each consumer's ignored `public/brands/` directory during development and build. Each consumer owns its own manifest, routes and offline policy. See Storybook's Brand files guide.

## Icons

Lucide is the only icon family for interface icons, including currency and reward indicators. Use existing `lucide-react` exports throughout the library with a consistent size scale and 1.75 stroke width. Brand and vendor logos, illustrations, and data visualizations may use dedicated artwork. See the [official Lucide packages](https://lucide.dev/packages).

## Foundations

Storybook documents Brand, Colors, Elevation, Iconography, Motion, Shape, Spacing and Typography as written MDX pages in `src/foundations/`. The guides in `src/guides/` document how a product installs the library (Installation) and the published brand files (Brand files). Each foundation renders examples from the existing token source.

`tests/foundations.test.ts` checks every color pair of `src/foundations/contrast-pairs.ts` against its WCAG minimum in both modes, that every color role has a Tailwind utility and that no component uses a primitive. The token source is not yet in the DTCG format with primitives and aliases that the corporate standard requires.

## Astro consumers

The landing and public guide must consume the same React components through `@astrojs/react` when they adopt the library. Configure that integration in the consuming Astro site and import components from `@mikairo/ui`. Presentation components can render on the server without client hydration; interactive components use an appropriate Astro client directive.

Run `pnpm --filter @mikairo/ui run storybook` for the shared catalog at `http://ui.mikairo.localhost:6007`. After `storybook:build`, `pnpm --filter @mikairo/ui run preview-storybook` serves the built catalog at `http://ui.mikairo.localhost:6009`.

## Development

Requires Node 24 and pnpm 11.29.0, pinned at the repository root. Run from the repository root after `pnpm run setup`; each script runs in the `ui` service of `compose.yml` (`scripts/node-container.sh`):

```sh
pnpm --filter @mikairo/ui run tokens:build
pnpm --filter @mikairo/ui run tokens:check
pnpm --filter @mikairo/ui run format:check
pnpm --filter @mikairo/ui run lint
pnpm --filter @mikairo/ui run typecheck
pnpm --filter @mikairo/ui run test
pnpm --filter @mikairo/ui run build
pnpm --filter @mikairo/ui run storybook:build
pnpm --filter @mikairo/ui run test:a11y
```

The root `pnpm run lint`, `typecheck`, `test`, `build` and `format:check` run every component through Turborepo. Vitest checks foundation tokens and every component. Playwright checks the foundation and component documentation and runs axe on every component story in light and dark. React and React DOM remain peer dependencies; `lucide-react` and `tailwind-merge` are dependencies. CI runs the `ui / verify` job of `.github/workflows/ci.yml`.

## References

- Corporate standard: [React Design System Standard](https://github.com/lumina-w/engineering-standards/blob/main/docs/engineering-standard/react-design-system-standard.md)
- Product design handoff: [`docs/design/`](docs/design/)
- Pending work of this component: [`docs/roadmap.md`](docs/roadmap.md); repository-level pending work is in `api/docs/roadmap.md`.
