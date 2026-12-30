# Landing architecture

Last updated: 10-11-2026

The landing reuses the stack and structure of the TerraCore landing
(`terracore-page`), adapted to Mi Kairo and built from the owner's design.

## Contents

<!-- toc -->
- [Stack](#stack)
- [Layout](#layout)
- [Data and calls](#data-and-calls)
- [Environment variables](#environment-variables)
- [Security](#security)
- [Constraints](#constraints)
<!-- tocstop -->

## Stack

| Piece           | Choice                                                                                                                                          | Notes                                                                                                                                                                                                                                                      |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework       | Astro, `output: 'static'`, `trailingSlash: 'always'`                                                                                            | Pre-rendered at build time, no adapter, no `prerender = false` route                                                                                                                                                                                       |
| UI              | No UI framework                                                                                                                                 | Interactivity is vanilla JavaScript in Astro `<script>` blocks, driven by `data-*` attributes                                                                                                                                                              |
| Styling         | Scoped CSS in each component, no Tailwind                                                                                                       | Design tokens (light and dark) as CSS custom properties in `src/styles/tokens.css`; the CSS mirrors the design declarations one to one, which utility classes could not do readably. Sizes are fluid against the page container (`cqi` units on `.k-page`) |
| Icons           | Local Lucide geometry in `src/utils/icons.ts`, rendered by the `Icon` atom                                                                      | Same shapes and 1.75 stroke as the design, no icon dependency                                                                                                                                                                                              |
| SEO             | `@astrojs/sitemap`, JSON-LD, `public/robots.txt`, `public/llms.txt`                                                                             | `docs/seo.md`                                                                                                                                                                                                                                              |
| Fonts           | Self-hosted `woff2` in `public/fonts/` (Inter 400/500/600, Plus Jakarta Sans 600/700, JetBrains Mono 500; latin and latin-ext, from Fontsource) | No font CDN, fewer origins in the CSP                                                                                                                                                                                                                      |
| Language        | TypeScript strict                                                                                                                               | `astro check` as typecheck                                                                                                                                                                                                                                 |
| Package manager | pnpm, `packageManager` field; Node pinned in `.nvmrc` and `engines`                                                                             |                                                                                                                                                                                                                                                            |
| Tests           | Vitest for typed content and helpers; Playwright E2E against the built `dist/`                                                                  |                                                                                                                                                                                                                                                            |
| Quality         | ESLint, Prettier, Lighthouse CI                                                                                                                 |                                                                                                                                                                                                                                                            |
| Hosting         | Vercel, static only; security headers and CSP in `vercel.json`                                                                                  | `main` to production (`mikairo.co`), `stg` to a preview environment                                                                                                                                                                                          |

## Layout

```
src/
  components/
    atoms/        # Icon, BrandMark, ButtonLink, Chip, IconTile, Section, SectionTitle, Switch...
    molecules/    # Logo, LangSwitch, ThemeToggle, cards, product demos, FAQ item, legal TOC...
    organisms/    # SiteHeader, Hero, one per landing section, SiteFooter, CookieConsent, LegalArticle
    templates/    # LandingTemplate, LegalTemplate, NotFoundTemplate
  layouts/        # BaseLayout (head, metadata, alternates, JSON-LD, skip link, theme bootstrap)
  pages/          # index, privacidad, terminos, habeas-data, 404; en/ index, privacy, terms, data-protection
  content/        # typed copy per locale (es.ts, en.ts, types.ts): one source per section
  scripts/        # vanilla TS: theme, menu, FAQ, cookie consent, GA4, sticky bar, TOC, click events
  styles/         # tokens.css, fonts.css, global.css
  utils/          # constants (APP_NAME, WAITLIST_URL, waLink()...), routes, icons, heatmap
public/           # fonts, generated brands/, theme-init.js, robots.txt, llms.txt, site.webmanifest
e2e/              # Playwright specs
```

Import aliases (`@atoms`, `@molecules`, `@organisms`, `@templates`,
`@layouts`, `@content`, `@scripts`, `@styles`, `@utils`) enforce the atomic
design layers, as in the reference landing.

## Data and calls

- The landing never calls the Mi Kairo API and has no database of its own.
- **Waitlist.** The landing form sends directly to Lúmina OS with a server-verified Turnstile challenge. Preview and local builds disable submission. The header links to the PWA login at `PUBLIC_APP_URL`.
- **Analytics.** GA4 (`PUBLIC_ANALYTICS_ID`) loads only after the visitor
  accepts analytics cookies in the banner or the preferences panel; the
  choice is stored in `localStorage` (`kairo-consent`), never in a cookie.
  Events: `waitlist_click`, `founder_portfolio_click`, `contact_click`,
  `language_change`, `theme_change`, `cookies_*`, `faq_open`. Without an id
  there is no banner and no tracking.
- **WhatsApp.** Plain links to `https://wa.me/<CONTACT_WHATSAPP>?text=<message>`
  built from one constant (`WHATSAPP_NUMBER`, `waLink()`), in the footer, with
  the localized prefilled message of the design. No data leaves the page.

## Environment variables

Build time (bundled into the static site):

| Variable                                                                                                     | Description                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PUBLIC_APP_NAME`                                                                                            | Product name; the single place for it in the landing                                                                                                                               |
| `PUBLIC_APP_URL`                                                                                             | Mi Kairo PWA origin for the header login; uses `http://app.mikairo.localhost:5174` in `.env.local` during development and must be set to Mi Kairo's own host for production builds |
| `PUBLIC_SITE_URL`                                                                                            | Canonical site URL (`https://mikairo.co`), used by Astro `site` and the sitemap                                                                                                      |
| `PUBLIC_SUPPORT_EMAIL`                                                                                       | Support and privacy mailbox shown in the footer and legal pages (`contact@luminaw.co`)                                                                                             |
| `PUBLIC_LEAD_API_URL`, `PUBLIC_LEAD_SITE_ORIGIN`, `PUBLIC_TURNSTILE_SITE_KEY`, `PUBLIC_TURNSTILE_SCRIPT_URL` | Production lead endpoint, exact site origin and public anti-bot configuration                                                                                                      |
| `PUBLIC_ANALYTICS_ID`                                                                                        | Optional GA4 measurement id; empty disables analytics and the cookie banner                                                                                                        |
| `CONTACT_WHATSAPP`                                                                                           | Lúmina W WhatsApp, digits only with the country code; feeds `WHATSAPP_NUMBER` and `waLink()`                                                                                       |

Every variable has the production value as its fallback in
`src/utils/constants.ts`; `.env.example` lists them.

## Security

- Strict CSP: `default-src 'self'`, `script-src 'self'` plus Google Tag
  Manager, `style-src 'self'`, `connect-src` and `img-src` limited to the GA
  origins, `form-action 'self'`, `frame-ancestors 'none'`; HSTS, `nosniff`,
  `Referrer-Policy`, `Permissions-Policy`. No inline script or style: Astro
  emits external CSS and JS (`inlineStylesheets: 'never'`,
  `assetsInlineLimit: 0`) and the theme bootstrap is `public/theme-init.js`.
  A unit test fails if `unsafe-inline` appears.
- Every new external origin updates the CSP in the same PR.
- gitleaks and `pnpm audit` in CI through the shared workflows.

## Constraints

- No em dash in any rendered string.
- Only MVP features are presented as available.
- Markdown and the shared flow files (`.github/`, `.claude/`,
  `.commitlintrc.json`) are excluded from Prettier so they stay byte-identical
  across repos.
