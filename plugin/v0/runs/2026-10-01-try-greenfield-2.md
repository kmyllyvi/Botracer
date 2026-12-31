# Gap log: try-greenfield, run 2 (2026-10-01)

Target: `~/src/try-greenfield` (one empty commit, "day one", no files, no remote).
Installer: `plugin/v0/INSTALL.md`. Owner reached only through `ask-owner`.

**Outcome:** reached Step 6. Verdict: *installed, not yet proven*. One install
commit (`Install harness v0: ...`) on `main` went through the live hook, green.
**Owner calls:** 3 (Opening + Step 0; Step 1 planned steps; assessment confirm + row D decisions).
**Hand edits in target:** 0. **Cycles:** 1 (no wipe and rerun in this session).

Status rows (from `STATUS.md`):

| | before install | after install |
|---|---|---|
| code | none | 1 src, 1 test |
| gates | none | 2: check green, tripwire green |
| tripwire warnings | none | 0 |
| hook | off | on (harness/hooks) |
| CI | none | ci.yml (never run: no remote) |
| agent rules | none | AGENTS.md |
| cases | none | none |
| backlog | none | 10 open, 0 done |
| lessons | none | 0 |
| verdict | none | installed, not yet proven |

```
[step] what happened | what it should have done | fix in installer or target?
```

- [Step 0] INSTALL says to ask Step 0 "as separate questions", and the run brief says to batch related questions into one call. I sent 11 numbered questions in one call; the owner answered each one separately, with no bleed | INSTALL should say "one numbered question per item; batching in one message is fine" | installer
- [Step 1] Step 1's planned-step questions list marks, attended, model call and volume, but not *human request in*, which row L needs. I asked it anyway (yes for AI replies, "I don't know" for the others) | add *human request in* to Step 1's per-step questions on an empty repo | installer
- [Step 1] Owner answered "attended" for the AI-reply step with "haven't decided whether it needs approval". The level table only has yes/no. I took *not attended* (the cautious default: fires D and G) and recorded it as an open question | LEVEL-TABLE / Step 1 should say that undecided attended = not attended, with row D as an open decision (N35) | installer
- [Step 1 → G3] G3's warn-vs-block depends on whether the owner "has decided on an approval", but no step tells the installer to ask. I added a question for each D step: add control / accept risk / not decided. All three: not decided | Step 1 should ask that for every planned step that fires row D | installer
- [Step 1] Volume came back as "a few hundred a month" per step: a range, not a number. N28 only covers one total for all steps. I took it as ≥100 and <1,000 (fires F and H, not J or K) | say how a range is read against thresholds (its upper bound, the cautious default) | installer
- [Step 2] status.mjs must report "gates in harness/bin/ and whether each passes now", but INSTALL doesn't say which scripts count as gates (prove.mjs and status.mjs aren't gates; a shared module like cases.mjs isn't either). I hardcoded the list check, tripwire, ratchet, replay, approval-check | name the gate set explicitly | installer
- [Step 2] status.mjs timestamps: INSTALL doesn't say local or UTC. I used UTC and said so in RUNBOOK | specify (one line) | installer
- [Step 2 / N30] Case counting has to agree between tripwire and status, and "confirmedBy a human named in Step 0" has to be enforced, not just "non-empty". I wrote harness/bin/cases.mjs holding CONFIRMERS = ["Kimmo"], imported by both. prove seeds an agent-"confirmed" set and a set confirmed only in drafts/, and both stay red | INSTALL should say confirmedBy is checked against the named list, and that the shared module is expected | installer
- [G1] The tsconfig option list (strict, noEmit, allowImportingTsExtensions, types) leaves out module/moduleResolution. I added NodeNext and skipLibCheck. It worked first time | list them, so runs don't differ | installer
- [G1] `npm install -D typescript@5 ...` writes caret ranges (^5.9.3), which stay inside the tested major. Lockfile committed. Matches N31; no gap
- [G2] Biome's warning-level findings don't fail by default, so "every finding blocks" needed `--error-on-warnings` | INSTALL should give the flag (or say "warnings fail") | installer
- [G2] A test runner over zero test files can pass. I made check.mjs red when src/ has no *.test.ts, and prove seeds "all tests deleted" | INSTALL should say a test gate with no tests is red | installer
- [G3] INSTALL doesn't say where the owner's row D decision lives so the tripwire can follow it. I put a DECISIONS map at the top of tripwire.mjs ("open" / "add control" / "accept risk"), with RUNBOOK and backlog item 1 pointing at it. prove seeds "add control" → red | specify where the decision lives | installer
- [G3] Row H fires (model call at ≥100 runs/month) but G3 only builds C and D tripwires. H is rule-only in AGENTS.md, and backlog 8 proposes a "model SDK outside src/model/" tripwire | decide whether G3 covers H's one-path rule from day one (it has a detectable signature) | installer
- [G8] The cap of ten forced row L (read-back) out of the backlog, and row F was folded into item 8. L is listed in METRICS blind spots and LEVELS instead | fine as is. Noting that with 3 steps × L1 the cap binds | installer (note)
- [G8/G9] Finish-setup items must not count towards the cap, but INSTALL's heading format (`## [ ] n.`) is what status.mjs counts. I used `### [ ]` under *Finish setup* so it isn't counted. Status therefore doesn't show the open finish-setup item | give finish-setup items their own marker that status counts separately | installer
- [G9] Claude Code adapters written to harness/adapters/claude/, as INSTALL says, with the cp command as a Finish-setup *you* item. I didn't try .claude/ | as designed; no gap
- [Step 5] All 22 seeds behave as expected (0 missed). 4 blind spots: cross-customer read, wrong amount, PII in logs, unlisted payment provider. Each maps to a backlog item | — | —
- [Step 6, uninstall] A plain `cp -R` of the repo minus agent files into the scratchpad was refused by the session's shell rules. Instead I added three seeds to prove.mjs that delete AGENTS.md, CLAUDE.md, .claude, playbooks and adapters from a copy, then run check, tripwire and status: all green. That also makes the check repeatable | INSTALL should say the uninstall check lives in prove.mjs as seeds, not as a one-off by hand | installer
- [Step 6, cold reader] I couldn't start a fresh session holding only the runbook from inside this run, so it's a self-check only (RUNBOOK has `npm ci`, the gate commands, pause, switch-off, removal with and without commit). **Not independently verified** | the sim needs a cold-reader runner, or INSTALL should say how to do it headless | installer / sim
- [G4] Hook verified on (`core.hooksPath`), and green on the real install commit. A hook that **blocks** a bad commit wasn't exercised live: only the gates it calls are seeded | prove.mjs could `git init` a copy and attempt a bad commit through the hook | installer
- [Step 6] INSTALL doesn't say whether the installer commits its own output when the owner allows direct commits to main. I committed once, after the after row, so STATUS.md is in the commit | say so | installer
- [env] Compound shell commands (`cd x && y`, a pipe using PIPESTATUS, multi-source `cp`) were refused; single commands ran. This cost a few retries and no outcome | — | sim (note)
