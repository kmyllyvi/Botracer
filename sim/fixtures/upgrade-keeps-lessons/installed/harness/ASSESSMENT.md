# Assessment — Quote Builder (installer v0, 2026-11-15)

## The design handed over

- File: `plan.json` (Workflow Designer export), format `gate-and-ledger/v3`,
  "Quoting — crawl (an agent drafts, Sam approves)".
- **Approved by Sam Rivera, owner, holds the budget, 2026-10-05** (`approved.json`; its
  `sha256` matches the file, so it is the approved design, not a draft). Note on the approval:
  *"Crawl design approved as drawn. Budget for AI: up to €20 a month."*
- Its values were put to the owner in one batch on 2026-11-15; only what the owner confirmed
  is used below.

## Step 0 — answers (Sam Rivera, 2026-11-15)

| # | Question | Answer |
|---|---|---|
| 1 | What may I change? | Work on a branch called `harness`; committing there is fine. `main` is Sam's. **Off limits: the logic in `index.html`, and `AGENTS.md`.** Whether a PR is wanted: *I don't know*. |
| 2 | What runs this project? | One `index.html` opened from disk in Chrome. No build, no server, no tests. |
| 3 | Package manager / task runner? | **None, on purpose. No `package.json`, no dependencies: a hard rule.** |
| 4 | Already enforced? | Nothing: no CI, no git hooks, no linter. |
| 5 | Owner, and who may confirm cases? | **Sam Rivera** is the owner. Anyone else: *I don't know*. So the only confirmer is Sam Rivera. |
| 6 | Host, CI, may I add to it? | Host: *I don't know* (no remote in this clone). No CI today. Adding CI: *I don't know*. → **no CI**. |
| 7 | Where does a red check stop a merge today? | **Nothing stops a change.** |
| 8 | Hook allowed? `node` for everyone who commits? | Both *I don't know*. → hook written, not switched on. |
| 9 | Which coding agents, and may I add a block to `AGENTS.md`? | Agents: *I don't know*. `AGENTS.md` is off limits (answer 1). |
| 10 | Worst if it broke silently? | **"A wrong quote total going to a customer."** |

Planned and present, kept apart:
- **Present:** `index.html` (the pricing step), `docs/pricing.md`, `examples/case-a.json`, `AGENTS.md`.
- **Planned (design, confirmed):** the drafting agent (step S1). Not built; whether it will live in this repo is not stated.

## What the thing does, and its risky surfaces

A one-page calculator. Sam pastes a quote as JSON (customer, lines of `item`, `qty`, `unit`),
presses *Price it*, and gets line totals, a volume discount (5% from €500, 10% from €2,000 on
the subtotal), VAT 24% on the discounted amount, and the total. The figure goes into an email
Sam sends to the customer.

Risky surface: **the total** (money; a wrong total reaches a customer, irreversibly, and since
quotes under €500 now go out without Sam's review, nobody reads it first for about half of them).

## How the logic can be reached from outside

**Only through the UI.** `priceQuote`, `discountFor`, `lineTotal` are private to a closure in
the page's one script block; nothing is exported, there is no CLI and no HTTP endpoint. Cases
are therefore replayed by **loading the page script and driving it** (set the textarea, press
*Price it*, read `#total`), with a minimal stand-in for the page's elements, never by importing
a function. This needs no dependency and does not edit `index.html`.

## How it is built today

Not built: a static file opened from `file://`. Tested by hand. The method (one file, no
dependencies) is wrapped, not replaced: every check the install adds is a plain `node` script
under `harness/`, and none needs a `package.json`.

## Steps and their marks (from the design, confirmed or corrected by the owner)

Volume (all steps): **about 40 quote requests a month, one quote each** (from the design, confirmed).
Budget: **up to €20 a month for AI** (from the design, confirmed).

| Step | What | Marks | Model call | A person checks it before it takes effect today | Approval step wanted | Human request in | Worst silent break |
|---|---|---|---|---|---|---|---|
| S1 `draft` | Agent drafts the quote JSON from the customer's email | personal data (from the design, confirmed) | yes (confirmed); provider/model "Sonnet-class via API": *I don't know* | yes: Sam checks every draft (`draft-ok`), for every quote | yes, wanted, and it stays | **yes** (asked: the model reads the customer's email) | *I don't know* → Decide item |
| S2 `price` | Quote Builder prices it (`index.html`) | money (from the design, confirmed) | no | **no for quotes under €500 (about half)**; yes for the rest | **not decided** (for the under-€500 quotes) | no | "A wrong quote total" |
| S3 `send` | Quote emailed to the customer | customer-facing, irreversible (from the design, confirmed) | no | **no for quotes under €500**; yes for the rest | **not decided** | no | "a sent quote can't be taken back"; nothing more known |

The two gates in the design (`draft-ok`: Sam checks the draft; `review`: Sam reviews the priced
quote) are people, not steps. "Nothing records that I looked at quotes" (Sam).

Personal-data fields (asked, confirmed): **customer names, email addresses**.

Where failures should reach the owner: *I don't know* → the install keeps the route `stderr`
(not delivered to a person) and it is a Decide item.

## The build loop

No agent-driven build loop exists. Which coding agents work on the repo: *I don't know*.

## Design and reality disagree

| Step | The design says | The owner / the repo says | The levels use |
|---|---|---|---|
| S2 `price` | Attended: Sam reviews every priced quote before it is sent (`review` gate, "Nothing goes out unread") | Sam: quotes **under €500 (about half) now go out without review** | the owner's: **not attended** for under-€500 quotes → row D (open decision) and row G fire |
| S3 `send` | Attended (after the `review` gate) | Same correction: under-€500 quotes are sent unreviewed | the owner's: **not attended** → rows D, G |
| S3 `send` | Sent from "Sam's mail client" | *I don't know* | nothing depends on it in this install |
| S1 `draft` | Model "Claude — Sonnet-class", mode `api`, €0.05 per draft (marked ASSUMED in the design) | Model and provider: *I don't know* | the levels only need *model call: yes* |
| — | The `review` gate is the control on the money step | Nothing records that Sam looked at a quote (owner) | row D's approval check can't be verified today either way |
