# Flow 05. Account privacy

Status: approved by the owner on 19-12-2026 (decisions 1 to 7 as
recommended); API built on 19-12-2026. The privacy screens are
built on `@mikairo/ui` by 24-12-2026 (`web/src/features/privacy/`).

How the user exercises their privacy rights in the app: export their data,
withdraw or give again the sensitive data consent, accept a new privacy
policy, and delete the account or cancel that deletion. Rules: item 15 of
`api/docs/product/mvp-scope.md`, `api/docs/privacy/privacy-requirements.md`,
SR-8 and SR-16 of `api/docs/security/security-requirements.md`, R14 (the
calendar after a restore) and the privacy section of
`api/docs/product/navigation.md`. Signing up with the consents is flow 01; the
restore step at sign-in is built (`/auth/restore`).

## Contents

<!-- toc -->
- [Journey](#journey)
- [What exists and what changes](#what-exists-and-what-changes)
- [Export](#export)
- [Sensitive data consent](#sensitive-data-consent)
- [Privacy policy renewal](#privacy-policy-renewal)
- [Account deletion and restore](#account-deletion-and-restore)
- [API](#api)
  - [Operations](#operations)
  - [Data](#data)
  - [Errors](#errors)
  - [Tests](#tests)
- [Web](#web)
- [How it is built (19-12-2026)](#how-it-is-built-19-12-2026)
- [Owner decisions (approved on 19-12-2026)](#owner-decisions-approved-on-19-12-2026)
<!-- tocstop -->

## Journey

1. **Open Settings › Privacy** (`/settings/privacy`): the policy version
   accepted and its link, "Export my data", the sensitive data switch and
   "Delete account" (decision 1).
2. **Export.** One tap queues the archive; the screen shows it pending, then
   ready with its size and expiry, and an in-app notice and an email say
   when it is ready (decision 3). The link works for 72 hours.
3. **Withdraw the sensitive data consent.** A confirmation explains the
   effect; afterwards the app keeps showing everything but takes no new
   habits, goals, logs, sessions or readings until the consent is given
   again (decision 4). Closing and archiving a goal, export and deletion stay
   available.
4. **A new privacy policy.** On the next app open a screen summarizes what
   changed with "Accept" and "Delete account"; the app opens after
   accepting (decision 5).
5. **Delete the account.** A sheet lists what is deleted, offers "Export
   first", asks to sign in again and to type the email; the account closes
   at once and is purged after 7 days (decision 6).
6. **Change their mind.** Signing in within the 7 days offers "Cancel the
   deletion" or "Exit"; cancelling restores everything but the Google
   Calendar connection.

## What exists and what changes

| Today | After this flow |
|---|---|
| The export holds the profile, answers, habits, reminders, logs, period results, stopwatch runs, sessions, presets, backlogs, plans, goals, metrics, readings, coins, freezes, milestones, notices, reports, subcategories and labels | Adds the rule versions, horizons and archived ranges of habits, the goal locks, the week start history, the calendar connection with its calendars, links and cached events (never tokens), and the consent history (decision 2) |
| Export ready: an email only | Also an `export_ready` notice (decision 3) |
| Withdrawing the sensitive consent changes nothing but a timestamp | New sensitive data is refused while it is withdrawn (decision 4) |
| A new `PRIVACY_POLICY_VERSION` is never asked again | `/me` says whether the accepted version is current; `POST /me/privacy-acceptance` stores the new one (decision 5) |
| Consents are a field each (`privacy_accepted_at`, `sensitive_data_consent_at`) | Every consent given or withdrawn is also a `ConsentEvent` (decision 7) |

## Export

- `POST /me/export` queues the job and answers the export; while one is
  pending, a new request answers that one (no second job).
- The archive is a ZIP with `data.json` and one CSV per section
  (formula-neutralized cells), kept `EXPORT_LINK_TTL_HOURS` (72) and
  deleted after.
- Sections after this flow: everything listed above. Tokens, password
  hashes, audit IP hashes and other users' data are never included.

## Sensitive data consent

- The switch is `PATCH /me` `sensitive_data_consent`, online only, with a
  confirmation before withdrawing.
- While withdrawn (decision 4): creating or editing habits, logging,
  starting or pushing sessions, stopwatch runs, plan rows, creating or
  editing goals and their metrics (owner, 30-12-2026) and readings
  answer `422 sensitive_consent_required` (sync push: `rejected` with that
  code, and the device keeps those changes queued instead of dropping
  them). Reading, the export, the calendar disconnect, the account deletion
  and giving the consent again keep working. Nothing is deleted.
- The app shows a banner on Today with "Give consent again" while it is
  withdrawn.

## Privacy policy renewal

- `GET /me` adds `privacy_policy_version` (the accepted one) and
  `privacy_policy_current` (true when it equals `PRIVACY_POLICY_VERSION`).
- When it is false, the PWA shows the renewal screen before anything else:
  the summary of changes (from the translations, per version), links to the
  policy and terms, "Accept" (`POST /me/privacy-acceptance` with the
  version) and "Delete account". The API itself does not block other calls.
- Accepting stores the version and time and writes a `ConsentEvent`.

## Account deletion and restore

Unchanged rules (owner decision of 10-11-2026): recent reauthentication
(password, or Google for Google-only accounts: a Google sign-in completed in the last `REAUTH_MAX_AGE_SECONDS`, since allauth's headless API has no provider reauthentication), the email typed,
`DELETE /me` ends every session, revokes the calendar tokens and schedules
the purge after `ACCOUNT_DELETION_GRACE_DAYS` (7), with an email. The sheet
lists what is deleted and offers "Export first" (decision 6). The restore
at sign-in keeps its screen and rules.

## API

Contract first: `api/openapi.yaml` and `api/docs/reference/endpoints.md`.

### Operations

| Operation | Change |
|---|---|
| `GET /me` | Adds `privacy_policy_version` and `privacy_policy_current` |
| `POST /me/privacy-acceptance` | New: `{version}`; must equal `PRIVACY_POLICY_VERSION` (`validation_error` otherwise); answers the user |
| `POST /me/export` | A pending export answers that one (200) instead of a new job (202) |
| `GET /me/exports/latest` | New (22-12-2026): the newest export as JSON for the export card after a reload |
| `GET /me/exports/{id}` | Unchanged: the archive download |
| Habit, log, session, stopwatch, plan and reading writes; `POST /sync/push` | `422 sensitive_consent_required` while the consent is withdrawn (decision 4) |
| `GET /notifications`, sync pull | New type `export_ready` (payload `export_id`, `expires_at`) |

### Data

- `ConsentEvent` (new, `accounts`): `user`, `kind` (`privacy_policy`,
  `sensitive_data`), `given` (boolean), `policy_version` (for the policy),
  `created_at`. Written on sign-up, on each change of the switch and on
  each acceptance; exported; deleted with the account.
- `NotificationType.EXPORT_READY`.

### Errors

| Code | When |
|---|---|
| `sensitive_consent_required` (422) | A sensitive write while the consent is withdrawn |
| `validation_error` on `version` | The version accepted is not the current one |

### Tests

- Export: every new section present, no token or hash anywhere in the
  archive, a pending export answered again, the notice on ready.
- Consent: each guarded write refused while withdrawn and accepted after
  giving it again; sync push rejected with the code; reads, export and
  deletion still allowed; a `ConsentEvent` per change.
- Policy: `privacy_policy_current` false after raising the version, true
  after accepting; a stale version refused.

## Web

- **Settings › Privacy:** policy row, export card with its states, the
  consent switch with its confirmation, delete row.
- **Renewal screen** before the app when the policy is not current.
- **Consent banner** on Today while withdrawn; guarded controls say why.
- **Delete sheet** with the list of what is deleted, "Export first",
  reauthentication and the typed email.
- The outbox keeps entries rejected with `sensitive_consent_required`.
- Components from `@mikairo/ui`, proposed after this flow is approved:
  export status card, consent switch row with confirmation, policy renewal
  screen, deletion summary list.

## How it is built (19-12-2026)

- `core.consent.ensure_sensitive_consent` raises
  `422 sensitive_consent_required`; the `requires_sensitive_consent`
  decorator guards the fifteen writes: create and update of habits and
  logs, the three stopwatch writes, create and update of focus sessions,
  the backlog stage, item and order writes (the "plan") and
  `POST /goal-metrics/{id}/readings`. Deletions stay allowed, so the user
  can still remove data while the consent is withdrawn. `POST /sync/push`
  rejects each non-delete operation with the same code.
- `accounts.services.consent` writes `ConsentEvent` rows (sign-up, each
  change of the switch, each acceptance) and serves
  `privacy_policy_current`. Migration `accounts/0007` backfills one
  `privacy_policy` event per existing account, plus a `sensitive_data` event
  where the consent is given, dated at the stored acceptance.
- `request_export` locks the user row, so two requests cannot both start a
  job. A pending export older than one hour is marked failed and replaced,
  so a lost worker run does not block the user.
- The `export_ready` notice carries `export_id` (the `*_id` convention, not
  `export`) and is deleted with its export when the link expires.
- New export sections: `consent_events`, `week_starts`,
  `habit_rule_versions`, `habit_horizons`, `habit_archived_ranges`,
  `habit_calendar_days`, `habit_lost_blocks`,
  `goal_locks`, `calendar_connections` (no tokens), `calendars` (no sync
  token or external id), `calendar_event_series`, `calendar_events`; the
  habit rows gain `calendar_series_id`.
- The web outbox keeps an entry rejected with `sensitive_consent_required`
  and stops the push until the next sync; the `export_ready` notice opens
  Settings › Privacy.

## Owner decisions (approved on 19-12-2026)

1. **Settings › Privacy contents:** accepted policy version with its links,
   export, sensitive data switch and account deletion, in that order.
2. **A complete export:** add the rule versions, horizons and archived
   ranges of habits, goal locks, the week start history, the calendar
   connection with its calendars, habit links and cached events (no
   tokens), and the consent history.
3. **Export lifecycle:** one pending export at a time (a new request answers
   it), an in-app `export_ready` notice besides the email, the link kept 72
   hours.
4. **Withdrawn sensitive consent pauses new sensitive data:** habit, log,
   session, stopwatch, plan and reading writes are refused with
   `sensitive_consent_required`; the device keeps its queued changes;
   reading, export, deletion and giving it again keep working; nothing is
   deleted.
5. **Policy renewal:** `/me` says whether the accepted version is current;
   the app shows a renewal screen with the summary, "Accept" and "Delete
   account" before anything else; the API does not block other calls.
6. **Deletion sheet** lists what is deleted and offers "Export first" before
   the reauthentication and the typed email; the rules of 10-11-2026 stay.
7. **Consent history:** every consent given, withdrawn or renewed is a
   `ConsentEvent` (kind, given, policy version, time), included in the
   export as proof of authorization (Law 1581 art. 8.b).
