# 0006. Brevo for transactional email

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

The MVP sends verification, password recovery, deletion confirmation and
export-ready emails, in Spanish and English. Deliverability matters more
than volume.

## Decision

Brevo (transactional API, with the SMTP relay as fallback) as the email
provider, templates rendered by Django in the user's language, SPF, DKIM and
DMARC configured on `PRODUCT_DOMAIN`.

## Consequences

- Lúmina W already uses Brevo, so the account, sender verification and
  monitoring are known; one provider across products.
- Rendering templates in Django keeps translations and copy in the
  repository, under version control and tests.
- A provider outage delays emails; the task retries with backoff and the UI
  offers "resend".

## Alternatives considered

- Amazon SES: cheaper at volume, more setup; no advantage at MVP scale.
- Resend, Postmark: good products, but a second vendor relationship for no
  functional gain.
- Self-hosted SMTP: deliverability risk not worth taking.
