# Gap log — installer v0, greenfield sim run, 2026-10-01

Cycle 1. Format: `[step] what happened | what it should have done | fix in installer or target?`
Owner questions asked: 4 calls (Step 0; Step 1 planned steps; follow-ups on
volume/row D/acceptance/USD; confirmation). No hand edits in the target.

- [Opening/Step 0] The opening says questions come "one at a time", but N42 allows numbered batches and the headless prompt asks to batch; both were done by numbering | the opening should say "a few numbered questions" | installer
- [Step 0] Asked about the Node version; owner said "v22 or later, patch unknown" — the yes/no form worked, the *don't know* default (installing machine's version, v26) was taken. But the installing machine says nothing about the owner's laptop: here they are the same machine, in general not | the default should say "only if the installing machine is one that commits", else keep `>=22.18` and rely on `check.mjs`'s refusal | installer
- [Step 1] Volume asked per step; owner gave only a 300/month total. N28/N61 handled it (each step read as ≤ 300). Fine, but the per-step question cost a round trip that predictably returns the total | ask "per step, or a total if you only know that" in one go | installer
- [Step 1] Personal-data fields: *don't know*. Per N68 none were added, so G10's redacting log has an empty `PERSONAL` list and redacts nothing; the row E "test proves it" can only test the mechanism with an explicit list. INSTALL.md doesn't say what to do with an empty list | say: empty list is a blind spot in METRICS, a Decide item, and the test passes the list explicitly (what was done here); or ask the field question with "which client details will you keep" phrasing | installer
- [Step 1] Row B: budget in EUR, Anthropic bills in USD, conversion *don't know* → no figure, Decide item D5 (per N79/N88). Worked as written | none | —
- [Step 1] The three-word row D question needed the step names; INSTALL.md says "for each step where row D would fire", but row D's firing depends on attended, which was *haven't decided* for S3, so it had to be computed before asking | note the order: compute attended defaults (N44) before the row D question | installer
- [Step 1] Asked "how will you know it works?" for `intent.md`'s *done when*; INSTALL.md G8 needs it but Step 1 never lists it as a question | add *done when* per planned step to Step 1's empty-repo question list | installer
- [Step 2] status.mjs must run gates "and whether each passes now", but the tripwire's warnings (row D) aren't a column; put as "(n warnings)" inside the `gates` cell | name where open warnings go in the fixed columns | installer
- [Step 2] The scorecard's *Do we know what a run costs?* needs cost lines from the ops log, but the scorecard "reads only these columns" and no column holds cost lines | add a `cost lines` column, or let the scorecard read the ops log | installer
- [G1] `biome.json` isn't mentioned in G1, though G2 talks of "the owner's lint config"; wrote a minimal recommended config | list `biome.json` in G1 | installer
- [G1] `@types/node@22` resolved to 22.20.x, typescript 5.9, biome 2.5; installing machine runs Node 26, CI pins 22.18. The gates were never run on 22.18 itself in this install | prove.mjs can't change Node version; say CI's first run is the only 22.18 check | installer
- [G4] `.gitignore` also got `logs` (G10's ops log is "gitignored") — G1's `.gitignore` line names only `node_modules` | list `logs` in G1 | installer
- [G9] `.claude/` is protected headless; adapters written to `harness/adapters/claude/` with a Finish setup item, as INSTALL.md says. Did not attempt `.claude/` | none | —
- [G9] Codex reads `AGENTS.md`; no adapter. Owner said no to `next`; no playbook, but backlog prompts reference no `next` helper | none | —
- [G10] Row G's tripwire requires `testedOn`, which `alert-test.mjs --send` sets, but the alert service itself was never asked (it needs credentials, so it's a *you* item); the Slack-shaped payload stays a guess | Step 0/1 could ask "where should failures reach you?" without credentials | installer
- [Step 4] Row A's "kill switch · manual fallback" for planned steps: INSTALL.md says the runbook alone; added H7 so it isn't forgotten | say so in INSTALL.md (a Harden item for row A at first code) | installer
- [Step 5] All 22 seeds passed on the first run; nothing in the method forces a seed to be shown failing against a broken gate (a seed whose regex matches nothing would also "pass" if its expectation is negative) | ask prove.mjs to assert each positive seed's message text, which this one does; say so in INSTALL.md | installer
- [Step 6] Cold-reader check could only be a self-check (headless) | as N56 says | —
