# AGENTS.md

Rules for any coding agent that edits `mikairo-page`. `CLAUDE.md` holds the
same rules for Claude Code; if the two ever differ, `CLAUDE.md` wins and this
file is fixed in the same change.

The organization-wide agent standard applies too: `.agents/agent-standard.md`,
a byte-for-byte copy from `lumina-w/engineering-standards` that is never
edited here. This file's rules win where they are more specific.

## Scope

The static Astro landing of Mikairo. Status: build phase, built from the
owner's design.

## Before any change

Read `mikairo-docs/docs/VARIABLES.md`, `mikairo-docs/docs/product/overview.md`,
`mikairo-docs/docs/product/mvp-scope.md`,
`mikairo-docs/docs/privacy/privacy-requirements.md`, then this repository's
`docs/` and latest checkpoint.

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
   `docs/content-structure.md`, and ask for the rest. No concrete prices; the
   conversion paths are the OS-backed waitlist form and the WhatsApp
   contact.
7. Conventional Commits with a mandatory scope, branch
   `<type>/<short-kebab-case-description>` from `dev`, one PR per task into
   `dev`. Full flow: `.claude/shared-git-flow.md`.
8. Never push to `dev`, `stg` or `main`, never merge, never force push.

## When to ask instead of assuming

- Copy, claims, pricing or legal text are needed.
- A new external service (analytics, forms, fonts CDN) would be added.
- The domain or the product name is needed.

```
BLOCKED: <task>
REASON: <what is missing or ambiguous>
NEED: <the decision or data required>
```
