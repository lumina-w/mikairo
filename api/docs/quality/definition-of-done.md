# Definition of done

Last updated: 29-12-2026

Applies to every change in the Mikairo monorepo (ADR 0018). An MVP item in
`api/docs/product/mvp-scope.md` is done when all of its acceptance criteria meet
this definition.

## Contents

<!-- toc -->
- [For every change](#for-every-change)
- [For application code (build phase)](#for-application-code-build-phase)
- [For a release (MVP)](#for-a-release-mvp)
<!-- tocstop -->

## For every change

- [ ] Scope: inside the MVP, or only `ROADMAP.md` changed.
- [ ] Branch and PR follow the shared git flow (`.claude/shared-git-flow.md`):
      branch from `dev`, Conventional Commit title with scope, body with What,
      Why, Test plan, Not verified.
- [ ] Everything committed is in English; no em dashes; dates `DD-MM-YYYY`.
- [ ] No secrets, real configuration values or personal data in the diff.
- [ ] Documentation updated in the same PR: the component's own docs and, if
      the change touches rules, entities, endpoints or architecture, the
      canonical document in `api/docs/` (and the summaries in the other
      components when they mention it).
- [ ] The component's `CHANGELOG.md` (for example `api/CHANGELOG.md`) entry under "Unreleased" when the change is visible to
      users or to readers of the repository.
- [ ] `.claude/CHECKPOINT.md` overwritten with the new state.

## For application code (build phase)

- [ ] The repository's lint, format, typecheck (where it exists) and test
      commands pass locally and in CI (`gate` green).
- [ ] New behavior has tests; a bug fix has the regression test; rule tests
      are named after the rule id.
- [ ] Every new endpoint has an authentication test and a two-user isolation
      test; every serializer whitelists writable fields.
- [ ] Every user-facing string exists in `es` and `en`.
- [ ] Offline path considered: the change works with no connection or states
      explicitly that it needs one (and why).
- [ ] Timezone considered: any date computation uses the user's timezone and
      has a test around midnight or a DST change when relevant.
- [ ] New environment variable: added to `.env.example` with a description
      and to `api/docs/environment.md` or
      `web/docs/architecture.md`; no value committed.
- [ ] New or changed model: migration with a descriptive name, backward
      compatible for one release.
- [ ] New or changed endpoint: `api/openapi.yaml` and
      `api/docs/reference/endpoints.md` updated first (design), implementation matches.
- [ ] Security: the relevant `SR-n` items were checked; new third-party
      dependency reviewed (maintenance, license, audit clean).
- [ ] Accessibility: keyboard reachable, labels present, color is not the
      only signal (the heatmap and calendar include text or patterns).

## For a release (MVP)

- [ ] Every item of `api/docs/product/mvp-scope.md` accepted in
      `ROADMAP.md`, "Acceptance".
- [ ] Manual checks of `testing-strategy.md` executed on staging and recorded
      in a checkpoint.
- [ ] Threat model mitigations marked MVP verified; backup restore rehearsed.
- [ ] Privacy policy, Habeas Data authorization and terms published in both
      languages, from standard templates.
- [ ] `api/docs/VARIABLES.md` has no open or proposed value that the release
      depends on (subdomains, VPS region).
