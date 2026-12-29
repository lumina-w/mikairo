State as of 29-12-2026: all the work is on `feature/app-improvements`, the only branch, without a PR; nothing of it is in `dev`, `stg` or `main`. It joins the Today redesign (sections that open in place, habits by area and category, filters), the side menu in groups, the screens of flow 27 (vision board, SMART form, values recorded in Today) and the same data on every habit card of Today.

In progress in other sessions on 29-12-2026: the two React warnings and the public guide pages about the vision (`fix/react-warnings-vision-guide`), then the habit form in `StepDialog` with the five tabs the owner approved (item 17 of "Staging feedback" in `web/docs/roadmap.md`).

Next: the permanent deletion of an account with closed periods (`api/docs/roadmap.md`), the scroll of the other dialogs (item 17), and the open steps of `web/docs/roadmap.md`, "Open after 28-12-2026". Before the PR into `dev`, which waits for the owner's approval: remove or keep the demo account (`seed_demo`), web coverage and the `page` build.

Open for the owner: the Google People API and its scope, the public privacy policy version, a sign up with a real Google account, and Lighthouse in CI. pip-audit may ignore CVE-2026-137940 of Pillow until a fix exists (noted in `api/docs/roadmap.md`, not implemented).

Traps on this machine: the current local data is in the volume `mikairo-api_pgdata19`, while `compose.yml` uses `mikairo-api_pgdata`, which holds PostgreSQL 16 data and makes `db` fail; `pnpm --filter api run test:coverage` recreates the local database with another volume, so run pytest inside the api image against the running stack; after a change in `ui`, build `ui/dist` again and restart the web container before checking `web`; run one e2e container at a time, since Docker has 5.5 GB.
