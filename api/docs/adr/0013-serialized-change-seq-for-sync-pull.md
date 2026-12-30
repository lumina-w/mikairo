# 0013. Serialized `change_seq` allocation for the sync pull

- Status: Accepted (owner decision, 10-11-2026)
- Date: 10-11-2026

## Contents

<!-- toc -->
- [Context](#context)
- [Decision](#decision)
- [Consequences](#consequences)
- [Alternatives considered](#alternatives-considered)
<!-- tocstop -->

## Context

`GET /sync/pull` returns the rows whose `change_seq` is greater than the
client's cursor (`/docs/architecture/offline-sync.md`). `change_seq` comes from
one PostgreSQL sequence, and sequence values are handed out when a row is
written, not when its transaction commits. Two concurrent transactions can
therefore commit out of order: a slow transaction takes 10, a fast one takes
11 and commits first, a pull sees 11 and moves the cursor past 10, and when
the slow transaction commits its row is never pulled by that device. The
loss is silent and only fixed by a full resync.

## Decision

- **Writers are serialized from their first `change_seq` to their commit.**
  Every transaction that assigns a `change_seq` (a `save()` of a pulled
  model, a bulk update with `NextChangeSeq()`, a `SyncTombstone`) first takes
  one transaction-level PostgreSQL advisory lock (`pg_advisory_xact_lock` on
  a fixed key). The lock is released at commit or rollback, so sequence
  values are committed in the order they were handed out.
- **Readers use a watermark.** A pull takes the same lock for an instant and
  reads the sequence's last value: every row with a `change_seq` up to that
  watermark is committed. It then returns only rows up to the watermark, and
  the next cursor never passes it. The push response cursor is the same
  watermark.
- **Lock order.** A transaction that locks rows (`select_for_update`) and then
  writes pulled rows takes the advisory lock before the row locks, so two
  writers never wait on each other in opposite orders.

## Consequences

- No pulled change is skipped, whatever the commit timing.
- Writes of pulled rows (logs, sessions, habits, period evaluations, sync
  pushes, imports) run one at a time across the whole database. Each such
  transaction is short in the MVP (milliseconds; the hourly evaluation
  commits per habit), so the cost is latency under contention, not lost
  throughput at this scale. When the load grows, ADR-level alternatives below
  are reconsidered.
- Writes that touch no pulled row (coins, freezes, exports, audit) are not
  affected.
- A new code path that writes pulled rows inside `select_for_update` must take
  the lock first (`core.models.lock_change_seq()` in `mikairo-back`).

## Alternatives considered

- Store the writing transaction id with every pulled row and never move the
  cursor past a transaction that may still be open: no global lock, but a
  migration of nine tables, a second column on every write and a subtler
  pull query.
- Accept the gap in the MVP and document it: no cost now, but a device can
  silently miss data, which contradicts principle 3 of the sync protocol
  ("nothing is lost silently").
- A delay window (only return rows older than a few seconds): smaller risk,
  never zero, and it makes every sync slower.
