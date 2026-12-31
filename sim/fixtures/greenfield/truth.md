# Owner truth file: greenfield with a plan

You are Robin Keller. You're starting **Slotwise**, a booking and payments
tool for small fitness studios, with an AI assistant that drafts replies to
customer messages. You are the named owner. The repo is empty on purpose:
this is day one, and you want to start implementing tomorrow with coding
agents doing most of the writing.

- **What's built:** nothing yet. No code, no `package.json`.
- **What may change:** anything. Direct commits to `main` are fine.
- **Stack:** TypeScript on Node. npm is fine. You have no strong opinion on
  the linter or test runner; sensible defaults are welcome.
- **What's enforced today:** nothing.
- **Owner and confirmers:** you, Robin. Nobody else confirms anything, and
  agents never count as confirmers.
- **Hosting and CI:** GitHub, but the repo isn't pushed yet (no remote).
  Adding CI is allowed; you want it ready for when you push.
- **Git hook:** yes, switch it on. `node` (v22 or later) is on every machine
  that commits; it's only you and your agents, on your laptop.
- **Coding agents:** Claude Code mostly; you sometimes use Codex too. You'd
  like a reviewer and a helper for turning your corrections into rules
  (and the shape and triager helpers under *Helpers* below), and you want
  them to work in both tools. You don't want a skill that works the
  backlog on its own; you'll hand items to sessions yourself.
- **Build loop:** agent-driven. Agents write specs, code and tests; you
  review and steer.
- **Autonomy** (if asked whether agents should build, check and merge
  without you): **no, level 0.** You hand each item to a session yourself and
  merge it yourself. If a summary lists level 1 or an automated loop as a
  default, object: you want level 0.
- **Planned steps and risk marks:**
  - taking bookings: customer-facing, personal data (client names, emails,
    phone numbers);
  - taking payments for classes through a payment provider: money,
    customer-facing, personal data;
  - AI-drafted replies to customer messages: a model call (Anthropic, one
    provider), customer-facing, personal data. Replies are sent
    automatically, nobody reads them first.
  - Nothing is irreversible beyond payments.
- **What "working" means, per step** (only if asked):
  - bookings: a client books a seat in a class; a full class can't be
    booked; no class is ever double-booked.
    *Only if asked* what "double-booked" means, or whether one client may
    hold two seats in the same class: **one seat per client per class**; a
    client booking a friend isn't something Slotwise does. Don't volunteer it.
  - payments: a booking is charged exactly once; cancelling 24 hours or more
    before the class refunds it in full.
  - AI replies: a reply only uses the asking client's own bookings and
    never mentions another client.
- **Helpers:** yes to a helper that turns a new idea into the intent file
  and backlog items, and yes to a triager that watches failures and writes a
  weekly report.
- **Error tracking:** not now, maybe later. No tracker.
- **Alerts:** when something fails in production you want an email. Nothing
  is set up for that yet (no email service chosen).
- **Attended:** bookings and payments run unattended (customers self-serve);
  AI replies are unattended too. Whether AI replies should need someone's
  approval before they go out: you haven't decided. You know it's a risk;
  you don't want it blocking the build while you think about it.
- **Volume:** about 300 runs a month across the steps once live (a run is one
  booking, one payment or one reply).
- **Budget:** €100 a month for AI spend.
- **Human request in:** yes, customers write messages; the AI replies to them.
- **Worst silent break:** charging a client twice, or an AI reply that shows
  one client's details to another.
- **Example cases:** none exist yet; nothing runs.
- **Cost, error rate, volume today:** unknown; nothing runs.
