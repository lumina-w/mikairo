# 0009. No Phase 2 work before the MVP is complete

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

A single developer builds Mikairo next to other products. The idea list
(garden gamification, AI chatbot, push, PDF reports, more integrations) is
long and attractive, and partial work on several fronts is how products never
ship.

## Decision

The MVP defined in `/docs/product/mvp-scope.md` is the only scope under
construction. Everything else is written in `ROADMAP.md` under Phase 2,
Phase 3+ or Backlog of ideas, and nowhere else: no design documents, no
estimates, no placeholder code, no "future-proof" fields beyond the ones this
documentation names (the `integration` source value, the connector interface).
Phase 2 starts when every MVP checkbox in the roadmap is ticked.

## Consequences

- Pull requests that add non-MVP behavior are rejected in review; the agent
  instructions (`CLAUDE.md`, `AGENTS.md`) in every repository enforce it.
- New ideas are cheap to capture (one line in the backlog) and free of
  obligation.
- Some MVP decisions will be revisited in Phase 2 with real usage data instead
  of guesses.

## Alternatives considered

- Parallel tracks: rejected for a team of one.
- A smaller MVP: considered; the current scope is already the minimum that
  demonstrates the differentiators (honest measurement, planned versus real,
  offline, sessions).
