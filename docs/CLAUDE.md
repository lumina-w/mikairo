# CLAUDE.md

Guidance for Claude Code when working in `docs/`, the public product guide
component of the Mi Kairo monorepo by Lúmina W. Repository-wide rules (agent
standard, git flow, commits, CI, CD, release, deploy) live in the root
`CLAUDE.md` and `AGENTS.md` and are not repeated here; the root file wins
where they overlap. `AGENTS.md` in this folder carries the same component
rules for any other agent. Paths below are relative to `docs/` unless they
start with another component folder.

## Contents

<!-- toc -->
- [What this component is](#what-this-component-is)
- [Read before acting](#read-before-acting)
- [Rules](#rules)
- [Commands](#commands)
- [Done criteria](#done-criteria)
- [Guide site](#guide-site)
  - [Architecture](#architecture)
  - [Design system](#design-system)
  - [The product name](#the-product-name)
  - [Writing the guide](#writing-the-guide)
- [Working here](#working-here)
<!-- tocstop -->

## What this component is

- The product guide for end users: a static Astro site in Spanish and English
  (`src/`, `public/`, `e2e/` and the site configuration files), served on
  Vercel at the docs domain (`PUBLIC_SITE_URL` in `.env.example`).
- Only the guide site. Internal documentation lives next to the code it
  describes (`api/docs/`, `web/docs/`, `page/docs/`, `ui/docs/`,
  `deploy/DEPLOYMENT.md`).
- No application code of Mi Kairo: the site's components, styles and
  configuration exist only to render the guide.

## Read before acting

1. The root `CLAUDE.md`, `api/docs/VARIABLES.md` (product-wide values),
   `api/docs/product/mvp-scope.md` and `api/docs/product/business-rules.md`.
2. "Guide site" below.
3. For product copy, the translation files of `web`
   (`web/src/shared/i18n/locales` and `web/src/shared/i18n/extra`, es and en),
   which hold the exact names of screens, buttons and messages.

## Rules

- **MVP only.** The guide documents only what the MVP does.
- **English only** for everything committed, except the guide content, which
  is bilingual (es, en) by design.
- **No application code of Mi Kairo; only the static guide site.** No
  endpoints, models, migrations or app components.
- **No secrets or real configuration values.** The only values allowed in
  site code are the public product values (name, docs domain, app domain,
  support email, contact WhatsApp), as defaults of `PUBLIC_*` variables
  (`.env.example`).
- **Nothing from TerraCore.** Its structure is the reference for layout and
  tooling; its content, data and internals never appear here.
- **No em dashes** anywhere, and no emojis.

## Commands

Run from the repository root after `pnpm run setup`; each script runs in the
`docs` service of `compose.yml` (`scripts/node-container.sh`). The root
`pnpm run lint`, `typecheck`, `test`, `build` and `format:check` run every
component through Turborepo; the table is this component alone.

| What | Command |
|---|---|
| Dev server | `pnpm --filter docs run dev` (`http://docs.mikairo.localhost:4402`) |
| Format check | `pnpm --filter docs run format:check` (Prettier; Markdown is ignored) |
| Lint | `pnpm --filter docs run lint` (ESLint, Astro and TypeScript) |
| Typecheck | `pnpm --filter docs run typecheck` (`astro check`) |
| Unit tests | `pnpm --filter docs run test` (Vitest); `test:coverage` for the coverage gate |
| Build | `pnpm --filter docs run build` (static output in `dist/`, sitemap included) |
| E2E | `pnpm --filter docs run test:e2e` (Playwright: builds, serves `dist/` and runs navigation, language, search and axe checks at 1440 px and on a Pixel 7) |

CI runs them in the `docs / verify` job of `.github/workflows/ci.yml`. The
site is served by Vercel but never built there: `.github/workflows/sites.yml`
builds it on push to `main` in the `build` stage of `docs/Dockerfile` and uploads
it with `vercel deploy --prebuilt`; releases are tagged `docs-vX.Y.Z` with the changelog in
`docs/CHANGELOG.md`.

## Done criteria

The done criteria of the root `CLAUDE.md`, and for this component:
`format:check`, `lint`, `typecheck`, `test`, `build` and `test:e2e` pass
locally, every page exists in both languages (`constants.test.ts` checks it)
and `LAST_REVIEWED` in `src/utils/constants.ts` moves when the content is
reviewed against the product. Pending work goes to the root
`ROADMAP.md`.

## Guide site

### Architecture

- Astro `static` output, no UI framework, no adapter; vanilla TypeScript in
  `src/scripts/`. Deployed on Vercel; `vercel.json` holds the security headers
  and the CSP (`script-src 'self'`); a new external origin updates the CSP in
  the same change.
- Routes: `/` is a static language picker (no redirect) and the `x-default`
  of the hreflang alternates; `/es/...` and `/en/...` hold the same pages with
  the same stable English slugs, like the app routes; `/404.html` speaks both
  languages; `/<lang>/search-index.json` feeds the client-side search.
- Content: `src/content/guide/<lang>/<group>/<slug>.mdx`, frontmatter `title`,
  `summary` (one sentence) and `icon` (Lucide name). `src/utils/constants.ts`
  is the single source of the navigation (`GROUPS`, reading order and group
  labels per language), the languages and the public values. Site chrome
  strings live in `src/i18n/ui.ts`, same keys in both languages.
- Atomic design with aliases (`@atoms`, `@molecules`, `@organisms`,
  `@templates`, `@layouts`, `@utils`, `@i18n`); a level only imports from the
  levels below it.

### Design system

- `src/styles/tokens.css` is a verbatim copy of the design tokens of `web`
  (`web/src/app/styles/tokens.css`); only its header comment differs.
  `src/styles/scale.css` transcribes the type scale, spacing and layout sizes
  of the design handoff (`ui/docs/design/tokens/tailwind.config.ts`). Components use only `var(--k-*)` names: no color
  literal outside `tokens.css` (a test checks it), no invented spacing, radius
  or shadow.
- Components recreate the ones of `ui/docs/design/docs/components.md` (Sidebar, Header,
  BottomSheet, Button, IconButton, StatusPill, Banner, EmptyState, KpiCard,
  SegmentedControl, TextField as search) or compose them (Steps, Fields,
  Cards, Shot, the table look). Text on `primary-soft` uses `primary-hover`,
  as in `web`, because `primary-text` on `primary-soft` is 4.36:1.
- Fonts are self-hosted through `@fontsource` (Inter, Plus Jakarta Sans,
  JetBrains Mono); icons are Lucide at stroke 1.75 through `astro-icon`.

### The product name

`APP_NAME` in `src/utils/constants.ts` is the only place that holds it (fed by
`PUBLIC_APP_NAME`, default "Mi Kairo"). MDX prose writes `<AppName />`,
frontmatter writes `{app}`, components read the constant, the support mailbox
is `<SupportEmail />`. A test fails if the name appears anywhere else in the
site.

### Writing the guide

- Readers are end users, not developers: product level only, no API details,
  no internal names (no entity, field, rule id, endpoint or error code).
- Only what the MVP does (`api/docs/product/mvp-scope.md`); nothing of Phase
  2 is presented as available. Behavior comes from
  `api/docs/product/business-rules.md` and the design decisions in
  `ui/docs/design/decisions.md` (where a rule and the handoff differ, the rule
  wins).
- App names, buttons and messages are quoted exactly as the PWA shows them, in
  bold for controls and in quotes for messages, from the `web` translation
  files. Never invent app copy.
- Spanish of Colombia with "tú", sentence case, no exclamation marks; the same
  structure and facts in both languages. No em dash and no emojis anywhere.
- Each page: a short intro before the first `##`, three to eight `##`
  sections, and `## Siguientes pasos` / `## Next steps` with two or three
  absolute links of the same language (`/es/habits/create/`). Quote `title`
  and `summary` in the frontmatter.
- MDX components (registered in `src/pages/[lang]/[...slug].astro`, no
  import): `AppName`, `SupportEmail`, `Banner` (`tone` info, success, warning,
  error), `Steps` and `Step`, `Fields` and `Field` (`tag` required, optional,
  automatic), `Cards` and `Card`, `StatusPill` (`status` of the HabitCard
  table), `Shot`, `PlansMatrix` and markdown tables. A component body of more
  than one line starts and ends on lines of its own, at column 0, with blank
  lines around the body.
- Screenshots are `<Shot title="caption" screen="screen as the app names it" />`
  markers until the owner adds images.
- Plans: one page built on `<PlansMatrix />`, which reads the public product
  catalog at build time when `CATALOG_API_URL` is set (`src/utils/catalog.ts`).

## Working here

**Allowed without asking:** reading any file, `git status`, `git log`,
`git diff`, `git branch -a`, and the site commands above.

**Never do:** copy TerraCore content; create application code of Mi Kairo;
present a Phase 2 item as available in the guide; add a script or form that
calls another origin without updating the CSP in `vercel.json`. The
repository-wide limits (no push to `dev`, `stg` or `main`, no merge, no
committed secrets) are in the root `CLAUDE.md`.
