# 0003. Offline-first PWA with Dexie and an outbox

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

Logging habits and running focus sessions happens when connectivity is worst
(gym, commute, flight mode at night). A client that needs the server to
record a check-in fails exactly when the user needs it.

## Decision

IndexedDB through Dexie.js as the client's primary store, every write going
to a local table and an outbox, replayed to `/api/v1/sync/` when online.
Client-generated UUIDs (`client_id`) make the push idempotent; conflicts
resolve by last-write-wins on `updated_at` with the losing version shown to
the user. Dashboards compute from local data and are replaced by server
aggregates after sync. Protocol in `/docs/architecture/offline-sync.md`.

## Consequences

- Every view opens and works offline; the network only improves freshness.
- The business rules are implemented twice (server authoritative, client
  mirror for immediate feedback) and tested against shared fixtures; the
  cost is accepted because the alternative is a blank screen offline.
- Last-write-wins is simple and predictable for single-user data; it would
  be wrong for collaborative data, which the MVP does not have.
- Sync bugs are the most expensive class; the protocol document and the
  edge-case tests are mandatory before the first release.

## Alternatives considered

- Online-only with optimistic UI: simpler, but fails the core use case.
- CRDT libraries (Yjs, Automerge): over-engineered for per-user, non-shared
  records; harder to inspect and audit.
- Firebase or a sync-as-a-service: vendor lock-in, data outside the VPS,
  harder to reconcile with Law 1581 obligations.
