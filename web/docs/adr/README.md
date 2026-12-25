# Architecture Decision Records

ADRs are written and numbered only in `api/docs/adr/`, so the components
share one sequence. This index lists the ones that affect this
component.

| ADR | Title |
|---|---|
| 0002 | Frontend stack: React, Vite, TypeScript, Tailwind, Recharts, react-i18next |
| 0003 | Offline-first PWA with Dexie and an outbox |
| 0005 | Google Calendar, read-only, behind a connector interface (connection screens) |
| 0007 | Deployment on a Hostinger VPS with Docker Compose (static build served by the proxy) |
| 0008 | Spanish and English from day one |
| 0009 | No Phase 2 work before the MVP is complete |
| 0010 | Session authentication with httpOnly cookies and CSRF (django-allauth) |
| 0011 | Four repositories mirroring the TerraCore layout and the Lúmina W shared standards (superseded by ADR 0018) |
| 0012 | Contract-first API and backend baseline (`web` generates its types and mock examples from `api/openapi.yaml`) |
| 0018 | One repository for the product (monorepo) |
| 0019 | Goals, life areas and evaluation horizons in the MVP |
| 0020 | Tree content, labels, units, session plans and the stopwatch (habit rules redesign) |

Source: [`api/docs/adr/`](../../../api/docs/adr/).
A decision that only affects this component still gets its ADR there.
