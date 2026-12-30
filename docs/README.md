# Mi Kairo Docs

The `docs/` component of the Mi Kairo monorepo: the public product guide of
**Mi Kairo**, a habit tracking PWA by Lúmina W. It is a static Astro site in
Spanish and English for end users, served on Vercel at the docs domain
(`PUBLIC_SITE_URL` in `.env.example`).

**Status: build phase.** The guide documents only what the MVP does.

Internal documentation lives next to the code it describes (`api/docs/`,
`web/docs/`, `page/docs/`, `ui/docs/`, `deploy/DEPLOYMENT.md`).

Run the guide site from the repository root with
`pnpm --filter docs run dev` and open `http://docs.mikairo.localhost:4402`.
How to work on it, its commands and its writing rules: `CLAUDE.md`, "Guide
site".

## Contents

<!-- toc -->
- [What Mi Kairo is](#what-mi-kairo-is)
- [Map of this component](#map-of-this-component)
- [Stack](#stack)
- [Configuration](#configuration)
- [Conventions](#conventions)
<!-- tocstop -->

## What Mi Kairo is

A progressive web app (mobile and desktop) to create, track and measure
positive habits (to build) and negative habits (to quit). Habits can optionally
be linked to blocks of a connected calendar (Google Calendar in the MVP, read
only). It includes a focus session module (pomodoro style), a stopwatch,
SMART goals, weekly, monthly and quarterly reports and basic gamification. It
is a commercial multi-user product that starts empty: the user enters every
habit, category and minimum by hand. There is no default data.

## Map of this component

| Path | Content |
|---|---|
| `src/content/guide/<lang>/` | Guide pages (MDX), the same pages in `es` and `en` |
| `src/utils/constants.ts` | Navigation, languages, public values and the product name (`APP_NAME`) |
| `src/i18n/ui.ts` | Site chrome strings, same keys in both languages |
| `src/components/` | Atomic design components (atoms, molecules, organisms, templates) |
| `src/styles/` | Design tokens and scale |
| `src/scripts/` | Vanilla TypeScript (navigation, search, bottom sheet, table of contents) |
| `e2e/` | Playwright specs (navigation, language, search, accessibility) |
| `vercel.json` | Security headers and CSP |

## Stack

Astro (static, MDX), pnpm workspace of the repository, Vitest, Playwright,
Vercel (Root Directory `docs`), built by `.github/workflows/sites.yml` and
uploaded prebuilt.

## Configuration

Public values, read at build time from the root `.env.local` locally and from
the GitHub Environment `production` in `sites.yml`. Defaults:
`src/utils/constants.ts`.

| Variable | Purpose |
|---|---|
| `PUBLIC_APP_NAME` | Product name shown in the guide |
| `PUBLIC_SITE_URL` | URL of the landing the guide links to |
| `PUBLIC_APP_URL` | URL of the PWA the guide links to |
| `PUBLIC_SUPPORT_EMAIL` | Support mailbox |
| `PUBLIC_CONTACT_WHATSAPP` | WhatsApp number of the contact links, digits only |
| `CATALOG_API_URL` | Public catalog API read during the build |

## Conventions

- Everything committed is written in English; the guide content ships in
  Spanish and English.
- Git flow, commits and pull requests follow the repository-wide rules: the
  root `CLAUDE.md`, `AGENTS.md` and `CONTRIBUTING.md`.
- Instructions for AI agents: [`CLAUDE.md`](CLAUDE.md) and
  [`AGENTS.md`](AGENTS.md).
- Security reports: `SECURITY.md` at the repository root.
- CI and releases: the `docs / verify` job of `.github/workflows/ci.yml` and
  `release.yml` (tags `docs-vX.Y.Z`, changelog in
  [`CHANGELOG.md`](CHANGELOG.md)).
