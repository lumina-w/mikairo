# Testing strategy

Last updated: 20-12-2026

What is tested, where, and what gates a merge. Business rules are referenced
by their identifiers (`api/docs/product/business-rules.md`), security requirements
by `SR-n` (`api/docs/security/security-requirements.md`).

## Contents

<!-- toc -->
- [Principles](#principles)
- [Backend (`api`)](#backend-api)
- [Frontend (`web`)](#frontend-web)
- [Landing (`page`)](#landing-page)
- [Manual checks before a release](#manual-checks-before-a-release)
- [CI wiring](#ci-wiring)
<!-- tocstop -->

## Principles

- Every business rule has at least one automated test named after it
  (`test_r3_positive_habit_met_at_minimum`), on the server and, where the
  client computes it offline, on the client too. Shared JSON fixtures
  consumed by both suites (`api/docs/quality/fixtures/`) are planned and not
  created yet.
  The habit rules redesign (ADR 0020) retired the old R3 and R4 cases; the
  new ones come with the client mirror of flows 08 and 10.
- Every endpoint has an authentication test (401 without a session) and an
  isolation test with two users (404 across users, SR-1).
- Every bug fix ships with the test that would have caught it.
- Tests run offline: no call to Google or Brevo; providers are faked behind
  the connector interface.

## Backend (`api`)

| Layer | Tool | Scope |
|---|---|---|
| Unit | pytest, pytest-django | Services (rules R1 to R38), selectors, period math across timezones and DST, week numbering (R12), focus time computation (R16), coin grants and freezes (R18, R19) |
| API | pytest + DRF test client | Every endpoint of `api/openapi.yaml`: status codes, problem details (RFC 9457), pagination, rate limit headers, CSRF enforcement, isolation (SR-1), field whitelists (SR-2) |
| Sync | pytest | Push and pull with replay, conflicts, clock skew, tombstones, batch limits (R13) |
| Integrations | pytest with a fake provider | OAuth state and PKCE, token encryption round trip and rotation, incremental sync, `410` resync, orphan flagging (R14), disconnect cleanup |
| Jobs | pytest with Celery eager mode | Period evaluation idempotency, timezone buckets, report generation, deletion job, purges |
| Contract | `core/tests/test_contract.py` (`api/core/contract.py`) | The drf-spectacular schema compared with `api/openapi.yaml`, strict in CI (`CONTRACT_REQUIRE_COMPLETE=1`) |
| i18n | `pnpm --filter api run i18n` (manual, no CI check) | No untranslated `es` or `en` strings |
| Static | ruff, black, mypy, `manage.py check`, `makemigrations --check` | CI gate |
| Security | pip-audit (blocking), bandit (blocking), gitleaks, CodeQL | CI gate through the `lumina-w/engineering-standards` shared workflows |

Coverage gate: 85 percent on `*/services/*` and `*/selectors/*`
(`pnpm --filter api run test:coverage`); the rest is not gated by a number.

## Frontend (`web`)

| Layer | Tool | Scope |
|---|---|---|
| Unit | Vitest | Rule mirror module (R3, R5, R10, R12), timer computation from timestamps (R16), outbox ordering and backoff, midnight attribution of session seconds |
| Component | Vitest + Testing Library | Forms validation (habit, preset), Today check-in, session controls state machine, report horizon filters, language switch |
| Integration | Vitest with fake IndexedDB | Dexie schema and migrations, outbox replay against a mocked `/sync/`, conflict display, account switch wipe |
| E2E | Playwright | Register (mocked email), create category and habit, offline check-in (network off), reconnect and sync, start and finish a session, report display, export request, language switch, install prompt presence |
| PWA | Playwright on a production build (`test:e2e:build`, `*.build.spec.ts`) | Offline cold start served by the service worker; installability is checked by `installable-offline.spec.ts`. Lighthouse CI is planned, not wired yet |
| Static | ESLint, Prettier check, `tsc -b` | CI gate |
| Security | pnpm audit (blocking at high), gitleaks | CI gate |

## Landing (`page`)

| Layer | Tool | Scope |
|---|---|---|
| Unit | Vitest | Typed content data, i18n helpers |
| E2E | Playwright | Both locales render, navigation, legal pages, waitlist form (success, repeated email, validation, honeypot), WhatsApp links with the prefilled message, no console errors |
| Quality | Lighthouse CI (planned, not wired yet) | Performance, accessibility, SEO, best practices thresholds |
| Static | ESLint, Prettier, `astro check` | CI gate |

## Manual checks before a release

- Timezone walk-through with two accounts in different timezones around
  midnight and a DST change.
- Week start change (R12) on an account with weekly habits.
- iOS installed PWA: session notifications, offline check-in, reopen catch-up.
- Google OAuth consent screen text and scopes.
- Export archive contents and deletion end to end on staging.
- Security checklist items of `definition-of-done.md`.

## CI wiring

The monorepo's `.github/workflows/ci.yml` holds its own jobs (ADR 0018):
`changes` picks the components a PR touches, and only those run (`api / lint,
types and tests`, `api / production image`, `web / verify`, `web / end-to-end
and accessibility`, `web / production image`, `ui / verify`, `page / verify`,
`docs / verify`, `workspace`, `deploy / scripts`, `gitleaks`), each
JavaScript job inside its component's `dev` image. `gate` is the only
required check. The audits run in `security.yml` (pip-audit and bandit) and
`security-node.yml` (`pnpm audit`), callers of the engineering-standards
shared workflows; `codeql.yml` analyzes Python and JavaScript.
