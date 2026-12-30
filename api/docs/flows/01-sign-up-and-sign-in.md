# Flow 01. Sign up and sign in

Status: approved by the owner on 18-12-2026.

Email or Google sign up, email verification, email or Google sign in and
sign out. Rules: `api/docs/product/mvp-scope.md` §1,
`api/docs/security/security-requirements.md` (SR-3 to SR-8, SR-10, SR-13) and
`api/docs/privacy/privacy-requirements.md`. What happens after the first sign
in is flow 03 (onboarding). Password recovery is flow 02.

## Contents

<!-- toc -->
- [Journeys](#journeys)
  - [A. Sign up with email](#a-sign-up-with-email)
  - [B. Sign in with email](#b-sign-in-with-email)
  - [C. Google](#c-google)
  - [D. Sign out](#d-sign-out)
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

## Journeys

### A. Sign up with email

1. The user opens `/register` and fills, in this order: name, email,
   password, repeat password, privacy policy consent, sensitive data
   consent.
   They come in four steps (account, email, password, permissions), shown as
   "Step 2 of 4: Email" over a progress bar, never as tabs. The button says
   "Continue" until the last step and is enabled only when the step is
   complete; a back button returns to the previous step.
2. The API creates the account without revealing whether the email already
   existed and sends a verification email in the user's language.
3. The app shows `/verify-email`: "check your inbox", resend (60 s
   cooldown) and "use another email".
4. The link in the email opens the app, confirms the address and signs the
   user in. The app goes to the first incomplete onboarding step (flow 03).

### B. Sign in with email

1. `/login`: email and password.
2. Right credentials and a verified email: the user enters the app, at the
   first incomplete onboarding step or at `/today`.
3. Unverified email: the app shows a warning with "resend verification".
4. An account pending deletion: the app offers to cancel the deletion
   (flow 05); declining keeps it scheduled and stays signed out.

### C. Google

1. "Continue with Google" on `/login` or `/register` starts the OAuth flow.
2. Returning from Google:
   - **Existing account** with that verified email: signs in (the Google
     account is linked automatically).
   - **New account:** the app shows `/auth/google` with the name and the
     email that Google sent, as text, and the two consents. It asks for the
     name only when Google sends none. Confirming creates the account,
     already verified, and starts the onboarding.
   - **New account, under 18 by Google's birth date:** no account is created
     and nothing is kept; the app says it is for adults (R31).
   - **Pending deletion:** same offer as B.4.
   - **Error or cancel:** back to `/login` with a message.

### D. Sign out

From the account menu. The session ends on the server and the local
database of the device is cleared.

## API

All paths are under `/api/v1/`. Auth paths are django-allauth headless
(`browser` client) with allauth's envelope; `/auth/csrf` and
`/auth/restore` are Mikairo views with RFC 9457 errors.

### Operations

| Step | Method and path | Notes |
|---|---|---|
| Before any unsafe call | `GET /auth/csrf` | CSRF cookie and token, sent as `X-CSRFToken` |
| A.1 | `POST /auth/browser/v1/auth/signup` | Creates the account, records consent, sends verification |
| A.3 | `POST /auth/browser/v1/auth/email/verify/resend` | Resend for the pending flow |
| A.4 | `GET`, `POST /auth/browser/v1/auth/email/verify` | Inspect, then confirm the key; signs in |
| B | `POST /auth/browser/v1/auth/login` | Email and password |
| B, C | `GET /auth/browser/v1/auth/session` | Current session, used at app start |
| C.1 | `POST /auth/browser/v1/auth/provider/redirect` | Form post with `provider=google`, `process=login`, `callback_url` |
| C.2 | `GET /auth/accounts/google/login/callback/` | Google returns here |
| C.2 new | `GET /auth/browser/v1/auth/provider/signup` | `data.profile`: the name (empty when Google sent none) and the email |
| C.2 new | `POST /auth/browser/v1/auth/provider/signup` | Consents of a new Google account, and its name when Google sent none |
| B.4, C.2 | `GET`, `POST`, `DELETE /auth/restore` | Flow 05 |
| D | `DELETE /auth/browser/v1/auth/session` | Sign out |
| After sign in | `GET /me` | `onboarding_completed_at` decides onboarding or `/today` |

### Data

| Field | Operation | Required | Rule |
|---|---|---|---|
| `email` | signup, login | Yes | Valid email, stored lowercase, unique |
| `password` | signup, login | Yes | Signup: at least 12 characters, not the email, not breached or common (SR-3); hashed with Argon2id |
| `display_name` | signup, provider signup | Yes in the web form | 1 to 80 characters, trimmed; ignored in provider signup when Google sent a name |
| `accept_privacy_policy` | signup, provider signup | Yes | Must be `true` |
| `privacy_policy_version` | signup, provider signup | Yes | The current version from `GET /meta/enums`; another value is refused |
| `sensitive_data_consent` | signup, provider signup | Yes | Must be `true` (Law 1581, health data) |
| `key` | email verify | Yes | Single use, 24 hours (SR-6) |

The repeat password is checked by the web form only: allauth headless
signup takes a single `password`.

### Answers and errors

| Case | Answer |
|---|---|
| Signup with a new or an existing email | The same answer (no enumeration); an existing account gets an email instead of a duplicate |
| Weak password | allauth `400` on `password` with the validator code |
| Missing consent or stale policy version | allauth `400` on `accept_privacy_policy`, `privacy_policy_version` or `sensitive_data_consent` |
| Wrong email or password | allauth `400` `email_password_mismatch` |
| Unverified email | allauth `401` with the pending `verify_email` flow |
| Too many attempts | `429` with `Retry-After` |
| Account pending deletion | `409` `account_pending_deletion` with `purge_after` (RFC 9457); Google returns to the PWA with `error=account_pending_deletion` |
| Google birth date under 18 | allauth `400` with the code `age_below_minimum`; the pending signup is dropped |
| Expired or used verification key | allauth `400` on `key` |

### Security

- Rate limits: `login` 30/min per IP; `login_failed` 10/min per IP and
  5 per 5 min per account; `signup` 20/h per IP; `confirm_email` one resend
  per 3 min per address (SR-7).
- Session cookie `httpOnly`, `Secure`, `SameSite=Lax`, rotated on sign in,
  30 days idle and 180 days absolute (SR-4). CSRF on every unsafe call
  (SR-5).
- Google: authorization code with PKCE, single-use `state`, scopes
  `openid email profile`, plus `user.birthday.read` when
  `GOOGLE_OAUTH_BIRTHDAY_ENABLED` is on (SR-10). No Google token is stored
  (`SOCIALACCOUNT_STORE_TOKENS = False`).
- Google's birth date is read once, in the callback of a new account, from the
  People API. A refused scope, a date without a year or a failed call never
  blocks the sign up: the onboarding asks for the date (flow 03).
- Audit: `login`, `failed_login` and `logout` (SR-13). No password or token
  is ever logged (SR-12).

### Tests

- Signup: valid data creates an unverified account with both consents and
  the policy version; an existing email answers the same and creates
  nothing; each missing consent and a stale version are refused; weak,
  short and email-equal passwords are refused.
- Verification: a valid key verifies and signs in; an expired or reused key
  is refused; resend respects its rate limit.
- Login: right credentials; wrong password; unverified email; lockout after
  5 failures; pending deletion answers `409`.
- Google: a new account goes through provider signup with consents; an
  existing verified email links and signs in; a pending deletion is
  redirected with the error; the name and the birth date of Google, each way
  the date can be missing, and under 18
  (`api/accounts/tests/test_google_profile.py`).
- Sign out ends the session; a later `GET /me` answers `401`.

## Web

### Routes

| Route | Screen | Access |
|---|---|---|
| `/login` | Sign in | Signed out only |
| `/register` | Sign up | Signed out only |
| `/verify-email` | Check your inbox | Pending verification |
| `/account/verify-email/:key` | Confirms the key, then redirects | Public |
| `/auth/google` | Google returns here: completes a new account, or goes on | Public |
| `/account/signup`, `/account/provider/callback` | allauth's own landings; they go on to `/auth/google` | Public |

After sign in, the router sends an account with `onboarding_completed_at`
null to its first incomplete onboarding step (flow 03), otherwise to
`/today`.

### Fields, in order

**Sign up**

| Field | Required | Validation (shown on blur and on submit) |
|---|---|---|
| Name | Yes | 1 to 80 characters after trimming |
| Email | Yes | Valid email |
| Password | Yes | Live checklist: at least 12 characters, not the email. Show and hide toggle |
| Repeat password | Yes | Equal to the password |
| Privacy policy consent | Yes | Checked; links to the policy |
| Sensitive data consent | Yes | Checked; helper text explains health data |

Buttons: "Create account" (primary), "Continue with Google", and a link to
sign in.

**Sign in:** email and password (both required), "Forgot your password?"
(flow 02), "Sign in" (primary), "Continue with Google", a link to sign up
and the language switch.

**Complete Google account:** the name and the email of Google as text (a name
field only when Google sent none) and the two consents, then "Continue", disabled with its reason (the button and Enter
alike) until both consents are checked.

### States

- Submitting: the button shows progress and the form is disabled.
- Server field errors go to their field; others go to a banner at the top.
- Unverified email at sign in: a warning banner with "Resend verification".
- Too many attempts: a banner with the wait time from `Retry-After`.
- Offline: forms are disabled with a notice (these flows need the
  network).
- Pending deletion: a confirm dialog with the purge date, "Cancel deletion"
  and "Keep deletion" (flow 05).

### Accessibility and language

- Every field has a visible label, errors are linked with
  `aria-describedby` and announced; focus moves to the first invalid field
  on submit.
- Touch targets of at least 44 px; works with keyboard only.
- Spanish and English, switchable on these screens before signing in.

### Components from `@mikairo/ui`

Auth template (logo, card, footer), text field, password field with toggle,
password requirements checklist, checkbox field with a link, primary and
secondary buttons, Google button, "or" divider, banner (info, warning,
error), link, confirm dialog, language switch, page skeleton.

### Tests

- Unit: form schemas (each field rule, the repeat password, both
  consents).
- Component: server errors mapped to fields; the banners; the pending
  deletion dialog; the Google completion form.
- End to end (`web/e2e/auth.spec.ts`, with axe): sign up, verification
  through the link, sign in, wrong password, unverified email, sign out,
  and the Google completion with a mocked provider.

## Changes from today

Most of this flow is built. What changes:

- Web: add "Repeat password" to sign up (owner decision of 18-12-2026).
- Web: after sign in, go to the first incomplete onboarding step instead of
  always `/welcome/preferences` (flow 03).
- Web: rebuild the screens with `@mikairo/ui` components once they exist,
  replacing the local ones web had (done on 24-12-2026: web has no
  components of its own).
- API: no change.
