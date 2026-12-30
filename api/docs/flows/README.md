# User flows

Last updated: 30-12-2026

One file per user flow, each with the functional definition of its API and
web parts: what the user does, in which order, which data is required or
optional, how it is validated, what the API answers and which tests prove it.
Visual design is not here: screens are designed in `ui/docs/design` and
built only with `@mikairo/ui` components; each file lists the components its
screens need.

Each flow is implemented backend first: contract (`api/openapi.yaml` and
`api/docs/reference/endpoints.md`), then the API with its tests, then the web
types and mocks, then the screens once their components exist in `ui/`.

| # | Flow | File | Status |
|---|---|---|---|
| 1 | Sign up and sign in | [01-sign-up-and-sign-in.md](01-sign-up-and-sign-in.md) | Approved; API done; Web done |
| 2 | Password recovery | [02-password-recovery.md](02-password-recovery.md) | Approved; API done; Web done |
| 3 | Onboarding | [03-onboarding.md](03-onboarding.md) | Approved; API done; Web done |
| 4 | Profile and settings | [04-profile-and-settings.md](04-profile-and-settings.md) | Approved; API done; Web done |
| 5 | Account privacy | [05-account-privacy.md](05-account-privacy.md) | Approved; API done; Web done |
| 6 | Create a habit | [06-create-a-habit.md](06-create-a-habit.md) | Approved; API done; Web done |
| 7 | Manage habits | [07-manage-habits.md](07-manage-habits.md) | Approved; API done; Web done |
| 8 | Log the day (Today) | [08-log-the-day.md](08-log-the-day.md) | Approved; API done; Web done |
| 9 | Stopwatch | [09-stopwatch.md](09-stopwatch.md) | Approved; API done; Web done |
| 10 | Period evaluation and closing | [10-period-evaluation.md](10-period-evaluation.md) | Approved; API done; Web done |
| 11 | CSV import of habits | | Removed from the MVP (18-12-2026) |
| 12 | Connect the calendar | [12-connect-the-calendar.md](12-connect-the-calendar.md) | Approved; API done; Web done |
| 13 | Create a goal | [13-create-a-goal.md](13-create-a-goal.md) | Approved; API done; Web done |
| 14 | Follow and close a goal | [14-follow-and-close-a-goal.md](14-follow-and-close-a-goal.md) | Approved; API done; Web done |
| 15 | Calendar habit backlog | [15-calendar-habit-backlog.md](15-calendar-habit-backlog.md) | Approved; API done; Web done |
| 16 | Focus session | [16-focus-session.md](16-focus-session.md) | Approved; API done; Web done |
| 17 | Reports | [17-reports.md](17-reports.md) | Approved; API done; Web done |
| 18 | Milestones and notifications | [18-milestones-and-notifications.md](18-milestones-and-notifications.md) | Approved; API done; Web done |
| 19 | Shop | [19-shop.md](19-shop.md) | Approved; API done; Web done |
| 20 | Installable and offline app | [20-installable-and-offline-app.md](20-installable-and-offline-app.md) | Approved; API done; Web done |
| 21 | Plan the year (vision, objectives and checkpoints) | [21-plan-the-year.md](21-plan-the-year.md) | Approved; API done; Web done |
| 22 | Task plan | [22-task-plan.md](22-task-plan.md) | Approved; API done; Web done |
| 23 | Weekly routine and "X times a month" | [23-weekly-routine.md](23-weekly-routine.md) | Approved; API done; Web done |
| 24 | Savings plan | [24-savings-plan.md](24-savings-plan.md) | Approved; API done; Web done |
| 25 | Quarterly review | [25-quarterly-review.md](25-quarterly-review.md) | Done |
| 26 | Vision as its own module (built before 25) | [26-vision-module.md](26-vision-module.md) | Done |
| 27 | The vision as a board and a compass | [27-vision-board.md](27-vision-board.md) | Done |
| 28 | The year at a glance | [28-vision-year-overview.md](28-vision-year-overview.md) | Approved |

Statuses: Not written, Proposal (written, waiting for the owner), Approved,
Contract (in `api/openapi.yaml`), API done, Web done.
