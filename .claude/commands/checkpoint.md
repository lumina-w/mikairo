---
description: Update the repo checkpoint (overwrite, do not append)
---

Read `.claude/CHECKPOINT.md` (current state) and this session's history. Run
`git status --short` and `git log --oneline -10` to check against the real
state of the repo.

Overwrite `.claude/CHECKPOINT.md` completely (never append) with at most six
sentences in English: what is done and what is still pending. Direct, no
filler, no sections or headings.

Dated checkpoints are historical material and live with Lúmina OS's internal
documentation, not in this repository.
