# Architecture Decision Records

ADRs 0001 to 0015 were written in `mikairo-docs` and now live in
`docs/docs/adr/`; from 0016 onward they are written here. One sequence for
the whole product.

| ADR | Title |
|---|---|
| 0001 | Backend stack: Django, Django REST Framework, PostgreSQL |
| 0003 | Offline-first PWA with Dexie and an outbox (server side of the sync protocol) |
| 0004 | Celery and Redis for background jobs |
| 0005 | Google Calendar, read-only, behind a connector interface |
| 0006 | Brevo for transactional email |
| 0007 | Deployment on a Hostinger VPS with Docker Compose |
| 0008 | Spanish and English from day one |
| 0009 | No Phase 2 work before the MVP is complete |
| 0010 | Session authentication with httpOnly cookies and CSRF (django-allauth) |
| 0011 | Four repositories mirroring the TerraCore layout and the Lúmina W shared standards (superseded by 0018) |
| 0016 | [Public product catalog API with internal Lúmina OS management](0016-public-product-catalog-api.md) |
| 0017 | [Technical profile stored in the catalog and edited from Lúmina OS](0017-technical-profile-edited-from-lumina-os.md) |
| 0018 | [One repository for the product (monorepo)](0018-single-repository-monorepo.md) |

Source for 0001 to 0015: [`docs/docs/adr/`](../../../docs/docs/adr/).
Decisions from 0016 onward live directly in this folder.
