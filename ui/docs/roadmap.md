# Roadmap

Pending work on the ui component. Each item says what is missing and who it
depends on; a closed item is deleted (its history stays in git and the pull
requests). Work that spans the monorepo, including the audit of this library
against the React Design System Standard, is in `api/docs/roadmap.md`.

## Contents

<!-- toc -->

- [Documentation site](#documentation-site)
- [Component CLAUDE.md](#component-claudemd)
- [DTCG token source](#dtcg-token-source)
- [Logo clear space and minimum size](#logo-clear-space-and-minimum-size)
- [Size tokens without a component](#size-tokens-without-a-component)

<!-- tocstop -->

## Documentation site

`rules/repo-metadata.json` in engineering-standards names `ui.mikairo.co` as
the website of `mikairo-ui`, the repository this component came from; the
published Storybook goes there.

- Missing: a Vercel project serving the built Storybook, and the DNS record
  in Cloudflare.
- Depends on: the owner for the Vercel project and the DNS record.

## Component CLAUDE.md

The root `CLAUDE.md` says `ui/` keeps its own `CLAUDE.md` with the rules of
the component, as `web/`, `page/` and `docs/` do; `ui/` has none (checked on
19-12-2026). The monorepo's `AGENTS.md`, `SECURITY.md`, `CONTRIBUTING.md` and
`LICENSE` live at the root, and `ui/CHANGELOG.md` exists.

- Missing: `ui/CLAUDE.md` (from `templates/agents/` in engineering-standards).
- Depends on: nothing; it is library work.

## DTCG token source

The React Design System Standard asks for the token source in the DTCG
format, with primitives and aliases. `src/tokens/tokens.json` is a plain
nested JSON object read by `scripts/generate-tokens.mjs`.

- Missing: the DTCG source and a generator that reads it.
- Depends on: nothing; it is library work.

## Logo clear space and minimum size

The Brand foundation states a proposed baseline: clear space equal to one
quarter of the symbol width, an isotype at least 24 CSS px wide and a full
lockup at least 144 CSS px wide.

- Missing: the owner's approval of that baseline, or other values.
- Depends on: the owner.

## Size tokens without a component

`src/tokens/tokens.json` defines sizes no component uses yet: `iconStatus`,
`switchHeight`, `switchThumb`, `dayStatus`, `dayStatusSm`, `iconDayStatus`
and `indicatorDot`. The Spacing foundation marks them as having no component.

- Missing: a decision to keep them for the components the handoff lists, or
  to delete them until a component needs them.
- Depends on: the owner.
