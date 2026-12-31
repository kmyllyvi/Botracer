# Assessment

> Written by the installer (`plugin/v0/INSTALL.md`), attended, 2026-11-07. Owner: Kimmo.
> Target: Botracer, the installer half of the bundle (Workflow Designer + Botracer installer,
> two repos linked by the `gate-and-ledger/v3` design contract). Branch `sprint/00`.

## Step 0: before anything

| # | Question | Answer | Source |
|---|---|---|---|
| 1 | What may I change? | Anything in the bundle, catalogue included (`plugin/`, `template/`, `constitution/`). Commits on `sprint/00`, nothing pushed. Out of scope as not part of the bundle: client repos and the client material in `private/` and the untracked `docs/pipelines/` client files. | Kimmo: "nothing is off-limits within this bundle. I own it completely" |
| 2 | What runs this project? | Built and tested irregularly, by prompting agent sessions. No routine run of the sims or `eval/` tests. | Kimmo: "irregular, promts" |
| 3 | Package manager / task runner? | *Don't know.* Default taken: the installer's own look, no package manager at the root and `uv` for `eval/` only, so the checks need no package manager. Open question in `RUNBOOK.md`. | Kimmo: "don't know"; default is the installer's measurement |
| 4 | What is already enforced? | Nothing: no CI, hooks, linters or review rule. | Kimmo (picker): "Nothing, nothing stops it" |
| 5 | Who owns this, who else may confirm cases? | Kimmo, alone. | Kimmo: "I own it completely" |
| 6 | Hosting, CI, may I add CI? | GitHub (`origin`). CI later: a *Finish setup* item, not added now. | Kimmo (picker): "Hook yes, CI later" |
| 7 | Where does a red check stop a merge today? | Nowhere. Said plainly in `RUNBOOK.md` and `METRICS.md`, with a *you* item for a merge stop. | Kimmo (picker): "Nothing, nothing stops it" |
| 8 | Git hook allowed? `node` for everyone who commits? | Hook yes, on in this clone. Node v26.0.0 here (installer's measurement); other machines Kimmo commits from are a *Finish setup* item. | Kimmo (picker): "Hook yes" |
| 9 | Coding agents and their instructions | Claude Code. A new `AGENTS.md` with one marked `BEGIN:harness` block. | Kimmo (picker) |
| 10 | Worst silent break | A private source or client name reaching a pushed file or the history on GitHub. | Kimmo (picker): "Private name on GitHub" |

**Context the owner gave:** no production, no users. Recorded as the owner's statement; risk
marks are still asked per step in Step 1, not inferred.

## Step 1: assess *(draft, for the owner to confirm)*

**What it does.** Botracer is the installer half of the bundle: a written install conversation
(`plugin/v0/INSTALL.md`) that an agent follows on a target repo, the catalogue it installs from
(`template/`, `constitution/`), the method docs, and the machinery that tests the installer
(simulated installs in `sim/`, a Python eval layer in `eval/`, a dashboard preview).

**How the logic can be reached from outside.** A CLI: `sim/run.sh <fixture>`, `node sim/grade.mjs`,
`node dashboard/build.mjs`, `botracer-eval` (Python). The installer itself has no code to reach:
it is a document an agent reads.

**How it is built today.** Agent sessions prompted by the owner edit docs and scripts, irregularly
(Step 0 Q2). Wrapped, not replaced.

**The build loop.** Agent-driven: the owner specs in conversation, Claude Code writes, nobody
checks mechanically. The owner reads and commits (asks before each commit).

### Steps *(proposed by the installer; marks asked, not inferred)*

| # | Step | Calls a model | Today |
|---|---|---|---|
| B1 | **Push to GitHub**: commits leave the machine for `origin` | no | Owner, by hand |
| B2 | **Sim run**: `sim/run.sh` runs the installer headless on a fixture, a second model plays the owner | yes (installer + owner model, `SIM_BUDGET_USD` default $6/run) | Owner starts it; unattended while it runs |
| B3 | **Grading**: `sim/grade.mjs` turns a sim run into pass/fail checks and a `results.log` line | no | Runs at the end of B2 |
| B4 | **Installer run on a real target**: an agent follows `INSTALL.md` on someone's repo | yes | Attended: an owner answers |
| B5 | **Agent edit session**: Claude Code changes docs, spec, scripts in this repo from the owner's prompts | yes | Owner prompts and reads |
| B6 | **Eval and dashboard**: `botracer-eval ingest/compare/report`, `dashboard/build.mjs` | no | Owner, by hand |

### Risk marks *(confirmed by Kimmo, 2026-11-07: "Yes, that's it"; the installer's reading)*

| # | Step | Marks |
|---|---|---|
| B1 | Push to GitHub | irreversible, **confidential** |
| B2 | Sim run | money |
| B3 | Grading | none |
| B4 | Installer run on a real target | irreversible, **confidential** |
| B5 | Agent edit session | **confidential** (local, undoable until pushed) |
| B6 | Eval and dashboard | none |

**Confidential** is not in the level table's vocabulary (money, customer-facing, irreversible,
personal data). For the lookup it is read as **personal data**, which can only fire more rows. Gap
S0-G6.

**Measured, not asked yet:** about 120 sim runs in six weeks (`sim/results.log`, 2026-09-24 to
2026-10-27), about 30 commits a month, and pushes every week or two (`origin/develop` reflog).

### Who checks before it takes effect *(Kimmo, 2026-11-07, picker)*

| # | Step | Attended | Owner's words |
|---|---|---|---|
| B1 | Push to GitHub | **No person.** Pushes when the gates are green and the Reviewer agent approves. | "on gate green and reviewer agent approves - no human needed" |
| B2 | Sim run | **No person per run.** A confirmed sprint budget is the control. | "Sprint budget is enough" |
| B4 | Installer run on a real target | Yes, the target's owner answers (by the spec's design) | not asked separately |
| B5 | Agent edit session | Attended today (Kimmo reads before each commit); **not attended in loop mode** | "Attended now, not in loop" |

**Volume:** the measured figures (about 80 sim runs a month, about 30 commits, a push every week
or two, one or two real installs) are expected to **rise with the loop**. Read by the upper bound,
which can only fire more rows. Kimmo: "Expect more with the loop".

**Row D fires** on B1 (irreversible, no person before it) and B2 (money, no person per run). The
owner's decision on each is asked next.

### Row D decisions *(Kimmo, 2026-11-07)*

| # | Step | Decision | Reason | Revisit |
|---|---|---|---|---|
| B1 | Push to GitHub | **Accept the risk.** `sprint/NN` is pushed automatically when the gates are green and the Reviewer agent approves. `develop` changes only when Kimmo merges. | Owner-only project, no production, no users; the private-name gate and the Reviewer replace a person. | Sprint 2 review, 2026-11-22 (kept 2026-11-15) |
| B2 | Sim run | **Accept the risk.** No per-run go-ahead inside a confirmed sprint budget; over it, the loop stops and asks. | The budget cap is the control. | Sprint 2 review, 2026-11-22 (kept 2026-11-15) |

The warning stays on both (LEVEL-TABLE, N35). **Precondition the installer sets:** automatic push
stays off until the private-name gate exists and has been shown red on a planted name and green on
the clean tree. Until then nothing is pushed (Sprint 0 ground rule 1).

### Human request in, personal data *(Kimmo, 2026-11-07, picker)*

- **Human request in: yes, in loop mode.** Agent sessions read goals, backlog items and answers
  Kimmo wrote earlier (row L fires on B5). Sims read a fixture, and a real install has its owner
  present, so no for B2 and B4.
- **Personal data stored: none.** `PERSONAL` is empty. The *confidential* mark read as personal
  data still fires row E; minimum scopes, retention and a data-processing agreement don't fit an
  owner-only repo. Logged as a gap (S0-G8), not asked of the owner.

**AI budget:** the Team seat only, under €200 a month; sims run on the subscription. Kimmo (picker).

**Confirmed** by Kimmo, 2026-11-07, on the plain five-line version (what happens, what could go
wrong, what checks it) after the first summary was unreadable (S0-G10).
