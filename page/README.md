# Mi Kairo Landing Page

Mi Kairo Landing Page: marketing site of the Mi Kairo habit tracker.

The `page/` component of the Mi Kairo monorepo: the public landing page of
**Mi Kairo**, the habit tracking PWA by Lúmina W.

**Status: build phase.** The landing (home, privacy, terms, Habeas Data and
404, in Spanish and English) is built from the owner's design. Commands are
in [`CLAUDE.md`](CLAUDE.md); the dev server
(`pnpm --filter page run dev`, from the repository root) is at
`http://page.mikairo.localhost:4321`.

## Contents

<!-- toc -->
- [Role within Mi Kairo](#role-within-mi-kairo)
- [Stack](#stack)
- [Documentation](#documentation)
- [Working here](#working-here)
<!-- tocstop -->

## Role within Mi Kairo

- Explains the product, answers objections (offline, calendar, privacy) and
  sends visitors to the waitlist form; the app is not open to the public yet.
- Offers a WhatsApp contact with Lúmina W with a prefilled message.
- No concrete prices: the copy only mentions a special launch price for the
  waitlist.
- Hosts the legal pages: privacy policy and Habeas Data authorization (Law
  1581 of 2012, GDPR-ready) and terms of service, in Spanish and English.
- Never calls the Mi Kairo API from the browser and stores no personal data on the landing: the
  waitlist opens an external form, or submits directly to Lúmina OS once its
  variables are set, analytics (GA4) only loads after cookie
  consent, and public catalog data (`/api/v1/public/*`) is fetched at build time
  when `CATALOG_API_URL` is configured (falling back to local copy).

## Stack

Same stack as the TerraCore landing (`terracore-page`), by decision:

| Layer | Choice |
|---|---|
| Framework | Astro, `static` output, no UI framework, no adapter |
| Components | Atomic design: atoms, molecules, organisms, templates |
| Styling | Scoped CSS per component on design tokens (`src/styles/tokens.css`) |
| Icons | Local Lucide geometry in `src/utils/icons.ts` |
| Fonts | Inter, Plus Jakarta Sans, JetBrains Mono, self-hosted in `public/fonts/` |
| SEO | `@astrojs/sitemap`, JSON-LD, `robots.txt`, `llms.txt` |
| Language | TypeScript |
| Package manager | pnpm workspace of the repository, Node 24 |
| Tests | Vitest (unit), Playwright (E2E) |
| Hosting | Vercel (Root Directory `page`), static, built by `.github/workflows/sites.yml` and uploaded prebuilt, security headers and CSP in `vercel.json` |

## Documentation

Component-specific documents only.

| Document | Content |
|---|---|
| [`docs/architecture.md`](docs/architecture.md) | Stack, layout, rendering, deployment, constraints |
| [`docs/content-structure.md`](docs/content-structure.md) | Sections and the goal of each one (no final copy, no design) |
| [`docs/seo.md`](docs/seo.md) | Metadata, structured data, sitemap, performance targets |
| [`docs/i18n.md`](docs/i18n.md) | Localized routes and content |
| [`ROADMAP.md`](../ROADMAP.md) | Pending work of the repository, this component included |
| [`docs/adr/`](docs/adr/) | Index of the ADRs that affect this component |

## Working here

- Agents: [`CLAUDE.md`](CLAUDE.md) and [`AGENTS.md`](AGENTS.md) for this
  component; the root `CLAUDE.md` and `AGENTS.md` for the repository-wide
  rules.
- Contributing, vulnerability reports and license: `CONTRIBUTING.md`,
  `SECURITY.md` and `LICENSE` at the repository root.
- CI and releases: the `page / verify` job of `.github/workflows/ci.yml` and
  `release.yml` (tags `page-vX.Y.Z`, changelog in
  [`CHANGELOG.md`](CHANGELOG.md)).

The waitlist needs `PUBLIC_LEAD_API_URL`, `PUBLIC_LEAD_SITE_ORIGIN`, `PUBLIC_TURNSTILE_SITE_KEY` and `PUBLIC_TURNSTILE_SCRIPT_URL` in Production to submit to Lúmina OS. While any of them is missing, and in Local and Preview builds, the section links to the external form (`WAITLIST_FORM_URL` in `src/utils/constants.ts`).
