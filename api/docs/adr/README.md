# Architecture Decision Records

One file per decision and one sequence for the whole product, numbered from
`0001`, never edited after acceptance except to change its status to
`superseded by NNNN`. Format: context, decision, consequences, alternatives
considered. Dates are `DD-MM-YYYY`. ADRs 0001 to 0015 were written in
`mikairo-docs` before the monorepo (ADR 0018).

| ADR | Title | Status |
|---|---|---|
| [0001](0001-backend-stack-django-drf-postgresql.md) | Backend stack: Django, Django REST Framework, PostgreSQL | Accepted |
| [0002](0002-frontend-stack-react-vite-typescript.md) | Frontend stack: React, Vite, TypeScript, Tailwind, Recharts, react-i18next | Accepted |
| [0003](0003-offline-first-pwa-dexie-outbox.md) | Offline-first PWA with Dexie and an outbox | Accepted |
| [0004](0004-celery-redis-background-jobs.md) | Celery and Redis for background jobs | Accepted |
| [0005](0005-google-calendar-read-only.md) | Google Calendar, read-only, behind a connector interface | Accepted |
| [0006](0006-brevo-transactional-email.md) | Brevo for transactional email | Accepted |
| [0007](0007-vps-hostinger-docker-compose.md) | Deployment on a Hostinger VPS with Docker Compose | Accepted |
| [0008](0008-i18n-from-day-one.md) | Spanish and English from day one | Accepted |
| [0009](0009-mvp-before-phase-2.md) | No Phase 2 work before the MVP is complete | Accepted |
| [0010](0010-session-auth-httponly-cookies.md) | Session authentication with httpOnly cookies and CSRF (django-allauth) | Accepted |
| [0011](0011-four-repositories-shared-standards.md) | Four repositories mirroring the TerraCore layout and the Lúmina W shared standards | Superseded by 0018 |
| [0012](0012-contract-first-backend-baseline.md) | Contract-first API and backend baseline | Accepted |
| [0013](0013-serialized-change-seq-for-sync-pull.md) | Serialized `change_seq` allocation for the sync pull | Accepted |
| [0014](0014-product-guide-site-in-kairo-docs.md) | Product guide site at the root of mikairo-docs | Accepted |
| [0015](0015-internal-commercial-integration-with-lumina-os.md) | Internal commercial integration with Lúmina OS | Accepted |
| [0016](0016-public-product-catalog-api.md) | Public product catalog API with internal Lúmina OS management | Accepted |
| [0017](0017-technical-profile-edited-from-lumina-os.md) | Technical profile stored in the catalog and edited from Lúmina OS | Accepted |
| [0018](0018-single-repository-monorepo.md) | One repository for the product (monorepo) | Accepted |
| [0019](0019-goals-life-areas-and-horizons-in-the-mvp.md) | Goals, life areas and evaluation horizons in the MVP | Accepted |
| [0020](0020-tree-content-labels-units-and-session-plans.md) | Tree content, labels, units, session plans and the stopwatch | Accepted |
| [0021](0021-vision-checkpoints-and-action-plans.md) | Yearly vision, checkpoints and action plans in the MVP | Accepted |
