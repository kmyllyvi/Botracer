# Connection card: Slack

> First connection card (see `../BUILD-METHOD.md` →
> *Wiring the chain*). Facts an install needs, not API docs. Checked
> 2026-09-13; re-check before relying on limits.

## Plan: is free enough?

The **free plan isn't time-limited**. What pushes a workspace to paid is
usage, not a date:

| Free-plan limit | Why it matters for agent chains |
|---|---|
| **90 days** of visible message and file history; content older than **one year is deleted** | Slack can't be the system of record. Copy intent and decisions to Linear/GitHub when the thread happens |
| **10 app integrations**, workspace-wide | GitHub, Linear, Sentry, the bridge bot, … fill it fast. Conflicts with "one bot identity per automation" — on free, prefer one bridge app with separate tokens/scopes per use, and count slots in the connection manifest |
| **No Workflow Builder** | Slack-native workflows aren't available; the bridge does that job |
| Huddles 1:1 only | Irrelevant to the chain |

Upgrade triggers: history needed beyond 90 days, more than 10 apps, or
Workflow Builder. For the test beds, free is enough. A client's plan is
their decision; record it in the Automation Map.

## App type: build it as an internal app

Since 2025-05-29, **commercially distributed apps not approved for the Slack
Marketplace** are limited on `conversations.history` and
`conversations.replies` to **1 request per minute, 15 messages per request**
(existing installs of such apps from 2026-03-03). **Internal, customer-built
apps are exempt** (1,000 messages per request, 50+ requests per minute).

- An intent bridge reads threads, so this matters.
- **Create the app inside each client's own workspace** as an internal app.
  Don't run one app distributed across clients — it would hit the low limits
  and put the consultant's app in every client's data path.

## Auth and scopes (bridge bot)

- Bot token, not a user token. Created by a workspace admin (human step).
- Start from: `app_mentions:read`, `chat:write`, `channels:history` (only
  the intent channels the bot is invited to), `reactions:write` if
  acknowledging with emoji. Add `groups:history` only for private channels.
- Prefer Socket Mode or events to a public endpoint for the test beds — no
  inbound URL to expose.

## Checks

- **Smoke:** `auth.test` with the bot token returns the expected bot and
  workspace.
- **Health:** scheduled `auth.test`; alert on `invalid_auth`,
  `token_revoked`, `account_inactive`, or missing scope errors.
- **Kill switch:** revoke the bot token or remove the app from the
  workspace.

## Known failure modes

- Bot not invited to the channel → silently sees nothing.
- App slot limit hit on free → install of a new integration fails.
- Thread context older than 90 days disappears on free.
- Rate limiting on history reads if the app is (or becomes) distributed.

Sources: [Slack help — Pro plan pricing changes and free plan](https://slack.com/help/articles/7050776459923-Pricing-changes-for-the-Pro-plan-and-updates-to-our-Fair-Billing-Policy),
[Rate limit changes for non-Marketplace apps](https://api.slack.com/changelog/2025-05-terms-rate-limit-update-and-faq),
[Clarifying the rate limit changes](https://docs.slack.dev/changelog/2025/06/03/rate-limits-clarity/).
