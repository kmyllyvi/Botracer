# Playbook: escaped defects

On existing code, the history already holds lessons: every bug fixed later got past the checks
of its day. Mining them gives the project lessons on day one instead of after the next bug.

## Once, at install (existing code with history)
1. `node harness/bin/escaped.mjs` lists them: fix commits that changed code an earlier commit
   brought in (found with git blame), with that earlier commit and whether a test came with the
   fix. Tests, docs and the harness are left out. `--since` (default a year) and `--max`
   (default 10) bound it.
2. `node harness/bin/escaped.mjs --write` adds each new one to `harness/LESSONS.md` as a row
   marked *draft, for the PM to adopt*. Running it again adds nothing twice.
3. Read each draft. The matching is loose (any subject with "fix" or "bug" counts), so drop the
   ones that aren't a bug that got through, and turn the rest into a rule the owner would say in
   their own words: not "add a test to price.js" but "rounding changes come with a test at the
   half-cent". Where a gate can enforce it, say which.
4. At hand-over the PM adopts or drops each draft (the owner may change it). A draft is never a rule until
   it is adopted; nothing in `AGENTS.md` changes before that.
