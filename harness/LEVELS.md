# Levels

> Looked up in `docs/LEVEL-TABLE.md` by the installer, 2026-11-07, from the answers in
> `ASSESSMENT.md` (Kimmo, attended). The table decides; this file only records which rows fired.
> Budget: under €200 a month (the Team seat). Volume read by its upper bound where the loop will
> raise it.

| # | Step | Marks | Model | Attended | Volume (month) | Request in | Rows fired | Level |
|---|---|---|---|---|---|---|---|---|
| B1 | Push to GitHub | irreversible, confidential | no | no (accepted, row D) | < 100 | — | A, D *(accepted)*, E, G, I | **L1** |
| B2 | Sim run | money | yes | no (accepted, row D) | ≥ 100 | no | A, B, C, D *(accepted)*, F, G, H, I | **L1** |
| B3 | Grading | none | no | no (runs at the end of a sim) | ≥ 100 | — | A, F, G, I | **L1** |
| B4 | Installer run on a real target | irreversible, confidential | yes | yes (the target's owner) | < 100 | no | A, B, C, E, I | **L0** |
| B5 | Agent edit session | confidential | yes | no, in loop mode | ≥ 100 | yes, in loop mode | A, B, C, E, F, G, H, I, L | **L1** |
| B6 | Eval and dashboard | none | no | yes (by hand) | < 100 | — | A, I | **L0** |

*Confidential* is read as personal data for the lookup (fires E). Gaps S0-G6, S0-G8.

## What the fired rows ask for, here

| Row | Control | How it lands on Botracer |
|---|---|---|
| A | Off switch, manual fallback, named owner, runbook | `RUNBOOK.md`; owner Kimmo |
| B | Provider spend limit | The Team seat's usage limit is the cap; there is no API key to limit. Gap S0-G12 |
| C | 5+ confirmed cases, replay on every prompt change | 7 confirmed sim cases; `replay.mjs`; `INSTALL.md` is the prompt |
| D | Approval before an irreversible or money step | **Accepted risk** on B1 and B2 (Kimmo, revisit 2026-11-15); warns, never blocks |
| E | Scopes, retention, data agreement | Doesn't fit an owner-only repo; read as the private-name check. Gap S0-G8 |
| F | Traces and cost per run in one place | Sims already log cost per run in `sim/results.log`; agent sessions don't yet |
| G | Failure alert to a named human | An unattended sim or loop item that fails must reach Kimmo |
| H | One path for all model calls | Not possible through a subscription CLI (no base URL to change). Gap S0-G12 |
| I | Ratcheted gates | `ratchet.mjs` (shellcheck, `node --check`), 33 known findings frozen |
| L | Read-back on requests read later | The loop shows its reading of each goal, item or answer where it was written |
