# CLAUDE.md

Guidance for Claude Code when working in `mikairo-page`, the Astro landing of
Mikairo by Lúmina W. `AGENTS.md` carries the same rules in a
generic form; the two never contradict each other. This file wins over
`~/.claude/CLAUDE.md` where they overlap.

## Status

Build phase. The landing is built from the owner's design (home, privacy,
terms, Habeas Data and 404, in `es` and `en`). Visual changes follow that
design pixel for pixel; new sections or copy need a new design from the
owner.

## Read before acting

1. `mikairo-docs/docs/VARIABLES.md` (name, domains, WhatsApp contact).
2. `mikairo-docs/docs/product/overview.md` and `mvp-scope.md`: the landing only
   promises what the MVP does.
3. `mikairo-docs/docs/privacy/privacy-requirements.md` for the legal pages.
4. This repository's `docs/content-structure.md`, `docs/seo.md`,
   `docs/i18n.md`, `docs/architecture.md` and the latest checkpoint.

## Scope

- Static pages, legal pages, SEO assets, landing translations, the cookie
  consent with GA4, the external waitlist form link and the WhatsApp contact
  link.
- Never: application code of the PWA, client-side calls to the Mikairo API
  (build-time public catalog fetch via `CATALOG_API_URL` is allowed with local
  fallback), personal data on the landing itself (the waitlist is an external
  form), concrete prices, product-wide documentation (that is `mikairo-docs`).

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
  never hardcode "Mikairo" in components.
- **Copy and design are not invented here.** Page copy lives in
  `src/content/es.ts` and `en.ts` and comes from the owner's design; legal
  texts are standard templates pending legal review.
- **Conventional Commits** with a mandatory scope; dates `DD-MM-YYYY` in
  documentation.

## Commands

| What | Command |
|---|---|
| Dev server | `pnpm run dev` |
| Build | `pnpm run build` |
| Typecheck | `pnpm run typecheck` (astro check) |
| Lint | `pnpm run lint` |
| Format check | `pnpm run format:check` |
| Unit tests | `pnpm run test` (Vitest); `pnpm run test:coverage` in CI |
| E2E | `pnpm run test:e2e` (Playwright, builds with a test GA id so the cookie banner shows) |

CI runs them through the shared workflow `shared-ci-astro.yml`. `qa.yml` runs the QA agent (`lumina-w/agents` `qa-agent.yml`) when an issue gets `testing-qa-ready`: it validates what is on `dev`, closes the issue when it passes and files a `bug` + `dev-ft-ready` issue when it fails. `claude.yml` runs the dev agent (`lumina-w/agents` `dev-agent.yml`): an issue labeled `dev-ft-ready` or `dev-ft-small` becomes a PR against `dev`, `@claude` on a PR asks it to iterate, and a failed CI on its own PR (label `dev-agent`) triggers up to two fix rounds. It may only run the done-criteria commands of this file.

## Working here

**Allowed without asking:** reading files, `git status`, `git log`,
`git diff`, `git branch -a`, and the commands above.

**Never do:** push to `dev`, `stg` or `main`; merge; commit `.env` or real
values; add a form or script that posts to another origin without updating
the CSP; promise features outside the MVP; copy TerraCore copy, assets or
content.

## Done criteria

Documentation phase: `mikairo-docs/docs/quality/definition-of-done.md`
("For every change"). Build phase: the same document plus the commands above
passing locally and in CI.

## Git

### Shared git flow

<!-- shared-git-flow:start -->

@.claude/shared-git-flow.md

<!-- shared-git-flow:end -->

`.commitlintrc.json` extends `@lumina-w/dev-standards/commitlint` and the
shared flow callers of `lumina-w/agents` live in `.github/workflows/`,
byte-identical to the other Lúmina W repos. Local hooks: run
`bash <path to dev-standards>/setup.sh` once per clone. GitHub settings that
are still pending: `CONTRIBUTING.md`.
