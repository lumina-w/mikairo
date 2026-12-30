# Content structure

Last updated: 10-11-2026

Sections of the landing in order, as the owner's design defines them. The
final copy lives in `src/content/es.ts` and `src/content/en.ts`. Every claim
must be true of the MVP (`api/docs/product/mvp-scope.md`); the only
future feature shown is labeled "coming soon". Each section exists in `es`
and `en`.

The landing has two conversion paths:

- **Waitlist form**: the waitlist section, reached by each waitlist CTA. It links to an external form until the lead API of OS is configured, then shows the landing form that submits to OS. The navbar links to the available app login.
- **WhatsApp contact**: a footer link to the Lúmina W WhatsApp
  (`CONTACT_WHATSAPP`) with a localized prefilled message.

No concrete prices appear. The design mentions an early access and a special
launch price for the waitlist, and the FAQ says plans are being defined.

## Contents

<!-- toc -->
- [Home page](#home-page)
- [Legal pages](#legal-pages)
- [Content rules](#content-rules)
<!-- tocstop -->

## Home page

| # | Section | Anchor (es / en) | Content | Primary action |
|---|---|---|---|---|
| 1 | Header | | Logo, anchors (lg and up) or menu, language and theme switches | Join the waitlist |
| 2 | Hero | | Plan versus done promise, phone and dashboard illustration with a short animation | Join the waitlist |
| 3 | Problem | | Three pains: no idea if the week was met, streaks that die, apps split apart | None |
| 4 | How it works | `como-funciona` / `how-it-works` | Habits with minimum and goal, optional calendar link, log and measure | None |
| 5 | Benefits | `beneficios` / `benefits` | Minimum counts, focus sessions, planned versus done, build and quit habits, offline, streaks and coins, weekly report | Join the waitlist |
| 6 | Differentiator | | Plan against reality, consistency heatmap | None |
| 7 | Who it's for | | Freelancers, students, people starting or quitting a habit | None |
| 8 | Founder | `por-que-kairo` / `why-kairo` | Founder story, quote, `whoami` card with the portfolio link; photo pending (striped placeholder) | View portfolio |
| 9 | What's next | `lo-que-viene` / `whats-next` | Projects and tasks linked to calendar blocks, labeled coming soon | I want early access |
| 10 | Waitlist | | Early access and launch price | Join the waitlist |
| 11 | FAQ | `preguntas` / `faq` | Price, calendar, devices, offline, data, languages | None |
| 12 | Closing | | Start with the minimum | Join the waitlist |
| 13 | Footer | | Product, company and contact columns, legal links, cookie preferences, language and theme | Join the waitlist |

Fixed at the bottom: the cookie banner on the first visit (only when
analytics is configured) and, under 768px, a waitlist bar that appears once
the hero CTA scrolls out of view.

## Legal pages

| Page | Goal | Source |
|---|---|---|
| Privacy policy | Data processing policy with the content Decree 1377 of 2013 requires, GDPR-ready, covering the app and the waitlist | Standard template adapted to `api/docs/privacy/privacy-requirements.md` |
| Habeas Data (personal data processing policy) | Controller, purposes, rights, inquiry and claim procedure (Law 1581, arts. 14 and 15), validity; the effective date is pending and renders as a placeholder | Owner's design, pending legal review |
| Terms of service | Conditions of use | Standard template |
| 404 | Recover lost visitors | None |

Legal texts are standard templates, not product-specific legal drafting
(decided on 09-11-2026). The Spanish version is binding for Colombian users.

## Content rules

- Every section's data lives in one typed module per locale
  (`src/content/es.ts`, `src/content/en.ts`); the FAQ JSON-LD reads the same
  data as the visible FAQ.
- No testimonials, metrics, logos or prices until they are real and decided.
- No em dash in any string; sentence case; plain words.
- Screenshots only of the real product, once it exists.
