# Privacy requirements

Last updated: 29-12-2026

Mikairo processes personal data of individuals in Colombia first, so the
baseline is **Law 1581 of 2012** (Habeas Data) with Decree 1377 of 2013, and
the design is **prepared for GDPR** so European users can be served later
without re-architecture. This document lists requirements, not legal advice.
The published texts are standard templates adapted to this inventory, not
product-specific legal drafting (decided on 09-11-2026).

## Contents

<!-- toc -->
- [Roles](#roles)
- [Data inventory](#data-inventory)
- [Rights and how the product serves them](#rights-and-how-the-product-serves-them)
- [Consent flow](#consent-flow)
- [Account deletion and its cancellation](#account-deletion-and-its-cancellation)
- [Security measures (summary)](#security-measures-summary)
- [International transfers](#international-transfers)
- [Policy documents (in the landing, both languages: `page/src/content/`)](#policy-documents-in-the-landing-both-languages-pagesrccontent)
- [Registration with the national database (RNBD)](#registration-with-the-national-database-rnbd)
<!-- tocstop -->

## Roles

- **Data controller** ("responsable del tratamiento"): `COMPANY_NAME`
  (Lúmina W).
- **Processors** ("encargados"): the VPS provider (Hostinger), Brevo
  (transactional email), Google (OAuth and calendar API, as an independent
  controller for its own services). Processing agreements or terms are
  reviewed and listed in the privacy policy.
- **Internal systems of the controller:** Lúmina OS, the back-office of
  Lúmina W, receives pseudonymous account facts and daily activity counts
  through the internal commercial API (ADR 0015). It is not a third party;
  its hosting provider (Railway) and the edge provider (Cloudflare) are
  processors and are listed in the policy.

## Data inventory

| Data | Source | Purpose | Legal basis (Law 1581) | Legal basis (GDPR) | Retention |
|---|---|---|---|---|---|
| Email, password hash, display name | Registration | Account and authentication | Consent at registration (explicit, informed) | Contract (art. 6.1.b) | Until deletion |
| Profile photo (optional), stored without metadata | User upload | Show the person their own account; never sent to Lúmina OS | Consent | Consent (art. 6.1.a) | Until removed or deletion |
| New email waiting for its confirmation | User input | Change the account email | Consent | Contract | Until confirmed or cancelled; otherwise purged daily once its 24 h link expires |
| Timezone, week start, language, theme, device alert preferences, onboarding completion | Settings | Correct dates and localization | Consent | Contract | Until deletion |
| Birth date | Onboarding, or Google with the user's authorization when the account is created with it (kept only from 18 years on) | Check the minimum age of 18 (R31); never sent to Lúmina OS | Consent | Contract (art. 6.1.b) | Until deletion |
| Onboarding answers (intent, focus areas, experience, obstacle, daily time, current tracking) | Onboarding | Personalize the starting point; never sent to Lúmina OS | Consent | Contract | Until deletion |
| Habits (titles, descriptions, values, relapses), categories | User input | Core service | Explicit consent; **sensitive data** when it reveals health (art. 5 and 6: explicit, informed authorization; required to create the account) | Contract; explicit consent for health data (art. 9.2.a) | Until deletion |
| Vision images (stored without metadata), objectives, their values (such as a weight), tasks, routines, savings amounts and reviews (ADR 0021, flows 21 to 27); never sent to Lúmina OS | User input | Core service | Explicit consent; **sensitive data** when it reveals health | Contract; explicit consent for health data (art. 9.2.a) | Until deletion |
| Focus sessions, timestamps | User action | Core service | Consent | Contract | Until deletion |
| Calendar connection (account email, encrypted tokens) and cached event titles and times | Google, with the user's authorization | Linking habits to blocks | Consent, plus Google's user data policy | Consent (art. 6.1.a) | Tokens until disconnect; cache until disconnect or deselection |
| Coins, streaks, milestones, reports | Derived | Core service | Consent | Contract | Until deletion |
| Audit events (hashed IP, user agent, action) | System | Security | Legitimate interest of the controller to secure the service, disclosed in the policy | Legitimate interest (art. 6.1.f) | 1 year |
| Export archives | User request | Portability | Consent | Legal obligation (art. 20) | 72 hours |
| Device id | PWA | Sync diagnostics and rate limiting | Consent | Legitimate interest | Until logout |
| Account lifecycle facts (random account id, registration time, deletion request and purge times, status) and daily activity counts with no user id | System | Commercial and operational analytics of the controller in Lúmina OS | Authorization given at registration, with this purpose named in the policy (update pending, see below) | Legitimate interest (art. 6.1.f) | In Mikairo: events 180 days, tombstone 24 months, daily counts 25 months; in Lúmina OS: per the Lúmina W integration standard |
| Waitlist entry (name, email, consent time, page, language, user agent; no IP) | Landing form | Notify about the opening of Mikairo | Explicit consent in the form | Consent (art. 6.1.a) | Until the user asks to leave or 12 months after launch, whichever comes first |

No analytics, advertising or profiling third parties in the app. The
controller's own commercial analytics (Lúmina OS) receive no personal,
habit or health data and involve no third party beyond the processors above. The landing
may use privacy-respecting analytics only with a consent banner
(`page/docs/seo.md`).

## Rights and how the product serves them

| Right | Law 1581 | GDPR | How |
|---|---|---|---|
| Access and know | art. 8.a | art. 15 | Every data item is visible in the app; the export covers everything |
| Rectification | art. 8.a | art. 16 | Everything is editable in the app |
| Portability | implicit through access | art. 20 | Export in JSON and CSV, machine-readable |
| Deletion / revoke authorization | art. 8.e, art. 9 | art. 17 | Self-service deletion (`DELETE /me`: recent reauthentication plus typing the account email), a 7-day grace period before the purge in which signing in offers to cancel it, an informational email; withdrawing the sensitive data consent is a switch in Settings; revoking calendar consent is one tap |
| Proof of authorization | art. 8.b | art. 7.1 | Consent events stored (timestamp, policy version, checkbox text) |
| Complaint | art. 8.d, SIC | supervisory authority | The policy names the channel (`SUPPORT_EMAIL`) and the Colombian Superintendencia de Industria y Comercio |

Requests through `SUPPORT_EMAIL` (`contact@luminaw.co` for now) are answered within the legal terms (Law
1581: 10 business days for queries, 15 for claims; GDPR: one month).

## Consent flow

1. Registration shows the privacy policy and terms (both languages) with a
   required checkbox; the policy version is stored with the consent. The
   version the server accepts is `PRIVACY_POLICY_VERSION`
   (`api/docs/VARIABLES.md`), served to the PWA by `GET /meta/enums`.
2. A separate, explicit checkbox authorizes processing of **sensitive data**
   (habits that may reveal health). The law makes this authorization optional
   for the user, but the account is not created without it: the signup and
   the first Google sign-in refuse it unchecked (owner decision, 17-12-2026),
   because the core service stores those habits. It can still be withdrawn
   later (item 5).
3. Connecting Google Calendar is its own consent, at Google and in the app,
   explaining what is read (titles and times of selected calendars) and that
   nothing is written.
4. Any change of policy requires renewed acceptance on next login, with the
   diff summarized. Raising `PRIVACY_POLICY_VERSION` makes
   `privacy_policy_current` false on `GET /me`; the app shows the renewal
   screen and `POST /me/privacy-acceptance` stores the new version. The API
   blocks nothing meanwhile (flow 05).
5. The sensitive data consent can be withdrawn and given again at any time in
   Settings, privacy section (`/settings/privacy`): a switch bound to
   `User.sensitive_data_consent` (`PATCH /me`). Withdrawing asks for
   confirmation first, clears `sensitive_data_consent_at` and deletes no data
   (the screen says so and points to the account deletion for that); giving
   it again stores a new consent time. It needs a connection. While it is
   withdrawn, new sensitive data (habits, logs, sessions, stopwatch runs,
   plans, metric readings, the vision and its action plans) is refused with `sensitive_consent_required`;
   reading, deleting, the export and the account deletion keep working.
6. Every consent given, withdrawn or renewed is recorded as a
   `ConsentEvent` and included in the export, as proof of the authorization
   (art. 8.b).

## Account deletion and its cancellation

Owner decision of 10-11-2026.

- `DELETE /me` deactivates the account at once (every session ends, the
  calendar tokens are revoked) and schedules the purge after
  `ACCOUNT_DELETION_GRACE_DAYS` (7). The informational email gives the date
  and says that signing in before it cancels the deletion.
- Signing in during the grace period, with email and password or with
  Google, opens no session: the PWA shows the purge date ("Tu cuenta se
  eliminará el" and the date; en "Your account will be deleted on") with
  **Cancelar la eliminación** and **Salir** (en **Cancel the deletion** and
  **Exit**).
- Cancelling restores the account as it was (active, `deleted_at` and
  `purge_after` cleared, every habit, log, coin and preference intact) and
  signs the user in. The one exception is Google Calendar: its tokens were
  revoked at deletion, so it has to be connected again, and calendar-linked
  habits show the broken link state until then (R14).
- **Salir** keeps the deletion scheduled and leaves the user signed out.
- After `purge_after` the account no longer exists: no restore is offered and
  the purge job deletes it.
- Security of the restore step: `api/docs/security/security-requirements.md`
  (SR-16) and `api/docs/security/threat-model.md`.

## Security measures (summary)

Detailed in `api/docs/security/security-requirements.md`: encryption in transit and
of backups, OAuth tokens encrypted at rest, per-user isolation, audit trail,
minimal calendar cache, log scrubbing, access restricted to the controller's
staff by need.

## International transfers

- Hosting: Hostinger VPS, data center location chosen at provisioning
  (document it in `deploy/docs/vps-hostinger.md` once decided; prefer a
  jurisdiction with an adequate level of protection or sign standard clauses).
- Brevo (EU-based) and Google (global): covered by their terms; listed in the
  policy as transfers.
- Railway (Lúmina OS hosting, region to confirm) and Cloudflare (global edge):
  listed in the policy as transfers before the internal commercial API is
  enabled in production.

## Policy documents (in the landing, both languages: `page/src/content/`)

- Privacy policy ("Política de tratamiento de datos personales"), with the
  content Decree 1377 art. 13 requires: controller identity, purposes, rights,
  channel, procedure, date and validity.
- Habeas Data authorization text (the registration checkbox).
- Version 3 (text approved by the owner on 29-12-2026, not published yet): the
  birth date, the vision with its images, the amounts and the body values as
  sensitive data. Publishing it takes `PRIVACY_POLICY_VERSION=3`, the notice by
  email the policy promises, and its legal review (`ROADMAP.md`,
  "Privacy and legal").
- Terms of service.
- Cookie notice (the app uses only strictly necessary cookies; the landing's
  analytics, if any, need consent).
- Update for the internal commercial integration (ADR 0015): add the purpose
  "commercial and operational analytics of the controller", the data of the
  inventory row above, and Railway and Cloudflare as processors. Decree 1377
  of 2013 requires communicating substantial changes of the policy before
  applying them, and step 4 of the consent flow asks for renewed acceptance.
  The namespace stays off in production until this is published (MVP item
  16). Legal review pending.

- Update for the profile photo (28-12-2026): the policy lists the optional
  photo in `page/src/content/`. Legal review pending.

## Registration with the national database (RNBD)

Whether `COMPANY_NAME` must register its databases with the SIC's Registro
Nacional de Bases de Datos depends on its assets threshold; this is an open
item for the owner, tracked in the checkpoint.
