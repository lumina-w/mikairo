# Changelog

All notable changes to this repository are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
the Lúmina W release standard (`docs/release-standard.md` in
`@lumina-w/dev-standards`). Dates are `DD-MM-YYYY`.

## 1.0.0 (2026-12-25)

### Breaking

- feat(api)!: serve the technical profile edited from lumina os (#53)

### Added

- feat(deploy): build page and docs in CI and upload them prebuilt (#250)
- feat(api): close the api first beta with the ui and web screens (#226)
- feat(core): turn mikairo-back into the mikairo monorepo (#143)
- feat(api): declare plans, subscriptions and payments for lumina os (#135)
- feat(core): seed demo accounts for the local lumina os integration (#132)
- feat(api): serve commercial product profile from environment (#49)
- feat(api): serve the openapi reference to lumina w developers (#51)
- feat(api): serve account-level data only for consenting accounts (#43)
- feat(api): ipi phase 4 internal api hardening and product catalog (#39)
- feat(security): correlate internal requests with lumina os (#38)
- feat(api): serve the internal commercial api for lumina os (#35)
- feat(config): rename product brand and repos to Mikairo (#30)
- feat(deploy): serve frontend container and deploy on dispatch (#26)
- feat(core): add commercial outbox and daily activity counts (#33)
- feat(deploy): run the proxy behind a shared edge proxy (#29)
- feat(api): add the kairo mvp backend (#4)
- feat(security): serve the internal api on a private network (#37)
- feat(api): serve the design gaps contract of the owner decisions (#14)
- feat(auth): cancel an account deletion by signing in during grace (#15)
- feat(deploy): add the daily status email and queue the weekly report (#9)

### Fixed

- fix(config): move product domain defaults to mikairo.co (#40)
- fix(security): take the client address from cloudflare ranges only (#12)
- fix(ci): run the deploy tests with the server's pg client tools (#7)
- fix(auth): link account emails to the documented pwa routes (#13)
- fix(api): serialize change_seq writers so a pull never skips a change (#10)

### Other

- chore(deps): update dependency @playwright/test to v1.66.1 (#233)
- chore(deps): update nginxinc/nginx-unprivileged docker tag to v1.31 (#191)
- chore(config): align local environment with container and env standards (#180)
- chore(deps): update dependency @playwright/test to v1.66.0 (#171)
- chore(ci): add the pnpm audit check and name the components (#146)
- docs(docs): move the roadmap to docs/roadmap.md (#125)
- docs(docs): record the engineering standards adoption audit (#110)
- ci(ci): run every job on the mikairo build and image runners (#60)
- build(deps): install dependencies only at image build and test in it (#58)
- ci(deploy): add cd workflows for staging and production (#8)
- docs(docs): record the checkpoint after the mvp api merge (#5)
- docs(docs): update the roadmap date after the deployment work (#11)
- build(deploy): add vps deploy, backup and restore scripts (#6)
- chore(config): bootstrap documentation and shared git flow (#1)

## [Unreleased]

### Changed

- 07-12-2026: engineering-standards v1.7.0 adoption: `CONTRIBUTING.md`
  carries the standard "Branches and commits" section unchanged and a table
  of contents.
- 02-12-2026: ADR 0014 amended with the owner: the guide site is at
  `docs.mikairo.co`.
- 02-12-2026: the product domain is `mikairo.co` (owner): `VARIABLES.md`
  domains, the site and app URLs, `robots.txt`, the API servers and the
  problem `type` base URI move from `kairo.co` to `mikairo.co`.
- 02-12-2026: LW-STD-IPI Phase 4: the internal API reference cites standard
  1.2.0 and contract 1.0.2, documents paging by `(updated_at, id)` with its
  index, ties, malformed parameters, the `updated_since` limitation and
  measured latency, the `internal_api_report` command and
  `INTERNAL_GATEWAY`; SR-29 denies the private network's gateway. The
  account mapping table is whole again.
- 02-12-2026: ADR 0015 amendment (LW-STD-IPI 1.1.0, ADR-013): the internal
  API is served only in production, over the private network
  `luminaw-os-mikairo` to Lúmina OS instead of Cloudflare Access; SR-27,
  SR-29, the API reference and the threat model follow.
- 27-11-2026: align the MVP roadmap with the merged frontend and built landing;
  clarify that Phase 2 projects and tasks connect to focus sessions.

### Added

- 01-12-2026: internal commercial integration with Lúmina OS, pilot of the
  Lúmina W Internal Product Integration Standard 1.0.0 (owner decision): ADR
  0015, MVP item 16, `api/internal-commercial.md`, entities
  `CommercialEvent`, `CommercialTombstone`, `ActivityDaily` and
  `InternalAccessLog`, tasks `snapshot_daily_activity` and
  `prune_commercial_data`, SR-27 to SR-30, a threat model section (review
  for a new integration) and the privacy policy update it requires.
- 10-11-2026: cancelling an account deletion by signing in during the grace
  period (owner decision): the login answers `409 account_pending_deletion`
  with `purge_after` and the Google callback returns
  `error=account_pending_deletion`; `GET`, `POST` and `DELETE /auth/restore`
  read, consume or drop the session-bound pending restore; error codes
  `account_pending_deletion` and `account_restore_unavailable`,
  `Problem.purge_after`, schema `AccountRestore`, rate limit scope
  `account_restore`, audit action `account_restore`. Documented in
  `privacy-requirements.md`, `mvp-scope.md` item 15, SR-13, SR-16, the threat
  model, the ERD, `frontend-architecture.md` and `design/decisions.md`
  (entries 12 to 14).
- 10-11-2026: the sensitive data consent is withdrawn or given again with a
  switch in Settings, privacy section (owner decision); the guide pages
  about privacy, settings and account deletion say so, and the guide explains
  how to cancel a deletion.

- 10-11-2026: product guide site for end users at the root of this
  repository (owner decision, ADR 0014): Astro static site in Spanish and
  English (`/es/`, `/en/`, language picker at `/`), 48 pages per language in
  11 groups covering only the MVP, components recreated from the design
  system of `docs/design/`, client-side search, sitemap and robots, Vercel
  headers and CSP, unit tests and Playwright specs with axe. `DOCS_DOMAIN`
  (`docs.kairo.co`) in `VARIABLES.md`; `ci.yml` gains the `ci` and `audit`
  jobs; `CLAUDE.md` and `AGENTS.md` allow the guide site as the only code.

- 10-11-2026: archived habits with `keep_logging` on are logged from the
  Archive view (owner decision; R8, `frontend-architecture.md`,
  `design/decisions.md`).
- 10-11-2026: owner decisions on the contract gaps found by the frontend and
  on SR-3 versus the design copy, applied to `api/openapi.yaml` and the
  documents that depend on it: at most `STREAK_FREEZE_MAX_AVAILABLE` (3)
  available freezes (`freeze_limit_reached`, R19); `User`
  `onboarding_completed_at`, `notify_focus_phase_end` and
  `notify_weekly_report` (`UserUpdate.onboarding_completed`); `CategoryColor`
  follows the 12 design swatches; `Habit` `checkin_labels`, `quick_adds` and
  `keep_logging` (`habit_logging_off`, R8: an archived habit never appears in
  Today and can pause its evaluation); weekly report `best_streak`,
  `days_due` and `days_met` (R11); `Today.week_days`;
  `CalendarSource.events_this_week`; `Enums.privacy_policy_version` and
  `PRIVACY_POLICY_VERSION` in `VARIABLES.md`; `design/decisions.md`, where
  the rules supersede the design handoff (coins and freeze copy, account
  deletion word, weekly alert time, password copy).
- 10-11-2026: branch protection of `dev` and default branch `dev` applied to
  the four repositories through `repo-sync.yml` of `lumina-w/agents`;
  `stg` and `main` follow after their first promotion
  (`deployment/owner-setup.md`, step 2).
- 10-11-2026: checkpoint and roadmap record the `kairo-front` MVP build
  (kairo-front PR 2), the contract gaps it found and the auth path mismatch.
- 10-11-2026: owner decisions: Cloudflare proxies `APP_DOMAIN` too, with the
  visitor's address restored only from Cloudflare's ranges (SR-7, threat
  model); branch protection of the Kairo repositories through `repo-sync.yml`
  of `lumina-w/agents`, plus the two own jobs of `kairo-back` on `dev`
  (`deployment/owner-setup.md`).
- 10-11-2026: `deployment/owner-setup.md`, the ordered checklist of the
  settings only the owner can make (GitHub secrets, branch protection from
  `@lumina-w/dev-standards`, `kairo-back` environments, Cloudflare, VPS,
  uptime monitor, `VPS_REGION`).
- 10-11-2026: subdomains confirmed by the owner (`APP_DOMAIN`,
  `STAGING_APP_DOMAIN`, `STAGING_SITE_DOMAIN` final); `VPS_REGION` stays open.
- 10-11-2026: roadmap: the deployment item records what is built in
  `kairo-back` and what it waits for.
- 10-11-2026: `DNS_PROVIDER` is Cloudflare (owner decision): staging is
  proxied with Origin Rules to 8080 and 8443, SSL/TLS Full (strict), firewall
  limited to Cloudflare's proxy ranges.

- 10-11-2026: ADR 0013, writers of pulled rows serialized by an advisory
  lock and pulls bounded by the committed watermark (owner decision).

### Changed

- 27-11-2026: document the frontend Atomic Design composition boundary.

- 10-11-2026: staging on the shared VPS publishes its own ports (8080, 8443)
  behind the DNS provider's proxy (owner decision); SR-23, the deployment
  plan, the sync protocol and the threat model updated to match.

- 10-11-2026: `deployment/vps-hostinger.md` uses the variable names of the
  `kairo-back` deployment (`CALENDAR_TOKEN_KEYS`, `CALENDAR_WINDOW_*`,
  `API_IMAGE_REPOSITORY`, proxy ports, `BACKUP_AGE_RECIPIENT`, `BACKUP_DIR`,
  `BACKUP_ALERT_EMAIL`) and points to its scripts and runbook.

- 10-11-2026: documentation aligned with the MVP backend merged into
  `kairo-back`: `SyncTombstone` and `ImportJob.preview` in
  `data-model/erd.md`, the opaque pull cursor and its expiry in
  `architecture/offline-sync.md`, the push limit named
  `SYNC_MAX_OPERATIONS` in `deployment/vps-hostinger.md` and
  `security/threat-model.md`, roadmap status, checkpoint 10-11-2026.

- 09-11-2026: R6 exception decided by the owner: rule edits on the habit's
  creation day apply at once.
- 09-11-2026: ERD fields found while building module 3 of `kairo-back`:
  `Habit.start_date`, `config_effective_from`, `consolidation_from`, the
  meaning of `HabitLog.updated_at`; R2 and R4 clarify the first period and
  the days before the start date.
- 09-11-2026: contract adjustments found while building `kairo-back`: error
  codes `method_not_allowed` (405) and `not_acceptable` (406), the allauth
  provider signup endpoint (Google consent), the resend path confirmed
  against allauth 65.21.1.
- 09-11-2026: API contract closed for the backend build and approved by the
  owner, with the coin values 5, 5 and 100:
  `docs/api/openapi.yaml` rewritten (94 operations, schemas, examples, stable
  error codes, permissions, pagination), `docs/api/endpoints.md`,
  `docs/api/README.md`, `docs/data-model/erd.md` and the business rules
  aligned with the backend brief; architecture, glossary, variables, MVP
  scope, security and privacy texts updated to match; ADR 0012 accepted.

### Added

- 09-11-2026: visual design handoff in `docs/design/`, imported unchanged
  from the design project "Kairo dirección visual primera entrega".
- 09-11-2026: branches `dev` and `stg`; shared flow callers of `lumina-w/agents`
  (byte-identical), `ci.yml` with gitleaks, Dependabot for GitHub Actions;
  shared git flow text recopied from `@lumina-w/dev-standards` 0.6.2.
- 09-11-2026: owner decisions recorded: final name and domain, support
  mailbox, gamification values, Nginx, shared VPS for staging and production,
  landing waitlist and WhatsApp contact, pnpm, standard legal texts.
- 09-11-2026: initial documentation set of Kairo:
  variables, product overview, MVP scope with acceptance criteria, glossary,
  business rules, architecture (C4, backend modules, frontend, offline sync,
  calendar integration, sessions, background jobs, i18n), data model, API
  conventions and OpenAPI 3.1 design document, endpoint reference, threat
  model, security requirements, privacy requirements, deployment plan,
  testing strategy, definition of done, roadmap, first checkpoint and ADRs
  0001 to 0011.
- 09-11-2026: repository base files (`README.md`, `CLAUDE.md`, `AGENTS.md`,
  `CONTRIBUTING.md`, `SECURITY.md`, `LICENSE`, `.editorconfig`,
  `.gitignore`, `.commitlintrc.json`, `.github/`, `.claude/`).
