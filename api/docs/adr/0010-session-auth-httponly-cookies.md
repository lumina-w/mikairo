# 0010. Session authentication with httpOnly cookies and CSRF (django-allauth)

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

The PWA and the API share an origin. Habit data is sensitive. A token stored
where JavaScript can read it is exposed to any XSS; a stateless JWT cannot be
revoked on "sign out everywhere" without extra infrastructure.

## Decision

django-allauth (headless API flow) for email + password and Google sign-in,
Django sessions in `httpOnly`, `Secure`, `SameSite=Lax` cookies, Django's
CSRF protection with a token endpoint and an `X-CSRFToken` header, session
listing and revocation, strict CSP. No JWT in the browser.

## Consequences

- Credentials are never readable by client code; revocation is immediate.
- The PWA must fetch a CSRF token and send it on writes; a small, well-known
  cost.
- Offline, the app relies on cached session state and clears it only on an
  explicit 401 from the server, so a flaky network never logs the user out.
- Mobile native clients, if they ever exist, would need a token flow; that is
  a Phase 3+ question.

## Alternatives considered

- JWT in `localStorage` (as some SPAs do): rejected for XSS exposure and
  revocation.
- JWT in an `httpOnly` cookie: possible, but adds refresh-rotation
  complexity without a benefit over Django sessions on a same-origin app.
- Third-party auth (Auth0, Clerk): data residency and cost concerns, and
  django-allauth covers email, Google and verification already.
