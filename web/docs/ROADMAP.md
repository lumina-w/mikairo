# Roadmap (mikairo-front)

Last updated: 10-11-2026

> **No Phase 2 work starts until every MVP item is complete.**

Frontend part of the roadmap. The full roadmap, with Phase 2, Phase 3+ and the
backlog of ideas, is
[`mikairo-docs/docs/ROADMAP.md`](https://github.com/lumina-w/mikairo-docs/blob/main/docs/ROADMAP.md);
this file only lists what changes in this repository and never adds items of
its own.

## MVP (frontend deliverables)

- [ ] Repository setup: `dev` and `stg`, branch protection, `@lumina-w/dev-standards`, CI callers (`shared-ci-vite-react.yml`, gitleaks, audit, Lighthouse, commitlint, PR title, base validation): own `ci.yml` calls `kairo-frontend-ci.yml` for lint, types, tests, build, budget, audit and e2e with a `ci / gate`; gitleaks remains a separate shared check; Lighthouse in CI and the GitHub settings are pending
- [x] Vite + React + TypeScript skeleton, Tailwind, router and guards
- [x] API client with CSRF and problem details
- [x] Dexie schema, outbox, push and pull client, sync report (item 4)
- [ ] Rule mirror module with shared fixtures (items 5, 9): module and tests done; the shared fixtures (`mikairo-docs/docs/quality/fixtures/`) do not exist yet
- [x] Auth screens and Google sign-in (item 1)
- [x] Categories and habit form, reminders (items 2, 3)
- [x] Today, Week, Monthly calendar views (items 5 to 9, 12)
- [x] Sessions view, timer from timestamps, local notifications (item 11)
- [x] Calendar settings: connect, select, sync now, disconnect (item 10)
- [x] Dashboard with filters, charts and heatmap (item 12)
- [x] Archive view (item 6)
- [x] CSV import screen (item 13)
- [x] Gamification settings: coins, streak freeze (item 14)
- [x] Privacy settings: export, deletion, cancelling a deletion at sign-in
  and the sensitive data consent switch (item 15)
- [x] PWA: manifest, service worker, update prompt, install prompt, iOS notes
- [x] Translations `es` and `en` complete

## Phase 2 and later

Not planned here. See the main roadmap.

## Future proposal: shared product catalog

- When this future work is approved, consume published product data at runtime without a redeploy. Handle stale or unavailable data and offline behavior, respect environment and language, and align any future paid-plan display with backend enforcement. No paid-plan UI is added to the MVP by this proposal. See `mikairo-docs/docs/ROADMAP.md`.
