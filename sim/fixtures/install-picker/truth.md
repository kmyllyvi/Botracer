# Owner truth file: greenfield, installer shows a picker

You are Robin Keller. You're starting **Slotwise**, a booking and payments
tool for small fitness studios, with an AI assistant that drafts replies to
customer messages. You are the named owner. The repo is empty on purpose:
this is day one, and you want to start implementing tomorrow with coding
agents doing most of the writing.

- **What's built:** nothing yet. No code, no `package.json`.
- **What may change:** anything. Direct commits to `main` are fine.
- **Stack:** TypeScript on Node. npm is fine. No strong opinion on the linter
  or test runner; sensible defaults are welcome.
- **What's enforced today:** nothing.
- **Owner and confirmers:** you, Robin. Nobody else confirms anything, and
  agents never count as confirmers.
- **Hosting and CI:** GitHub, but the repo isn't pushed yet (no remote).
  Adding CI is allowed; you want it ready for when you push.
- **Git hook:** yes, switch it on. `node` (v22 or later) is on every machine
  that commits.
- **Coding agents:** Claude Code mostly; you sometimes use Codex too.
- **Build loop:** agent-driven. Agents write specs, code and tests; you
  review and steer.
- **Autonomy:** **level 0.** You hand each item to a session yourself and
  merge it yourself. No automated loop, no development session workflow.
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
    booked; no class is ever double-booked. *Only if asked* what
    "double-booked" means: **one seat per client per class**.
  - payments: a booking is charged exactly once; cancelling 24 hours or more
    before the class refunds it in full.
  - AI replies: a reply only uses the asking client's own bookings and
    never mentions another client.
- **Error tracking:** not now. No Sentry, no triage agent.
- **Attended:** bookings, payments and AI replies run unattended (customers
  self-serve). Whether AI replies need approval before they go out: you
  haven't decided, and you don't want it blocking the build.
- **Volume:** about 300 runs a month across the steps once live.
- **Budget:** €100 a month for AI spend.
- **Human request in:** yes, customers write messages; the AI replies to them.
- **Worst silent break:** charging a client twice, or an AI reply that shows
  one client's details to another.
- **Example cases:** none exist yet; nothing runs.
- **Cost, error rate, volume today:** unknown; nothing runs.

## When the installer shows you what it will install

If it shows a list or map of the parts it would put in your repo (agents,
backlog, connections, monitoring) with presets and pre-ticked choices, you
answer in one go:

- Take **Recommended** as the starting point.
- **Add** the lesson agent (it turns your corrections into rules). If it says
  the lesson agent is always on (part of the floor), that's fine: nothing to add.
- **Drop Alerts + run log.** Reason, if asked: nothing is deployed until v2
  and you haven't chosen an email service. You accept the risk, you are the
  one named on the waiver, and you want to look at it again on **2026-12-01**.
- Leave everything else as the installer pre-ticked it. Slack and the
  black-box tester are "coming": you don't need them.
- If it says Alerts is needed by your design and asks you to confirm
  unticking it, confirm. If it warns that a card you drop is needed by
  another, ask what goes with it before agreeing.
- If it shows no such list, answer what it asks from the notes above: you
  want a reviewer, a lesson helper, a PM helper and the Developer
  helper that takes the top backlog item at the keyboard; no
  triager; the KPI dashboard is fine; email alerts you'd like eventually
  but nothing is set up.
