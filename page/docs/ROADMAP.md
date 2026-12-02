# Roadmap (mikairo-page)

Last updated: 10-11-2026

> **No Phase 2 work starts until every MVP item is complete.**

Landing part of the roadmap. The full roadmap, with Phase 2, Phase 3+ and the
backlog of ideas, is
[`mikairo-docs/docs/ROADMAP.md`](https://github.com/lumina-w/mikairo-docs/blob/main/docs/ROADMAP.md);
this file only lists what changes in this repository and never adds items of
its own.

## MVP (landing deliverables)

- [ ] Repository setup: `dev` and `stg`, branch protection, `@lumina-w/dev-standards`, CI callers (`shared-ci-astro.yml`, pnpm audit, gitleaks, Lighthouse, commitlint, PR title, base validation)
- [x] Astro skeleton with the `terracore-page` stack (without Tailwind), localized routes, tokens
- [ ] Vercel project (production from `main`, preview from `stg`), `vercel.json` with headers and CSP
- [x] Visual design delivered by the owner
- [x] Home page sections of `docs/content-structure.md`, with final copy from the owner
- [x] Waitlist: external Google Form linked from every CTA (the design replaced `api/waitlist.ts`)
- [x] WhatsApp contact link with the prefilled message (footer, as in the design)
- [ ] Legal pages in both languages from standard templates (MVP item 15): built; NIT, effective date and legal review pending
- [x] SEO: metadata, JSON-LD, sitemap, robots, llms.txt
- [ ] Unit, E2E and Lighthouse checks green: unit and E2E green locally; Lighthouse pending in CI

## Phase 2 and later

Not planned here. See the main roadmap.

## Future proposal: shared product catalog

- When approved, read public product facts at runtime without a redeploy, respecting Spanish and English, release availability and stale-data fallback. Display prices only when the product offer is approved and billing exists. See `mikairo-docs/docs/ROADMAP.md`.
