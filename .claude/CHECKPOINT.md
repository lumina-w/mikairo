State as of 29-12-2026, 20:20 COT: all the work is on `feature/app-improvements`, the only branch (the owner wants no other), without a PR; nothing of it is in `dev`, `stg` or `main`. It holds the Today redesign, the side menu in groups, flows 21 to 27 of the vision, the dragging of tasks and habit plans, the public guide in es and en, the fix of the permanent account deletion, and one roadmap in the root (`ROADMAP.md`) in place of the six that existed.

Steps never use tabs, and no dialog scrolls: `PartsProvider` of `ui` splits every Dialog, BottomSheet and StepDialog that does not fit in parts, and `web/e2e/dialogs.no-scroll.spec.ts` checks them at 360x640 and 1280x720 in es and en. A calendar habit can change its series and its goal in the edit form and never becomes free (R6 wins over the old text of R14); the notice of a broken link shows in the habit.

Checks on 29-12-2026, outside Docker: api 1551, ui 3070, web 726 and docs 32 tests, with types, lint, builds and the bundle budget (180.6 of 200 KB). CI and the Docker images have not run on this branch.

Next: the owner tries the board on a tablet and with a screen reader, and asks for the PR into `dev`; what stays open for her is in `ROADMAP.md`, sections 2 to 5.

Never remove the demo account (`seed_demo`) until the owner says so (29-12-2026), not even for the PR into `dev`: one session already removed it and the merge brought it back.

Traps on this machine: the current local data is in the volume `mikairo-api_pgdata19`, while `compose.yml` uses `mikairo-api_pgdata`, which holds PostgreSQL 16 data and makes `db` fail; `pnpm --filter api run test:coverage` recreates the local database with another volume, so run pytest inside the api image against the running stack; after a change in `ui`, build `ui/dist` again and restart the web container before checking `web`; run one container of tests at a time with two workers, since Docker has 5.5 GB. The mocks of a preview build answer before the ones a spec sets, so run the e2e on the dev server.
