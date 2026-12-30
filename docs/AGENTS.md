# AGENTS.md

Rules for any coding or writing agent that edits `docs/`, the public product
guide component of the Mi Kairo monorepo. Repository-wide rules (agent
standard, git flow, commits, CI, CD, release, deploy) live in the root
`AGENTS.md` and `CLAUDE.md` and are not repeated here. `CLAUDE.md` in this
folder holds the same component rules for Claude Code with its specific
sections; if the two ever differ, `CLAUDE.md` wins and this file is fixed in
the same change.

## Contents

<!-- toc -->
- [Scope of this component](#scope-of-this-component)
- [Before any change](#before-any-change)
- [Rules](#rules)
- [When to ask instead of assuming](#when-to-ask-instead-of-assuming)
- [Done criteria](#done-criteria)
<!-- tocstop -->

## Scope of this component

The product guide for end users of Mi Kairo (Lúmina W): a static Astro site in
Spanish and English served on Vercel (`src/`, `public/`, `e2e/` and the site
configuration). Internal documentation lives next to the code it describes
(`api/docs/`, `web/docs/`, `page/docs/`, `ui/docs/`, `deploy/DEPLOYMENT.md`).

No application code of Mi Kairo: the guide site is the only code here, and it
only renders documentation.

## Before any change

- Read the root `AGENTS.md`, `api/docs/VARIABLES.md`,
  `api/docs/product/mvp-scope.md` and `api/docs/product/business-rules.md`.
- Read the "Guide site" section of `CLAUDE.md` and the translation files of
  `web` (`web/src/shared/i18n/locales` and `web/src/shared/i18n/extra`), the
  source of the exact app copy.

## Rules

1. MVP only: the guide documents only what the MVP does.
2. Everything committed is in English, except the guide content (es and en).
   No em dashes, no emojis.
3. No application code of Mi Kairo; only the static guide site. No secrets
   and no real configuration values: the site may only carry the public
   product values as defaults of `PUBLIC_*` variables (`.env.example`).
4. Nothing copied from TerraCore. Its structure is the reference; its content
   is out of bounds.
5. Guide site: for end users, with no API details or internal names; app copy
   quoted exactly from the PWA translations; both languages with the same
   pages and facts (Spanish of Colombia, "tú", sentence case); the product
   name only through `APP_NAME` (`<AppName />` in MDX, `{app}` in
   frontmatter); only the design tokens (`src/styles/`) and components of the
   design system; screenshots as `<Shot>` markers.
6. Commands run from the repository root as
   `pnpm --filter docs run <script>`; the list is in `CLAUDE.md`.

## When to ask instead of assuming

- The change touches the MVP boundary (adds, removes or reinterprets a scope
  item).
- The guide would describe behavior no business rule or app copy backs.
- A public product value (name, domain, contact) would change.

Ask once, with the specific doubt, in the format:

```
BLOCKED: <task>
REASON: <what is missing or ambiguous>
NEED: <the decision or data required>
```

## Done criteria

- The done criteria of the root `CLAUDE.md`.
- A change to the guide site passes `format:check`, `lint`, `typecheck`,
  `test`, `build` and `test:e2e` (each as `pnpm --filter docs run <script>`),
  with the same pages and facts in both languages.
