# Skill trial: script for Kimmo

> Owner: `hal` · Status: draft for Kimmo, 2026-11-13 · Sprint 1 item S1-5. Publish plan
> `loop/publish/WFD.md` Phase 0c; `backlog.md` BL-018 step 0 and BL-016g. No code.
> The skill is [SKILL.md](SKILL.md). The gate below was proposed by hal and **decided 2026-11-13 by
> the PM** (Kimmo: "PM can decide everything"); Kimmo can change the thresholds.

**The question this answers:** are model-drafted variants worth importing? If they aren't, the MCP
plan changes before any code does (Phase 0 gate).

## Before the session

- **Send two things:** a folder `botracer-designer/` containing `SKILL.md`, and the full
  `designer/index.html` (the dev edition, opened from disk). **Don't** send the online teaser: it
  locks Import and Paste (decision 66).
- **Installing the skill.** In Claude.ai, it's uploaded as a zip of the folder under the Skills
  settings. In Claude Code, the folder goes in `~/.claude/skills/`. I haven't checked the current
  menu names, so try it once yourself first. Fallback: paste `SKILL.md` into a Claude Project's
  instructions.
- Book 60 minutes. Kimmo watches and doesn't help, except when someone is stuck on installing.
- **Keep** the chat transcript, the JSON and any import messages (with the person's permission) in
  `private/`, never in the repo. A real process can name a client.

## Who to pick (two or three people)

- An FDE or consultant who **runs a real process** (their own or a client's) at least monthly. The
  process should have 3 to 8 steps, and they should know roughly who spends how long on each.
- Nobody from this repo, and nobody who has seen the Designer.
- If possible, one technical person and one who isn't.

## The five steps

1. **Install the skill** and open `index.html` in a browser (about 5 min).
2. **Describe a process** to Claude and answer its questions until it delivers a JSON block
   (about 25 min). Kimmo notes every question asked and every figure it guessed.
3. **Import** in the Designer via **File → Paste JSON…**: paste and import. Any note or rejection
   goes back to the chat once (about 5 min).
4. **Look at Compare**: the four levels side by side, with total cost, Δ vs the baseline, human
   touchpoints and handoffs (about 10 min). Let them click around the canvas if they want.
5. **Answer the questions** below (about 15 min).

## Interview questions

1. Before you opened Compare, what did you think this process costs a month? What does the L0
   column say, and which number in it is wrong?
2. Which level would you actually try first, and what would stop you starting it next week?
3. Where did the assistant ask something useful, and where did it guess, or ask something pointless?
4. What did you change on the canvas afterwards, and why?
5. Would you do this again for another process, or for a client? If it cost money, which part would
   you pay for: the design, the prices, the side-by-side comparison, or a report you could pass on?

## Checks per trial: is it "worth importing"?

Mark each one pass or fail per person.

| # | Check | Pass when |
|---|---|---|
| T1 | Imports | Paste shows no "Not loaded" for any of the four documents |
| T2 | Clean | No "with notes", or every note cleared by one paste-back round |
| T3 | Grouped | All four levels (L0 to L3) appear as one workflow in Compare |
| T4 | Baseline is true | The person agrees the L0 steps, people, minutes and counts match what they described, within their own corrections in the read-back. No step invented or missing, and at most 2 figures changed afterwards |
| T5 | Asked, not guessed | Every figure in the documents is the person's, or in the `ASSUMED:` list with their consent. Unasked guesses: 0 |
| T6 | Level rules hold | Kimmo checks the JSON. Approvals: crawl > walk > run. Every run gate or augmented step has `mustStayHuman`. No design pays more human minutes than L0 apart from declared EXTRA. No saving is claimed except as Δ vs L0 |
| T7 | Prices agree | The chat's totals match Compare within €1 per iteration, or the model found its own slip when shown |
| T8 | Plausible | The person names one level they'd actually try |
| T9 | Again | They say they'd use it again (question 5) without being nudged |

**Gate (PM, 2026-11-13):** worth importing if at least 2 of 3 trials pass T1, T3, T4, T5 and T9, and no
trial fails T6.
- If T5 fails, fix the skill and rerun before judging demand: the trial measured the brief, not the
  idea.
- If T1 to T6 pass but T8 or T9 fail, the format works and the value doesn't. That's the finding
  the MCP plan has to answer.

---

## What a good answer looks like (illustrative)

> **Illustrative only.** This is `hal`'s dry run of SKILL.md on a made-up process. It is not a real
> process, a real client or a trial result. The per-run prices are the tool's own placeholders.
> Checked by hand against `validatePipeline` (2026-11-13). The block should import with no
> rejection and no notes, but nobody has pasted it into the page yet. Doing that before the first
> trial is cheap, and worth it.

**What the made-up person said** (after two rounds of questions and the read-back):
- Finance ops, supplier invoice approval: about 120 invoices a month, no sprint, €55 an hour loaded.
  Work waits about 8 clock hours at each pickup.
- Today, all by hand:
  - AP clerk enters the invoice: 6 min.
  - AP clerk matches the PO and codes the GL account: 5 min on average. About 15% don't match
    (18 a month), at about 10 min each.
  - Budget owner approves: 3 min (money).
  - Finance lead releases the payment: 2 min (money, irreversible). This one must stay with the
    finance lead.
- Every PO is approved by its budget owner when it's raised. Payments use the bank details in the
  supplier master, not the ones on the invoice. Invoices may go to a cloud model, and no personal
  data is involved (the suppliers are companies).
- The clerk has a Claude Pro seat (€20 a month). The person doesn't know any per-run model prices
  and accepted the tool's placeholders.
- Checking an agent's entry would take about 2 min. Confirming a suggested match about 2 min on
  average, mismatches included.
- In run, the clerk keeps the mismatches, and that must stay human.

**Assumptions**
- ASSUMED: €0.004 per run for reading and entering the PDF, and €0.03 per run for matching. Both
  are the tool's illustrative placeholders, not quotes.

**Comparison, per month (the tool recomputes; its numbers win)**

| Level | Total | People | API | Seats | Touchpoints | Approvals | Δ vs L0 |
|---|---|---|---|---|---|---|---|
| L0 baseline | €1,760.00 | €1,760.00 | €0 | €0 | 4 | 4 | — |
| L1 crawl | €994.08 | €990.00 | €4.08 | €0 | 4 | 4 | −€765.92 (−44%) |
| L2 walk | €719.08 | €715.00 | €4.08 | €0 | 3 | 2 | −€1,040.92 (−59%) |
| L3 run | €389.08 | €385.00 | €4.08 | €0 | 2 | 1 | −€1,370.92 (−78%) |

Human minutes a month: 1,920 / 1,080 / 780 / 420. No design exceeds the baseline, and there are no
EXTRA minutes. Seats vs API: no document lists a seat, so there's nothing to compare. The clerk's
Claude Pro seat is left out on purpose. Covering the match step with it would replace €3.60 a month
of API, and the seat only pays off from 667 invoices a month (€20 ÷ €0.03, rounded up). At 120,
the API is cheaper.

**Self-challenge (short)**
- *Crawl.* The approval I'd cut is the clerk's entry check. A bad entry nearly always shows up as
  a PO mismatch at the next step anyway. Walk does exactly that cut. Crawl may not merge steps, so
  the check stays here.
- *Walk.* The budget owner's approval duplicates the PO approval. I keep it as walk's one ordinary
  approval because the match agent's error rate is unknown. That's the step run removes.
- *Run.* What breaks without the budget owner is an invoice that matches a PO but shouldn't be
  paid (a duplicate, or a partial delivery). Duplicate detection is a deterministic tool step,
  worth adding if the person confirms they've seen duplicates. I asked about the payment's bank
  details because that's the irreversible risk: they come from the supplier master, so a misread
  invoice can't redirect a payment.
- *Weakest number:* the 2 min to confirm a match in crawl. It's the person's estimate for a job
  they haven't done yet.

**The JSON** (each pipeline carries its own `format` and `subscriptions`)

```json
{ "pipelines": [
  { "format": "gate-and-ledger/v3", "name": "Finance ops › Supplier invoice approval › L0",
    "purpose": "Get each supplier invoice from the AP inbox to a released payment with the right PO match and GL code, paying nothing the finance lead hasn't released.",
    "project": "Finance ops", "process": "Supplier invoice approval", "level": "baseline",
    "runs": 120, "rate": 55, "pickupWaitHours": 8, "currency": "€", "subscriptions": [],
    "nodes": [
      { "id": "inbox", "type": "trigger", "title": "Invoice PDF arrives in the AP inbox",
        "config": { "reasoning": "Stated: about 120 a month; work waits about 8 clock hours at each pickup." } },
      { "id": "enter", "type": "gate", "title": "AP clerk enters the invoice",
        "config": { "manualMinutes": 6, "fields": [ { "label": "Typical role", "value": "AP clerk" } ],
          "reasoning": "Stated: 6 min each, typed into the accounting system." } },
      { "id": "match", "type": "gate", "title": "AP clerk matches the PO and codes the GL account",
        "config": { "manualMinutes": 5, "fields": [ { "label": "Typical role", "value": "AP clerk" } ],
          "reasoning": "Stated: 5 min on average; about 15% (18 a month) don't match and take about 10 min each." } },
      { "id": "approve", "type": "gate", "title": "Budget owner approves",
        "config": { "manualMinutes": 3, "riskMarks": ["money"], "fields": [ { "label": "Typical role", "value": "Budget owner" } ],
          "reasoning": "Stated: 3 min. Policy today, although every PO was approved by its budget owner when raised." } },
      { "id": "release", "type": "gate", "title": "Finance lead releases the payment",
        "config": { "manualMinutes": 2, "riskMarks": ["money", "irreversible"], "fields": [ { "label": "Typical role", "value": "Finance lead" } ],
          "reasoning": "Stated: 2 min in the bank portal; a released payment can't be pulled back." } },
      { "id": "paid", "type": "output", "title": "Payment released to the supplier", "config": {} } ],
    "conns": [ { "from": "inbox", "to": "enter" }, { "from": "enter", "to": "match" }, { "from": "match", "to": "approve" },
               { "from": "approve", "to": "release" }, { "from": "release", "to": "paid" } ] },

  { "format": "gate-and-ledger/v3", "name": "Finance ops › Supplier invoice approval › L1",
    "purpose": "Get each supplier invoice from the AP inbox to a released payment with the right PO match and GL code, paying nothing the finance lead hasn't released.",
    "project": "Finance ops", "process": "Supplier invoice approval", "level": "crawl",
    "runs": 120, "rate": 55, "pickupWaitHours": 8, "currency": "€", "subscriptions": [],
    "nodes": [
      { "id": "inbox", "type": "trigger", "title": "Invoice PDF arrives in the AP inbox",
        "config": { "reasoning": "Stated: about 120 a month; work waits about 8 clock hours at each pickup." } },
      { "id": "extract", "type": "agent", "title": "Agent reads the PDF and enters the invoice",
        "config": { "mode": "api", "api": 0.004,
          "reasoning": "Takes over the clerk's 6 min of typing; 2 of them stay with check-entry (stated). ASSUMED: 0.004 per run, an illustrative placeholder, not a quote." } },
      { "id": "check-entry", "type": "gate", "title": "AP clerk checks the entry",
        "config": { "manualMinutes": 2, "fields": [ { "label": "Typical role", "value": "AP clerk" } ],
          "reasoning": "Approves extract before the match agent uses it. 2 min, taken from the 6 min of entering today (stated)." } },
      { "id": "match", "type": "agent", "title": "Agent matches the PO and suggests the GL account",
        "config": { "mode": "api", "api": 0.03,
          "reasoning": "Takes over the clerk's 5 min; 2 stay with confirm-match (stated). Reports a mismatch, doesn't fix it. ASSUMED: 0.03 per run, an illustrative placeholder, not a quote." } },
      { "id": "confirm-match", "type": "gate", "title": "AP clerk confirms the match and GL account",
        "config": { "manualMinutes": 2, "fields": [ { "label": "Typical role", "value": "AP clerk" } ],
          "reasoning": "Approves match. 2 min on average, mismatches included (stated), taken from the 5 min of matching today." } },
      { "id": "approve", "type": "gate", "title": "Budget owner approves",
        "config": { "manualMinutes": 3, "riskMarks": ["money"], "fields": [ { "label": "Typical role", "value": "Budget owner" } ],
          "reasoning": "Unchanged from today. Crawl removes no step." } },
      { "id": "release", "type": "gate", "title": "Finance lead releases the payment",
        "config": { "manualMinutes": 2, "mustStayHuman": true, "riskMarks": ["money", "irreversible"], "fields": [ { "label": "Typical role", "value": "Finance lead" } ],
          "reasoning": "Stated: must stay with the finance lead; money leaves and can't be pulled back." } },
      { "id": "paid", "type": "output", "title": "Payment released to the supplier", "config": {} } ],
    "conns": [ { "from": "inbox", "to": "extract" }, { "from": "extract", "to": "check-entry" }, { "from": "check-entry", "to": "match" },
               { "from": "match", "to": "confirm-match" }, { "from": "confirm-match", "to": "approve" },
               { "from": "approve", "to": "release" }, { "from": "release", "to": "paid" } ] },

  { "format": "gate-and-ledger/v3", "name": "Finance ops › Supplier invoice approval › L2",
    "purpose": "Get each supplier invoice from the AP inbox to a released payment with the right PO match and GL code, paying nothing the finance lead hasn't released.",
    "project": "Finance ops", "process": "Supplier invoice approval", "level": "walk",
    "runs": 120, "rate": 55, "pickupWaitHours": 8, "currency": "€", "subscriptions": [],
    "nodes": [
      { "id": "inbox", "type": "trigger", "title": "Invoice PDF arrives in the AP inbox",
        "config": { "reasoning": "Stated: about 120 a month; work waits about 8 clock hours at each pickup." } },
      { "id": "extract", "type": "agent", "title": "Agent reads the PDF and enters the invoice",
        "config": { "mode": "api", "api": 0.004,
          "reasoning": "Takes over the clerk's 6 min. Moves on unapproved: a misread entry fails the PO match and reaches the clerk via resolve. ASSUMED: 0.004 per run, an illustrative placeholder, not a quote." } },
      { "id": "match", "type": "agent", "title": "Agent matches the PO and suggests the GL account",
        "config": { "mode": "api", "api": 0.03,
          "reasoning": "Takes over the clerk's 5 min. Reports a mismatch to resolve rather than fixing it. ASSUMED: 0.03 per run, an illustrative placeholder, not a quote." } },
      { "id": "resolve", "type": "gate", "title": "AP clerk resolves the mismatch", 
        "config": { "manualMinutes": 10, "perIteration": 18, "fields": [ { "label": "Typical role", "value": "AP clerk" } ],
          "reasoning": "Issue report from match. Stated: about 15% of 120 = 18 a month, about 10 min each; 180 min a month, out of the 600 the clerk spends matching today." } },
      { "id": "approve", "type": "gate", "title": "Budget owner approves",
        "config": { "manualMinutes": 3, "riskMarks": ["money"], "fields": [ { "label": "Typical role", "value": "Budget owner" } ],
          "reasoning": "Walk's one approval without mustStayHuman: until the match agent's error rate is known, the budget owner still sees every invoice." } },
      { "id": "release", "type": "gate", "title": "Finance lead releases the payment",
        "config": { "manualMinutes": 2, "mustStayHuman": true, "riskMarks": ["money", "irreversible"], "fields": [ { "label": "Typical role", "value": "Finance lead" } ],
          "reasoning": "Stated: must stay with the finance lead; money leaves and can't be pulled back." } },
      { "id": "paid", "type": "output", "title": "Payment released to the supplier", "config": {} } ],
    "conns": [ { "from": "inbox", "to": "extract" }, { "from": "extract", "to": "match" }, { "from": "match", "to": "approve" },
               { "from": "match", "to": "resolve" }, { "from": "resolve", "to": "approve" },
               { "from": "approve", "to": "release" }, { "from": "release", "to": "paid" } ] },

  { "format": "gate-and-ledger/v3", "name": "Finance ops › Supplier invoice approval › L3",
    "purpose": "Get each supplier invoice from the AP inbox to a released payment with the right PO match and GL code, paying nothing the finance lead hasn't released.",
    "project": "Finance ops", "process": "Supplier invoice approval", "level": "run",
    "runs": 120, "rate": 55, "pickupWaitHours": 8, "currency": "€", "subscriptions": [],
    "nodes": [
      { "id": "inbox", "type": "trigger", "title": "Invoice PDF arrives in the AP inbox",
        "config": { "reasoning": "Stated: about 120 a month; work waits about 8 clock hours at each pickup." } },
      { "id": "extract", "type": "agent", "title": "Agent reads the PDF and enters the invoice",
        "config": { "mode": "api", "api": 0.004,
          "reasoning": "Takes over the clerk's 6 min. A misread entry fails the PO match and reaches the clerk via resolve. ASSUMED: 0.004 per run, an illustrative placeholder, not a quote." } },
      { "id": "match", "type": "agent", "title": "Agent matches the PO and suggests the GL account",
        "config": { "mode": "api", "api": 0.03,
          "reasoning": "Takes over the clerk's 5 min. A matched invoice goes straight to release: every PO was approved by its budget owner when raised (stated), so the budget-owner step is removed. Reports a mismatch to resolve; no AUTOFIX. ASSUMED: 0.03 per run, an illustrative placeholder, not a quote." } },
      { "id": "resolve", "type": "gate", "title": "AP clerk resolves the mismatch",
        "config": { "manualMinutes": 10, "perIteration": 18, "mustStayHuman": true, "fields": [ { "label": "Typical role", "value": "AP clerk" } ],
          "reasoning": "Issue report from match; must stay human (stated). Stated: 18 a month, about 10 min each." } },
      { "id": "release", "type": "gate", "title": "Finance lead releases the payment",
        "config": { "manualMinutes": 2, "mustStayHuman": true, "riskMarks": ["money", "irreversible"], "fields": [ { "label": "Typical role", "value": "Finance lead" } ],
          "reasoning": "Stated: must stay with the finance lead; money leaves and can't be pulled back." } },
      { "id": "paid", "type": "output", "title": "Payment released to the supplier", "config": {} } ],
    "conns": [ { "from": "inbox", "to": "extract" }, { "from": "extract", "to": "match" }, { "from": "match", "to": "release" },
               { "from": "match", "to": "resolve" }, { "from": "resolve", "to": "release" },
               { "from": "release", "to": "paid" } ] }
] }
```

**Dry-run notes for Kimmo** (what writing this showed about the skill):
- Each issue branch rejoins the flow (`resolve → approve` and `resolve → release`). Without that,
  the Risks view reports a dead end. The readme doesn't say this; the skill does.
- No `model` is set because the person named none. The `api` prices are set explicitly, so the
  import gives no placeholder note. A design that leaves both out gets that note on every API step.
- Approvals by the readme's definition: crawl 4 (check-entry, confirm-match, approve, release),
  walk 2 (approve, release), run 1 (release). The `resolve` gates are issue reports, not approvals.
  Compare can't show this; it shows touchpoints (4 / 3 / 2).

## Checked on the page (2026-11-13)

The example above was pasted into `designer/index.html` (`sprint/02`, after U1): it imports with no
error as four levels under Finance ops › Supplier invoice approval, and Compare shows €1,760 /
€994 / €719 / €389 per month and 4 / 4 / 3 / 2 human touchpoints, matching the totals worked by
hand. The same check found the Compare "Active human effort" unit bug (todo WFD-EFFORT-UNIT).
