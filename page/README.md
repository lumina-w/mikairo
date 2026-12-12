# Mi Kairo Landing Page

Mi Kairo Landing Page: marketing site of the Mi Kairo habit tracker.

Repository `mikairo-page`: the public landing page of **Mikairo**, the habit
tracking PWA by Lúmina W.

Last updated: 10-11-2026

**Status: build phase.** The landing (home, privacy, terms, Habeas Data and
404, in Spanish and English) is built from the owner's design. Commands are
in [`CLAUDE.md`](CLAUDE.md).

## Role within Mikairo

- Explains the product, answers objections (offline, calendar, privacy) and
  sends visitors to the waitlist form; the app is not open to the public yet.
- Offers a WhatsApp contact with Lúmina W with a prefilled message.
- No concrete prices: the copy only mentions a special launch price for the
  waitlist.
- Hosts the legal pages: privacy policy and Habeas Data authorization (Law
  1581 of 2012, GDPR-ready) and terms of service, in Spanish and English.
- Never calls the Mikairo API from the browser and stores no personal data on the landing: the
  waitlist submits directly to Lúmina OS, analytics (GA4) only loads after cookie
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
| Package manager | pnpm, Node version pinned in `.nvmrc` and `engines` |
| Tests | Vitest (unit), Playwright (E2E), Lighthouse CI |
| Hosting | Vercel, static build, security headers and CSP in `vercel.json` |

## Documentation

Landing-specific documents only. Everything product-wide is in
[`mikairo-docs`](https://github.com/lumina-w/mikairo-docs).

| Document | Content |
|---|---|
| [`docs/architecture.md`](docs/architecture.md) | Stack, layout, rendering, deployment, constraints |
| [`docs/content-structure.md`](docs/content-structure.md) | Sections and the goal of each one (no final copy, no design) |
| [`docs/seo.md`](docs/seo.md) | Metadata, structured data, sitemap, performance targets |
| [`docs/i18n.md`](docs/i18n.md) | Localized routes and content |
| [`docs/roadmap.md`](docs/roadmap.md) | Landing part of the roadmap |
| [`docs/checkpoints/`](docs/checkpoints/) | Landing part of each dated checkpoint |
| [`docs/adr/`](docs/adr/) | Index of the ADRs that affect this repository |

Product-wide values (name, domains, contact, WhatsApp): `mikairo-docs/docs/VARIABLES.md`.

## Working here

- Agents: [`CLAUDE.md`](CLAUDE.md) and [`AGENTS.md`](AGENTS.md).
- Contributing: [`CONTRIBUTING.md`](CONTRIBUTING.md).
- Vulnerability reports: [`SECURITY.md`](SECURITY.md).
- License: proprietary, all rights reserved ([`LICENSE`](LICENSE)).

The waitlist needs `PUBLIC_LEAD_API_URL`, `PUBLIC_LEAD_SITE_ORIGIN`, `PUBLIC_TURNSTILE_SITE_KEY` and `PUBLIC_TURNSTILE_SCRIPT_URL` in Production. Local and Preview builds cannot submit.
