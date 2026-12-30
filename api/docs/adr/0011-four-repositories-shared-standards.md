# 0011. Four repositories mirroring the TerraCore layout and the Lúmina W shared standards

- Status: Accepted
- Date: 09-11-2026

## Contents

<!-- toc -->
- [Context](#context)
- [Decision](#decision)
- [Consequences](#consequences)
- [Alternatives considered](#alternatives-considered)
<!-- tocstop -->

## Context

Lúmina W already operates products as four repositories per product
(`<slug>-back`, `<slug>-front`, `<slug>-page`, `<slug>-docs`) with a shared
git flow (`@lumina-w/dev-standards`: `dev -> stg -> main`, Conventional
Commits with a mandatory scope, squash into `dev`, daily promotion), shared
CI workflows (`lumina-w/agents`) and per-repository agent instructions
(`CLAUDE.md`, `AGENTS.md`, `.claude/CHECKPOINT.md`).

## Decision

Mikairo uses the same four-repository layout and names (`mikairo-back`,
`mikairo-front`, `mikairo-page`, `mikairo-docs`), adopts `@lumina-w/dev-standards`
(the one-line `.commitlintrc.json` now; the package and hooks when a
`package.json` exists) and the `lumina-w/agents` callers (when `dev` and
`stg` exist), carries the canonical shared git flow text in
`.claude/shared-git-flow.md`, and keeps product-wide documentation only in
`mikairo-docs`. The landing uses the same stack as `terracore-page` (Astro
static, Tailwind v3, pnpm, Vitest, Playwright, Vercel). Structure is reused;
TerraCore content, data and infrastructure are not.

Two deliberate differences from the TerraCore repositories: everything in the
Mikairo repositories, including checkpoints and the `/checkpoint` command, is in
English; and dated project checkpoints live in `docs/checkpoints/DD-MM-YYYY.md`
in addition to the short living `.claude/CHECKPOINT.md`.

## Consequences

- Agents and people move between Lúmina W products without relearning the
  flow; automation (auto-merge, promotion, branch cleanup, dev agent) is
  reusable as is.
- The canonical shared text in `dev-standards` names eight repositories and
  must be updated there to include the Mikairo ones; until then the copy here is
  verbatim and the mismatch is an open item in the checkpoint.
- Four repositories mean four PRs for a cross-cutting change; the definition
  of done requires updating them in the same task.

## Alternatives considered

- Monorepo: simpler cross-cutting changes, but incompatible with the shared
  workflows and the per-stack CI callers the organization already has.
- Two repositories (app, landing): would mix Django and React tooling and
  break the `-back` / `-front` convention the automation assumes.
