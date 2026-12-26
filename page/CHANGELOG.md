# Changelog

All notable changes to this repository are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
the Lúmina W release standard (`docs/release-standard.md` in
`@lumina-w/dev-standards`). Dates are `DD-MM-YYYY`.

## 1.0.0 (2026-12-25)

### Added

- feat(deploy): build page and docs in CI and upload them prebuilt (#250)
- feat(api): close the api first beta with the ui and web screens (#226)
- feat(core): turn mikairo-back into the mikairo monorepo (#143)

### Other

- chore(deps): update nginxinc/nginx-unprivileged docker tag to v1.31 (#191)
- chore(config): align local environment with container and env standards (#180)
- chore(ci): add the pnpm audit check and name the components (#146)

## [Unreleased]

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
