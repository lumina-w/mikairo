# CLAUDE.md

Guidance for Claude Code when working in `page/`, the Astro landing component
of the Mi Kairo monorepo by Lúmina W. Repository-wide rules (agent standard,
git flow, commits, CI, CD, release, deploy) live in the root `CLAUDE.md` and
`AGENTS.md` and are not repeated here; the root file wins where they overlap.
`AGENTS.md` in this folder carries the same component rules in a generic
form. Paths below are relative to `page/` unless they start with another
component folder.

## Contents

<!-- toc -->
- [Status](#status)
- [Read before acting](#read-before-acting)
- [Scope](#scope)
- [Rules](#rules)
- [Commands](#commands)
- [Working here](#working-here)
- [Done criteria](#done-criteria)
<!-- tocstop -->

## Status

Build phase. The landing is built from the owner's design (home, privacy,
terms, Habeas Data and 404, in `es` and `en`). Visual changes follow that
design pixel for pixel; new sections or copy need a new design from the
owner.

## Read before acting

1. The root `CLAUDE.md`.
2. `api/docs/VARIABLES.md` (name, domains, WhatsApp contact).
3. `api/docs/product/overview.md` and `mvp-scope.md`: the landing only
   promises what the MVP does.
4. `api/docs/privacy/privacy-requirements.md` for the legal pages.
5. `page/docs/content-structure.md`, `page/docs/seo.md`, `page/docs/i18n.md`
   and `page/docs/architecture.md`.

## Scope

- Static pages, legal pages, SEO assets, landing translations, the cookie
  consent with GA4, the waitlist form (external, or OS-backed once its
  variables are set) and the WhatsApp contact
  link.
- Never: application code of the PWA, client-side calls to the Mi Kairo API
  (build-time public catalog fetch via `CATALOG_API_URL` is allowed with local
  fallback), hard-coded plan prices.

## Rules

- **MVP only, and only what exists.** The landing never presents a Phase 2
  item (push reminders, PDF reports, garden, AI chatbot, Google Fit,
  Microsoft Calendar, `.xlsx` import, projects and tasks, paid plans) as
  available.
- **English only** in code, comments, docs, commits and PRs. Page copy exists
  in `es` and `en`.
- **No em dashes in any rendered string** (and none in the repository).
- **Same stack as `terracore-page`** except Tailwind and astro-icon, no UI
  framework: interactivity is vanilla JavaScript (`src/scripts/`, one entry
  in `BaseLayout`), styles are scoped CSS per component on the tokens of
  `src/styles/tokens.css`, icons come from `src/utils/icons.ts`.
- **Atomic design.** `atoms/` (no imports of other components except atoms),
  `molecules/`, `organisms/` (page sections, header, footer, cookie layer),
  `templates/` (landing, legal, 404); pages only pick a template and locale.
  Scoped styles use the class strategy: a class a parent styles must never
  match the root class of a child it renders, or the parent rule leaks into
  the child.
- **No inline code.** No `style=""`, no inline `<script>` (JSON-LD aside):
  the CSP is `script-src 'self'` and `style-src 'self'`.
- **Security first.** Only `PUBLIC_*` variables reach the client; strict CSP
  in `vercel.json`; any new external origin updates the CSP in the same PR;
  no third-party script without consent where the privacy policy requires it.
- **The product name** comes from one constant fed by `PUBLIC_APP_NAME`;
  never hardcode "Mi Kairo" in components.
- **Copy and design are not invented here.** Page copy lives in
  `src/content/es.ts` and `en.ts` and comes from the owner's design; legal
  texts are standard templates pending legal review.
- Dates are `DD-MM-YYYY` in documentation.

## Commands

Run from the repository root after `pnpm run setup`; each script runs in the
`page` service of `compose.yml` (`scripts/node-container.sh`). The root
`pnpm run lint`, `typecheck`, `test`, `build` and `format:check` run every
component through Turborepo; the table is this component alone.

| What | Command |
|---|---|
| Dev server | `pnpm --filter page run dev` (`http://page.mikairo.localhost:4321`) |
| Build | `pnpm --filter page run build` |
| Typecheck | `pnpm --filter page run typecheck` (astro check) |
| Lint | `pnpm --filter page run lint` |
| Format check | `pnpm --filter page run format:check` |
| Unit tests | `pnpm --filter page run test` (Vitest); `test:coverage` for the coverage report |
| E2E | `pnpm --filter page run test:e2e` (Playwright, builds with a test GA id so the cookie banner shows) |

CI runs them in the `page / verify` job of `.github/workflows/ci.yml`. The
landing is served by Vercel but never built there: `.github/workflows/sites.yml`
builds it on push to `main` in the `build` stage of `page/Dockerfile` and uploads
it with `vercel deploy --prebuilt`; releases are tagged `page-vX.Y.Z` with the changelog in
`page/CHANGELOG.md`.

## Working here

**Allowed without asking:** reading files, `git status`, `git log`,
`git diff`, `git branch -a`, and the commands above.

**Never do:** add a form or script that posts to another origin without
updating the CSP; promise features outside the MVP; copy TerraCore copy,
assets or content. The repository-wide limits (no push to `dev`, `stg` or
`main`, no merge, no committed `.env`) are in the root `CLAUDE.md`.

## Done criteria

The done criteria of the root `CLAUDE.md`, with the commands above green for
this component. Work that stays pending goes to the root
`ROADMAP.md`.
