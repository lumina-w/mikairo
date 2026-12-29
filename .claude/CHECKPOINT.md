State as of 28-12-2026, 17:00 COT, stopped at the owner's order. No PR; nothing of this is in `dev`, `stg` or `main`.

Branch: `feature/app-improvements` is the only branch of this work. GitHub has it at `ca929ab9`. The local branch is ahead: it also holds the grouped side menu and the calendar day detail (`6c7f3070`) and these notes. The owner said not to push them for now, so ask first.

Not merged yet: `feature/shell-and-actions` (local, worktree `.agents/worktrees/feature-shell-and-actions`) holds the Today redesign, the scroll of the side menu and the unit of the header streak. Its notes are in its own `web/docs/roadmap.md`, section "Shell and Today (28-12-2026)", and its own `.claude/CHECKPOINT.md`.

Done on 28-12-2026: Today opens any day of the week and lists only the habits due that day; notifications open in a dialog with a filter by kind, pages of six and a detail dialog that leads to the section; new notice `streak_lost`; Settings in six tabs with one modal per section (the owner chose this version over the one of the cloud session); the API of the vision board (flow 27) and device names in Security.

Checks: the unit tests of `api` (1549) and `web` (664) passed for `ca929ab9`; `ui` (3007) passed before that merge, which changed nothing in `ui`. The last full e2e run was before that merge: 180 passed, 1 passed on retry and 1 failed (`settings.spec.ts`, "keeps the menu in place while the tab scrolls", desktop). No suite ran on the local tip that adds `6c7f3070`.

Next: the open steps are in `web/docs/roadmap.md`, section "Open after 28-12-2026". The dialog work is item 17 of "Staging feedback" there: goals are done, habits in `StepDialog` are not started (the owner has not answered the proposed five tabs), and the scroll of the other dialogs comes after. Then ask the owner for the PR into `dev`.

Flow 27 screens: a cloud session built them (the vision as a board, the SMART form, the values recorded in Today) in four commits that it never pushed, because they conflict in 22 files with this branch. They are not in the local clone. Get them pushed to a branch from that session before anyone builds those screens again.

Before the PR into `dev`: remove the demo account and update the public guide with the vision. Before production: fix the permanent deletion of an account with a closed period.

Open for the owner: the Google People API and its scope, the public privacy policy version, a sign up with a real Google account, and Lighthouse in CI. pip-audit may ignore CVE-2026-137940 of Pillow until a fix exists (noted in `api/docs/roadmap.md`, not implemented).

Traps on this machine: `pnpm --filter api run test:coverage` recreates the local database with another volume, so run pytest inside the api image against the running stack; after a change in `ui`, build `ui/dist` again and restart the web container before checking `web`; run one e2e container at a time.
