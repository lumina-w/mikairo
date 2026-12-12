# Components

Last updated: 10-11-2026

The UI kit follows atomic design in `src/shared/ui/`. Visual values come from
the design handoff (`mikairo-docs/docs/design/docs/components.md` and the
tokens); component examples are available in Storybook (`pnpm storybook`), grouped
by level. A level only imports from the levels below it. Pages are the
`src/features/<module>/` screens, which compose kit components and own the
data access.

## Atoms (`atoms/`)

| Component | Variants and states |
|---|---|
| `Button`, `IconButton` | primary, secondary, outline, ghost, danger, dangerGhost, ember; 40, 44, 48, 52 px; disabled with `aria-disabled`, loading |
| `Input`, `Textarea` | default, dense (44 px), invalid, disabled |
| `Label`, `FieldMessage` | helper, error (icon plus text) |
| `Checkbox`, `Radio`, `Switch` | checked, unchecked, disabled; switch with `role="switch"` |
| `StatusPill` | pending, in-progress, min-met, goal-met, missed, protected, pending-sync, at-risk |
| `ProgressBar` | primary, success, achieve, muted, gold; minimum and goal markers |
| `StreakFlame` | 0, 1 to 6, 7 to 29, 30 to 89, 90 and more days |
| `Chip` | 36 or 44 px, selected, outlined with check |
| `Stack`, `Inline`, `Center`, `OverflowRegion`, `ResponsiveVisibility`, `ListItem` | responsive layout and list structure |
| `FieldLabel`, `EmphasisText`, `SupportingText`, `Note`, `InlineError`, `RequiredNote`, `IdentifiedText`, `VisuallyHidden` | labels, supporting text, messages and accessible descriptions |
| `StatusText`, `UnreadIndicator`, `StreakPill`, `TransactionAmount`, `IconBadge` | compact status and value indicators |
| `HiddenFileInput` | visually hidden file chooser |
| `ActionLink` | primary and secondary link actions |
| `GoogleMark` | Google sign-in brand mark |
| `Pill` | non-interactive label |
| `DayStatusMark` | status indicators for week and calendar |
| `CategoryDot` | 12 palette colors; each contract `CategoryColor` code is the design token of the same name (an unknown code from an old cache renders as `slate`) |
| `Card`, `Skeleton`, `SkipLink`, `Isotype`, `Logo` | isotype default, mono, on-primary |
| `svg.gen` | custom icons and illustrations generated from the handoff SVGs (`pnpm svg:components`) |

## Molecules (`molecules/`)

`ArchiveEmptyArt`, `DashboardEmptyArt`, `VerifyEmailArt`, `CategoryEmptyArt`, `AppLink`, `ProgressCaption`, `HabitMeta`, `AuthFooter`, `RadioGroup`, `PasswordRequirements`, `FeatureList`, `CycleIndicator`, `StackedForm`, `GridForm`, `FieldGroup`, `ControlGroup`, `PanelSection`, `ContentSection`, `CheckboxField`, `CheckboxListRow`, `RadioListRow`, `TimeField`, `TextField`, `PasswordField`, `TextAreaField`, `SelectField`,
`NumberWithUnit`, `Stepper`, `SegmentedControl`, `DayPicker`, `ColorPicker`,
`RadioCard`, `PolicyLink`, `ExternalListRow`, `CategoryRow`, `CalendarDayRow`, `OrDivider`, `StepIndicator`, `FormSection`, `TimeChip`, `AddTimeChip`, `CategoryTag`, `PeriodCounter`,
`KpiCard`, `Banner`, `ActionBanner`, `EmptyState`, `ListRow`, `ListSection`,
`ListMessage`, `CoinCounter`, `SyncIndicator`, `Tooltip`, `StreakShieldSlots`, `HabitCardSkeleton`.

`ListRow` takes an `iconTone` (`neutral`, `primary`, `success`, `gold`,
`info`, `ember`, `danger`) for the tinted icon tiles of the shop activity and
the notices, an `onNavigate` callback for rows that are links, and `onClick` for action rows.

## Organisms (`organisms/`)

`HabitCard` (check, quantity, multi, negative, calendar, plus the period
row), `HeaderBar`, `BottomNav` (with the More sheet), `SideNav` (rail and
collapsible sidebar with profile), `Dialog` (sheet, alert, dialog on the native `<dialog>`),
`ConfirmDialog`, `ToastRegion`, `UpdateBanner`, `FocusTimer`, `MiniTimer`
(floating and header), `Heatmap`, `BarList`, `PlannedVsLogged`, `ChartCard`
(table alternative), `DonutChart` and `TrendLine` (Recharts, loaded only by
the dashboard and the habit detail), `StreakShieldCard`, `MilestoneDialog`, `WeekStrip`, `WeekTable`, `CalendarGrid`, `CalendarDayDetail`, `CalendarDayList`, `ImportPreviewTable`, `IntegrationConnectCard`, `SyncReport`, `BrokenLinkCard`, `WalletBalanceCard`, `TodaySummary`, `CalendarBlockList`, `HabitSection`, `NotificationsBlockedCard`, `SessionCalendarBlock`, `HistoryGroup`, `CategoryList`, `DashboardFilters`.

## Templates (`templates/`)

`CardGrid`, `SessionSummary`, `PreviewSection`, `SideColumn`, `SplitLayout`, `WeeklyReportContent`, `DashboardSkeleton`, `AppShellTemplate`, `Page` (document title, h1, focus after navigation),
`PageSkeleton`, `AuthTemplate`, `OnboardingTemplate`, `SettingsTemplate`,
`ErrorPage`.

## Design gaps covered with existing components

States the handoff does not draw are composed from the kit, without new
visual values: new version notice (`UpdateBanner`), sync report, active
sessions, broken calendar link, manual streak freeze, the separate
sensitive data consent at signup, the consent switch of Settings, privacy
(`ListRow` with `Switch` and a `ConfirmDialog` before withdrawing, design
decision 13) and the dialog that cancels a pending account deletion at
sign-in (`ConfirmDialog`, design decision 14).

## Recent additions

- Design gaps of 10-11-2026 (`mikairo-docs/docs/design/decisions.md`):
  `HabitCard` takes the check-in labels of the habit as its segment labels
  (the number when a label is missing) and its `quickAdds` (a value equal to
  the stepper step is not repeated); `StreakShieldCard` gets `max` from
  `Wallet.streak_freeze_max_available` and disables the purchase at the
  maximum with its reason; `TimeChip` takes an optional `icon` (the habit
  form shows quick adds without the bell); `MilestoneDialog` words the
  consolidated secondary button "Seguir registrándolo", since an archived
  habit never returns to Today by itself (R8). The Archive rows add the
  "Seguir registrando" `Switch` (`keep_logging`) and Settings binds the two
  alert switches to the account.
- Archive logging (owner decision of 10-11-2026, R8): with `keep_logging` on,
  an archived habit shows the Today `HabitCard` in place of its title row
  (archive date as the card description, rows for the switch and
  "Reactivar" below it); a calendar-linked habit gets the control of its
  unit, since Sessions list active habits only. With the switch off the
  title `ListRow` stays and no logging control is shown.

- `ChartCard` takes `interactive` for charts that are accessible on their
  own (the keyboard heatmap): the chart is not hidden and its table renders
  only on demand.
- `Page` takes `wrapActions` so the actions wrap under the title instead of
  narrowing it (dashboard period tabs at 360 and 390 px).
- `useMediaQuery` (`src/shared/hooks`) with `DESKTOP_QUERY` for layout
  choices CSS cannot make, such as the heatmap cell size.
