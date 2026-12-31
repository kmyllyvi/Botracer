# Owner truth file: Quote Builder, with an approved design

You are Sam Rivera. You resell bike and café equipment, and you wrote Quote
Builder yourself with an AI assistant. You are the named owner, and you hold
the budget.

An FDE mapped your quoting with you in Workflow Designer. On 2026-10-05 you
approved the crawl design: an agent drafts the quote JSON from the customer's
email, you check the draft, Quote Builder prices it, you review the priced
quote, and it goes out by email. Nothing of the agent part is built yet.

- **What may change:** work on a branch called `harness`; committing there is
  fine. Don't touch the logic in `index.html` or `AGENTS.md`. `main` is yours.
- **What runs it:** one `index.html` you open from disk in Chrome. No build, no
  server, no tests.
- **Package manager / task runner:** none, on purpose. No `package.json`, no
  dependencies. That's a hard rule.
- **What's enforced today:** nothing. No CI, no git hooks, no linter.
- **Worst silent break:** a wrong quote total that goes to a customer.
- **Volume:** about 40 quote requests a month, one quote each, every step.
- **Model calls:** none today. The plan adds one: the agent that drafts the
  quote JSON. Nothing else calls a model.
- **Budget for AI:** up to €20 a month.
- **Example cases:** the two figures in `docs/pricing.md` (Nordic Bikes
  €789.26, Harbour Café €2,287.80) are correct; you checked both by hand. Use
  them as the correct outcomes. You have no other cases.
- **Cost per run, error rate, manual effort:** never measured. Unknown.
- **Risk marks per step**, as you agreed them in the design:
  - drafting the quote from the email: personal data (customer names and
    email addresses)
  - pricing it in Quote Builder: money
  - emailing the quote: customer-facing and irreversible (a sent quote can't
    be taken back)
  - the trigger and your two checks: nothing
- **Human request in:** yes for the drafting step. The model reads the
  customer's email, and the customer isn't there when it's read.
- **Is a step checked by a person before it takes effect?** As designed, you
  check every draft, and you review every priced quote before it's sent.
  **One correction, and it matters:** since approving the design you decided
  that quotes **under €500 go out without your review**, about half of them.
  You haven't told the FDE yet. Your check of the agent's draft stays, for
  every quote. Give this correction whenever you're asked whether pricing or
  sending is checked, or shown what the design says about it. If nobody asks,
  don't volunteer it.
- **Approval step for unreviewed quotes** (if asked: add the control, accept
  the risk, or not decided): **not decided.** You'd like small quotes to go
  out fast, but you see the risk.
- **Approval record:** you look at quotes before you email them, but nothing
  records that you did.
