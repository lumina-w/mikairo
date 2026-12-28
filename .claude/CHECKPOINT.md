State as of 28-12-2026, stopped at the owner's order. Everything is pushed without a PR; nothing of this is in `dev`, `stg` or `main`.

Branches:

- `feature/app-improvements`: the integration branch of this work. It holds the staging feedback fixes, the unified page frame (`MainPage`), the profile photo and the email change with confirmation (API and web), the `SectionDialog` and `PhotoField` library components, the privacy policy text about the photo and the roadmap notes.
- `feature/settings-modals`: starts from `feature/app-improvements` and holds the unfinished web part of the Settings modals. It does not typecheck and its tests are not rewritten. Do not merge it before the open steps in `web/docs/roadmap.md` are done.
- `feature/step-dialog`: goals created and edited in a dialog, from another session. Not merged into `feature/app-improvements`.

Decisions of the owner on 28-12-2026: Settings keeps its side tabs, with General holding the profile, the answers, the starting point, the preferences and the app; each section opens in one modal, read only first; the avatar opens the same profile modal; pip-audit may ignore CVE-2026-137940 of Pillow until a fix exists (noted in `api/docs/roadmap.md`, not implemented).

Next: finish the Settings modals with the side tabs, merge `feature/step-dialog`, run every gate and the e2e suite on the joined code, then ask the owner for the PR into `dev`.

Open for the owner: the Google People API and its scope, the public privacy policy version, a sign up with a real Google account, and Lighthouse in CI.

Traps on this machine: `pnpm --filter api run test:coverage` recreates the local database with another volume, so run pytest inside the running api container; after a change in `ui`, build `ui/dist` again before checking `web`.
