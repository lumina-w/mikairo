# CLAUDE.md

Guidance for Claude Code when working in `mikairo-docs`, the canonical
documentation repository of Mikairo by Lúmina W.
`AGENTS.md` carries the same rules for any other agent; the two files never
contradict each other, and this file wins over `~/.claude/CLAUDE.md` where they
overlap.

## What this repository is

- The single source of truth for the product scope, architecture, data model,
  API design, security, privacy, deployment, quality, roadmap, checkpoints and
  ADRs of Mikairo. The code repositories (`mikairo-back`, `mikairo-front`,
  `mikairo-page`) link here and never duplicate these documents.
- Two parts (ADR 0014, owner decision of 10-11-2026):
  - `docs/`: the internal documentation above, Markdown kept by hand.
  - The root: the product guide for end users, a static Astro site served on
    Vercel at `DOCS_DOMAIN` (`docs/VARIABLES.md`), in Spanish and English
    (`src/`, `public/`, `e2e/` and the site configuration files).
- No application code of Mikairo, now or later. The guide site is the only code
  here, and it only renders documentation.

## Read before acting

1. `docs/VARIABLES.md`: product-wide values and the `APP_NAME` rule.
2. `docs/product/mvp-scope.md` and `docs/product/business-rules.md`: the scope
   boundary and the rules every other document must agree with.
3. `docs/ROADMAP.md`: what is MVP and what is not.
4. `docs/checkpoints/` (latest file) and `.claude/CHECKPOINT.md`: current state.
5. The document you are about to change, and every document it links to, so
   names of entities, rules and phases stay identical across files.
6. For the guide site: "Guide site" below, `docs/design/` (tokens, components,
   accessibility, responsive) and, for product copy, the translation files of
   `mikairo-front` (`src/shared/i18n/locales` and `src/shared/i18n/extra`, es and
   en), which hold the exact names of screens, buttons and messages.

## Rules

- **MVP only.** Anything outside `docs/product/mvp-scope.md` is documented in
  `docs/ROADMAP.md` (Phase 2, Phase 3+ or Backlog of ideas) and nowhere else.
  No Phase 2 work starts until every MVP item is complete.
- **English only** for everything committed. Product copy is bilingual (es, en)
  by design, but this repository documents it in English.
- **Security first.** Every feature description names its data sensitivity,
  authentication and authorization rule. Changes to security or privacy
  documents are reviewed against `docs/security/threat-model.md`.
- **Consistency across repositories.** Entity names (`Habit`, `HabitLog`,
  `FocusSession`, ...), rule names and phase names are the ones in
  `docs/product/glossary.md` and `docs/data-model/erd.md`. A rename happens in
  every file in the same change.
- **No application code of Mikairo; only the static guide site.** No endpoints,
  models, migrations or app components. The site's components, styles and
  configuration exist only to render the guide. `docs/api/openapi.yaml` is a
  design document, not a served specification.
- **No secrets or real configuration values.** Variable names and descriptions
  only. No IPs, keys or account identifiers. The only values allowed in site
  code are the public product values of `docs/VARIABLES.md` (`PRODUCT_NAME`,
  `DOCS_DOMAIN`, `APP_DOMAIN`, `SUPPORT_EMAIL`, `CONTACT_WHATSAPP`), as
  defaults of `PUBLIC_*` variables (`.env.example`).
- **Nothing from TerraCore.** Its structure is the reference for layout and
  tooling; its content, data and internals never appear here.
- **No em dashes** anywhere, and no emojis.
- **Dates** in file names and headers use `DD-MM-YYYY`, numbers only.
- **Conventional Commits** with a mandatory scope (see Shared git flow). Docs
  changes use `docs(docs): ...`; repo configuration uses `chore(config): ...`.
- **Decisions** that change the architecture or the stack get a new ADR in
  `docs/adr/` (next number, never edit a past ADR except to mark it
  superseded).
- **Checkpoints** are dated files in `docs/checkpoints/DD-MM-YYYY.md`, one per
  date, never edited after the day they describe. `.claude/CHECKPOINT.md` is
  the short living state the `/checkpoint` command overwrites.

## Commands

The guide site uses pnpm (pinned in `packageManager`) and Node 22 (`.nvmrc`).
The internal docs in `docs/` have no toolchain yet.

| What | Command |
|---|---|
| Install | `pnpm install --frozen-lockfile` |
| Dev server | `pnpm run dev` (`http://mikairo-docs.localhost:4402`) |
| Format check | `pnpm run format:check` (Prettier; `docs/` and root Markdown are ignored) |
| Lint | `pnpm run lint` (ESLint, Astro and TypeScript) |
| Typecheck | `pnpm run typecheck` (`astro check`) |
| Unit tests | `pnpm run test` (Vitest); `pnpm run test:coverage` for the coverage gate |
| Build | `pnpm run build` (static output in `dist/`, sitemap included) |
| E2E | `pnpm run test:e2e` (Playwright: builds, serves `dist/` and runs navigation, language, search and axe checks at 1440 px and on a Pixel 7) |
| Audit | `pnpm audit --audit-level=high` |
| Markdown lint, Mermaid render, OpenAPI lint, link check of `docs/` | `TBD` |

CI (`.github/workflows/ci.yml`) runs `ci` (`shared-ci-astro.yml` of
`lumina-w/engineering-standards`, ending in `ci / gate`), `audit`
(`shared-security-audit-node.yml` with pnpm, blocking) and `gitleaks`.

## Done criteria

- **Every change:** English (the guide content is es and en), no em dash, every
  internal link resolves, Mermaid blocks render, `docs/api/openapi.yaml` is
  valid YAML, and no other document contradicts the change.
- **A change to the guide site:** also `format:check`, `lint`, `typecheck`,
  `test`, `build` and `test:e2e` pass locally, every page exists in both
  languages (`constants.test.ts` checks it) and `LAST_REVIEWED` in
  `src/utils/constants.ts` moves when the content is reviewed against the
  product.

## Guide site

### Architecture

- Astro `static` output, no UI framework, no adapter; vanilla TypeScript in
  `src/scripts/`. Deployed on Vercel; `vercel.json` holds the security headers
  and the CSP (`script-src 'self'`); a new external origin updates the CSP in
  the same change.
- Routes: `/` is a static language picker (no redirect) and the `x-default`
  of the hreflang alternates; `/es/...` and `/en/...` hold the same pages with
  the same stable English slugs, like the app routes
  (`docs/architecture/frontend-architecture.md`); `/404.html` speaks both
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

- `src/styles/tokens.css` is a verbatim copy of the design tokens (the
  `tokens.css` of `mikairo-front`, the implementation of `docs/design/tokens`);
  only its header comment differs. `src/styles/scale.css` transcribes the type
  scale, spacing and layout sizes of `docs/design/tokens/tailwind.config.ts`.
  Components use only `var(--k-*)` names: no color literal outside
  `tokens.css` (a test checks it), no invented spacing, radius or shadow.
- Components recreate the ones of `docs/design/docs/components.md` (Sidebar,
  Header, BottomSheet, Button, IconButton, StatusPill, Banner, EmptyState,
  KpiCard, SegmentedControl, TextField as search) or compose them (Steps,
  Fields, Cards, Shot, the table look). Text on `primary-soft` uses
  `primary-hover`, as in `mikairo-front`, because `primary-text` on
  `primary-soft` is 4.36:1.
- Fonts are self-hosted through `@fontsource` (Inter, Plus Jakarta Sans,
  JetBrains Mono); icons are Lucide at stroke 1.75 through `astro-icon`; the
  isotype is inlined from `docs/design/assets/logo/`.

### The product name

`APP_NAME` in `src/utils/constants.ts` is the only place that holds it (fed by
`PUBLIC_APP_NAME`, default "Mikairo"). MDX prose writes `<AppName />`,
frontmatter writes `{app}`, components read the constant, the support mailbox
is `<SupportEmail />`. A test fails if the name appears anywhere else in the
site.

### Writing the guide

- Readers are end users, not developers: product level only, no API details,
  no internal names (no entity, field, rule id, endpoint or error code).
- Only what the MVP does (`docs/product/mvp-scope.md`); nothing of Phase 2 is
  presented as available. Behavior comes from `docs/product/business-rules.md`
  and the design decisions in `docs/design/decisions.md` (where a rule and the
  handoff differ, the rule wins).
- App names, buttons and messages are quoted exactly as the PWA shows them, in
  bold for controls and in quotes for messages, from the `mikairo-front`
  translation files. Never invent app copy.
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
  table), `Shot` and markdown tables. A component body of more than one line
  starts and ends on lines of its own, at column 0, with blank lines around
  the body.
- Screenshots are `<Shot title="caption" screen="screen as the app names it" />`
  markers until the owner adds images.
- Plans: one page that says the product is free today and plans will be
  announced; no prices, no plan names.

## Working here

**Allowed without asking:** reading any file, `git status`, `git log`,
`git diff`, `git branch -a`, and the site commands above.

**Never do:** push to `dev`, `stg` or `main`; merge anything; commit secrets or
real configuration values; copy TerraCore content; document or plan Phase 2
work outside `docs/ROADMAP.md`; create application code of Mikairo; present a
Phase 2 item as available in the guide; add a script or form that calls
another origin without updating the CSP in `vercel.json`.

## Git

### Shared git flow

<!-- shared-git-flow:start -->

@.claude/shared-git-flow.md

<!-- shared-git-flow:end -->

`.commitlintrc.json` extends `@lumina-w/dev-standards/commitlint` and the
shared flow callers of `lumina-w/engineering-standards` live in `.github/workflows/`,
byte-identical to the other Lúmina W repos. Local hooks: run
`bash <path to dev-standards>/setup.sh` once per clone. GitHub settings that
are still pending: `CONTRIBUTING.md`.
