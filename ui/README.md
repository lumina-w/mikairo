# Mi Kairo UI

The `ui/` component of the Mi Kairo monorepo: the product design system package `@mikairo/ui`. It is the source of truth for Mi Kairo's design tokens, brand assets, font files, and approved reusable UI components. Repository-wide rules (agent standard, git flow, commits, CI, CD, release, deploy) live in the root `CLAUDE.md` and `AGENTS.md`.

## Scope

- Tokens and assets come from `src/tokens/tokens.json` and `src/assets/`.
- `src/styles/tokens.css` is generated from the token source. Do not edit it by hand.
- `MikairoLoader` is the first composed component. The atoms in `src/components/atoms/` follow the approved design handoff. Further components require an existing product specification or owner approval.
- No product or business logic belongs in this package.
- The package is a private workspace package: it is not published to npm or GitHub Packages. It follows the `dev -> stg -> main` flow of the repository and is released by `release.yml` with tags `ui-vX.Y.Z` and the changelog in `ui/CHANGELOG.md`.
- Components inside the repository consume it as a workspace dependency, `"@mikairo/ui": "workspace:^1.1.0"`. `web` and `page` do not consume it yet.

## Naming

Token source groups use `color`, `font`, `space`, `size`, `radius`, `shadow`, `motion`, `breakpoint`, `layout`, and `zIndex`. The spacing base is 4 px. Breakpoints are 360, 768, 1024, and 1440 px; the page, reading-content, modal, and onboarding container widths are 1200, 720, 480, and 560 px. Generated CSS variables use the `--mk-` prefix and kebab case:

- `--mk-color-primary`, `--mk-color-text-secondary`
- `--mk-font-family-sans`, `--mk-font-size-lg`, `--mk-line-height-lg`, `--mk-font-weight-semibold`
- `--mk-space-4`, `--mk-size-header`, `--mk-radius-card`
- `--mk-shadow-md`, `--mk-motion-duration-base`, `--mk-motion-easing-standard`
- `--mk-breakpoint-md`, `--mk-container-page`, `--mk-z-index-modal`

Color names describe use, not a product-specific hue. `primary` is Mi Kairo Teal. Light and dark values are selected through `data-theme="light|dark"`; if no explicit theme exists, the operating-system preference applies. Existing `--k-*` names are emitted as compatibility aliases during migration.

Run `pnpm --filter @mikairo/ui run tokens:build` after editing the JSON source. Breakpoints are also mapped to Tailwind's `sm`, `md`, `lg`, and `xl`; CSS media queries must use their literal values because custom properties cannot be used in media conditions.

## Fonts and assets

Fonts are self-hosted WOFF2 files for Inter 400/500/600, Plus Jakarta Sans 600/700, and JetBrains Mono 500. Import `@mikairo/ui/fonts.css` to load them without a font CDN, or import `@mikairo/ui/styles.css` for fonts, tokens, Tailwind theme, and component styles together.

Brand marks, custom SVG icons, illustrations, and PWA icons are exported as URL strings, so consumers import named assets instead of maintaining handwritten SVG markup:

```ts
import { favicon, kairoIsotype } from '@mikairo/ui/assets';

const navbarMark = kairoIsotype;
```

The `assets/pwa/manifest.webmanifest` and `assets/pwa/head-snippet.html` files provide the PWA metadata reference. Product-specific names, route values, and descriptions remain in each consuming product's manifest.

## Icons

Lucide is the only icon family for general interface icons. Use `lucide-react` in React and the official `@lucide/astro` package in Astro. Keep the icon family, size scale, and 1.75 stroke width consistent. Mi Kairo's logo, favicon, custom marks, coins, progress markers, and illustrations remain the supplied brand SVG assets, not replacements from Lucide. See the [official Lucide packages](https://lucide.dev/packages).

## Atoms and approved component

The atom set includes controls (`Button`, `IconButton`, `Input`, `Textarea`, `TimeInput`, `Select`, `Checkbox`, `Radio`, `Switch`, `Chip`), horizontal and vertical `Separator`, field labels and messages, text and accessibility helpers, layout primitives, page primitives (`Eyebrow`, `PendingValue`, `Section`, `SectionTitle`), configurable documentation text (`AppName`, `SupportEmail`), status and progress indicators, surfaces, actions and brand assets. `Icon` wraps Lucide at a fixed 1.75 stroke width. Import general icon components from `lucide-react`; do not write SVG markup by hand. Astro consumers use Lucide's official Astro adapter for Astro-native views. Original Mi Kairo and vendor brand marks remain named SVG asset imports.

The molecule set composes these atoms into shared patterns: `AccordionItem`, `Banner`, `EmptyState`, `TextField`, `SelectField`, `TimeField`, `SearchField`, `CheckboxField`, `RadioGroup`, `RadioField`, `SegmentedControl`, `KpiCard`, `LinkListRow`, `ButtonListRow`, `StaticListRow`, `ListGroup`, `PageHeader`, `StepList`, and `Tooltip`.

The organism set currently contains `Dialog`, `ConfirmDialog`, and `ToastRegion`: reusable modal, confirmation, and notification compositions. Toast content, action, duration, and dismissal are controlled by the consuming product. Product-specific page sections, navigation routes, and business behavior remain in the consuming component.

## Component visuals

Components with surfaces and controls use the shared radius tokens; square corners are not part of the Mi Kairo visual language. Interactive surfaces use the shared shadow and motion tokens, with transitions for state changes and reduced-motion support for animation. New components must follow this rule and existing atoms are being aligned to it.

`MikairoLoader` animates the Mi Kairo mark for indeterminate loading states. The ring rotates and the Ember dot travels from the center to its endpoint. It accepts a localized `label`, optional pixel `size`, and `className`. Reduced-motion preferences show a static mark. It contains no product logic and uses the shared primary and Ember tokens.

```tsx
import '@mikairo/ui/styles.css';
import { MikairoLoader } from '@mikairo/ui';

<MikairoLoader label="Loading" size={28} />;
```

React consumers import the component directly. Astro consumers render it with `@astrojs/react` and omit client directives, so the loader is server-rendered without client hydration. React components in Astro require that integration to be configured. Astro sites can import only `tokens.css`, `fonts.css`, and `loader.css`; they do not need the Tailwind preflight in `styles.css`.

## Astro landing components

Astro-native reusable presentation components are exported from `@mikairo/ui/astro/*` and do not require the React integration. They ship as `.astro` source so Astro compiles them in the consuming site.

The atom set includes `BrandMark`, `ButtonLink`, `Chip`, `Dot`, `Eyebrow`, `Icon`, `IconTile`, `PendingValue`, `Section`, `SectionTitle`, and `Switch`. The molecule set includes `BenefitCard`, `CheckList`, `FaqItem`, `ForWhoCard`, `FlowCard`, `FooterLink`, `HelpBox`, `HighlightQuote`, `ProblemCard`, and `StepItem`.

```astro
---
import ButtonLink from '@mikairo/ui/astro/ButtonLink.astro';
import Section from '@mikairo/ui/astro/Section.astro';
import SectionTitle from '@mikairo/ui/astro/SectionTitle.astro';
---

<Section labelledby="features-title">
  <SectionTitle id="features-title">Features</SectionTitle>
  <ButtonLink href="/signup" size="medium" external={false}>Get started</ButtonLink>
</Section>
```

These components use Mi Kairo design tokens and `@lucide/astro`. Landing content, product demonstrations, routing, and business behavior remain in the `page` component, which composes the shared components once it consumes the package.

Run `pnpm --filter @mikairo/ui run storybook` for the React catalog at `http://ui.mikairo.localhost:6007`, or `pnpm --filter @mikairo/ui run storybook:astro` for the Astro landing component catalog at `http://ui.mikairo.localhost:6008`. After `storybook:build`, `pnpm --filter @mikairo/ui run preview-storybook` serves the built React catalog at `http://ui.mikairo.localhost:6009`. These are three separate targets: React Storybook, Astro Storybook, and the built React preview.

## Development

Requires Node 24 and pnpm 11.29.0, pinned at the repository root. Run from the repository root after `pnpm run setup`; each script runs in the `ui` service of `compose.yml` (`scripts/node-container.sh`):

```sh
pnpm --filter @mikairo/ui run tokens:build
pnpm --filter @mikairo/ui run format:check
pnpm --filter @mikairo/ui run lint
pnpm --filter @mikairo/ui run typecheck
pnpm --filter @mikairo/ui run test
pnpm --filter @mikairo/ui run build
pnpm --filter @mikairo/ui run storybook:build
pnpm --filter @mikairo/ui run test:a11y
```

The root `pnpm run lint`, `typecheck`, `test`, `build` and `format:check` run every component through Turborepo. Vitest covers component behavior, and Playwright with axe (`test:a11y`) checks the Storybook organisms for WCAG A/AA violations. React and React DOM remain peer dependencies. CI runs the `ui / verify` job of `.github/workflows/ci.yml`.

## References

- Corporate standard: [React Design System Standard](https://github.com/lumina-w/engineering-standards/blob/main/docs/engineering-standard/react-design-system-standard.md)
- Product design handoff: [`docs/design/`](docs/design/)
- Pending work of this component: [`docs/roadmap.md`](docs/roadmap.md); repository-level pending work is in `api/docs/roadmap.md`.
