# Mi Kairo

Monorepo of **Mi Kairo**, the habit tracking PWA by Lúmina W: API, PWA, design
system, landing, public guide and deployment in one repository (ADR 0018).

Last updated: 29-12-2026

**Status: build phase; the API is in its first beta (contract
`1.0.0-beta.1`, see [`api/README.md`](api/README.md)).** Every MVP module of
the API exists and every operation of the approved contract is served. The
PWA builds every MVP flow (01 to 27) against it, with every screen made of
`@mikairo/ui` components. What is still open, of the whole repository:
[`ROADMAP.md`](ROADMAP.md).

## Contents

<!-- toc -->
- [Layout](#layout)
- [Quick start](#quick-start)
- [Contract](#contract)
- [Documentation](#documentation)
- [Working here](#working-here)
<!-- tocstop -->

## Layout

| Folder | What | Stack |
|---|---|---|
| [`api/`](api/) | REST API under `/api/v1/` and the background jobs; owns every business rule | Python 3.15, Django 5.2, DRF, Celery, PostgreSQL 19, Redis 8, uv |
| [`web/`](web/) | The PWA (offline first) | React 19, Vite, TypeScript, Tailwind |
| [`ui/`](ui/) | Design system `@mikairo/ui`: tokens, brand assets, React components and Storybook | React |
| [`page/`](page/) | Landing | Astro |
| [`docs/`](docs/) | Public product guide | Astro |
| [`deploy/`](deploy/) | VPS stack, deploy, backup and restore scripts ([`deploy/DEPLOYMENT.md`](deploy/DEPLOYMENT.md)) | Docker Compose, Nginx, bash |

One pnpm workspace (Node 24, pnpm 11, Turborepo, lefthook). Each component is
versioned and released on its own (`<component>-vX.Y.Z`).

## Quick start

```bash
cp .env.example .env.local
pnpm run setup
pnpm run dev        # or dev:web for the PWA alone, dev:ui, dev:sites
```

The API answers on `http://api.mikairo.localhost:8000/api/v1/health`, the
PWA on `http://app.mikairo.localhost:5174` and Mailpit on
`http://mail.mikairo.localhost:55402`. Google sign-in works locally only
from `http://localhost:5174` ([`api/docs/environment.md`](api/docs/environment.md)). Every component runs in its `dev`
image (dependencies installed at build, source mounted for live reload);
nothing of them installs on the host. Editors attach through
`.devcontainer/web` or `.devcontainer/api`. `pnpm run help` lists every root script; the ones a
pull request needs are in [`CLAUDE.md`](CLAUDE.md), "Commands".

## Contract

[`api/openapi.yaml`](api/openapi.yaml) is the approved API contract and its
only copy. The api serves it as the reference (staff sessions only) and tests
its schema against it; `web` generates its types and mock examples from it
(`pnpm run web:types`).

## Documentation

| Document | Content |
|---|---|
| [`api/README.md`](api/README.md) | The API: stack, layers, apps, commands, security |
| [`api/docs/architecture.md`](api/docs/architecture.md) | Django apps, layers, conventions |
| [`api/docs/api.md`](api/docs/api.md) | The contract, the contract test and the served reference |
| [`api/docs/environment.md`](api/docs/environment.md) | Environment variables (names and descriptions only) |
| [`api/docs/security.md`](api/docs/security.md) | Security rules of the api |
| [`ROADMAP.md`](ROADMAP.md) | The only roadmap: state of the product, pending work of every component, phases |
| [`api/docs/adr/`](api/docs/adr/) | Architecture decision records |
| [`api/docs/product/`](api/docs/product/) | Product overview, MVP scope, business rules, glossary |
| [`api/docs/architecture/`](api/docs/architecture/), [`api/docs/data-model/`](api/docs/data-model/), [`api/docs/reference/`](api/docs/reference/) | System architecture, data model, API conventions and endpoint reference |
| [`api/docs/security/`](api/docs/security/), [`api/docs/privacy/`](api/docs/privacy/), [`api/docs/quality/`](api/docs/quality/) | Security and privacy requirements, threat model, testing strategy, definition of done |
| [`deploy/DEPLOYMENT.md`](deploy/DEPLOYMENT.md), [`deploy/docs/`](deploy/docs/) | Deployment, backup and restore runbook; VPS design and owner setup |
| [`ui/docs/design/`](ui/docs/design/) | Design handoff: tokens, assets, screens, strings |

Product-wide values (name, domains, contact): `api/docs/VARIABLES.md`.

## Working here

- Agents: [`CLAUDE.md`](CLAUDE.md) and [`AGENTS.md`](AGENTS.md).
- Contributing, branches, commits, PRs: [`CONTRIBUTING.md`](CONTRIBUTING.md).
- Vulnerability reports: [`SECURITY.md`](SECURITY.md).
- License: proprietary, all rights reserved ([`LICENSE`](LICENSE)).
