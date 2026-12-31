# Gap log — greenfield (Slotwise), 2026-10-01

Installer: `plugin/v0/INSTALL.md`. Headless sim run; owner reached only via
`ask-owner` (6 calls). Cycles: 1 (no wipe-and-rerun in this session).
Hand edits in the target: none.

Format: `[step] what happened | what it should have done | fix in installer or target?`

```
[Step 1 / row D] Owner chose "accept the risk" for S1 and S2 but answered "I don't know" to the revisit date. INSTALL.md (G3, LEVEL-TABLE §1) requires name, reason and revisit date, with no default for an unknown date | took "not set; revisit at the first-code rerun", recorded in DECISIONS, RUNBOOK open questions and backlog D3. INSTALL.md should name the default | installer
[Step 2.4 / STATUS] The fixed STATUS.md columns (N74) have no place for run signs, model calls, alert route/testedOn or cost lines, yet three scorecard measures need them and STATUS.html must be built only from rows | packed them into the `code` cell ("…; run signs none; model calls none"; alert/cost appended once relevant). INSTALL.md should either add columns or say which cell carries them | installer
[Step 2.4 / STATUS] Column formats for "backlog open/done", "lessons" (gated count, needed for "Do lessons become gates?") and "decisions open" (the action must name the decision) are not specified | used "build n, harden n, decide n", "n (g gated)", "1 (S3 …: row D approval)". Specify formats so a second status.mjs parses the same | installer
[G8 / backlog] Decide items: INSTALL.md says they sit outside the caps under their own heading, but not whether they are `## [ ] Dn.` headings or `- [ ]` checkboxes, nor whether status.mjs counts them (it counts setup and build/harden) | made them `## [ ] Dn.` headings, counted as "decide n" in backlog open | installer
[Step 5 / G3] "Each tripwire on its own goes red" conflicts with row D as installed: S2 is accept-the-risk and S3 not decided, so row D can only warn | prove.mjs checks both warnings exit 0, and flips DECISIONS.S2 to "add the control" in a copy to show the block. INSTALL.md should list that seed | installer
[Step 4 / row B] Budget given in EUR (€100); Anthropic bills in USD; asked per N79, owner: "I don't know" | no figure set; Decide D4 + Harden H4. INSTALL.md has no default for an unknown conversion | installer
[G9] Step 0 asks "do you want agent helpers" as one question; the owner answered by naming three (yes reviewer, yes lesson, no next). G9 wants all five offered as numbered yes/no, so shape and run took a second ask-owner call | ask the five numbered yes/no in Step 0 itself when the repo is empty | installer
[G1] "Pinned to tested majors" (N31): `npm install typescript@5 …` saves caret ranges (^5.9.3), which hold the major, plus the lockfile. Unclear whether exact pins were meant | kept caret + committed package-lock.json. Say which | installer
[G8 / Build] The owner's done-when lines leave edge rules unstated (may one client hold two seats in a class? refund under 24h?). Step 1 doesn't ask for them | B2/B5 prompts say "ask Robin, don't guess"; not asked during install. Consider asking edge rules per acceptance line in Step 1, or say they're deferred | installer
[Step 2.4] status.mjs runs the gates, so "before" is cheap only because no gates exist yet; the "after" row runs check.mjs + tripwire.mjs (several seconds). Fine now, worth noting for brownfield | none needed yet | installer (note)
[run] One shell command (`node … ; echo EXIT $?`) was refused by the sandbox allowlist; rerun without `$?` worked | none: environment, not the method | neither
[Step 6] Cold-reader check done by the installer itself (headless) | as INSTALL.md says: METRICS.md records "cold reader: self-check only, not independently verified" | none (by design)
[G9] `.claude/` is protected headless, so adapters went to harness/adapters/claude/ with a Finish setup item | as INSTALL.md says | none (by design)
```
