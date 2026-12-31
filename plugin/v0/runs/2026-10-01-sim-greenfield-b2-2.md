# Gap log — installer v0, greenfield run 2026-10-01 (Slotwise)

Format: `[step] what happened | what it should have done | fix in installer or target?`

- [Step 0] Owner answered the node question "v22 or later", not a patch version; 22.0–22.17 can't run `.ts`, so a follow-up was needed | INSTALL.md's question should ask "22.18 or later: yes / no / don't know" so one round settles it | installer
- [Step 0] Owner's helper answer wavered ("I don't know about shape or run… actually, yes to shape") | ask helpers as a yes/no per helper, numbered | installer
- [Step 1] Owner gave volume as one total; installer put N28's reading to the owner as "300/month per step" and the owner rejected the assessment | N28 should tell the installer to record the total as given and state the per-step reading as a table rule ("each step is read against the full total"), never as a fact about the step | installer
- [Step 1] Row D decision answered "I don't know" for S1 and S2; INSTALL.md lists *add the control / accept the risk / not decided*, and doesn't say "I don't know" maps to *not decided* | say so explicitly (as N44 does for attended) | installer
- [Step 1] Worst silent break was asked once for the whole product (Step 0) but `intent.md` wants it per step; S1's is *I don't know* | ask worst silent break per planned step in Step 1 | installer
- [Step 2] `intent.md` is written in Step 1 (G8: "confirmed with the assessment"), so the *before* row already measures "intent 0 of 3 built"; N29 only exempts `harness/*.md` | say whether `intent.md` counts, or have status.mjs ignore it on the before row | installer
- [Step 2 / G2] Step 2 says record *no ratchet: no code yet*; G2 says record *ratchet frozen at zero violations*. On greenfield both are true at different moments; the runbook carries both | say which wording the runbook uses on greenfield, or say "both" | installer
- [G3 / Step 2] G3 puts the SDK/host lists "at the top of `tripwire.mjs`", but `status.mjs` needs the same detection (*once a model call exists*) and rule 6 forbids importing a gate. Lists moved to a shared `harness/bin/signs.mjs`; `tripwire.mjs`'s header points there | name a shared module for signatures alongside `cases.mjs` (N49) | installer
- [G3 / Step 2] N35's "open warnings" only exist once a signature arrives; before code, three row D decisions are open and nothing warns, so the scorecard would read 0 = on track. Added `open decision:` lines to the tripwire, counted with warnings | define "decisions waiting" as warnings + open decisions without a signature yet | installer
- [G8] "Build items with an open decision wait behind B1", but every intent entry has an open row D decision, so B1 itself would wait. Took B1–B4 as pure in-memory logic that acts on nobody (no send, no charge), and only B5 (the model call) waits | say that a build item waits only if it adds the action the decision is about | installer
- [Step 4] The row table only says what gets written for A, C, D, I. Rows B, E, F, G, H, L fire here too; B, E (retention/DPA), L were handled as AGENTS.md rules + backlog items, F/G/H via G3/G10 | give every row a "what gets written" line, even if it's "a *you* backlog item" | installer
- [G9] Owner wants helpers "working in both tools" (Claude Code, Codex). Codex reads `AGENTS.md`: no adapter. `.claude/` is protected headless, so adapters went to `harness/adapters/claude/` + a *Finish setup* item, as INSTALL.md says. Wrote reviewer as both agent and skill (table lists both locations, doesn't say which) | say which Claude Code form each helper takes | installer
- [G10] No path for the ops log is given, yet `status.mjs` (cost lines) and `report.mjs` read it. Invented `harness/ops.json` `log: "logs/ops.jsonl"` + `OPS_LOG` env in `log.ts`, and gitignored `logs/` | name the ops log location in G10 | installer
- [G10] `alert-test.mjs --send` failure exit code unspecified ("a report, not a gate: without --send it exits 0"). Chose exit 1 when the send fails or the route is stderr | state it | installer
- [Step 5] `prove.mjs`'s uninstall seed is vacuous if run before `AGENTS.md`/playbooks/adapters exist (G5–G9 order vs first prove run); first run passed with nothing to delete, then rerun after | say prove runs after G5–G9 are written | installer
- [G1] tsconfig: added `verbatimModuleSyntax` and `erasableSyntaxOnly` beyond the list, so `tsc` refuses TS syntax that node's type-stripping can't run (enums, namespaces) | add them to G1's list, or say not to | installer
- [G10] `PERSONAL` field list: owner wouldn't OK a guessed list including `card` ("don't know what the provider requires us to store"). INSTALL.md gives `email, phone, name, card` as an example without saying what to do when the owner doesn't know | say: use the guessed list, mark it *guessed*, open question; explain redaction ≠ storing | installer

## Run summary

- Cycles: 1 (no wipe-and-rerun in this session).
- Hand edits in the target: 0. Owner questions: 3 `ask-owner` calls (Step 0;
  Step 1 planned steps; assessment confirmation), plus 1 re-confirmation
  after the volume correction.
- Verdict: *installed, not yet proven*. `prove.mjs`: 29 of 29 as expected.
