# AGENTS.md

Rules for any coding agent that edits `web/`, the React PWA component of the
Mi Kairo monorepo. Repository-wide rules (agent standard, git flow, commits,
CI, CD, release, deploy) live in the root `AGENTS.md` and `CLAUDE.md` and are
not repeated here. `CLAUDE.md` in this folder holds the same component rules
for Claude Code; if the two ever differ, `CLAUDE.md` wins and this file is
fixed in the same change.

## Scope

The offline-first React PWA of Mi Kairo. Status: build phase; the design
handoff (`ui/docs/design/`) and the API contract (`api/openapi.yaml`) are
the sources of truth. Screens use the components of `@mikairo/ui` (the
`ui` workspace package; auth, the onboarding, part of Settings and every
loading state use it already); `src/shared/ui/` keeps the local components
the screens not yet moved over still use, and gets nothing new.

## Before any change

Read the root `AGENTS.md`, `api/docs/VARIABLES.md`,
`api/docs/product/mvp-scope.md`, `api/docs/product/business-rules.md`,
`web/docs/frontend-architecture.md`,
`api/docs/architecture/offline-sync.md`, `api/openapi.yaml`, then the rest
of `web/docs/`.

## Task workflow

1. Read the full task; identify the view, components and local tables it
   touches.
2. Check the rule ids (R1 to R31) and the API operations involved.
3. Implement, test, commit, push the task branch, open a PR against `dev`.
4. Report the result or the blocker.

## Rules

1. MVP only; non-MVP ideas go to the roadmap (`web/docs/roadmap.md` for this
   component, `api/docs/roadmap.md` for the repository).
2. English in everything committed; every user-facing string translated to
   `es` and `en`; no em dashes, no emojis.
3. Offline first: read from Dexie, write through the outbox with `client_id`
   and `updated_at`; say explicitly when something needs the network.
4. Timers from timestamps, never from interval counters.
5. No token in JavaScript storage; CSRF header on writes; only public
   `VITE_*` variables; IndexedDB wiped on logout and account switch.
6. Client rule computations in one pure module, tests named after rule ids.
7. Product name from `VITE_APP_NAME`, never hardcoded.
8. Contract first: `api/openapi.yaml` is the only copy; after a contract
   change run `pnpm --filter web run api:types` and commit the generated
   files (`pnpm --filter web run api:check` fails when they are stale).
9. Commands run from the repository root as
   `pnpm --filter web run <script>`; the list is in `CLAUDE.md`.

## When to ask instead of assuming

- The change needs an endpoint or field not in `api/openapi.yaml`.
- The offline behavior of the feature is not documented.
- A visual design decision is needed and no design source exists.
- A new dependency is needed.

```
BLOCKED: <task>
REASON: <what is missing or ambiguous>
NEED: <the decision or data required>
```
