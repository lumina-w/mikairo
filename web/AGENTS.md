# AGENTS.md

Rules for any coding agent that edits `mikairo-front`. `CLAUDE.md` holds the
same rules for Claude Code; if the two ever differ, `CLAUDE.md` wins and this
file is fixed in the same change.

## Scope

The offline-first React PWA of Mikairo. Status:
build phase; the design handoff (`mikairo-docs/docs/design/`) and the API
contract (`contract/openapi.yaml`) are the sources of truth. UI components
follow atomic design (`src/shared/ui/{atoms,molecules,organisms,templates}`).

## Before any change

Read `mikairo-docs/docs/VARIABLES.md`, `mikairo-docs/docs/product/mvp-scope.md`,
`mikairo-docs/docs/product/business-rules.md`,
`mikairo-docs/docs/architecture/frontend-architecture.md`,
`mikairo-docs/docs/architecture/offline-sync.md`,
`mikairo-docs/docs/api/openapi.yaml`, then this repository's `docs/` and latest
checkpoint.

## Task workflow

1. Read the full task; identify the view, components and local tables it
   touches.
2. Check the rule ids (R1 to R20) and the API operations involved.
3. Implement, test, commit, push the task branch, open a PR against `dev`.
4. Report the result or the blocker.

## Rules

1. MVP only; non-MVP ideas go to `mikairo-docs/docs/roadmap.md`.
2. English in everything committed; every user-facing string translated to
   `es` and `en`; no em dashes, no emojis.
3. Offline first: read from Dexie, write through the outbox with `client_id`
   and `updated_at`; say explicitly when something needs the network.
4. Timers from timestamps, never from interval counters.
5. No token in JavaScript storage; CSRF header on writes; only public
   `VITE_*` variables; IndexedDB wiped on logout and account switch.
6. Client rule computations in one pure module, tests named after rule ids.
7. Product name from `VITE_APP_NAME`, never hardcoded.
8. Conventional Commits with a mandatory scope, branch
   `<type>/<short-kebab-case-description>` from `dev`, one PR per task into
   `dev`. Full flow: `.claude/shared-git-flow.md`.
9. Never push to `dev`, `stg` or `main`, never merge, never force push.

## When to ask instead of assuming

- The change needs an endpoint or field not in `openapi.yaml`.
- The offline behavior of the feature is not documented.
- A visual design decision is needed and no design source exists.
- A new dependency is needed.

```
BLOCKED: <task>
REASON: <what is missing or ambiguous>
NEED: <the decision or data required>
```
