State as of 29-12-2026, 15:30 COT: all the work is on `feature/app-improvements`, the only branch (the owner wants no other), without a PR; nothing of it is in `dev`, `stg` or `main`. It joins the Today redesign, the side menu in groups, flows 21 to 27 of the vision (API and screens), dragging of tasks and habit plans, the Vision pages of the public guide, the fix of the permanent deletion of an account with closed periods, and the habit form in a dialog: it opens over the current screen, goes part by part without scrolling, and Next waits until the part is complete.

In progress: steps instead of tabs in everything done in steps (owner, 29-12-2026), in `web/docs/roadmap.md`, "Open after 28-12-2026", with what is not started. If `ui` has a `StepProgress` molecule, its first half is in; then the habit form and the first habit of the onboarding lose their inner tabs.

Checks: each side passed its own before the merge of 29-12-2026. On the merge itself the full suites, coverage, e2e and builds have not run; nor have CI and the Docker images on this branch.

Next: finish the steps, remove the scroll of the other dialogs (item 17 of "Staging feedback"), correct the guide pages that create and edit a habit, run everything on the result, then ask the owner for the PR into `dev`.

The forms of objectives and goals offer USD since 29-12-2026.

Open for the owner: approve the draft of the privacy policy the Vision session shows in its chat, and its version (images, amounts and body values of the vision, birth date from Google), the Google People API and its scope, a sign up with a real Google account, the ignore of CVE-2026-137940 in pip-audit and Lighthouse in CI.

Never remove the demo account (`seed_demo`) until the owner says so (29-12-2026), not even for the PR into `dev`: one session already removed it and the merge brought it back.

Traps on this machine: the current local data is in the volume `mikairo-api_pgdata19`, while `compose.yml` uses `mikairo-api_pgdata`, which holds PostgreSQL 16 data and makes `db` fail; `pnpm --filter api run test:coverage` recreates the local database with another volume, so run pytest inside the api image against the running stack; after a change in `ui`, build `ui/dist` again and restart the web container before checking `web`; run one container of tests at a time with two workers, since Docker has 5.5 GB.
