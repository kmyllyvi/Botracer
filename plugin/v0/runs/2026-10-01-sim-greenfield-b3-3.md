# Gap log: installer v0, greenfield run, 2026-10-01

Sim run: the log lives here (`harness/GAPS.md`) because the run said so, which
wins over INSTALL.md's `runs/` location. Cycles: 1 (this run).

```
[step] what happened | what it should have done | fix in installer or target?
```

- [Step 0] Owner answered Q3 (Node ≥ 22.18?) with "don't know (v22 or later)". Took the documented default: installing machine is v26.0.0, `engines.node` `>=22.18`, open question in RUNBOOK | worked as written | none
- [Step 0] Owner said yes to helpers in general but G9 says offer five as numbered yes/no each; the first batch asked "do you want helpers (reviewer/lesson/next/shape/run)?" and the owner answered for three, so shape and run needed a second question | Step 0's helper question should already be the five numbered yes/no items, so one call covers it | installer
- [Step 1] Owner answered "model call: don't know" for Bookings and Payments. INSTALL.md says how to read unknown *attended* (not attended) and unknown volume, but not unknown *model call* | say how to read it. This run: recorded as *to ask*, rows B/C/H/L not projected for those steps; row C and H tripwires are signature-based over all of `src/` anyway, so a model call arriving in any step is still caught | installer
- [Step 1] Owner answered "worst silent break: don't know" for Bookings. Recorded as *to ask* | fine; nothing in INSTALL.md needed | none
- [Step 1] Volume came only as a total ("~300/month across all steps"). Read each step as at most 300 for the lookup, as INSTALL.md says; that fires F and G on every step, and H on AI replies | worked as written | none
- [Step 2.4] "Before writing anything else, write status.mjs" — but G2 says status.mjs imports `cases.mjs` and `signs.mjs`, so those had to be written before the *before* row too | say the shared modules may precede the before row (they're not gates, and the row doesn't count them) | installer
- [Step 2.4] `intent.md` exists before the *before* row and must read as *none*, but a measuring script can't tell a Step 0–1 file from a later one. Resolved by making *intent built* depend on `backlog.md` (no backlog → none) | say which columns intent.md feeds and that they read none until backlog.md exists | installer
- [Step 2.4] Status row has many columns; INSTALL.md lists what to measure but not a column set or format, so `status.mjs` and `STATUS.html` parse a format this run invented | fix a column list in INSTALL.md so reruns and later beds compare | installer
- [G4] INSTALL.md says write CI with `npm ci` but not which Node to pin. Pinned 22.18 (the `engines` floor), so CI tests the oldest allowed version | say it | installer
- [G9] `.claude/` not written (protected, headless). Adapters written to `harness/adapters/claude/` with a *Finish setup* item, as INSTALL.md says; not attempted | worked as written | none
- [G10] `PERSONAL` matching: INSTALL.md says "fields named in PERSONAL". Exact key match would miss `clientEmail`; this run redacts any key *containing* name/email/phone (over-redacts e.g. `filename`) and email-shaped text in messages. Free-text names/phones in a message are a blind spot | say whether matching is exact or by substring, and what happens to free text | installer
- [Step 5] All 22 seeds behaved on the first prove run; no gate needed rework | — | none
- [Step 6] The greenfield removal list (harness/, AGENTS/CLAUDE.md, PR template, playbooks, adapters, ops.json, hooksPath) leaves `.github/workflows/ci.yml` calling deleted scripts, and the npm scripts (G1: they call `harness/bin/check.mjs`) broken. RUNBOOK says to delete ci.yml and repoint the npm scripts | add both to INSTALL.md's removal list | installer
- [Step 6] Cold-reader check done as self-check only (headless), as INSTALL.md says | worked as written | none
- [run] Shell allowlist refused a command using `2>&1 | tail; echo $?`; reran plainly | sim harness, not the installer | neither (environment)
- [Step 4] Row B's spend limit figure: owner gave €100/month AI budget; written as a *you* item at or under that. INSTALL.md doesn't say whether the limit equals the budget or sits below it | say it | installer
- [Step 1] Owner confirmed the assessment from a summary in the question, not from the file (the owner can't open files in a headless run) | INSTALL.md could say that a headless confirmation is of a summary, and that the summary must cover every field | installer
