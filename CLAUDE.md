# CLAUDE.md

Guidance for Claude Code when working in the Mikairo monorepo by Lúmina W
(repository `mikairo`).
`AGENTS.md` carries the same rules in a generic form for other agents; the two
never contradict each other. This file wins over `~/.claude/CLAUDE.md` where
they overlap.

@AGENTS.md
@.agents/agent-standard.md

## Contents

<!-- toc -->
- [Layout](#layout)
- [Status](#status)
- [Read before acting](#read-before-acting)
- [Scope](#scope)
- [Rules](#rules)
- [Commands](#commands)
- [Working here](#working-here)
- [Done criteria](#done-criteria)
- [Git](#git)
  - [Shared git flow](#shared-git-flow)
<!-- tocstop -->

## Layout

One repository, one pnpm workspace (Node 24, pnpm 11, Turborepo, lefthook):

| Folder | What | Stack |
|---|---|---|
| `api/` | REST API and Celery jobs (`api/docs/` holds its internal docs, `api/openapi.yaml` the contract) | Django, DRF, PostgreSQL, Redis, uv |
| `web/` | The PWA | React, Vite, TypeScript |
| `ui/` | Design system `@mikairo/ui` (private workspace package, Storybook) | React |
| `page/` | Landing | Astro |
| `docs/` | Public product guide site | Astro |
| `deploy/` | VPS stack, deploy, backup and restore scripts, runbook `deploy/DEPLOYMENT.md` | Docker Compose, bash |

Each component is versioned and released on its own (`<component>-vX.Y.Z`,
`release.yml`). `web/`, `ui/`, `page/` and `docs/` keep their own `CLAUDE.md`
with the rules of that component; this file wins where they overlap.

## Status

Build phase, opened by the owner on 09-11-2026 with the approved API contract
(`api/openapi.yaml`, ADR 0012, moved here by ADR 0018). Every MVP module of the
API is built (`core`, `accounts`, `categories`, `habits`, `tracking`,
`integrations`, `goals`, `vision`, `plans`, `focus`, `gamification`, `notifications` and `reports`; the
CSV import left the MVP on 18-12-2026) and every contract operation is served; CI runs the contract test
with `CONTRACT_REQUIRE_COMPLETE=1`. The `commercial` app (MVP item 16,
ADR 0015) serves the internal API for Lúmina OS under
`/internal/commercial/v1/` (off unless `INTERNAL_COMMERCIAL_API_ENABLED`),
checked against `api/contract/internal-commercial/v1/openapi.yaml` (from
`dev-standards`). The `catalog` app (ADR 0016) serves the public product
catalog under `/api/v1/public/*` and the internal Lúmina OS management API
under `/internal/catalog/v1/` (off unless `INTERNAL_CATALOG_API_ENABLED`),
checked against `api/contract/catalog/v1/openapi.yaml` (initial data via
`python manage.py seed_catalog`). Its `/technical` resource (ADR 0017) holds
the commercial status and technical map Lúmina OS edits, and
`/internal/commercial/v1/profile` is built from it, never from env vars. The
PWA builds every MVP flow (01 to 27) against the API, every screen made of
`@mikairo/ui` components (24-12-2026; web keeps no component kit of its own).
What is still open, of every component: `ROADMAP.md`, the only roadmap of the
repository.

## Read before acting

First `.agents/agent-standard.md`, the Lúmina W agent standard (a
byte-for-byte copy of `docs/agent-standard.md` in
`lumina-w/engineering-standards`, never edited here). This file wins over it
where they overlap. Then:

1. `api/docs/VARIABLES.md`: product-wide values, the `APP_NAME` rule.
2. `api/docs/product/mvp-scope.md` and `api/docs/product/business-rules.md`:
   scope and rules (R1 to R38).
3. `api/docs/architecture/backend-modules.md`, `api/docs/data-model/erd.md`,
   `api/docs/reference/conventions.md` and `api/openapi.yaml`.
4. `api/docs/security/security-requirements.md` (SR-1 to SR-30) and
   `api/docs/security/threat-model.md`.
5. `api/docs/architecture.md`, `api/docs/environment.md`,
   `api/docs/security.md` and `.claude/CHECKPOINT.md` (current state).
6. The `CLAUDE.md` of the component the task touches.

## Scope

- Everything of the product: the Django project and its Celery tasks, the PWA,
  the design system, the landing, the public guide, the Docker files and the
  deploy scripts.
- A change stays inside the component it belongs to; a contract change starts
  in `api/openapi.yaml` and `web` regenerates its types from it in the same PR.

## Rules

- **MVP only.** Nothing outside `api/docs/product/mvp-scope.md`. No
  Phase 2 work (push from server, PDF reports, garden, AI chatbot, Google Fit,
  Microsoft Calendar, `.xlsx` import, projects and tasks) and no placeholder
  code for it.
- **English only** in code, comments, docs, commits and PRs. User-facing text
  (validation messages, problem details, emails, milestone and report text)
  goes through Django translations in `es` and `en`.
- **Security first.** Every queryset is scoped to `request.user`; an object of
  another user answers 404. `user` never comes from the request body.
  Serializers whitelist writable fields. OAuth tokens are encrypted at rest
  and never serialized or logged. No secret in code; environment variables
  only.
- **Design before code.** A new or changed endpoint updates
  `api/openapi.yaml` (the only copy of the contract) and
  `api/docs/reference/endpoints.md` first. `api/core/tests/test_contract.py` fails
  when the served schema differs from it, and `pnpm run web:types`
  regenerates the types of `web` (`pnpm --filter web run api:check` fails in
  CI when they are stale).
- **API reference.** `/api/v1/schema/`, `/api/v1/docs/` (Swagger UI) and
  `/api/v1/redoc/` serve that contract to `is_staff` sessions only, assets
  self-hosted by `drf-spectacular-sidecar`, never an `/internal/` path
  (`api/docs/api.md`).
- **Layers.** Business rules in each app's `services/` package, read queries
  beyond a filtered queryset in `selectors/`; views and serializers stay thin;
  Celery tasks call services. UUID primary keys, descriptive migration names.
- **Shared building blocks** live in `core`: `errors.ApiError` and its codes,
  `permissions.OwnerScopedMixin`, the pagination classes, `idempotency.idempotent`,
  `concurrency.ensure_not_stale`, `audit.record`, `crypto` (MultiFernet) and
  `registry` (export sections, deletion and purge hooks, cleaners). A new app
  uses them instead of its own versions.
- **Errors** are RFC 9457 problem details through one exception handler.
- **The product name** comes from the `APP_NAME` setting; never hardcode
  "Mikairo".
- **Conventional Commits** with a mandatory scope; no em dashes; dates
  `DD-MM-YYYY` in documentation.

## Commands

Run everything from the repository root; `pnpm run help` lists every
script. First time: `cp .env.example .env.local`, then `pnpm run setup`
(installs only the root tooling, builds every dev image and the git hooks).

Every component runs in Docker (container dependencies and environment
standards): `compose.yml` (project `mikairo-api`, network `mikairo-net`)
builds the `dev` stage of `api/Dockerfile`, `web/Dockerfile`,
`ui/Dockerfile`, `page/Dockerfile` and `docs/Dockerfile`, with dependencies in
the images and the checkout bind-mounted. A component script run on the host
re-runs itself in its service (`scripts/api-container.sh`,
`scripts/node-container.sh`), the same images CI uses; nothing but the root
tooling (Turborepo, lefthook, commitlint) is installed on the host.
`scripts/compose.sh` is `docker compose` with the project, `.env.local` and the
versions of `api/.python-version` and `.nvmrc`. Hostnames and ports come from
`rules/environments.json` of engineering-standards.

Api dependencies: edit the pins in `api/pyproject.toml` (`[project]
dependencies` for runtime, `[dependency-groups] dev` for tooling), then
`uv lock --project api` and commit `api/uv.lock`. After a lockfile change,
`pnpm run docker:build`. JavaScript dependencies: `pnpm add --filter
<component> <package>`, then rebuild the image of that component
(`bash scripts/compose.sh build <service>`); one `pnpm-lock.yaml` at the root.

| What | Command |
|---|---|
| Everything a PR needs | `pnpm run lint`, `pnpm run format:check`, `pnpm run typecheck`, `pnpm run test`, `pnpm run build` (Turborepo, every component) |
| One component | `pnpm --filter <api, web, @mikairo/ui, page, docs> run <script>` |
| Api tests | `pnpm --filter api run test` (pytest, `config.settings.test`, PostgreSQL and Redis of the local stack) |
| Api coverage gate | `pnpm --filter api run test:coverage` (85% on `*/services/*` and `*/selectors/*`) |
| Api lint | `pnpm --filter api run lint` (ruff, `manage.py check`, bandit) |
| Api format | `pnpm --filter api run format:check` (black) |
| Api types | `pnpm --filter api run typecheck` (mypy) |
| Pending migrations | `pnpm run db:check` |
| Contract | `pnpm run api:openapi:check` (contract tests) and `pnpm run web:types` |
| Translations | `pnpm --filter api run i18n`; the `.mo` files are committed |
| Dependency audit | `pnpm --filter api run audit` (pip-audit of `uv.lock`) and `pnpm audit --audit-level=high` |
| Local stack | `pnpm run dev` (api at `http://api.mikairo.localhost:8000`, web at `http://app.mikairo.localhost:5174`, Mailpit at `http://mail.mikairo.localhost:55402`); `pnpm run dev:web` only the PWA (mocked API); `pnpm run dev:ui` the Storybook (`ui.mikairo.localhost:6007`); `pnpm run dev:sites` the landing (`page.mikairo.localhost:4321`) and the guide (`docs.mikairo.localhost:4402`); `pnpm run infra:up` only PostgreSQL, Redis and Mailpit |
| Images | `pnpm run docker:build` (`runtime` stage of `mikairo-api:local` and `mikairo-web:local`, context = repository root) |
| Deploy scripts | `shellcheck -x --source-path=SCRIPTDIR deploy/scripts/*.sh deploy/tests/run.sh deploy/tests/fake-docker` and `PGHOST=... PGPORT=... PGUSER=... PGPASSWORD=... deploy/tests/run.sh` (local PostgreSQL, no Docker daemon) |

CI (`.github/workflows/ci.yml`): `changes` decides which components a PR
touches, and only those run: `api / lint, types and tests` (ruff, black, mypy,
check, migrations, bandit, pytest with PostgreSQL and Redis and the coverage
gate, inside the `dev` image), `api / production image`, `web / verify`,
`web / end-to-end and accessibility` (Playwright with axe on the dev server,
then the `*.build.spec.ts` specs on a production build, such as the offline
cold start served by the service worker), `web / production image`,
`ui / verify`, `ui / storybook accessibility` (outside `gate`: it reports,
never blocks), `page / verify`, `docs / verify` (each JavaScript job inside
its component's `dev` image), `workspace` (frozen lockfile,
script descriptions, Turborepo, `pnpm audit`), `deploy / scripts` (shellcheck,
`docker compose config`, deploy, backup and restore tests) and `gitleaks`.
`gate` is the only required check. On a promotion PR into `stg` or
`main` no component job runs (its tree already passed on its PR into `dev`):
`gate` waits only on `changes` and `gitleaks`. `security-node.yml` audits the pnpm
lockfile (`audit / pnpm-audit`, blocking at high). `security.yml` audits `api/uv.lock` and
runs bandit (blocking, also weekly), and scans every push to `dev`, `stg` and
`main` with gitleaks; `docs-check.yml` checks the tables of contents, links
and variables of the Markdown files; `codeql.yml` analyzes Python and
JavaScript. CD (`cd.yml`, push to `stg` or `main`): builds, scans and pushes
`ghcr.io/lumina-w/mikairo-api` and `mikairo-web` by digest, then one job on
the `mikairo-vps` runner deploys both (`mikairo-deploy back` and `front`),
gated by `VPS_DEPLOY_ENABLED`. `sites.yml` (push to `main`) builds `page` and
`docs` in their Dockerfiles and uploads them prebuilt to Vercel, gated by
`VERCEL_DEPLOY_ENABLED`. `release.yml` versions each component that
changed. Since 2026-12-06 the repo is public for a while (owner decision,
until the runner standard work is done) and every job except the deploy runs
on `ubuntu-latest`, as `docs/runner-standard.md` in
`lumina-w/engineering-standards` requires for public repos.
`qa.yml` runs the QA agent (`lumina-w/agents` `qa-agent.yml`) when an issue gets `testing-qa-ready`: it validates what is on `dev`, closes the issue when it passes and files a `bug` + `dev-ft-ready` issue when it fails. `claude.yml` runs the dev agent (`lumina-w/agents` `dev-agent.yml`): an issue labeled `dev-ft-ready` or `dev-ft-small` becomes a PR against `dev`, `@claude` on a PR asks it to iterate, and a failed CI on its own PR (label `dev-agent`) triggers up to two fix rounds. It may only run the done-criteria commands of this file.

## Working here

**Allowed without asking:** reading files, `git status`, `git log`,
`git diff`, `git branch -a`, and the commands above.

**Never do:** push to `dev`, `stg` or `main`; merge; commit `.env` or real
values; run deploy or restore scripts against a non-local environment; create
endpoints without user scoping; write business logic in views or serializers;
start Phase 2 work; copy TerraCore code or content.

## Done criteria

`api/docs/quality/definition-of-done.md`, "For application code": the
commands above green locally for every component the change touches (lint,
format, types, tests, build; for the api also the coverage gate and
migrations), the contract test green, and this file, the component's docs and
`.env.example` updated when the change touches dependencies, models,
endpoints, settings or CI.

## Git

### Shared git flow

<!-- shared-git-flow:start -->

@.claude/shared-git-flow.md

<!-- shared-git-flow:end -->

`.commitlintrc.json` extends `@lumina-w/dev-standards/commitlint` and the
shared flow callers of `lumina-w/agents` live in `.github/workflows/`,
byte-identical to the other Lúmina W repos. Local hooks: run
`pnpm run setup` once per clone (lefthook). GitHub settings that are still
pending: `ROADMAP.md`.
