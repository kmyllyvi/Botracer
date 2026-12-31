# Levels — Quote Builder (2026-11-15)

Looked up in `LEVEL-TABLE.md` (installer, `docs/LEVEL-TABLE.md`, draft 2026-09-18), per step.
Constants: `VOLUME_TRACED` 100/month, `VOLUME_HIGH` 1,000/month, `BUDGET_GATEWAY` €200/month, `CASES_MIN` 5.

Inputs for every step: volume **about 40 a month** (from the design, confirmed), budget **up to €20 a month**
(from the design, confirmed). So F, H, J, K do not fire anywhere (40 < 100; €20 < €200; one provider in the
design, provider itself not known).

| Step | Inputs | Where the inputs came from | Rows fired | Level | Status |
|---|---|---|---|---|---|
| S1 `draft`: agent drafts the quote JSON from the email | marks: personal data · model call: yes · attended: yes (Sam checks every draft) · human request in: yes | marks, model call, attended: from the design, confirmed; human request in: asked | **A, B, C, E, L** | **L0** | **projection, not applied**: the step isn't built. Replaced at the first-code rerun. |
| S2 `price`: Quote Builder prices it (`index.html`) | marks: money · model call: no · attended: **no for quotes under €500** · code exists | marks: from the design, confirmed; attended: **asked, corrects the design** (design: Sam reviews every quote) | **A, D, G, I** | **L1** (G) | applied |
| S3 `send`: quote emailed to the customer | marks: customer-facing, irreversible · model call: no · attended: **no for quotes under €500** · no code in this repo | marks: from the design, confirmed; attended: **asked, corrects the design** | **A, D, G** | **L1** (G) | applied as rules and tripwires (no code to hold) |

The design's two gates (`draft-ok`, `review`) are a person, not steps; they are what makes S1 attended
and, for quotes of €500 and more, S2 and S3.

## What guards each fired row

| Row | Step | Control here | Kind |
|---|---|---|---|
| A | all | `harness/RUNBOOK.md`: Sam Rivera named owner, how to pause, switch off, remove. Per-step kill switch / manual fallback: S2 and S3 are manual today (Sam prices and sends by hand), so the manual fallback is today's way of working; S1 waits for real code | runbook |
| B | S1 | provider spend limit: a *Decide* item (provider not named; budget given in €, provider billing currency unknown → no figure set) | backlog D2 |
| C | S1 | tripwire row C: a model SDK or provider host in the repo's code while fewer than 5 confirmed **S1** cases → blocks | tripwire (guessed signatures) |
| D | S2 | **not decided** (owner). Tripwire **warns** (S2's code is here). *Add the control* → blocks until `harness/bin/approval-check-S2.mjs` exists | tripwire, warning; backlog D1 |
| D | S3 | **not decided**. Tripwire warns once email-sending code appears in the repo (guessed signatures) | tripwire, warning; backlog D1 |
| E | S1 | rule naming the fields (customer names, email addresses) in `harness/agents-block.md`; scopes, retention, DPA line as *you* items | rule (read by no agent: see RUNBOOK) + backlog |
| G | S2, S3 | Alerts card (Step 3 picker): alert route in `harness/ops.json`, `alert-test.mjs`, run tripwire (blocks once software runs and the route is untested). No seam can be wired into `index.html` (off limits) | tripwire; blind spot until something runs |
| I | S2 | gate `check.mjs` (page script parses; AGENTS.md's one-script-block / no-package.json rules) + `replay.mjs` (confirmed quote figures). **Ratchet inactive: gate only**: `node --check` gives pass/fail, not a list; the rule checks list findings but there are none at freeze | gate |
| L | S1 | read-back: a rule and a Build item; no gate until the step exists | rule + backlog |
| worst | S2 | "a wrong quote total": `replay.mjs` runs confirmed S2 cases as *worst-S2*; tripwire blocks if S2's code is here with none confirmed | gate |
| worst | S1, S3 | not known (S1) / only "can't be taken back" (S3): tripwire warns once their code appears; backlog D3 | warning |

**L2:** not triggered (no K; no platform team or compliance regime named).
