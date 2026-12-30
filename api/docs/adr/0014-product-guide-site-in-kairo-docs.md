# 0014. Product guide site at the root of mikairo-docs

- Status: Accepted (owner decision, 10-11-2026); amended 02-12-2026 (owner:
  the domain is `mikairo.co`)
- Date: 10-11-2026

## Contents

<!-- toc -->
- [Context](#context)
- [Decision](#decision)
- [Consequences](#consequences)
- [Alternatives considered](#alternatives-considered)
<!-- tocstop -->

## Context

End users of Mikairo need a guide to the product: what it is, how to create an
account, every module, screen and view, and how to use them. The internal
documentation in `docs/` is written for the team, in English, with entity
names, rules and endpoints; it is not a guide for users. TerraCore solved the
same need with `terracore-docs`, whose root is an Astro site served on Vercel
next to its internal docs, and whose structure and tooling are a reference for
the Lúmina W repositories. Until now this repository held documentation only
and its rules forbade any code.

## Decision

- **One repository, two parts.** `mikairo-docs` keeps its internal
  documentation in `docs/` unchanged and gains, at its root, a static Astro
  site with the product guide for end users (`src/`, `public/`, `e2e/` and the
  site configuration). No application code of Mikairo lives here; the guide site
  is the only code.
- **Hosting.** Vercel, static output, at `DOCS_DOMAIN` (`docs.mikairo.co`,
  `api/docs/VARIABLES.md`), with strict security headers and CSP in
  `vercel.json`, a sitemap, `robots.txt` and a client-side search index.
- **Languages.** Spanish and English with the same pages under `/es/` and
  `/en/`, the same stable English slugs (as the PWA routes do), and a static
  language picker at `/` that is also the `x-default` of the hreflang
  alternates. Spanish copy is Colombian, with "tú", in sentence case.
- **Content.** Only what the MVP does (`product/mvp-scope.md`), at product
  level, with app names, buttons and messages quoted from the PWA
  translations of `mikairo-front`. One plans page says the product is free today
  and plans will be announced, with no prices and no plan names. Screenshots
  are empty markers until the owner adds images.
- **Design.** The Mikairo design system of `ui/docs/design/`: the design tokens
  copied as they are, components recreated from the design inventory or
  composed from it, self-hosted fonts and Lucide icons. Nothing of TerraCore's
  content, copy, tokens or assets.
- **Product name.** One constant fed by `PUBLIC_APP_NAME` (default "Mikairo"),
  the `APP_NAME` rule of `api/docs/VARIABLES.md`; MDX prose uses a component and
  frontmatter a placeholder, so the content never writes the name.
- **Tooling and CI.** pnpm (pinned), Prettier, ESLint, `astro check`, Vitest
  and Playwright with axe. `ci.yml` adds the `ci` job
  (`shared-ci-astro.yml` of `lumina-w/agents`) and the blocking `audit` job
  (`shared-security-audit-node.yml` with pnpm) next to `gitleaks`.

## Consequences

- The "no code" rule of `CLAUDE.md` and `AGENTS.md` becomes "no application
  code of Mikairo; only the static guide site", with the site's commands, done
  criteria and authoring rules added there.
- A change in the product (rules, screens, copy) now also has a user-facing
  page to update, in both languages, in this repository.
- Pull requests of this repository run the site gates; a documentation-only
  change still passes them, since they only check the site.
- The owner sets up the Vercel project and the `DOCS_DOMAIN` record (DNS at
  Cloudflare, `deployment/owner-setup.md`).

## Alternatives considered

- A separate `kairo-guide` repository: a fifth repository with its own
  settings, secrets and branch protection for a static site, and the guide
  further from the rules it explains.
- Pages inside `mikairo-page` (the landing): mixes marketing and product help,
  and the landing waits for its own visual design.
- Help screens inside the PWA: grows the app bundle and needs a release for
  every text change; a public site is also readable before signing up.
