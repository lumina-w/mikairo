# Product overview

Last updated: 29-12-2026

## Contents

<!-- toc -->
- [Vision](#vision)
- [Problem](#problem)
- [Target user](#target-user)
- [Value proposition](#value-proposition)
- [What Mikairo is not (in the MVP)](#what-mikairo-is-not-in-the-mvp)
- [How the pieces fit](#how-the-pieces-fit)
- [Success criteria for the MVP](#success-criteria-for-the-mvp)
<!-- tocstop -->

## Vision

Mikairo helps a person build the
habits they want and quit the ones they do not, with honest measurement
instead of streak theater. It connects what the person planned (calendar
blocks), what they actually did (habit logs and focus sessions) and how that
adds up over time (reports of each week, month, quarter and year, milestones). The
vision of the year says what all of it is for.

## Problem

- Habit apps either measure nothing (a checkbox a day) or measure the wrong
  thing (a streak that dies on one bad day and takes the motivation with it).
- Planning lives in the calendar, execution lives somewhere else, and nobody
  compares the two.
- Focus timers are separate apps that do not feed the habit record.
- Most apps need a connection to log anything, which is exactly when a phone
  is not online (gym, commute, flight mode at night).
- Products ship in English only or with a bad translation; the Spanish-speaking
  market is underserved.

## Target user

- An individual (not a team) who wants to track a handful to a few dozen
  habits with real quantities: liters of water, minutes of study, hours of deep
  work, days without smoking.
- Uses Google Calendar to plan their day and wants the habit app to respect
  those blocks instead of duplicating them.
- Works on a phone and a laptop and expects the same data on both.
- Speaks Spanish or English. Colombia is the first market, so privacy is
  framed by Law 1581 of 2012 (Habeas Data) and ready for GDPR.

Mikairo is a multi-user commercial product: each account is fully isolated and
there is no sharing between users in the MVP.

## Value proposition

1. **Honest measurement.** Each habit has a unit, a minimum and a target. The
   minimum says "I kept the habit"; the target says "I did it fully". Negative
   habits count clean days since the last relapse.
2. **Planned versus real.** Habits can be linked to calendar blocks (read-only
   Google Calendar integration). Focus sessions attach to the block in
   progress, and the reports compare scheduled minutes with focused
   minutes.
3. **Works offline.** Logging habits and running focus sessions never needs a
   connection. Changes queue locally and sync when the device is back online,
   idempotently.
4. **A compass for the year.** The vision holds what the person wants, with
   images, and splits it into quarters with goals, habits, tasks, a routine and
   savings. It shows how each objective is going; what is done is recorded in
   Today (ADR 0021).
5. **Finishes things.** When a horizon closes approved, the app offers to
   archive the habit; it never archives by itself. An archived habit leaves
   the daily list and its history stays.
6. **Gentle gamification.** Coins for compliance and a purchasable streak
   freeze. No leaderboards, no social pressure.
7. **Bilingual from day one.** Spanish and English in the app, the emails and
   the landing.

## What Mikairo is not (in the MVP)

- Not a calendar: it reads Google Calendar, it never writes to it.
- Not a team or social product.
- Not a health device integration (Google Fit is Phase 2).
- Not a general task manager: tasks exist only inside the plan of a
  checkpoint or a goal (ADR 0021).
- Not a bank or a financial adviser: savings plans only record amounts.
- Not a paid-tier product yet (plans and limits are Phase 3+).

Everything outside the MVP is listed, and only listed, in `ROADMAP.md`.

## How the pieces fit

```mermaid
flowchart LR
    Calendar[Google Calendar<br/>read-only] -->|blocks| Habit
    Habit -->|minimum / target| Compliance[Compliance rules]
    Session[Focus session] -->|focus minutes| Compliance
    Manual[Manual log] --> HabitLog
    HabitLog --> Compliance
    Compliance --> Streak[Streaks, archive offer, milestones]
    Compliance --> Coins[Coins and streak freeze]
    Compliance --> Reports[Reports]
```

## Success criteria for the MVP

- A new user can register, set their timezone and week start, connect Google
  Calendar, create habits in the life-area tree, log offline and see
  the data synced on another device.
- Every rule in `business-rules.md` is implemented and tested, including the
  edge cases.
- The reports, the week header, the milestones and the archive offer behave
  exactly as specified, in the user's timezone.
- The threat model mitigations marked "MVP" in
  `api/docs/security/threat-model.md` are in place.
- Export and account deletion work end to end.
