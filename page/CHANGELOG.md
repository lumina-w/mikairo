# Changelog

All notable changes to this repository are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
the Lúmina W release standard (`docs/release-standard.md` in
`@lumina-w/dev-standards`). Dates are `DD-MM-YYYY`.

## [Unreleased]

### Changed

- 30-12-2026: the phone of the home page says "Empezar enfoque", not "Iniciar
  sesión", which read as a login.

### Added

- 10-11-2026: landing built from the owner's design with Astro and atomic
  design: home, privacy, terms, Habeas Data and 404 in Spanish and English,
  light and dark themes, mobile menu, FAQ, cookie consent with GA4, sticky
  mobile CTA, external waitlist form, WhatsApp link, SEO (metadata,
  alternates, JSON-LD, sitemap, robots, llms.txt), CSP in `vercel.json`,
  Vitest and Playwright suites, `ci` and `audit` jobs, Dependabot for npm.

- 09-11-2026: branches `dev` and `stg`; shared flow callers of `lumina-w/agents`
  (byte-identical), `ci.yml` with gitleaks, Dependabot for GitHub Actions;
  shared git flow text recopied from `@lumina-w/dev-standards` 0.6.2.
- 09-11-2026: repository base files (`README.md`, `CLAUDE.md`, `AGENTS.md`,
  `CONTRIBUTING.md`, `SECURITY.md`, `LICENSE`, `.editorconfig`,
  `.gitignore`, `.commitlintrc.json`, `.github/`, `.claude/`) and landing
  documentation (`docs/architecture.md`, `docs/content-structure.md`,
  `docs/seo.md`, `docs/i18n.md`, `docs/ROADMAP.md`, first checkpoint, ADR
  index). No application code.
