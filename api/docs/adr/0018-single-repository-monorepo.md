# 0018. One repository for the product (monorepo)

- Status: Accepted (owner decision, 12-12-2026)
- Date: 12-12-2026
- Scope: the whole product. Supersedes ADR 0011 (four repositories) and the
  part of ADR 0012 and ADR 0014 that places the contract and the guide in
  `mikairo-docs`.

## Contents

<!-- toc -->
- [Context](#context)
- [Decision](#decision)
- [Consequences](#consequences)
<!-- tocstop -->

## Context

Mikairo lived in five repositories (`mikairo-back`, `mikairo-front`,
`mikairo-ui`, `mikairo-page`, `mikairo-docs`). The API contract was written
in `mikairo-docs` and copied by hand into the back (twice, one copy inside
the image) and into the front, each copy guarded by a checksum. A contract
change needed three pull requests in order, the front image reached the VPS
through a repository dispatch into the back, and every repository carried its
own copy of the flow workflows, Renovate and agent settings.

## Decision

1. `mikairo-back` becomes the monorepo (the owner renames it to `mikairo`).
   Folders: `api/` (Django), `web/` (PWA), `ui/` (design system,
   `@mikairo/ui`, private to the workspace), `page/` (landing), `docs/`
   (public guide) and `deploy/`. The other four repositories are imported
   with their last month of history and archived.
2. One pnpm workspace (Node 24, pnpm 11, Turborepo, lefthook) with one
   lockfile and one catalog of root scripts. The api keeps `uv.lock`, and its
   scripts run in its dev image.
3. The contract has one copy, `api/openapi.yaml`. The api serves and tests
   it, `web` generates its types from it. The checksummed copies are gone.
4. One `ci.yml` whose `gate` job is the only required check, one `cd.yml`
   that publishes `mikairo-api` and `mikairo-web` and deploys both, and
   `release.yml` with a version per component (`<component>-vX.Y.Z`).
5. Internal documents tied to code stay in the monorepo (`api/docs/`, the
   runbook in `deploy/`). ADRs from 0018 onward are written in
   `api/docs/adr/`.

## Consequences

- A contract change and its consumers land in one pull request.
- The image repositories change name; the VPS env files follow
  (`deploy/DEPLOYMENT.md`).
- The internal documents that came with `mikairo-docs` live next to the code
  they describe (`api/docs/`, `web/docs/`, `ui/docs/design/`, `deploy/docs/`);
  `docs/` is the public guide only.
