# Mikairo UI

Product design system package: `@lumina-w/kairo-ui`. It is the source of truth for Mikairo's design tokens, brand assets, font files, and approved reusable UI components.

## Scope

- Tokens and assets come from `src/tokens/tokens.json` and `src/assets/`.
- `src/styles/tokens.css` is generated from the token source. Do not edit it by hand.
- `MikairoLoader` is the first composed component. The atoms in `src/components/atoms/` follow the approved design handoff. Further components require an existing product specification or owner approval.
- No product or business logic belongs in this package.
- The package is published privately to GitHub Packages by semantic-release from `main`.

## Naming

Token source groups use `color`, `font`, `space`, `size`, `radius`, `shadow`, `motion`, `breakpoint`, `layout`, and `zIndex`. The spacing base is 4 px. Breakpoints are 360, 768, 1024, and 1440 px; the page, reading-content, modal, and onboarding container widths are 1200, 720, 480, and 560 px. Generated CSS variables use the `--mk-` prefix and kebab case:

- `--mk-color-primary`, `--mk-color-text-secondary`
- `--mk-font-family-sans`, `--mk-font-size-lg`, `--mk-line-height-lg`, `--mk-font-weight-semibold`
- `--mk-space-4`, `--mk-size-header`, `--mk-radius-card`
- `--mk-shadow-md`, `--mk-motion-duration-base`, `--mk-motion-easing-standard`
- `--mk-breakpoint-md`, `--mk-container-page`, `--mk-z-index-modal`

Color names describe use, not a product-specific hue. `primary` is Mikairo Teal. Light and dark values are selected through `data-theme="light|dark"`; if no explicit theme exists, the operating-system preference applies. Existing `--k-*` names are emitted as compatibility aliases during migration.

Run `pnpm run tokens:build` after editing the JSON source. Breakpoints are also mapped to Tailwind's `sm`, `md`, `lg`, and `xl`; CSS media queries must use their literal values because custom properties cannot be used in media conditions.

## Fonts and assets

Fonts are self-hosted WOFF2 files for Inter 400/500/600, Plus Jakarta Sans 600/700, and JetBrains Mono 500. Import `@lumina-w/kairo-ui/fonts.css` to load them without a font CDN, or import `@lumina-w/kairo-ui/styles.css` for fonts, tokens, Tailwind theme, and component styles together.

Brand marks, custom SVG icons, illustrations, and PWA icons are exported as URL strings, so consumers import named assets instead of maintaining handwritten SVG markup:

```ts
import { favicon, kairoIsotype } from '@lumina-w/kairo-ui/assets';

const navbarMark = kairoIsotype;
```

The `assets/pwa/manifest.webmanifest` and `assets/pwa/head-snippet.html` files provide the PWA metadata reference. Product-specific names, route values, and descriptions remain in each consuming product's manifest.

## Icons

Lucide is the only icon family for general interface icons. Use `lucide-react` in React and the official `@lucide/astro` package in Astro. Keep the icon family, size scale, and 1.75 stroke width consistent. Mikairo's logo, favicon, custom marks, coins, progress markers, and illustrations remain the supplied brand SVG assets, not replacements from Lucide. See the [official Lucide packages](https://lucide.dev/packages).

## Atoms and approved component

The atom set includes controls (`Button`, `IconButton`, `Input`, `Textarea`, `TimeInput`, `Select`, `Checkbox`, `Radio`, `Switch`, `Chip`), horizontal and vertical `Separator`, field labels and messages, text and accessibility helpers, layout primitives, page primitives (`Eyebrow`, `PendingValue`, `Section`, `SectionTitle`), configurable documentation text (`AppName`, `SupportEmail`), status and progress indicators, surfaces, actions and brand assets. `Icon` wraps Lucide at a fixed 1.75 stroke width. Import general icon components from `lucide-react`; do not write SVG markup by hand. Astro consumers use Lucide's official Astro adapter for Astro-native views. Original Mikairo and vendor brand marks remain named SVG asset imports.

The molecule set composes these atoms into shared patterns: `AccordionItem`, `Banner`, `EmptyState`, `TextField`, `SelectField`, `TimeField`, `SearchField`, `CheckboxField`, `RadioGroup`, `RadioField`, `SegmentedControl`, `KpiCard`, `LinkListRow`, `ButtonListRow`, `StaticListRow`, `ListGroup`, `PageHeader`, `StepList`, and `Tooltip`.

The organism set currently contains `Dialog`, `ConfirmDialog`, and `ToastRegion`: reusable modal, confirmation, and notification compositions. Toast content, action, duration, and dismissal are controlled by the consuming product. Product-specific page sections, navigation routes, and business behavior remain in their owning product repositories.

## Component visuals

Components with surfaces and controls use the shared radius tokens; square corners are not part of the Mikairo visual language. Interactive surfaces use the shared shadow and motion tokens, with transitions for state changes and reduced-motion support for animation. New components must follow this rule and existing atoms are being aligned to it.

`MikairoLoader` animates the Mikairo mark for indeterminate loading states. The ring rotates and the Ember dot travels from the center to its endpoint. It accepts a localized `label`, optional pixel `size`, and `className`. Reduced-motion preferences show a static mark. It contains no product logic and uses the shared primary and Ember tokens.

```tsx
import '@lumina-w/kairo-ui/styles.css';
import { MikairoLoader } from '@lumina-w/kairo-ui';

<MikairoLoader label="Loading" size={28} />;
```

React consumers import the component directly. Astro consumers render it with `@astrojs/react` and omit client directives, so the loader is server-rendered without client hydration. React components in Astro require that integration to be configured. Astro sites can import only `tokens.css`, `fonts.css`, and `loader.css`; they do not need the Tailwind preflight in `styles.css`.

## Astro landing components

Astro-native reusable presentation components are exported from `@lumina-w/kairo-ui/astro/*` and do not require the React integration. They ship as `.astro` source so Astro compiles them in the consuming site.

The atom set includes `BrandMark`, `ButtonLink`, `Chip`, `Dot`, `Eyebrow`, `Icon`, `IconTile`, `PendingValue`, `Section`, `SectionTitle`, and `Switch`. The molecule set includes `BenefitCard`, `CheckList`, `FaqItem`, `ForWhoCard`, `FlowCard`, `FooterLink`, `HelpBox`, `HighlightQuote`, `ProblemCard`, and `StepItem`.

```astro
---
import ButtonLink from '@lumina-w/kairo-ui/astro/ButtonLink.astro';
import Section from '@lumina-w/kairo-ui/astro/Section.astro';
import SectionTitle from '@lumina-w/kairo-ui/astro/SectionTitle.astro';
---

<Section labelledby="features-title">
  <SectionTitle id="features-title">Features</SectionTitle>
  <ButtonLink href="/signup" size="medium" external={false}>Get started</ButtonLink>
</Section>
```

These components use Mikairo design tokens and `@lucide/astro`. Landing content, product demonstrations, routing, and business behavior remain in the landing repository and compose the shared components.

Run `pnpm run storybook` for the React catalog at `http://mikairo-ui.localhost:6007`, or `pnpm run storybook:astro` for the Astro landing component catalogs at `http://mikairo-ui.localhost:6008`. The React static preview is at `http://mikairo-ui.localhost:6009`. These are three separate targets: React Storybook, Astro Storybook, and the built React preview. Other UI repositories have their own reserved host and port in the table below.

## Development

Requires Node 24 LTS and `pnpm@11.10.0`.

```sh
pnpm install --frozen-lockfile
pnpm run tokens:build
pnpm run format:check
pnpm run lint
pnpm run typecheck
pnpm run build
pnpm run build-storybook
```

Vitest covers component behavior, and Playwright with axe checks the Storybook organisms for WCAG A/AA violations. React and React DOM remain peer dependencies.

## References

- Corporate standard: [React Design System Standard](https://github.com/lumina-w/engineering-standards/blob/main/docs/engineering-standard/react-design-system-standard.md)
- Product design handoff: [`mikairo-docs/docs/design/`](https://github.com/lumina-w/mikairo-docs/tree/main/docs/design)

## Reserved local UI slots

Each product reserves the same three targets: primary catalog, optional secondary catalog, and static preview.

| Product UI       | Reserved ports | Local hostname             |
| ---------------- | -------------- | -------------------------- |
| `blog-w-ui`      | `6010-6012`    | `blog-w-ui.localhost`      |
| `luminaw-os-ui`  | `6013-6015`    | `luminaw-os-ui.localhost`  |
| `okroot-ui`      | `6016-6018`    | `okroot-ui.localhost`      |
| `terracore-ui`   | `6019-6021`    | `terracore-ui.localhost`   |
| `wavival-dev-ui` | `6022-6024`    | `wavival-dev-ui.localhost` |
| `nullbreach-ui`  | `6025-6027`    | `nullbreach-ui.localhost`  |
