State as of 28-12-2026, stopped at the owner's order. Everything is pushed without a PR; nothing of this is in `dev`, `stg` or `main`.

Branch: everything is on `feature/app-improvements`, the only branch of this work. It holds the staging feedback fixes, the unified page frame (`MainPage`), the profile photo and the email change with confirmation (API and web), the `SectionDialog` and `PhotoField` library components, goals created and edited in a dialog, the privacy policy text about the photo and the roadmap notes. The web part of the Settings modals is unfinished there: web does not typecheck and the tests of the replaced screens are not rewritten. The open steps are in `web/docs/roadmap.md`.

Decisions of the owner on 28-12-2026: Settings keeps its side tabs, with General holding the profile, the answers, the starting point, the preferences and the app; each section opens in one modal, read only first; the avatar opens the same profile modal; pip-audit may ignore CVE-2026-137940 of Pillow until a fix exists (noted in `api/docs/roadmap.md`, not implemented).

Next: finish the Settings modals with the side tabs, run every gate and the e2e suite, then ask the owner for the PR into `dev`.

Open for the owner: the Google People API and its scope, the public privacy policy version, a sign up with a real Google account, and Lighthouse in CI.

Traps on this machine: `pnpm --filter api run test:coverage` recreates the local database with another volume, so run pytest inside the running api container; after a change in `ui`, build `ui/dist` again before checking `web`.
