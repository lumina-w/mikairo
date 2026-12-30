State as of 30-12-2026, 12:25 COT: all the work is on `feature/app-improvements`, the only branch (the owner wants no other), without a PR; nothing of it is in `dev`, `stg` or `main`. New on 30-12-2026: archived goals with restore, the page of a label, renaming and deleting labels and "Otro" subcategories, "Empezar enfoque" in place of "Iniciar sesión" for a focus session, the two narrow Google Calendar scopes, 1 to 28 times a month, reports over the whole period, focus time per branch, the history of the week start day, each calendar syncing on its own, and rescheduling a goal with its sub-goals.

The new Today page is on the branch too (areas that open and close, Cards or List, filter and organize for habits, the detail dialog of a habit): NOTHING of it was tested before the push. Before its last changes 10 web tests failed (today-page 6, today-section 1, use-today 1, habit-detail-dialog 2). Build `ui/dist` before checking it.

Nothing of 30-12-2026 is left outside the branch. Its last two commits, the soft transitions of dialogs and the create habit dialog in two columns, are not verified either.

Steps never use tabs, and no dialog scrolls: `PartsProvider` of `ui` splits every Dialog, BottomSheet and StepDialog that does not fit in parts, and `web/e2e/dialogs.no-scroll.spec.ts` checks them at 360x640 and 1280x720 in es and en. A calendar habit can change its series and its goal in the edit form and never becomes free (R6 wins over the old text of R14); the notice of a broken link shows in the habit.

Checks on 30-12-2026: web 733 tests with types and lint, and 683 api tests (goals, focus, integrations, accounts, categories, core, catalog), both before the commits of the acceptance work. NOT verified: the owner asked to push first and test afterwards, so the api tests of goals, plans, contract and calendar sync have not run on the last commits, nor have the full suites, coverage, end-to-end tests, builds or CI on the whole branch. If goals are red, start at `TestRescheduleWithSubgoals`.

Next: run those checks, fix what they find, then the due days of a calendar habit. The owner tries the board on a tablet and with a screen reader, and asks for the PR into `dev`. Everything open is in `ROADMAP.md`, sections 2 to 5.

Before deploying the new scopes, declare both on the Google consent screen (`ROADMAP.md`, 4.2). The local stack is stopped; its data stays in the volume named below.

Never remove the demo account (`seed_demo`) until the owner says so (29-12-2026), not even for the PR into `dev`: one session already removed it and the merge brought it back.

Traps on this machine: the current local data is in the volume `mikairo-api_pgdata19`, while `compose.yml` uses `mikairo-api_pgdata`, which holds PostgreSQL 16 data and makes `db` fail; `pnpm --filter api run test:coverage` recreates the local database with another volume, so run pytest inside the api image against the running stack; after a change in `ui`, build `ui/dist` again and restart the web container before checking `web`; run one container of tests at a time with two workers, since Docker has 5.5 GB. The mocks of a preview build answer before the ones a spec sets, so run the e2e on the dev server.
