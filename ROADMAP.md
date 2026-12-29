# Roadmap

Last updated: 29-12-2026

The only roadmap of the repository. It joins the six that existed until
29-12-2026 (repository, product, `web`, `ui`, `page` and the guide), and every
item was checked that day against the code of `feature/app-improvements` and,
where it could be read, against GitHub.

- It lists what is missing, not what is done: a closed item is deleted in the
  change that closes it, and its history stays in git and in the
  `CHANGELOG.md` of its component.
- Each item starts with where the work is (`api`, `web`, `ui`, `page`, `docs`,
  `deploy`, `ci`, `repo`) and says who it depends on when it is not only work.
  **Owner** marks what only the owner can do.
- Current state in a few sentences: `.claude/CHECKPOINT.md`.

> **No Phase 2 work starts until every MVP item is complete.**

## Contents

<!-- toc -->
- [1. Where the product stands](#1-where-the-product-stands)
- [2. On the branch, before the pull request](#2-on-the-branch-before-the-pull-request)
- [3. After the merge into dev](#3-after-the-merge-into-dev)
- [4. Release of the MVP](#4-release-of-the-mvp)
  - [4.1 Privacy and legal](#41-privacy-and-legal)
  - [4.2 Google](#42-google)
  - [4.3 Server](#43-server)
  - [4.4 Sites](#44-sites)
  - [4.5 Acceptance](#45-acceptance)
- [5. Repository and CI](#5-repository-and-ci)
- [6. Component library](#6-component-library)
- [7. Engineering standards](#7-engineering-standards)
- [8. Phase 2](#8-phase-2)
- [9. Phase 3 and later](#9-phase-3-and-later)
- [10. Backlog of ideas](#10-backlog-of-ideas)
- [How this file changes](#how-this-file-changes)
<!-- tocstop -->

## 1. Where the product stands

The numbers are those of [`api/docs/product/mvp-scope.md`](api/docs/product/mvp-scope.md).
"Built" means API, screens and automatic tests; no item is accepted yet, which
is [4.5](#45-acceptance).

| MVP item | State | Flows |
|---|---|---|
| 1. Accounts | Built. The birth date from Google is off ([4.2](#42-google)) | 01 to 05 |
| 2. Life areas, "Otro" and labels | Built | 06 |
| 3. Habits | Built | 06, 07 |
| 4. Offline logging | Built | 08, 20 |
| 5. Compliance rules | Built | 10 |
| 6. Archive proposal | Built | 07, 10 |
| 7. Milestones | Built | 18 |
| 8. Reports | Built | 17 |
| 9. Week header | Built | 04 |
| 10. Google Calendar | Built | 12 |
| 11. Focus sessions | Built | 15, 16 |
| 12. Views | Built | all |
| 13. CSV import | Left the MVP on 18-12-2026 | |
| 14. Coins and streak freeze | Built | 19 |
| 15. Privacy | Built. Publication and legal review missing ([4.1](#41-privacy-and-legal)) | 05 |
| 16. Internal commercial integration | API built. Production setup missing ([4.3](#43-server)) | |
| 17. Goals and plans | Built | 13, 14, 15 |
| 18. Stopwatch | Built | 09 |
| 19. Vision | Built | 21, 26, 27 |
| 20. Action plans: tasks, routines, savings | Built | 22, 23, 24 |
| 21. Quarterly review | Built | 25 |

Where each version is:

| Branch | Has | Date |
|---|---|---|
| `feature/app-improvements` | Everything in the table | 29-12-2026 |
| `dev` and `stg` (deployed to staging) | Items 1 to 18, without the work of the branch | 28-12-2026 |
| `main` (deployed to production) | The release of 25-12-2026, 1.0.0 of every component | 25-12-2026 |

## 2. On the branch, before the pull request

- [ ] `web`: steps instead of tabs in the first habit of the onboarding and in
  the subcategories of the tree. Everything done in steps shows "Step 2 of 5:
  Name" over a progress bar, and its button waits until the step is complete
  (owner, 29-12-2026). The dialogs, sign up and the rest of the onboarding are
  done.
- [ ] `web`: changing the series or the goal of a calendar habit. "Link to
  another series" of a broken link opens the edit dialog, which has no such
  field, so today the only ways out are making the habit free or archiving it
  (R14, R26). The API already takes both.
- [ ] `web`: no dialog scrolls (owner, 28-12-2026). The goal and habit dialogs
  are done; the settings, logs, filters, focus and vision ones are left.
  Accepted exceptions: the on-screen keyboard, enlarged text and long
  dropdowns. Each with its test at 360x640 and 1280x720, in `es` and `en`.
- [ ] `web`: see the filter sheet of Today on a phone, and a section with more
  items than its limit.
- [ ] `ci`: neither CI nor the Docker images have run on this branch; CI runs
  with the pull request.
- [ ] **Owner:** try the board of the vision and the dragging of tasks on a
  touch tablet and with a screen reader. They were only tested in Chrome, with
  a mouse and an emulated finger.
- [ ] **Owner:** approve the pull request into `dev`.

## 3. After the merge into dev

- [ ] `api`, `web`: past days of the calendar show the amount without its
  target, because `GET /calendar` does not give the target of that date. It is
  a contract change (owner, 29-12-2026).
- [ ] `api`: remove the demo account (`seed_demo`, `demo@example.com`) **only
  when the owner says so** (29-12-2026); no session removes it before. Then:
  `seed_demo.py` and `seed_demo_data.py` in
  `api/core/management/commands/`, `api/core/tests/test_seed_demo.py` and the
  step in [`api/docs/environment.md`](api/docs/environment.md).
- [ ] `web`: strings of the first design that nothing uses stay in
  `src/shared/i18n/locales`, a copy of `ui/docs/design/i18n`. Drop them there,
  then run `i18n:sync`; and delete `extra/*/archive.json` with its namespace.

## 4. Release of the MVP

### 4.1 Privacy and legal

- [ ] **Owner:** legal review of the privacy policy, the Habeas Data policy and
  the terms, in both languages.
- [ ] **Owner:** publish version 3 of the policy, approved on 29-12-2026: the
  release of `page` together with `PRIVACY_POLICY_VERSION=3` in
  `deploy/.env.stg` and `deploy/.env.prod`, so every account accepts it again.
  The policy promises an email before a change takes effect.
- [ ] `page`: the effective date of the legal pages, and the legal name and tax
  ID once Lúmina W is incorporated. Depends on: the owner.
- [ ] `VPS_REGION` in [`api/docs/VARIABLES.md`](api/docs/VARIABLES.md) is open;
  the policy needs it for international transfers. Depends on: the owner.

### 4.2 Google

- [ ] **Owner:** the consent screen is in `Testing`. Add every tester; before
  opening to the public, publish it and pass the verification of
  `calendar.readonly`.
- [ ] **Owner:** birth date from Google at sign up. The code is built and off.
  Enable the People API, add `user.birthday.read` to the client of each
  environment and confirm whether it needs verification; name it first in the
  Google section of the policy; then set
  `GOOGLE_OAUTH_BIRTHDAY_ENABLED=true`.
- [ ] **Owner:** try with a real account, in `stg` and in `prod`: the sign-up
  email, the Google sign up and sign in, the calendar connection, and deleting
  an account that uses Google. Then delete the copies in
  `~deploy/env-backups/`, which hold secrets.

### 4.3 Server

- [ ] **Owner:** schedule the backups and the daily status email. On 27-12-2026
  only the host-level backup of the production database ran. Run
  `deploy/scripts/backup-db.sh` once in each environment, then
  `deploy/scripts/install-cron.sh <env>`.
- [ ] **Owner:** rehearse a restore on staging and record its date (SR-25).
- [ ] **Owner:** external uptime monitor on `/api/v1/health`.
- [ ] **Owner:** technical profile in production: set
  `INTERNAL_CATALOG_API_ENABLED`, `CATALOG_PRODUCT_SLUG` and
  `CATALOG_DOCS_URL`, run `seed_catalog` and `import_technical_profile`, set
  `catalog_base_url` in Lúmina W OS, and join the production proxy to
  `luminaw-os-mikairo`. The commercial API also needs its Cloudflare Access
  rule.
- [ ] `deploy`: gunicorn logs `Control server error: Read-only file system`
  when the API starts, because the container is read-only. Requests are served.
  Move the control socket to `/tmp` or turn it off.
- [ ] `deploy`: rename the server folders
  `/opt/mikairo/<environment>/mikairo-back` together with
  `deploy/runner/mikairo-deploy`, or record that they keep the old name.

### 4.4 Sites

- [ ] **Owner:** `docs.mikairo.co` does not answer. Create its Vercel project
  with Root Directory `docs` and the DNS record in Cloudflare.
- [ ] `page`, `docs`: confirm that `sites.yml` publishes both sites from the
  next release (`VERCEL_DEPLOY_ENABLED` and its values in the GitHub
  Environment `production`). `mikairo.co` answers with the release of
  25-12-2026; the values cannot be read from here. Depends on: the owner.
- [ ] `ci`: rebuild the sites after a catalog write. `sites.yml` runs by hand
  for it, since `CATALOG_REBUILD_WEBHOOK_URLS` sends no GitHub credentials.
- [ ] `docs`: the figures of the guide are placeholders; no real screenshot is
  taken yet.
- [ ] `web`: install screenshots of the manifest (`web/docs/pwa.md`).

### 4.5 Acceptance

- [ ] Check items 1 to 21 against their acceptance criteria and
  [`definition-of-done.md`](api/docs/quality/definition-of-done.md), and run
  the manual checks of `testing-strategy.md` on staging.
- [ ] Mark the mitigations of the threat model as verified for the MVP.
- [ ] `ci`: Lighthouse for `web` and `page` (performance and installability).
- [ ] Production deployment of the complete MVP and its release.

## 5. Repository and CI

- [ ] `ci`: accepted exception for Pillow (owner, 28-12-2026), not
  implemented: ignore only CVE-2026-137940 until Pillow publishes a fix, since
  13.0.0 is the newest. The profile photo is not exposed. It needs an ignore
  input in `shared-security-audit-python.yml` of engineering-standards, then
  `security.yml` and the `audit` script of `api`. Security was green in CI on
  28-12-2026 and the local audit reports it since 29-12-2026, so the next run
  may turn red and hold the promotion to `stg`.
- [ ] `repo`: 12 pull requests are open: the release one (261) and 11 of
  Renovate, 7 of them major updates that wait for the owner (`mypy` 2 needs
  `django-stubs` 6; `@storybook-astro/framework` is abandoned).
- [ ] `ci`: require `audit / pnpm-audit` on `dev` (`rules/flow.json`).
- [ ] `ci`: `docs_repo: mikairo-docs` of `claude.yml` and `qa.yml` names an
  archived repository.
- [ ] `ci`: the development agent (`claude.yml`) failed in its last two runs
  (28-12-2026).
- [ ] `repo`: the description and the website of the GitHub repository still
  say "Backend" and `app.mikairo.co/api`. Depends on:
  `rules/repo-metadata.json` of engineering-standards.
- [ ] `repo`: the repository is public for a while (owner, 06-12-2026); decide
  when it goes back to private.
- [ ] `repo`: check that the dated checkpoints of 09 and 10-11-2026 reached
  the documentation of Lúmina OS.

## 6. Component library

`web` builds every screen with `@mikairo/ui` and keeps no component of its
own. The library has 40 atoms, 80 molecules, 39 organisms and 10 templates,
and every component page follows the documentation standard.

Consumers:

- [ ] `docs` (35 own components) and `page` (60) do not use the library. For
  each: inventory against the library, propose what is missing, the owner
  approves, it is built in `ui`, and the copy is deleted. `page` keeps its CSP
  (`style-src 'self'`) and its design.
- [ ] `ci`: a lint rule in the three consumers that refuses local visual
  components, hard-coded colours, spacing, radii and fonts.

Foundations:

- [ ] `ui`: record in an ADR that the package is private and consumed from the
  workspace (ADR 0018), not published as the standard asks. Depends on: the
  owner.
- [ ] `ui`: one set of tokens for the three consumers, in the DTCG format, and
  the audit against sections 2 to 6 of the React design system standard.
- [ ] `ui`: seven criteria of Colors, Elevation, Motion, Spacing, Typography
  and Brand say "Not yet verified by a test".
- [ ] **Owner:** decide the clear space and minimum size of the logo, the sizes
  no component uses (`iconStatus`, `dayStatus`, `dayStatusSm`,
  `iconDayStatus`), the reorganization of Foundations and Guides, and the
  amendments to the documentation standard.
- [ ] **Owner:** publish the Storybook at `ui.mikairo.co` (Vercel and DNS).

Components:

- [ ] Storybook accessibility: Popover and Tooltip lose their border in forced
  colors, the Icon page overflows at 800 px and Heatmap times out at 390 px.
  The first three are frozen atoms and need the owner's approval. Once green,
  the job goes back into `gate`.
- [ ] Playwright check of the atoms from Icon to VisuallyHidden (batches 5 to
  13); only the first four batches ran.
- [ ] Progress bars: check that each component that draws one writes its value
  as visible text, since the green and amber fills do not reach 3:1.
- [ ] The marker of ProgressBar has a hand-written shadow, and StatusControl
  and StreakFlame draw glyphs at sizes of their own.
- [ ] Tablet and desktop layouts on container queries: AppHeader, PageLoading
  and SteppedFormTemplate still switch on the window.
- [ ] Documentation: examples that reserve room for what they open, previews in
  two columns for four components, and screenshots of ChipGroup, HabitRow,
  CalendarGrid and PeriodResultRow.

## 7. Engineering standards

Gaps of the audit of 07-12-2026 against engineering-standards v1.14.1 that are
still true, normally closed through issue 93. They hold for the whole
repository.

- [ ] Agent text: `CLAUDE.md` imports neither `AGENTS.md` nor
  `.agents/agent-standard.md`; the `AGENTS.md` of `web` does not name the
  standard; neither file follows its template.
- [ ] Enforcement: no `guard_*` hooks in `.claude/settings.json`; no installer
  in `.devcontainer`; `CODEOWNERS` is not the template.
- [ ] Paths: no ESLint rule against relative imports in `web` and `page`, and
  no `shared-no-parent-paths.yml`.
- [ ] Pull requests: `dev-standards-ref: v0.6.0` in `commit-lint.yml` and
  `pr-title.yml`; `validate-pr-base.yml` does not listen to
  `auto_merge_enabled`.
- [ ] CI: the `web` jobs do not call `shared-ci-vite-react.yml`; the
  `deploy / scripts` job and the two agents install on the runner instead of
  using a dev image. Adopt or record the
  exception.
- [ ] Security: gitleaks runs only on pull requests; no DAST
  (`shared-dast-zap.yml`) on staging nor on the sites.
- [ ] API reference: the contract is written by hand, contract first. Record
  the exception.
- [ ] Documents: `README.md`, `SECURITY.md`, `CONTRIBUTING.md` and `LICENSE` do
  not follow the templates; no `docs/runbooks`; tables of contents missing; no
  `shared-docs-check.yml`.
- [ ] The `PUBLIC_*` variables of the guide are described only in
  `.env.example`.

## 8. Phase 2

Starts only when the MVP is accepted. Listed, not designed, not estimated.

- Reminders pushed from the server (Web Push).
- Weekly report as PDF, and by email.
- Garden: each habit is a plant, and coins buy plants.
- AI chatbot that analyzes the person's data.
- AI chat that proposes goals and habits from what the person describes, as
  drafts to add, edit or discard; it never saves on its own (owner idea,
  28-12-2026).
- Google Fit and Microsoft Calendar, as new providers of `integrations`.
- OKroot, read-only: water, meals and calories (ADR 0021).
- Detailed routines: sets, repetitions, weights and nutrition values (ADR
  0021).
- Carrying an objective of the vision to the next year (flow 25).
- Import of habits from a CSV or `.xlsx` file.

## 9. Phase 3 and later

- Paid plans and limits per plan: billing, payment provider, enforcement in the
  API.
- Public product data read at runtime by `web` and `page`, with languages,
  release availability and a fallback, and prices only when billing exists.
- Other integrations.

## 10. Backlog of ideas

Free-form list for the ideas of the owner; nothing here has a phase.

- (empty)

## How this file changes

- The change that closes an item deletes it here and updates the table of
  section 1 when a state moves.
- New pending work of any component is added here, never in another file.
- Phase 2 and later items only move or get a one-line note until their phase
  starts.
- "Last updated" changes with every edit, format `DD-MM-YYYY`.
