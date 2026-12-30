# SEO

Last updated: 10-11-2026

## Contents

<!-- toc -->
- [Metadata](#metadata)
- [Structured data (JSON-LD)](#structured-data-json-ld)
- [Crawling](#crawling)
- [Keywords and positioning](#keywords-and-positioning)
- [Performance and quality targets](#performance-and-quality-targets)
- [Analytics](#analytics)
<!-- tocstop -->

## Metadata

- One `<title>` and meta description per page and locale, from the typed
  content modules.
- Canonical URL from `PUBLIC_SITE_URL` with the trailing slash convention.
- `hreflang` alternates for `es` and `en` plus `x-default` pointing at the
  Spanish page, in the head and in the sitemap.
- Open Graph and Twitter card tags with a large card per locale:
  `public/social-card-es.png` and `public/social-card-en.png` (1200 x 630, under
  300 KB, content inside the 1080 x 510 safe area), with `og:image:alt` from
  `site.shareCardAlt`. They are rendered from `src/pages/social-card/[locale].astro`
  (the landing's copy, tokens and demos; built only with `SOCIAL_CARDS=1`) by
  `pnpm --filter page run social-cards`; rerun it when the hero copy or those demos change.
- `lang` attribute per page; `theme-color`; favicons and `site.webmanifest`.

## Structured data (JSON-LD)

- `Organization` for `COMPANY_NAME` on every page.
- `SoftwareApplication` (category lifestyle, operating system "Web", no
  `offers` until pricing is decided) on the home page.
- `FAQPage` built from the same data as the visible FAQ.
- `BreadcrumbList` on legal pages.

## Crawling

- `@astrojs/sitemap` generates the sitemap with both locales and alternates.
- `robots.txt` allows everything and points at the sitemap; staging previews
  are not indexed (`X-Robots-Tag: noindex` on non-production deployments).
- `llms.txt` with a plain-text product summary that only states MVP features.

## Keywords and positioning

Defined by the owner once the name is final. Topics the content naturally
covers: habit tracker, quit habits, streaks, pomodoro with calendar, offline
habit app, in Spanish and English.

## Performance and quality targets

Lighthouse CI on every PR (shared workflow of `lumina-w/engineering-standards`), mobile
profile:

| Category | Target |
|---|---|
| Performance | at least 95 |
| Accessibility | 100 |
| Best practices | 100 |
| SEO | 100 |

Means: static HTML, self-hosted fonts with `font-display: swap` and preload of
the critical weights, images through Astro's image pipeline (WebP or AVIF,
explicit sizes), no client framework, minimal JavaScript.

## Analytics

- Google Analytics 4, as the owner's design defines; optional
  (`PUBLIC_ANALYTICS_ID` empty disables it and hides the cookie banner).
- Loaded only after consent from the cookie banner or the preferences panel;
  withdrawing consent stops it and deletes the `_ga` cookies. Its origins are
  in the CSP.
- Events and their parameters: `api/docs/architecture.md`, "Data and calls".
