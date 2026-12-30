# Flow 02. Password recovery

Status: approved by the owner on 18-12-2026.

A signed-out user who forgot the password asks for a link and sets a new
one. Rules: `api/docs/product/mvp-scope.md` §1 and
`api/docs/security/security-requirements.md` (SR-3, SR-6, SR-7, SR-8, SR-13).
Changing the password while signed in is flow 04.

## Contents

<!-- toc -->
- [Journey](#journey)
- [API](#api)
  - [Operations](#operations)
  - [Data](#data)
  - [Answers and errors](#answers-and-errors)
  - [Security](#security)
  - [Tests](#tests)
- [Web](#web)
  - [Routes](#routes)
  - [Fields, in order](#fields-in-order)
  - [States](#states)
  - [Accessibility and language](#accessibility-and-language)
  - [Components from `@mikairo/ui`](#components-from-mikairoui)
  - [Tests](#tests-1)
- [Changes from today](#changes-from-today)
<!-- tocstop -->

## Journey

1. On `/login` the user taps "Forgot your password?" and lands on
   `/forgot-password`.
2. The user enters the email and sends it. The app always shows the same
   neutral message ("if an account exists, we sent a link"), whether or not
   the account exists.
3. The email, in the user's language, carries a link valid for 1 hour.
4. The link opens `/reset-password?key=...`. The app checks the key first:
   - **Valid:** the form asks for the new password twice.
   - **Expired or used:** an error with a link to ask for a new one.
5. Saving sets the new password, ends every existing session of the account
   and sends the user to `/login` with a success message.

A Google account without a password can use this flow to set one. After the
onboarding every account has a password (flow 03), so this case only
covers accounts created before it.

## API

### Operations

| Step | Method and path | Notes |
|---|---|---|
| 2 | `POST /api/v1/auth/browser/v1/auth/password/request` | `email`; the same answer for unknown emails |
| 4 | `GET /api/v1/auth/browser/v1/auth/password/reset` | Inspect the key (header `X-Password-Reset-Key`) |
| 5 | `POST /api/v1/auth/browser/v1/auth/password/reset` | `key` and `password` |

### Data

| Field | Required | Rule |
|---|---|---|
| `email` | Yes | Valid email |
| `key` | Yes | At least 128 bits, single use, stored hashed, expires in 1 hour (`PASSWORD_RESET_TIMEOUT`, SR-6) |
| `password` | Yes | At least 12 characters, not breached or common, Django validators (SR-3) |

The repeat password is checked by the web form only.

### Answers and errors

| Case | Answer |
|---|---|
| Any email, known or not | `200`; an email is sent only to an existing account (`ACCOUNT_EMAIL_UNKNOWN_ACCOUNTS = False`) |
| Invalid, expired or used key | allauth `400` on `key` |
| Weak password | allauth `400` on `password` with the validator code |
| Too many requests | `429` with `Retry-After` |

### Security

- Rate limits: `reset_password` 20/min per IP and 5/min per address;
  `reset_password_from_key` 20/min per IP (SR-7).
- No enumeration: the request answer does not depend on the account
  existing (SR-6).
- A successful reset changes the password hash, which ends every other
  session (SR-8), and is audited as `password_reset` (SR-13).
- The key never appears in logs (SR-12).

### Tests

- Request: a known and an unknown email get the same answer; only the known
  one sends an email, in the account's language.
- Reset: a valid key sets the password; the key cannot be used twice; an
  expired key is refused; a weak password is refused and the key stays
  usable.
- Sessions: a session opened before the reset is no longer valid after it.
- Audit: one `password_reset` entry, with no key or password in it.
- Rate limits answer `429` with `Retry-After`.

## Web

### Routes

| Route | Screen |
|---|---|
| `/forgot-password` | Ask for the link |
| `/reset-password?key=` | Set the new password |
| `/account/password/reset/key/:key` | Redirects to `/reset-password?key=` |

### Fields, in order

**Ask for the link:** email (required, valid email), "Send link" (primary),
and a link back to sign in.

**Set the new password:**

| Field | Required | Validation |
|---|---|---|
| New password | Yes | Live checklist: at least 12 characters. Show and hide toggle |
| Repeat password | Yes | Equal to the new password |

Button "Save password" (primary).

### States

- After sending: a neutral success banner; the form stays, so the user can
  correct a typo.
- Checking the key: a skeleton until the API answers.
- Expired or used key: an error banner with "Ask for a new link".
- Server password errors go to the password field.
- Success: back to `/login` with a success message.
- Too many attempts: a banner with the wait time.
- Offline: the form is disabled with a notice.

### Accessibility and language

Visible labels, errors linked and announced, focus on the first invalid
field, 44 px targets, keyboard only, Spanish and English.

### Components from `@mikairo/ui`

Auth template, text field, password field with toggle, password
requirements checklist, primary button, banner (success, error, info), link,
toast, page skeleton.

### Tests

- Unit: the reset schema (length, repeat equal).
- Component: the neutral banner; the expired key banner; server errors on
  the field.
- End to end (`web/e2e/auth.spec.ts`, with axe): ask for a link, open the
  emailed link, set a new password, sign in with it; an expired link.

## Changes from today

- Web: show the live password checklist on the new password, as in sign
  up.
- Web: rebuild the screens with `@mikairo/ui` components once they exist.
- API: no change.
