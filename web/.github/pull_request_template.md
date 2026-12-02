<!--
PR title: Conventional Commits with a mandatory scope, in English, at most 72
characters, no em dash. PRs into dev are squash-merged, so the title becomes
the commit on dev. Example: feat(ui): add today view check-in
-->

## What

<!-- One paragraph: what this changes, in plain terms. -->

## Why

<!-- The problem or the gap. Link the issue if there is one. -->

## Test plan

- [ ] <command actually run> - <result>

## Not verified

<!-- What this PR does not prove. Delete only if genuinely nothing. -->

## Checklist

- [ ] MVP only; every API call matches `mikairo-docs/docs/api/openapi.yaml`
- [ ] Works offline (Dexie and outbox) or the UI says why it needs the network
- [ ] User-facing strings in `es` and `en`
- [ ] No token in JavaScript storage, no secrets in the bundle
- [ ] Docs, `CHANGELOG.md` and `.claude/CHECKPOINT.md` updated
