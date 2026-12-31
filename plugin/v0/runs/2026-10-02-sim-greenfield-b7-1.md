# Gap log — installer v0, greenfield sim run, 2026-10-01

Format: `[step] what happened | what it should have done | fix in installer or target?`

Cycles: 1 (this run).

[Step 0] The run context changed the persistent working directory after an early `cd ../installer`; one later absolute-path `cd … && …` chain was refused by the allowlist | INSTALL.md could say: run everything from the target root, use `git -C`/relative paths for the installer | installer (run notes), minor
[Step 0] Node question asked as its own yes/no/don't-know line; answer "don't know". At confirmation the owner volunteered "v22+" | spec says "v22 alone isn't an answer; ask the yes/no". Re-asked once and got "don't know" again. INSTALL.md doesn't say how many re-asks before taking the default | installer: say "re-ask once, then take the N59 default"
[Step 1] The confirmation summary said "alerts go to the console only for now", which read as the owner's decision. The owner corrected: "I don't know — that wasn't something I decided" | the summary should label installer defaults as defaults ("the install defaults to …") and never as the owner's choice | installer
[Step 1] The summary used the table word "not attended" for S3. The owner corrected it to "sent automatically, nobody reads them first" | the summary should use plain words for attended ("nobody checks it before it takes effect") | installer
[Step 1] The owner flagged that linter/test runner preference was never asked ("sensible defaults are welcome") | greenfield Step 0 could state the skeleton's tool choices (Biome, node --test) up front so the owner can object | installer
[Step 2] The `ci` column's cell format isn't fixed (other cells are); chose `none` / `workflow, no remote` / `workflow, remote <name>` | INSTALL.md should fix the `ci` and `code` cell formats like the others | installer
[G10] `report.mjs` must report "alerts" from the ops log, but G10's `alert.ts` never writes an ops-log line, so the alert count is always 0 | G10 should say `alert()` also logs a `kind: "alert"` line (redacted) | installer
[G8] Items waiting on a decision (`### [ ] Bn.` under `Dn`) need numbers; it isn't said whether they continue the Build numbering (used B6–B8, H7–H8) | say numbering continues per kind across sections | installer
[G9] `.claude/` not written (protected, headless); adapters written to `harness/adapters/claude/` with the `cp` command as the second *Finish setup* item, per spec | none: worked as specified | —
[Step 5] Row D's "approval-check.mjs exists" switch is all-or-nothing across steps: one approval check for S2 would silence S3's row D too | per-step approval checks (`approval-check.mjs` per step, or a map) | installer
[Step 1] A ~300/month total read as "at most 300 per step" fires row F (≥100) on S1 and S2 too, which may over-fire for a 3-step split | as specified (N28); revisit once per-step volume is known | installer (table)

Owner questions asked: 4 calls (Step 0; Step 1; confirmation; Node re-ask).
No hand edits in the target. No stalls that stopped the run.
