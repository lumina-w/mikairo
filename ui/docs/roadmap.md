# Roadmap

Pending work on this repository. Each item says what is missing and who it
depends on; a closed item is deleted (its history stays in git and the pull
requests).

## Contents

<!-- toc -->

- [Documentation site](#documentation-site)
- [Documentation standard files](#documentation-standard-files)
- [Standards adoption audit](#standards-adoption-audit)
- [DTCG token source](#dtcg-token-source)

<!-- tocstop -->

## Documentation site

`rules/repo-metadata.json` in engineering-standards names `ui.mikairo.co` as
this repository's website, and repo-sync lists it as missing in its drift
issue.

- Missing: a Vercel project serving the built Storybook, and the DNS record
  in Cloudflare.
- Depends on: the owner for the Vercel project and the DNS record.

## Documentation standard files

The documentation standard requires, for a library, files this repository
does not have yet (checked on `main` on 2026-12-09):

- `AGENTS.md` and `CLAUDE.md` (from `templates/agents/` in
  engineering-standards).
- `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md` and `LICENSE`.

## Standards adoption audit

The 2026-12-07 audit against engineering-standards v1.14.1 skipped this
repository. Run it and record each gap here.

## DTCG token source

The React Design System Standard asks for the token source in the DTCG
format, with primitives and aliases. `src/tokens/tokens.json` is a plain
nested JSON object read by `scripts/generate-tokens.mjs`.

- Missing: the DTCG source and a generator that reads it.
- Depends on: nothing; it is library work.
