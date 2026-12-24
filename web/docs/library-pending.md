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
- Habit detail history (`features/habits/habit-detail/habit-history.tsx`):
  `PeriodResultRow` now takes an `action`, but "Protect with a freeze" stays in
  a `ListRow` under the failed day because that row also shows the freeze
  deadline, which the result row has no place for.
