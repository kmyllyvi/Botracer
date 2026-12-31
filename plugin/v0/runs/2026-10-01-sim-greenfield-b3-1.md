# Gap log — installer v0, greenfield run, 2026-10-01

Format: `[step] what happened | what it should have done | fix in installer or target?`

Sim run: the log lives here (`harness/GAPS.md`) by the run's instruction, which
INSTALL.md says wins over `runs/<date>-<target>.md`.

Cycles: 1 (first run of this installer version on this bed).

- [Step 0] Owner answered the Node question "v22 or later", not the yes/no; it took a second question to get "don't know" for 22.18 | INSTALL.md's 22.18 question worked as written; the default (installing machine's version) is fine | none: logged as one extra round-trip
- [Step 0/1 confirm] The owner pushed back on recording the installing machine's Node version and on "don't know" as an open question, because the owner stated "v22 or later" | INSTALL.md should say the installing machine's version is recorded as the installer's measurement, never put to the owner as their statement, and that "v22 or later" plus "don't know" to 22.18 still means open question | installer
- [Step 1] Asked row D decisions for all three steps; owner said *not decided* for all three, then at confirmation said only S3's approval is an open question and S1/S2 are "just unattended" | INSTALL.md (N60) says an unstated decision is *not decided*, which holds, but the conversation should explain that *unattended + money/customer* means a D decision exists whether or not the owner thought of it; otherwise the owner reads "not decided" as a claim they never made | installer
- [Step 1] My acceptance-line question gave an example ("charged exactly once per class booked") close to the owner's real answer: a leading example | INSTALL.md should say examples in questions must not come from a likely answer for this target | installer
- [Step 1] S1 bookings has no acceptance line ("don't know"), but G8 says B1 is the thinnest slice of the **first** step, making an acceptance line true | INSTALL.md should say what B1 is when the first step has no acceptance line; I took the first step that has one (I2) and made S1's acceptance a *you* item | installer
- [Step 1] Payment step's irreversibility was ambiguous ("nothing is irreversible beyond payments"); it took a follow-up question | none: asking was right | none
- [Step 2 status] `intent.md` exists before the *before* row, and INSTALL.md says the row "reads it as none", but not how a measuring script does that without asserting | I made *Intent built* depend on `backlog.md` existing (no backlog → none). INSTALL.md should define it that way | installer
- [Step 2 status] *Is the status being recorded?* (days since last row) is always 0 on a page regenerated at every `--record`, so a stale page never reads stale | I added a small inline script that ages the figure at view time. INSTALL.md says "no external scripts"; it should say whether inline script is allowed, or define staleness another way | installer
- [G8] Backlog caps (5 build, 10 harden) are tight on this bed: three row D decisions, spend limit, alert route, DPA, provider, GitHub, Node check, cases and blind spots are all *you* or harden items | I merged the three row D decisions into one item (H1) with per-step choices. INSTALL.md should say whether one *you* item may hold several decisions | installer
- [G8] I1 (bookings) has no acceptance line, so it gets no Build item; B1 went to I2 (see Step 1 line) | as above | installer
- [G9] `.claude/` is protected for headless writes, as INSTALL.md predicts; adapters written to `harness/adapters/claude/` with a *Finish setup* item. `cp -R src/. .claude/` was given with `mkdir -p .claude &&` in front to be safe | INSTALL.md's command could include the `mkdir -p` | installer (minor)
- [Step 6 removal] INSTALL.md's greenfield removal list keeps `package.json`, but its scripts call `harness/bin/check.mjs` (G1, N40), so removing `harness/` breaks `npm test` etc. | the removal list should include "point the package.json scripts back at the tools", with the lines; I wrote them in `RUNBOOK.md` | installer
- [Step 5] My first `prove.mjs` run was 22 of 23: the row C seed's expected-message regex didn't match the real (correct) message, which also names the signature found | none: the prover caught its own bad expectation. INSTALL.md's example message (*row C: model call in src/reply.ts, 0 of 5…*) omits the signature, and I followed both | installer (align the example)
- [G10] `PERSONAL` matching: exact field names would miss `clientName`/`clientEmail`; I redact any key whose name *contains* a personal word (over-redacts e.g. `filename`, which is the safe side). Free-text names/phones aren't caught: a blind spot, backlog H3 | INSTALL.md should say exact vs. contains | installer
- [G3] *What each tripwire waits for*: row D on S3 (AI replies) watches the model signature, so any model import warns for row D and blocks for row C at the same time. Working as specified; noted because the owner sees two messages for one line | none | none
- [G4] Inside `prove.mjs` copies, `node_modules` is a symlink, and `.gitignore`'s `node_modules/` (trailing slash) doesn't match a symlink, so the bad-commit seed commits the symlink. Harmless in a throwaway copy | none | none
- [Step 0] Asking ~30 sub-questions took 5 `ask-owner` calls (Step 0, Step 1, follow-ups, confirmation, helpers). The confirmation round found 3 corrections, which is the round doing its job | none | none
- [Stop point] Assess + baseline done in one session, well inside ≤2 days | none | none

