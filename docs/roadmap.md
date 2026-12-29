# Guide site roadmap

Pending work of the `docs/` component, the public product guide. Repository
level work is in [`api/docs/roadmap.md`](../api/docs/roadmap.md) and the
product phases in
[`api/docs/product/roadmap.md`](../api/docs/product/roadmap.md).

## Publishing

- [ ] Website `https://docs.mikairo.co` does not respond (repo-sync 47955380805: "does not respond, left unchanged").
  The zone `mikairo.co` in Cloudflare has no `docs` record at all, while `astro.config.mjs` builds for `https://docs.mikairo.co`. Missing: add `docs.mikairo.co` to this repository's Vercel project and create the CNAME that Vercel gives in Cloudflare. Depends on: the owner (Vercel team `luminaw` and Cloudflare DNS).

## Content

- [x] Every page describes the app as it is built (29-12-2026, es and en):
  the habit form by steps, the tree, the coins table, the shield rules, the
  sessions tied to a block and the archive. The Shop is explained in
  `coins/coins`; `sessions/manual-time` was removed with the feature.
- [ ] The `Shot` figures are placeholders: no real screenshot is taken yet.

## Engineering standards

Open items of the audit of 2026-12-07 that the monorepo did not close.

- [ ] `.env.example` values (`CATALOG_API_URL`, `PUBLIC_APP_URL`,
  `PUBLIC_CONTACT_WHATSAPP`, `PUBLIC_SITE_URL`, `PUBLIC_SUPPORT_EMAIL`) are
  documented nowhere else.
- [ ] No DAST baseline for the published site.
- [ ] UI library: the site keeps its own components in `src/components`
  instead of building from `@mikairo/ui`.
