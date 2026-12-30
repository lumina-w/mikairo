# 0008. Spanish and English from day one

- Status: Accepted
- Date: 09-11-2026

## Contents

<!-- toc -->
- [Context](#context)
- [Decision](#decision)
- [Consequences](#consequences)
- [Alternatives considered](#alternatives-considered)
<!-- tocstop -->

## Context

Colombia is the first market, English widens the audience, and retrofitting
internationalization into an app and a backend is one of the most expensive
refactors there is.

## Decision

Every user-facing string in the backend goes through Django translations,
every string in the PWA through react-i18next, the landing has localized
routes, and no feature is done until both `es` and `en` exist. Dates,
numbers and units use `Intl` with the user's locale and timezone.

## Consequences

- Slightly slower feature work (two strings per message) in exchange for a
  product that is bilingual by construction.
- Message templates with placeholders replace string concatenation
  everywhere, which also improves copy quality.
- The legal texts exist in both languages; the Spanish version is binding for
  Colombian users.

## Alternatives considered

- Spanish only first, English later: the retrofit cost and the key-naming
  debt are the reason this ADR exists.
- Machine translation at runtime: unacceptable quality for product copy and
  legal text.
