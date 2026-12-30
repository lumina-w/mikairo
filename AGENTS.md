# AGENTS.md

Rules for any coding agent that edits the Mikairo monorepo. `CLAUDE.md` holds the same
rules for Claude Code; if the two ever differ, `CLAUDE.md` wins and this file
is fixed in the same change.

## Contents

<!-- toc -->
- [Mandatory standard](#mandatory-standard)
- [Scope](#scope)
- [Before any change](#before-any-change)
- [Task workflow](#task-workflow)
- [Rules](#rules)
- [When to ask instead of assuming](#when-to-ask-instead-of-assuming)
<!-- tocstop -->

## Mandatory standard

Before any change, read `.agents/agent-standard.md` and follow it. It is the
Lúmina W agent standard, a byte-for-byte copy of `docs/agent-standard.md` in
`lumina-w/engineering-standards`: branches, commits, verification, collision
checks, pull requests, merging limits and documentation. Never edit the copy
here; change the canonical file and recopy it. This file adds only what is
specific to this repository and wins over the standard where they overlap.

## Scope

The whole product in one repository (ADR 0018): `api/` (Django REST API and
Celery jobs), `web/` (PWA), `ui/` (design system `@mikairo/ui`), `page/`
(landing), `docs/` (public guide) and `deploy/` (VPS stack and scripts).
Status: build phase (opened 09-11-2026), contract first: `api/openapi.yaml`
is the approved contract, `api/core/tests/test_contract.py` checks the served
schema against it and `web` generates its types from it. `web/`, `ui/`,
`page/` and `docs/` carry their own `AGENTS.md` for the rules of that
component.

## Before any change

Read `api/docs/VARIABLES.md`, `api/docs/product/mvp-scope.md`,
`api/docs/product/business-rules.md`,
`api/docs/architecture/backend-modules.md`, `api/docs/data-model/erd.md`,
`api/openapi.yaml`, `api/docs/security/security-requirements.md`, then
`api/docs/` and its latest checkpoint, and the `AGENTS.md` of the component
the task touches.

## Task workflow

1. Read the full task and identify the app and files it touches.
2. Check the rule ids (R1 to R38) and security requirements (SR-n) involved.
3. Update the design first (`api/openapi.yaml`, `api/docs/`) when an
   endpoint, entity or rule changes.
4. Implement, test, commit, push the task branch, open a PR against `dev`.
5. Report the result or the blocker.

## Rules

1. MVP only; non-MVP ideas go to `ROADMAP.md`, "Phase 2".
2. English in everything committed; user-facing strings translated to `es`
   and `en`; no em dashes, no emojis.
3. Every query scoped to the authenticated user; 404 across users; no `user`
   from the payload; serializers whitelist fields; tokens encrypted and never
   logged.
4. Business rules in each app's `services/`, read queries in `selectors/`;
   thin views and serializers; UUID primary keys; descriptive migration
   names; RFC 9457 errors through `core.errors.ApiError`.
5. Product name from `APP_NAME`, never hardcoded.
6. No secrets or real values; environment variables documented in
   `api/docs/environment.md` and `.env.example` (names and descriptions only).
7. Every new endpoint ships with an authentication test, a two-user
   isolation test (another user's object answers 404) and passes the
   contract test. Done criteria and commands: `CLAUDE.md`.
8. Conventional Commits with a mandatory scope, branch
   `<type>/<short-kebab-case-description>` from `dev`, one PR per task into
   `dev`. Full flow: `.claude/shared-git-flow.md`.
9. Never push to `dev`, `stg` or `main`, never merge, never force push.

## When to ask instead of assuming

- The change affects more than one component or another repository.
- A migrated model would change.
- A permission, isolation or token handling rule is ambiguous.
- A new dependency is needed.
- The expected behavior is not documented in `api/docs/`.

```
BLOCKED: <task>
REASON: <what is missing or ambiguous>
NEED: <the decision or data required>
```
