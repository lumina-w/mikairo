# AGENTS.md

Rules for any coding or writing agent that edits `mikairo-docs`. `CLAUDE.md`
holds the same rules for Claude Code with its specific sections; if the two
ever differ, `CLAUDE.md` wins and this file is fixed in the same change.

## Scope of this repository

Canonical documentation of Mikairo (Lúmina W), in two parts (ADR 0014):

- `docs/`: the internal documentation (Markdown). The code repositories
  (`mikairo-back`, `mikairo-front`, `mikairo-page`) link here for everything
  product-wide.
- The root: the product guide for end users, a static Astro site in Spanish
  and English served on Vercel at `DOCS_DOMAIN` (`src/`, `public/`, `e2e/` and
  the site configuration).

No application code of Mikairo, now or later: the guide site is the only code,
and it only renders documentation.

## Before any change

- Read `docs/VARIABLES.md`, `docs/product/mvp-scope.md`,
  `docs/product/business-rules.md`, `docs/roadmap.md` and the latest file in
  `docs/checkpoints/`.
- Read every document the one you change links to. Entity, rule and phase
  names must stay identical in all of them.
- For the guide site, also read the "Guide site" section of `CLAUDE.md`,
  `docs/design/` and the translation files of `mikairo-front`
  (`src/shared/i18n/locales` and `src/shared/i18n/extra`), the source of the
  exact app copy.

## Rules

1. MVP only. Non-MVP ideas go to `docs/roadmap.md` and nowhere else. Nothing
   from Phase 2 starts until every MVP item is complete.
2. Everything committed is in English. No em dashes, no emojis.
3. Security first: every feature names its data sensitivity and its access
   rule; security and privacy documents are checked against the threat model.
4. No application code of Mikairo; only the static guide site. No secrets and
   no real configuration values: the site may only carry the public product
   values of `docs/VARIABLES.md` as defaults of `PUBLIC_*` variables. The
   OpenAPI file is a design document.
5. Nothing copied from TerraCore. Its structure is the reference; its content
   is out of bounds.
6. Conventional Commits with a mandatory scope, in English, at most 72
   characters: `docs(docs): ...` for documentation, `chore(config): ...` for
   repository configuration. Branches `<type>/<short-kebab-case-description>`
   cut from `dev`, one branch and one PR per task, PR into `dev`. Full flow in
   `.claude/shared-git-flow.md`.
7. Dates are `DD-MM-YYYY`. A new checkpoint is a new file in
   `docs/checkpoints/`; past checkpoints and past ADRs are never edited.
8. An architecture or stack decision gets a new numbered ADR in `docs/adr/`.
9. Never push to `dev`, `stg` or `main`, never merge, never force push.
10. Guide site: only what the MVP does, for end users, with no API details or
    internal names; app copy quoted exactly from the PWA translations; both
    languages with the same pages and facts (Spanish of Colombia, "tú",
    sentence case); the product name only through `APP_NAME` (`<AppName />` in
    MDX, `{app}` in frontmatter); only the design tokens (`src/styles/`) and
    components of the design system; screenshots as `<Shot>` markers; pnpm
    only.

## When to ask instead of assuming

- The change touches the MVP boundary (adds, removes or reinterprets a scope
  item).
- A business rule in `docs/product/business-rules.md` has to change.
- A value in `docs/VARIABLES.md` would be filled in.
- Two documents contradict each other and the correct one is not obvious.

Ask once, with the specific doubt, in the format:

```
BLOCKED: <task>
REASON: <what is missing or ambiguous>
NEED: <the decision or data required>
```

## Done criteria

- English only (the guide content is es and en), consistent names, every
  internal link resolves, Mermaid renders, `docs/api/openapi.yaml` is valid
  YAML.
- A change to the guide site also passes `pnpm run format:check`, `lint`,
  `typecheck`, `test`, `build` and `test:e2e`.
- `CHANGELOG.md` has an entry under "Unreleased" when the change is visible to
  readers of the documentation.
- `.claude/CHECKPOINT.md` reflects the new state (overwrite, never append).
