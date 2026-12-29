State as of 29-12-2026, 17:00 COT: all the work is on `feature/app-improvements`, the only branch (the owner wants no other), without a PR; nothing of it is in `dev`, `stg` or `main`. It joins the Today redesign, the side menu in groups, flows 21 to 27 of the vision (API and screens), dragging of tasks and habit plans, the Vision pages of the public guide, the fix of the permanent deletion of an account with closed periods, and the habit form in a dialog: it opens over the current screen, goes part by part without scrolling, and Next waits until the part is complete.

In progress: steps instead of tabs (owner, 29-12-2026), in `web/docs/roadmap.md`, "Open after 28-12-2026". Done: `StepProgress` in `ui`, `StepDialog`, sign up, the onboarding and the goal, objective and habit dialogs. Left: the inner tabs of the habit form and of the first habit of the onboarding. Also in: the headings of Today open every habit of their area or category and kind, and the error pages show the full logo.

Checks on 29-12-2026 on the joined branch (`ae2b9035`), outside Docker: api 1551, ui 3062, web 722 with coverage, page 42 and docs 32 tests, with types, lint, builds, the bundle budget, the audits, the e2e of page and docs and the offline cold start, all green. The full web e2e has 197 passed and 4 failed, all in `e2e/habit-dialog.no-scroll.spec.ts` on the phone, which belong to the steps in progress of the habit dialog. CI and the Docker images have not run.

The Vision session is finished: flows 21 to 27, the documents of the repository and the whole public guide in es and en describe what is built.

Next: finish the steps, remove the scroll of the other dialogs (item 17 of "Staging feedback"), run the web gates and the e2e suite again, then ask the owner for the PR into `dev`.

The forms of objectives and goals offer USD since 29-12-2026.

Open for the owner: publishing version 3 of the privacy policy (its text is approved and in `page`; `PRIVACY_POLICY_VERSION=3` goes in the VPS with the release) and its legal review, the Google People API and its scope, a sign up with a real Google account, the ignore of CVE-2026-137940 in pip-audit and Lighthouse in CI.

Never remove the demo account (`seed_demo`) until the owner says so (29-12-2026), not even for the PR into `dev`: one session already removed it and the merge brought it back.

Traps on this machine: the current local data is in the volume `mikairo-api_pgdata19`, while `compose.yml` uses `mikairo-api_pgdata`, which holds PostgreSQL 16 data and makes `db` fail; `pnpm --filter api run test:coverage` recreates the local database with another volume, so run pytest inside the api image against the running stack; after a change in `ui`, build `ui/dist` again and restart the web container before checking `web`; run one container of tests at a time with two workers, since Docker has 5.5 GB.
