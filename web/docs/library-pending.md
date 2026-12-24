# Library pending

What the screens of `web` still need from `@mikairo/ui` (the `ui` component)
before the last local pieces in `src/shared/ui/` can go. One line per need:
the screen, what is missing and what the screen does meanwhile.

- App header (`app/layout/header.tsx`): the library `SyncIndicator` opens its
  own panel, while the app's indicator opens Settings › Sync (flow 20,
  decision 6). It needs an option to act as a plain trigger instead of its
  panel. Meanwhile the header keeps the local `SyncIndicator`.
- Update prompt (`app/layout/update-prompt.tsx`): the new version notice is a
  floating, non-modal card with "Later" and "Update now", the update waiting
  while a focus session runs. The library has no floating notice (its
  `Banner` sits in the page flow and screens may not place it), so the
  prompt keeps the local `UpdateBanner`.
- Calendar list view (`features/calendar/calendar-page.tsx`): the library
  `CalendarGrid` list shows each day's share only; the per-day "met/due"
  count the local list showed needs a field on `CalendarGridDay`. Meanwhile
  the list shows the share alone.
- Habit detail history (`features/habits/habit-detail/habit-history.tsx`): the
  library `PeriodResultRow` has no action slot, so "Protect with a freeze" for a
  failed day sits in a `ListRow` with a Button right under that day's row. It
  needs an optional action on `PeriodResultRow`.
