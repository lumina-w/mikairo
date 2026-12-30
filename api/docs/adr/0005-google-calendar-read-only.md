# 0005. Google Calendar, read-only, behind a connector interface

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

Linking habits to planned blocks is a core differentiator. Most target users
plan in Google Calendar. Writing to a calendar raises the permission bar, the
security review bar (Google's restricted scopes) and the support cost.

## Decision

Google Calendar is the only provider in the MVP, with the
read-only scopes `calendar.calendarlist.readonly` and `calendar.events.readonly`
(the single `calendar.readonly` until 30-12-2026), OAuth 2.0 with PKCE, tokens encrypted at rest,
incremental sync with `syncToken` every 15 minutes plus a manual button, and
user-selected calendars. The core only knows a `CalendarProvider` interface
so Microsoft Calendar and Google Fit can be added in Phase 2 as new modules.

## Consequences

- Minimal scope keeps Google's verification lighter and the blast radius of a
  token leak limited to reading.
- A removed block never deletes a habit (R14); history is preserved.
- The provider interface costs a little abstraction now and avoids a core
  rewrite later.
- Users without Google Calendar can still use every feature except sessions,
  which require a linked block by product decision.

## Alternatives considered

- Read-write integration (create blocks from habits): deferred; it is not
  needed to compare planned versus real.
- CalDAV as a generic protocol: Google's CalDAV is limited and token handling
  is worse than the REST API.
- No calendar integration in the MVP: removes the differentiator and the
  sessions module's anchor.
