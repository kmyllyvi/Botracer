# Gap log: installer v0, greenfield bed (Slotwise), 2026-10-01

Format: `[step] what happened | what it should have done | fix in installer or target?`
Cycles: **1** (single run, no wipe-and-rerun). Owner calls: 3 batched `ask-owner` calls.
Hand edits in the target: **none**.

```
[Step 0] Asked the 22.18 yes/no as Q8; owner answered "Node v22 or later is on every machine" | a yes/no/don't know on the first ask; it cost a second round-trip, and the answer was then "don't know" | installer: put the 22.18 question as its own line with the three answers only, and say up front that "v22" can't be read as yes
[Step 0] "Is node there for everyone who commits?" (row I hook precondition) has no numbered question of its own on greenfield; read it from the owner's "v22 or later on every machine" | ask it explicitly, or say in INSTALL.md that the Node-version answer settles it | installer
[Step 0/1] Hook switched on: owner said yes and node is on every machine; 22.18+ is "don't know", so on some machine the hook may refuse every commit (check.mjs exits 1 below 22.18) | INSTALL.md doesn't say whether "don't know" on 22.18 should keep the hook off | installer: decide; I took "on" plus a Finish setup item to confirm versions
[Step 1] Row B: stated Anthropic bills in USD to the owner; that is the installer's knowledge, not the owner's | INSTALL.md says "in the provider's billing currency" but gives no source for it | installer: name where the billing currency comes from (provider docs, or ask)
[Step 1] Worst silent break for bookings answered "I don't know"; INSTALL.md says where a *to ask* "done when" goes, not a *to ask* worst break | a defined home | installer: say it becomes a Decide item (I made it D6)
[Step 1] Alert service is never asked; G10 guesses a Slack-compatible webhook and the runbook calls it a guess | ask the owner which service failures should reach, alongside the named owner | installer: add to Step 1 on greenfield
[Step 1] Asked row D decisions in the same call as the assessment confirmation (the lookup was already clear from the answers) | fine; but N81's "re-read after the confirmation" had nothing to redo | installer: none; note that batching D with confirmation saves a call
[G1] No guidance on whether to write a biome.json; ran Biome 2 on its defaults (recommended rules) | say "no config: defaults" or give one | installer
[G8] Build cap of five forced out a real-payment-provider integration item (it waits for D2 and D4) | say whether items that wait on decisions count towards the cap | installer
[G10] PERSONAL redaction is by field name only; S3's input is free text from customers, the main carrier of emails and phone numbers, so values go to the log unredacted | G10 should ask for value-pattern redaction where a step reads free text (row L) | installer (I added backlog H8 and a METRICS blind spot)
[G9] Claude Code adapters written to harness/adapters/claude/ because .claude/ is protected headless; copy command is a Finish setup item | as INSTALL.md says | none
[Step 5] All 14 seeds caught on first run; added an "is it really an error" check to the lint-error seed, mirroring the warning-seed check INSTALL.md asks for | INSTALL.md only asks the warning seed to be checked | installer: ask both, or a lint "error" seed that's only a warning goes unnoticed if Biome changes defaults
[Step 6] Removal repoints typecheck to `tsc --noEmit`, duplicating tsconfig's noEmit | harmless | none
[sim] One shell command (gate output piped to tail plus `echo EXIT=$?`) was refused by the sandbox; plain reruns worked | — | sim harness, not installer
```
