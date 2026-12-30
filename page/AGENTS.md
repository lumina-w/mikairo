# AGENTS.md

Rules for any coding agent that edits `page/`, the Astro landing component of
the Mi Kairo monorepo. Repository-wide rules (agent standard, git flow,
commits, CI, CD, release, deploy) live in the root `AGENTS.md` and `CLAUDE.md`
and are not repeated here. `CLAUDE.md` in this folder holds the same component
rules for Claude Code; if the two ever differ, `CLAUDE.md` wins and this file
is fixed in the same change.

## Contents

<!-- toc -->
- [Scope](#scope)
- [Before any change](#before-any-change)
- [Rules](#rules)
- [When to ask instead of assuming](#when-to-ask-instead-of-assuming)
<!-- tocstop -->

## Scope

The static Astro landing of Mi Kairo. Status: build phase, built from the
owner's design.

## Before any change

Read the root `AGENTS.md`, `api/docs/VARIABLES.md`,
`api/docs/product/overview.md`, `api/docs/product/mvp-scope.md`,
`api/docs/privacy/privacy-requirements.md`, then `page/docs/`.

## Rules

1. Only MVP features are presented as available; nothing from Phase 2 or
   later.
2. English in everything committed; page copy in `es` and `en`; no em dashes
   anywhere, no emojis.
3. Same stack as `terracore-page` except Tailwind and astro-icon: Astro
   static, scoped CSS on design tokens, atomic design components, vanilla
   JavaScript, pnpm, Vitest, Playwright, Vercel.
4. Only `PUBLIC_*` variables in the client; the CSP in `vercel.json` changes
   with any new origin; no tracking without the consent the privacy policy
   requires.
5. Product name from `PUBLIC_APP_NAME`, never hardcoded.
6. Do not invent final copy or visual design; follow the owner's design and
   `page/docs/content-structure.md`, and ask for the rest. No concrete prices;
   the conversion paths are the waitlist form (external, or OS-backed
   once its variables are set) and the WhatsApp
   contact.
7. Commands run from the repository root as
   `pnpm --filter page run <script>`; the list is in `CLAUDE.md`.

## When to ask instead of assuming

- Copy, claims, pricing or legal text are needed.
- A new external service (analytics, forms, fonts CDN) would be added.
- The domain or the product name is needed.

```
BLOCKED: <task>
REASON: <what is missing or ambiguous>
NEED: <the decision or data required>
```
