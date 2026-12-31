# Gap log — try-greenfield install (installer v0)

Run started 2026-10-01. Installer: `Botracer/plugin/v0/INSTALL.md`, level table
`Botracer/docs/LEVEL-TABLE.md`. Cycle 1.

Format: `[step] what happened | what it should have done | fix in installer or target?`

Target at start: one commit ("day one") with no tracked files, no remote, empty
`.claude/` directory. `node` v26 present on the installing machine.

---

[1] Owner asked "what is a run?" when asked for volume. LEVEL-TABLE defines volume as `runs × config.perIteration` from the Automation Map; INSTALL.md never defines "run" for a target with no map, and the question was asked using the table's jargon | Define "run" in plain words where the question is asked ("one execution of the step: one invoice, one message, one record") and say what to answer when there are no steps yet | installer
[0] "What runs this project?" got "planned, not started", which needed a follow-up the installer doesn't anticipate. Step 0 assumes something exists to describe | For an empty repo, ask "what is planned?" and record planned vs. present separately | installer
[0] Asked about hooks, `node` and CI in full, but on an empty repo row I can't fire, so none of the answers changed anything (no hook, no CI written). The owner spent three questions on moot answers | Detect an empty repo before Step 0 and mark the hook/node/CI questions "recorded for when code arrives", or defer them to the rerun | installer
[0] Owner named the other confirmers as a role, "anyone with commit access". The build loop is agent-driven (agents spec, write, check), so that role may include agents, and an agent confirming a case defeats human confirmation. INSTALL.md says "anyone else they name" but never says confirmers must be human | State that a confirmer is a named human; when the answer is a role, ask whether agents hold it | installer
[1] Reachability must be named as one of four (module, CLI, HTTP, only through the UI). With no code, none applies. Wrote "none: no logic exists" | Add a fifth answer: "nothing to reach: no code" | installer
[1] Owner stated marks (money, customer-facing, personal data) with no steps to attach them to. LEVEL-TABLE's precondition covers unmarked steps, not marks without steps, and "attended: mixed / don't know" leaves D and G undecidable | Say what to do with project-level marks before steps exist: record them as planned and re-ask per step at rerun | installer + table
[3] Step 3 is per step and there are no steps, but the planned inputs project to L1 (F, H), plus D and G pending "attended". The installer has no notion of a projected level, so I invented a "projection, not applied" section in LEVELS.md | Define a greenfield output for Step 3: projected rows from planned inputs, explicitly not built, replaced at the first-code rerun. The projection matters: it warns the owner that L1 (gateway, traces) is coming at 100+ runs/month | installer
[4] Step 4's wrap table lists only rows A, C, D, I. The projection fires B, E, F, H (and maybe D, G), and B, E, F, G, H have no "what gets written" entry. Moot today, but the first-code rerun will stall here | Add a wrap-table line for every row in LEVEL-TABLE §1, or say which rows v0 deliberately leaves out | installer
[1] Owner answered the budget question with "150" and no currency. Taken as €150 because the table's constant is in € | Ask the budget in a stated currency | installer (minor)
[6] The cold-reader check passed, but the first runbook didn't say where the installer and level table live, used row letters (D, G, I) without defining them, left out half the harness files, and said "delete and commit" for a directory that was never committed | Step 6 should list what a runbook must contain for a cold reader: installer path, a glossary for row letters, every file in harness/, and removal for both committed and uncommitted states | installer

---

## Run summary

- Cycles: **1** (no wipe and rerun yet; the installer fixes above are unapplied).
- Hand edits in the target: **0**.
- Secrets touched: **0**.
- Verdict: ***nothing to prove yet***. Empty repo, no gates; triggered by the first code.
- Cold-reader check: passed after the runbook fixes in the [6] entry. Uninstall check: passed trivially (no scripts written).
