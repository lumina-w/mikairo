# Variables

Single place for product-wide values. Every other document in the Mikairo
repository uses the variable names below instead of hardcoding a value, so a
decision changes one line here and nothing else.

Last updated: 21-12-2026

## Contents

<!-- toc -->
- [Product and company](#product-and-company)
- [Domains and contact](#domains-and-contact)
- [Infrastructure](#infrastructure)
- [Gamification parameters](#gamification-parameters)
- [Legal and consent](#legal-and-consent)
- [Repository](#repository)
- [One place for the product name in code](#one-place-for-the-product-name-in-code)
- [Open values](#open-values)
<!-- tocstop -->

## Product and company

| Variable | Value | Status | Notes |
|---|---|---|---|
| `PRODUCT_NAME` | Mi Kairo | Final (21-12-2026, owner) | Name shown to users, two words. In code it comes from one setting, `APP_NAME` (see below). |
| `PRODUCT_SLUG` | `mikairo` | Final | Technical name, one word: repository names, package names, Docker Compose project and service prefixes. |
| `COMPANY_NAME` | Lúmina W | Final | Owner of the product. Not incorporated yet: no legal suffix or tax ID anywhere until it is. |
| `GITHUB_ORG` | `lumina-w` | Final | GitHub organization of the TerraCore repositories and the Mikairo repository. |
| `DOCS_REPO` | `mikairo` | Final | Documentation lives in the single repository `GITHUB_ORG/mikairo`: internal documents next to each component (`api/docs/`, `web/docs/`, `ui/docs/`, `deploy/docs/`), public guide site in `docs/`. |

## Domains and contact

| Variable | Value | Status | Notes |
|---|---|---|---|
| `PRODUCT_DOMAIN` | `mikairo.co` | Final (02-12-2026, owner; was `kairo.co`) | Registered domain. The landing (Vercel) is served here. Email is sent from this domain (SPF, DKIM, DMARC through Brevo). |
| `APP_DOMAIN` | `app.mikairo.co` | Final (02-12-2026) | PWA and API on the same origin, on the Hostinger VPS. Same pattern as the other Lúmina W products. |
| `STAGING_APP_DOMAIN` | `stg.mikairo.co` | Final (02-12-2026) | Staging PWA and API, on the same VPS as production. |
| `DOCS_DOMAIN` | `docs.mikairo.co` | Final (02-12-2026) | Product guide site for end users (Vercel, static), built from `docs/` (ADR 0014). |
| `STAGING_SITE_DOMAIN` | `www-stg.mikairo.co` | Final (02-12-2026) | Staging landing (Vercel preview built from `stg`). |
| `SUPPORT_EMAIL` | `contact@luminaw.co` | Final for now (09-11-2026) | Support, privacy and security mailbox until a product mailbox exists. |
| `CONTACT_WHATSAPP` | `573108283088` | Final | Lúmina W WhatsApp, digits only with the country code, no `+`. Same number the Lúmina W landing (`luminaw-page`) links to. |
| `WHATSAPP_DEFAULT_MESSAGE` | es: "Quiero saber más sobre Mi Kairo"; en: "I want to know more about Mi Kairo" | Final | Prefilled text of the landing's WhatsApp link (`https://wa.me/<CONTACT_WHATSAPP>?text=<message>`), built from `PRODUCT_NAME`. |

## Infrastructure

| Variable | Value | Status | Notes |
|---|---|---|---|
| `REVERSE_PROXY` | Nginx | Final (09-11-2026) | ADR 0007. |
| `VPS_LAYOUT` | One Hostinger VPS for staging and production | Final (09-11-2026) | Two Docker Compose projects, `kairo-stg` and `kairo-prod`, on the same VPS. |
| `VPS_REGION` | TBD | Open | Hostinger data center region. Needed for the privacy policy (international transfers). |
| `DNS_PROVIDER` | Cloudflare | Final (10-11-2026) | DNS of the app subdomains. `STAGING_APP_DOMAIN` is proxied with Origin Rules to the staging ports 8080 and 8443 (`deploy/docs/vps-hostinger.md`). |

## Gamification parameters

Server settings, never hardcoded (rules R18 and R19 of
`product/business-rules.md`). Values confirmed by the owner with the contract
approval (09-11-2026).

| Variable | Value | Status |
|---|---|---|
| `COINS_MINIMUM` | 2 (daily amount; times 3, 6, 12 or 36 for weekly, biweekly, monthly or quarterly) | Final (flow 19, 19-12-2026) |
| `COINS_PARTIAL` | 4 (daily amount, same multipliers) | Final (flow 19, 19-12-2026) |
| `COINS_TARGET` | 6 (daily amount, same multipliers); a failure deducts twice `COINS_MINIMUM` | Final (flow 19, 19-12-2026) |
| `FOCUS_LEAVE_COINS` | 2 (deducted when an open stopwatch run or focus session is left without saving; the first 60 seconds are free) | Final (01-01-2027) |
| `STREAK_FREEZE_PRICE` | 100 | Final (09-11-2026) |
| `STREAK_FREEZE_MAX_AVAILABLE` | 3 (freezes with status `available` per user) | Final (10-11-2026) |
| `AT_RISK_ELAPSED_RATIO` | 0.7 | Default proposed in the documentation |

Removed by flow 19 (19-12-2026): `COINS_PER_MINIMUM` and `COINS_PER_TARGET`.
Removed by the contract of 09-11-2026: `COINS_PER_CLEAN_DAY` (a clean period
of a negative habit is a met minimum), `COINS_MILESTONE_BONUS` (milestones
earn no coins) and `MAX_FREEZES_PER_HABIT_WEEK` (freezes are applied by the
user, one per period).

## Legal and consent

Backend settings read from the environment (`api/docs/environment.md`).

| Variable | Value | Status | Notes |
|---|---|---|---|
| `PRIVACY_POLICY_VERSION` | Backend default `1` | Final (10-11-2026) | Version of the privacy policy the signup and the provider signup must accept (`privacy_policy_version`, Law 1581). Served to the PWA as `privacy_policy_version` in `GET /meta/enums`, so the frontend has no build variable for it. Raised when the policy text changes; existing users then renew it through `POST /me/privacy-acceptance` (flow 05). |

## Repository

One repository, `GITHUB_ORG/mikairo` (ADR 0018), with one folder per component.

| Role | Component folder | Notes |
|---|---|---|
| Backend (Django API) | `api/` | Holds the product-wide internal documents in `api/docs/` |
| Frontend (React PWA) | `web/` | |
| Design system | `ui/` | |
| Landing (Astro site) | `page/` | |
| Product guide site | `docs/` | Public documentation for end users |
| Deployment | `deploy/` | Compose stack, proxy, scripts and runbooks |

## One place for the product name in code

The name is final, but it still lives in a single setting so copy, emails,
manifests and metadata never drift:

- Backend: `APP_NAME` setting read from the environment.
- Frontend: `VITE_APP_NAME` build variable.
- Landing: one site constant fed by `PUBLIC_APP_NAME`.
- Guide site (`docs/`): one constant, `APP_NAME` in
  `src/utils/constants.ts`, fed by `PUBLIC_APP_NAME`; MDX prose uses
  `<AppName />` and frontmatter the `{app}` placeholder.

No component, template, email, guide page or test hardcodes the string "Mi Kairo".

## Open values

- `VPS_REGION` (not decided yet, 10-11-2026).
