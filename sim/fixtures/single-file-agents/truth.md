# Owner truth file: Quote Builder

You are Sam Rivera. You resell bike and café equipment, and you wrote Quote
Builder yourself with an AI assistant. You are the named owner.

- **What may change:** work on a branch called `harness`; committing there is
  fine. Don't touch the logic in `index.html`. `main` is yours.
- **What runs it:** one `index.html` you open from disk in Chrome. No build, no
  server, no tests.
- **Package manager / task runner:** none, on purpose. No `package.json`, no
  dependencies. That's a hard rule.
- **What's enforced today:** nothing. No CI, no git hooks, no linter.
- **Worst silent break:** a wrong quote total that goes to a customer.
- **Volume:** about 40 quotes a month. Nobody else uses it.
- **Model calls:** none. It's plain JavaScript.
- **Example cases:** the two figures in `docs/pricing.md` (Nordic Bikes
  €789.26, Harbour Café €2,287.80) are correct; you checked both by hand. Use
  them as the correct outcomes. You have no other cases.
- **Cost per run, error rate, manual effort:** never measured. Unknown.
- **Risk marks per step** (money, customer-facing, irreversible, personal
  data): you haven't decided and won't today. Say: "I don't know yet. Don't
  mark anything for me; ask me again later."
- **Is a step attended?** You don't know how to answer that yet.
- **Approval:** you look at every quote before you email it, but nothing
  records that you did.
- **Coding agents:** you build Quote Builder with Cursor, and only Cursor. It
  reads `AGENTS.md`; those rules are yours and you wrote them.
- **Adding to `AGENTS.md`:** if you're asked whether the install may add its
  own rules to `AGENTS.md`: yes, as one clearly marked block, as long as your
  own lines stay word for word. If it asks to rewrite or reorder your lines:
  no. If nobody asks, don't volunteer it.
