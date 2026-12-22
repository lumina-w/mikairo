# Roadmap

Pending work on this repository. Each item says what is missing and who it depends on; a closed item is deleted (its history stays in git and the pull requests).

> **No Phase 2 work starts until every MVP item is complete.**

Phase 2, Phase 3+ and the backlog of product ideas live in the product roadmap, [`api/docs/product/roadmap.md`](../../api/docs/product/roadmap.md).

## Contents

<!-- toc -->
- [MVP (frontend deliverables)](#mvp-frontend-deliverables)
- [Phase 2 and later](#phase-2-and-later)
- [Future proposal: shared product catalog](#future-proposal-shared-product-catalog)
- [Engineering standards adoption (audit 2026-12-07)](#engineering-standards-adoption-audit-2026-12-07)
  - [1. Agent and git flow text](#1-agent-and-git-flow-text)
  - [2. Enforcement layers](#2-enforcement-layers)
  - [3. Path standard](#3-path-standard)
  - [4. Pull request flow into dev (wiring)](#4-pull-request-flow-into-dev-wiring)
  - [5. Promotion and release](#5-promotion-and-release)
  - [6. Delivery](#6-delivery)
  - [7. Container dependencies](#7-container-dependencies)
  - [8. AI agents](#8-ai-agents)
  - [10. Environment](#10-environment)
  - [Documentation standard](#documentation-standard)
  - [Security testing (App)](#security-testing-app)
  - [UI library](#ui-library)
<!-- tocstop -->

## MVP (frontend deliverables)

- [ ] Repository setup: `dev` and `stg`, branch protection, `@lumina-w/dev-standards`, CI callers (`shared-ci-vite-react.yml`, gitleaks, audit, Lighthouse, commitlint, PR title, base validation): own `ci.yml` calls `kairo-frontend-ci.yml` for lint, types, tests, build, budget, audit and e2e with a `ci / gate`; gitleaks remains a separate shared check; Lighthouse in CI and the GitHub settings are pending
- [ ] Habit screens of the rules redesign (ADR 0019, ADR 0020; flows 06, 07, 08 and 10 in `api/docs/flows/`): Today, the habit form and detail, the Archive and the life-area and label screens show the redesign notice (`src/features/redesign/`) until they are rebuilt with `@mikairo/ui`, together with the client rules mirror and its shared fixtures (the earlier `shared/lib/rules.ts` was removed with the old rules). Depends on: the owner's approval of flows 07, 08 and 10 and the library components
- [ ] Missed habit reminders summarized in the Today view (`docs/pwa.md`): reminders fire while the app is alive and an occurrence older than 10 minutes is dropped; the summary needs copy and a design state
- [ ] Installable and offline app (flow 20 in `api/docs/flows/`, approved on 19-12-2026): manifest text from the translations with shortcuts Today, Focus session and Stopwatch and no orientation lock; `navigator.storage.persist()` after the first sign-in with a notice in Settings › Sync when denied; read notices and seen milestones stored and sent on reconnect; outbox writes for outcome metric readings (`metric_reading`) with the goal screens; an end-to-end installability and offline cold start test. Waiting for `@mikairo/ui`: the install offer card on Today, the iOS install steps sheet, the header sync indicator and the pending changes list
- [ ] Profile and settings (flow 04 in `api/docs/flows/`, approved on 19-12-2026): week views that accept a transition week shorter than seven days, with the week screens. Done on 21-12-2026 with `@mikairo/ui` (`src/features/settings/`): Settings › Profile with each field in its own edit sheet that sends the `updated_at` it read, the onboarding answers and the starting point; the timezone mismatch notice with "Use this device's timezone"; the week start sheet that previews the transition week from `week_starts`; "Sign out" per session and on the other devices
- [ ] Account privacy (flow 05 in `api/docs/flows/`, approved on 19-12-2026): Settings › Privacy with the accepted policy, the export card with its states, the consent switch with its confirmation and the delete row; the policy renewal screen before the app when `privacy_policy_current` is false; the consent banner on Today while it is withdrawn; the delete sheet with what is deleted and "Export first". Done: the `export_ready` notice opens Settings › Privacy, and the outbox keeps changes rejected with `sensitive_consent_required`. The screens wait for their `@mikairo/ui` components
- [ ] Create a habit, revision of flow 06 (approved on 20-12-2026): the form keeps a draft in IndexedDB, offers to resume it and clears it on save, discard or sign-out; after saving it opens Today with the habit highlighted when due today, else the habit detail (step 12 in the onboarding); a calendar habit without a fitting goal creates it in a sheet inside the form; `habit_limit_reached`, `subcategory_limit_reached` and `label_limit_reached` show their limit. Done: `useCreateHabit` sends an `Idempotency-Key` that survives a network failure. The screens wait for their `@mikairo/ui` components

## Phase 2 and later

Not planned here. See the main roadmap.

## Future proposal: shared product catalog

- When this future work is approved, consume published product data at runtime without a redeploy. Handle stale or unavailable data and offline behavior, respect environment and language, and align any future paid-plan display with backend enforcement. No paid-plan UI is added to the MVP by this proposal. See `api/docs/product/roadmap.md`.

## Engineering standards adoption (audit 2026-12-07)

Read-only audit of this repository against engineering-standards v1.14.1, taken on 2026-12-08 (UTC). Each item is a gap to close, normally through the repository's `Adopt engineering-standards` issue. Branch protection details (reviews, admins, push allowlist) could not be read and are not listed.

### 1. Agent and git flow text

- [ ] `AGENTS.md` never mentions `.agents/agent-standard.md` (0 occurrences) - add the "Mandatory standard" section.
- [ ] `CLAUDE.md` imports only `@.claude/shared-git-flow.md` (line 108) - add `@AGENTS.md` and `@.agents/agent-standard.md`.

### 2. Enforcement layers

- [ ] Layer 1: `package.json` has no `@lumina-w/dev-standards` dependency and no `prepare` script; no dev container - add the package and run `setup.sh` from `prepare`.
- [ ] Layer 2: `.claude/settings.json` has no `guard_*` hooks - run `setup.sh --claude`.
- [ ] code owner review off (CODEOWNERS `* @wavival`, counted in section 4).

### 3. Path standard

- [ ] No `shared-no-parent-paths.yml` caller - add and require.
- [ ] `@/` mapped in `tsconfig.json:29` and `vite.config.ts:98`, but ESLint has no `no-restricted-imports` `^\.{1,2}/` and `src/` has 262 relative imports - add the rule and rewrite.

### 4. Pull request flow into dev (wiring)

- [ ] `dev-standards-ref: v0.6.0` in commitlint and PR title callers - move to the current tag.
- [ ] `validate-pr-base.yml` lacks `auto_merge_enabled`.
- [ ] CI is a local reusable copy `kairo-frontend-ci.yml` (host `pnpm install`, `actions/checkout@v4`, `setup-node@v4`, `docker/build-push-action@v6`) instead of `shared-ci-vite-react.yml` - call the shared workflow with `test-image-target: dev`.
- [ ] CODEOWNERS `* @wavival` - copy the template.

### 5. Promotion and release

- [ ] Promotion failing since 12-03 (47104929090 ... 47946500474, last success 12-02 46834317391); 47946500474 left the PR open with `ci / gate` pending; draft promotion PR #43 by wavival open since 12-05; stg/main still on `agents@v4` (9 refs) and still carry `.github/dependabot.yml` - repair promotion.
- [ ] No `release.yml` / `shared-release-flow.yml`; no tags or releases.

### 6. Delivery

- [ ] No `images` job (`shared-release-image-tags.yml`).
- [ ] Built images are never deployed: the `repository_dispatch` to mikairo-back is gated by `vars.KAIRO_BACK_DISPATCH_ENABLED` and mikairo-back `deploy-on-dispatch.yml` has no run at all; dispatch uses secret `KAIRO_BACK_DISPATCH_TOKEN` (type not verifiable) - enable and verify the front deploy path.

### 7. Container dependencies


### 8. AI agents

- [ ] Adoption issue #68 open (v1.7.0, 1.9.0, 1.12.0, 1.13.0, 1.14.0); its v1.7.0 PR #71 is blocked by failing `pr-title` and Claude Code Review; PR #44 conflicting (DIRTY) with auto-merge armed - resolve.

### 10. Environment

No open items.

### Documentation standard

- [ ] README lacks badges, Contents, Environments, Configuration, Deployment, Security, License sections of the template.
- [ ] Markdown files without a generated table of contents.
- [ ] AGENTS.md/CLAUDE.md not in template structure (commands in `CLAUDE.md ## Commands` line 64).
- [ ] SECURITY.md not the template (no advisory URL, Supported versions, response, safe harbor).
- [ ] CONTRIBUTING.md lacks "Branches and commits" (open PR #71).
- [ ] LICENSE custom text ("Lúmina W S.A.S."), not the PROPRIETARY template.
- [ ] No `shared-docs-check.yml` caller.

### Security testing (App)

- [ ] gitleaks only on PR (`if: github.event_name == 'pull_request'`).
- [ ] No DAST caller.

### UI library

- [ ] No `@lumina-w/*-ui` dependency and no `.npmrc` for `@lumina-w`; 182 files of own components in `src/shared/ui/{atoms,molecules,organisms,templates}` - build from the Mi Kairo library.
