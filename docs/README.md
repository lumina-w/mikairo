# mikairo-docs

Canonical documentation of **Mikairo**, a habit tracking PWA by
Lúmina W. This repository is the single source of truth for the product scope,
the architecture, the data model, the API design, the security and privacy
requirements, the deployment plan, the roadmap and the decision records. The
three code repositories (`mikairo-back`, `mikairo-front`, `mikairo-page`) keep only
repository-specific documentation and link here.

Last updated: 10-11-2026

**Status: build phase** (latest state in `docs/checkpoints/`). The MVP is the
only thing in scope until it is complete (`docs/ROADMAP.md`).

This repository has two parts (ADR 0014):

- `docs/`: the internal documentation described below.
- The root: the product guide for end users, a static Astro site in Spanish
  and English served at `DOCS_DOMAIN` (`src/`, `public/`, `e2e/`). How to work
  on it, its commands and its writing rules: `CLAUDE.md`, "Guide site".

Name, domains, contact and other product-wide values are declared in
[`docs/VARIABLES.md`](docs/VARIABLES.md).

Run the guide site with `pnpm run dev` and
open `http://mikairo-docs.localhost:4402`.

## What Mikairo is

A progressive web app (mobile and desktop) to create, track and measure
positive habits (to build) and negative habits (to quit). Habits can optionally
be linked to blocks of a connected calendar (Google Calendar in the MVP, read
only). It includes a focus session module (pomodoro style), a progress
dashboard and basic gamification. It is a commercial multi-user product that
starts empty: the user enters every habit, category and minimum by hand or by
CSV import. There is no default data.

Full description: [`docs/product/overview.md`](docs/product/overview.md) and
[`docs/product/mvp-scope.md`](docs/product/mvp-scope.md).

## Repositories

| Repository | Role | Stack |
|---|---|---|
| [`mikairo-back`](https://github.com/lumina-w/mikairo-back) | REST API, background jobs, calendar connectors | Django, Django REST Framework, PostgreSQL, Celery, Redis, django-allauth |
| [`mikairo-front`](https://github.com/lumina-w/mikairo-front) | Offline-first PWA | React, Vite, TypeScript, Tailwind, vite-plugin-pwa, Dexie.js, Recharts, react-i18next |
| [`mikairo-page`](https://github.com/lumina-w/mikairo-page) | Public landing page | Astro (static), Tailwind, pnpm, Vitest, Playwright, Vercel (same stack as `terracore-page`) |
| `mikairo-docs` (this repo) | Canonical documentation and the product guide site | Markdown, Mermaid, OpenAPI 3.1; guide site in Astro (static, MDX), pnpm, Vitest, Playwright, Vercel |

## Map of this repository

| Path | Content |
|---|---|
| `docs/VARIABLES.md` | Product-wide values: name, domains, contact, infrastructure, gamification parameters |
| `docs/product/` | Overview, MVP scope with acceptance criteria, glossary, business rules with edge cases |
| `docs/architecture/` | C4 diagrams, backend modules, frontend architecture, offline sync protocol, calendar integration, sessions module, background jobs, i18n |
| `docs/data-model/erd.md` | Entity relationship diagram and field reference |
| `docs/api/` | API conventions, OpenAPI 3.1 design document, readable endpoint reference |
| `docs/security/` | STRIDE threat model and security requirements (OWASP ASVS level 2 as reference) |
| `docs/privacy/` | Privacy requirements (Colombian Law 1581 of 2012, GDPR-ready) |
| `docs/deployment/vps-hostinger.md` | Topology, Docker Compose, reverse proxy, TLS, backups, restore, updates |
| `docs/quality/` | Testing strategy and definition of done |
| `docs/ROADMAP.md` | MVP checklist, Phase 2, Phase 3+, backlog of ideas |
| `docs/checkpoints/` | Dated project state snapshots, one file per date (`DD-MM-YYYY.md`) |
| `docs/adr/` | Architecture Decision Records, numbered from `0001` |
| `src/`, `public/`, `e2e/` | Product guide site: content in `src/content/guide/<lang>/`, navigation in `src/utils/constants.ts`, design tokens in `src/styles/`, Playwright specs in `e2e/` |
| `docs/design/` | Visual design handoff (first delivery, 09-11-2026): tokens, assets and PWA icons, component inventory, screens and routes, motion, breakpoints, `es` and `en` strings, accessibility, HTML design references; `decisions.md` records where the owner's rules supersede the handoff |

## Conventions

- Everything in the Mikairo repositories is written in English. Product copy
  ships in Spanish and English from day one (`docs/architecture/i18n.md`).
- Diagrams are Mermaid, inside the Markdown files.
- Git flow, commits and pull requests follow the Lúmina W standard defined by
  `@lumina-w/dev-standards` and run in CI by `lumina-w/engineering-standards`. See
  [`CONTRIBUTING.md`](CONTRIBUTING.md).
- Instructions for AI agents: [`CLAUDE.md`](CLAUDE.md) and
  [`AGENTS.md`](AGENTS.md).
- Security reports: [`SECURITY.md`](SECURITY.md).

## Relationship with TerraCore

Mikairo reuses the repository layout, naming (`-back`, `-front`, `-page`,
`-docs`), git flow and shared tooling of the TerraCore repositories of the same
organization. It does not share code, data, infrastructure accounts or product
content with TerraCore. Nothing in this repository describes TerraCore.
