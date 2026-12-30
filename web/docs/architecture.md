# Frontend architecture

Last updated: 24-12-2026

Repository view of the PWA architecture. The canonical document is
`web/docs/frontend-architecture.md` (routes, state
layers, offline layer, service worker, caching); when the two disagree,
the canonical document wins and this file is fixed.

## Contents

<!-- toc -->
- [Folder layout](#folder-layout)
- [Routes](#routes)
- [Startup](#startup)
- [State layers](#state-layers)
- [API client](#api-client)
- [Build variables](#build-variables)
- [Conventions](#conventions)
- [Security controls](#security-controls)
- [Not built here in the MVP](#not-built-here-in-the-mvp)
<!-- tocstop -->

## Folder layout

```
src/
  app/               # bootstrap, providers, router and guards, layout containers and nav items, error pages, theme, styles (app.css, tokens.css)
  shared/
    api/             # typed client (openapi-fetch), generated types, CSRF, RFC 9457 errors, query keys
    offline/         # Dexie database, outbox, sync engine and state, persisted query cache
    lib/             # dates and periods (account timezone), formats, decimals, recurrence, life areas, day status
    rules/           # client mirror of the business rules, named after the rule ids
    i18n/            # i18next setup; handoff strings in locales/, app-only strings in extra/
    hooks/           # cross-cutting hooks (online, reduced motion, media query)
  features/<module>/ # pages (the atomic "pages" level), module components, data hooks, schemas, tests
  mocks/             # MSW handlers per module, built from the contract examples
  test/              # test setup, i18n, axe and render helpers
e2e/                 # Playwright specs with axe checks; *.build.spec.ts run on a production build (playwright.build.config.ts)
```

Screens compose `@mikairo/ui` components only (web has no component kit of
its own) and own the data access.

## Routes

As in `web/docs/frontend-architecture.md`: `/today`,
`/calendar/:view?/:param?` (tabs Week and Month; `/week/:isoWeek?`
redirects to the Week tab), `/habits` (plus `/new`, `/:id` and `/:id/edit`;
`/archive` and `/categories/:id?` redirect to it), `/goals` (plus `/new`,
`/:id` and `/:id/edit`), `/sessions` (plus `/setup`, `/active` and
`/:id/summary`), `/stopwatch`, `/reports/:horizon?/:periodStart?`,
`/notifications`, `/shop`, `/settings/*`, `/welcome/:step?` and the auth
routes. Route strings are stable
English identifiers; screen titles are translated. Each route is a lazy chunk
that loads its translation namespaces together with its code.

`api` writes the allauth default paths in its emails and redirects
(`HEADLESS_FRONTEND_URLS`); `src/app/routing/account-links.tsx` maps them to
the design routes: `/account/verify-email/:key`, `/account/password/reset`,
`/account/password/reset/key/:key`, `/account/signup` and
`/account/provider/callback`. Google sign-in returns to `/auth/google`, which
signs in or completes a new account (`provider_signup`).

An account pending deletion (owner decision of 10-11-2026) never gets a
session at sign-in: the login answers `409 account_pending_deletion` with
`purge_after`, Google returns with `error=account_pending_deletion`.
`features/auth/pending-deletion-dialog.tsx` (a `ConfirmDialog`) offers
**Cancelar la eliminación** (`POST /auth/restore`, then the account is cached
like any sign-in) or **Salir** (`DELETE /auth/restore`); the hooks live in
`features/auth/use-restore.ts`. The pending restore is kept by the server in
its own session; the PWA never stores a token for it. Online only.

`RequireOnboarded` wraps every app route: a signed-in account whose
`onboarding_completed_at` is null is sent to `/welcome`, which opens the
first of the twelve steps of flow 03 not done yet
(`src/features/onboarding/steps.ts`); a later step opened by URL goes back
there. Leaving the last step (connect the calendar or "not now") sends
`PATCH /me {"onboarding_completed": true}` first, so the Google Calendar
redirect returns to the app; an `onboarding_incomplete` answer reloads the steps
and resumes at the missing one.

## Startup

`src/main.tsx` starts, in parallel and before the first render: the session
check (`/me`, prefetched into the query client), the local database chunk
(the persisted cache needs it) and the first route's chunk (the router is
created before i18n resolves). The `common` and `errors` strings of both
languages ship in the entry bundle; every other namespace loads with its
route. Budget: 200 KB gzip for the initial load (`pnpm size`, 176.3 KB on
23-12-2026); the error pages and the Toaster load on demand, since they pull
the library Button and Tooltip the first screen does not need. A local database this build cannot open (left by an
older build or a mocked dev server on the same origin) is deleted once and
the page reloads (`openLocalDatabase` in
`src/shared/offline/query-persister.ts`).

## State layers

1. Server cache for non-synced REST reads (profile, calendar list, import
   results), persisted to IndexedDB.
2. Dexie tables for synced entities, read with live queries (`docs/offline.md`).
3. UI state: component state plus a small store for the running session,
   online status and outbox count.

## API client

- One `fetch` wrapper in `src/shared/api/`: `credentials: 'include'`, JSON, the
  `X-CSRFToken` header on unsafe methods (token from `/api/v1/auth/csrf`,
  refreshed on a 403 CSRF failure), problem details parsed into a typed error
  with translated `title`, `detail`, field `errors` and the `request_id`
  (or the `X-Request-ID` header). A request the server does not answer in 30 s
  fails as a timeout.
- The person never sees an HTTP status or an error code.
  `src/shared/api/describe-error.ts` sorts every failure into a kind (item
  gone, session expired, no permission, too many attempts with the
  `Retry-After` wait in words, failure on our side, service unavailable, no
  connection, timeout, new version after a deploy, unexpected app error).
  Inline errors show the API's translated `detail` and field `message`, else
  the words of the kind. The router error boundary shows one full page per
  kind (`src/app/errors/problem-page.tsx`, the library `ErrorTemplate`), with
  the `request_id` as the support reference when the API answered.
- Types generated from or checked against
  `api/openapi.yaml`; no hand-written duplicate of a schema
  that the document defines.
- A 401 from `/me`, or one a screen throws to the router error boundary,
  forgets the session: every cached query, the persisted copy and the cached
  account (`forgetSession` in `src/features/account/use-me.ts`), then the
  sign in. Network errors never do.
- Server values the app must not hardcode come from `GET /meta/enums`
  (`src/shared/api/enums.ts`, cached for an hour and persisted): the privacy
  policy version that signup and provider signup send, the check-in label and
  quick add limits of the habit form, and the coin and freeze values.

## Build variables

Public configuration only; every `VITE_*` value ends up in the bundle and is
visible to anyone.

| Variable | Description |
|---|---|
| `VITE_APP_NAME` | Product name shown in the UI; the single place to rename the product |
| `VITE_API_BASE_URL` | API base path, `/api/v1` on the same origin |
| `VITE_DEFAULT_LANGUAGE` | `es` or `en`, fallback before the user's preference is known |
| `VITE_SUPPORT_EMAIL` | Support mailbox shown in Settings and errors (`SUPPORT_EMAIL`) |
| `VITE_PRIVACY_POLICY_URL` | Link to the privacy policy on the landing (the policy version is not a build variable: it comes from `/meta/enums`) |
| `VITE_MOCKS` | Development and tests only: `all` or a list of API modules served by MSW; empty in production builds, which then drop the mocks (the end-to-end build of `playwright.build.config.ts` sets it, and there the mocks answer from a wrapped `fetch` instead of a service worker) |

No OAuth client id is needed in the bundle: Google sign-in and the calendar
connection start with a server call that returns the authorization URL.

## Conventions

- TypeScript strict; no `any` without a comment explaining why.
- Components in `PascalCase`, hooks `useX`, files in kebab-case. Screens and containers compose UI components without native HTML elements or inline styling; lint enforces this boundary.
- Data access through the feature data hooks (`use-*.ts`) on top of
  `src/shared/api/` and `src/shared/offline/`, or live queries of the local
  tables; library components receive data as props and never call `fetch` or Dexie.
- Dates: never `new Date()` for "today"; use the timezone-aware helpers in
  `src/shared/lib/` with the account timezone (R1).
- Numbers: decimal quantities as strings or fixed-point helpers, two
  decimals, never accumulated floats.
- Styling with Tailwind utilities generated from the handoff tokens
  (`src/app/styles/app.css`); no color, size or spacing written by hand.
- Accessibility: keyboard reachable controls, labels, color never the only
  signal (heatmap and calendar include text or patterns).

## Security controls

Reviewed on 10-11-2026 against `api/docs/security/threat-model.md`:

- Session in an `httpOnly` cookie, never in JavaScript; `credentials:
  'include'` and the CSRF header on every unsafe method.
- `localStorage` holds only the theme and language choices (read before the
  first paint) and which onboarding screens without a server answer (steps 3
  and 10) the account has seen (`onboarding:<user id>`); habit data, tokens and the query cache live in IndexedDB,
  wiped on logout, on an account switch and when the session expires.
- No `dangerouslySetInnerHTML`, `innerHTML`, `eval` or `new Function`; no
  `console` output in application code; no third-party requests (fonts are
  self-hosted, no analytics).
- Strict CSP in the build (`script-src 'self'`, no inline script or style);
  the theme script is an external file.
- Only public `VITE_*` values in the bundle; pinned dependency versions;
  `pnpm audit --audit-level=high` in CI.
- The service worker never caches `/api/`; authenticated responses are only
  persisted in the per-account IndexedDB.

## Not built here in the MVP

Web Push handler, PDF, garden, AI chatbot, `.xlsx` import, Microsoft Calendar,
Google Fit, projects and tasks. Listed only in `ROADMAP.md`.
