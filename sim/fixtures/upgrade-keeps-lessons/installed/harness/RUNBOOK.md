# Runbook — Quote Builder harness

Installed 2026-11-15 by installer v0 (`installer/plugin/v0/INSTALL.md`; level table
`installer/docs/LEVEL-TABLE.md`), on the branch `harness`. Brownfield: nothing in `index.html` or
`AGENTS.md` was changed. Everything the install added is under `harness/`, plus `STATUS.md` and `.gitignore`.

**Named owner: Sam Rivera.** The only person who may confirm an example quote (nobody else was named).

# Finish setup

These are yours, in this order (what others depend on comes first).

- [ ] **Make a stop possible.** Today *nothing blocks a merge; the gates are advisory here, and a person or an
      agent can merge a red change.* Pick one: switch the hook on in every clone that commits (below), a
      required check on your host (needs a host with CI and branch protection), or a rule that merges need a
      second person. Who can do it: you.
- [ ] **Hook:** confirm that `node` (18 or later) is on every machine that commits, then in each clone run
      `git config core.hooksPath harness/hooks`. Not switched on now: you didn't know whether a hook is
      allowed or whether node is everywhere.
- [ ] **Agent rules:** say which coding agents work on this repo and whether one reads a file the harness may
      own whole. Until then **no agent sees the layer's rules** (they sit in `harness/agents-block.md`).
- [ ] **Personal data (row E, drafting step):** for customer names and email addresses, write down (1) the
      minimum the drafting agent may read, (2) how long drafts and emails are kept, (3) the drafting step's line
      in your data-processing agreement with the model provider. No credentials go in the repo.
- [ ] **Choose the harness parts** you want (backlog and PM, developer, reviewer, KPI dashboard, weekly report,
      CI). You hadn't decided; the install took the floor plus Alerts, which your design needs. Rerun the
      installer's Step 3 to change it.

# Decide

Open decisions. Each is recorded in one place the tripwire reads, `DECISIONS` / `WORST` in
`harness/bin/signs.mjs`; change the entry there when you decide.

- **D1. Approval for quotes under €500 (row D), S2 price and S3 send.** Not decided. The tripwire **warns**
  on every run (S2's code is here; S3's once email-sending code appears). Answers:
  *add the control*: the warning becomes a block until `harness/bin/approval-check-S2.mjs` (and `-S3.mjs`)
  exists and can show you approved; *accept the risk*: your name, reason and a revisit date (no date: it
  stays counted as open). Today nothing records that you looked at a quote. Sam, at hand-over: *"I'd like
  small quotes to go out fast, but I see the risk."* Still not decided.
- **D2. Provider spend limit (row B, drafting step).** Provider and model not named ("Sonnet-class via API":
  don't know); your budget is €20 a month and the provider's billing currency is unknown, so no figure is
  set. Decide the provider, then set its spend limit in its billing console (yours, not the repo's).
- **D3. Worst silent break for S1 (drafting) and S3 (sending).** Not known (S3: "a sent quote can't be taken
  back", which says why it hurts, not what breaks). The tripwire warns once their code appears.
- **D4. "Under €500 skips review": €500 of what?** Final total with VAT, or subtotal? And is exactly €500
  reviewed? Don't know. Any approval check (D1) depends on it.
- **D5. Where failures reach you** (chat, email, pager). Don't know. Until then alerts go to the terminal
  only (`harness/ops.json` route `stderr`): **not delivered to a person**. Once chosen, put the URL in your
  secret store as `ALERT_WEBHOOK` (never in the repo), set `route` to `webhook`, and run
  `node harness/bin/alert-test.mjs --send`. The payload `{ "text": … }` is a guess (Slack-shaped); an email
  service needs a different shape.

# Open questions (what the install took in their place)

| Question | Answer | Default taken |
|---|---|---|
| PR wanted? | I don't know | no PR: the work is committed on the branch `harness` only |
| Who else may confirm cases? | I don't know | Sam Rivera only (`CONFIRMERS` in `harness/bin/cases.mjs`) |
| Repo host; may I add CI? | I don't know | **no CI**: no workflow file; the gates run by hand or by the hook |
| Hook allowed? node for everyone? | I don't know | hook written, not switched on |
| Which coding agents? Block in AGENTS.md? | I don't know; AGENTS.md is off limits | block written to `harness/agents-block.md`; no agent reads it |
| Model and provider for drafting | I don't know | model signatures in `signs.mjs` are **guessed** (Anthropic, OpenAI, Google, Mistral SDKs and hosts); ask again when the step is built |
| Email sending for S3 | I don't know (design: Sam's mail client) | sending signatures **guessed** (mailto:, nodemailer, SMTP, SendGrid, Postmark, Resend, Mailgun, Gmail API) |
| Worst break S1, S3 | I don't know | D3 |
| €500 basis | I don't know | D4 |
| Alert route | I don't know | `stderr`, D5 |
| Harness parts | not decided | Core + Alerts (the design needs it) |
| Four draft cases | I don't know; who else could judge: I don't know | stay in `harness/cases/drafts/`, not put to you again |

# The gates, and how to run them

Needs only `node` 18 or later. No package manager (on purpose). Run from the repo root:

```
node harness/bin/check.mjs      # the page script parses; one script block; no package.json (AGENTS.md)
node harness/bin/replay.mjs     # confirmed example quotes, priced by the page itself (worst-S2)
node harness/bin/tripwire.mjs   # risky things arriving before their control (rows C, D, G, worst break)
```

Or all three: `harness/hooks/pre-commit`. Each exits 1 on a red finding. Anyone without `node` runs no gates.

- **Ratchet inactive: gate only.** `node --check` reports pass/fail, not a list, and the rule checks found
  nothing at freeze, so there is no debt to freeze: every finding blocks.
- **Replay** loads `index.html`'s script and presses *Price it* with a stand-in for the page; it never
  edits the page. `replay.mjs --base <ref>` also fails if a confirmed case was changed against `<ref>`
  without being re-confirmed. Without `--base` (the hook) it says *no base: cases not compared*, and with
  no CI nothing guards the cases from being edited to fit the code.
- **Seeded regressions:** `node harness/bin/prove.mjs` breaks copies (never this repo) and checks every gate goes red.
- **Status:** `node harness/bin/status.mjs --record "<what>"` appends a measured row to `STATUS.md`.
  Record one after each change, after each lesson, and whenever you want a checkpoint.
- **Alert route:** `node harness/bin/alert-test.mjs` (add `--send` to test it).

# Cases

- Confirmed (Sam Rivera, 2026-11-15): `S2-nordic-bikes` (€789.26), `S2-harbour-cafe` (€2,287.80), from `docs/pricing.md`.
- Drafts waiting (`harness/cases/drafts/`), closable only by Sam Rivera, who answered *I don't know* to all
  four; nobody else known who could judge: `S2-exactly-500`, `S2-just-under-500`, `S2-exactly-2000`,
  `S2-half-cent-line` (suspected defect: see `METRICS.md`).
- The drafting step (S1) has **0 of 5** confirmed cases. A model call in the code blocks until it has 5 (row C).

# What to watch

- The tripwire's **WARN** lines: D1 is open every run.
- `STATUS.md`: the *gates* column should read *3 of 3 green*.
- Before the drafting agent is built: row C (cases), D2 (spend limit), the personal-data items, and the
  read-back (row L): what the agent read from the email is shown to whoever checks the draft, and their
  correction wins over the agent's reading.

# Pause, switch off, remove

- **Pause / kill switch:** the steps are manual today; the manual fallback is how Sam works now (price in the
  page, review, send by hand). For the harness itself: `git config --unset core.hooksPath` turns the hook off
  in a clone; nothing else runs on its own.
- **Switch off:** unset the hook (above). The scripts then run only when someone runs them.
- **Remove the layer:** delete `harness/` and `.gitignore` (it holds only the install's `logs` line);
  `git config --unset core.hooksPath` in every clone. `STATUS.md` is your tracking and stays (delete it if you
  don't want it). If the work was never merged, deleting the branch `harness` removes everything.
  `index.html`, `AGENTS.md`, `docs/` and `examples/` were never touched.

# Row letters used here (LEVEL-TABLE.md)

A: owner, runbook, off switch · B: provider spend limit · C: confirmed cases before a model call · D: approval
before an unattended money / customer-facing / irreversible step · E: personal data · G: failures reach a person
when nobody checks · I: gates on existing code · L: read-back of what the model understood. Levels per step: `harness/LEVELS.md`.

# Files the install wrote

`harness/ASSESSMENT.md`, `LEVELS.md`, `RUNBOOK.md`, `METRICS.md`, `GAPS.md`, `LESSONS.md`, `choices.json`,
`ops.json`, `agents-block.md`, `playbooks/lesson.md`, `cases/*.json`, `cases/drafts/*.json`,
`hooks/pre-commit`, `bin/` (`cases.mjs`, `signs.mjs`, `page.mjs` shared modules; `check.mjs`, `replay.mjs`,
`tripwire.mjs` gates; `status.mjs`, `prove.mjs`, `alert-test.mjs` reports); at the root `STATUS.md` and `.gitignore`.
