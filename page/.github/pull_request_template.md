<!--
PR title: Conventional Commits with a mandatory scope, in English, at most 72
characters, no em dash. PRs into dev are squash-merged, so the title becomes
the commit on dev. Example: feat(ui): add hero section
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

- [ ] Only MVP features presented as available
- [ ] Copy in `es` and `en`; no em dash in any rendered string
- [ ] CSP in `vercel.json` updated if a new origin is used
- [ ] No secrets; only `PUBLIC_*` variables in the client
- [ ] Docs, `CHANGELOG.md` and `.claude/CHECKPOINT.md` updated
