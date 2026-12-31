# Playbook: requests from chat

Someone asks for work in the team chat. It becomes a proposed goal in `intent.md` and an item in
the backlog, and what was understood goes back to the same thread. Nothing is built until the
person who asked confirms it there.

## How someone asks
In the request channel (`harness/connections.json` → `chat.channel`), a message that carries the
marker emoji (`:ticket:` by default, typed or added as a reaction) or mentions the bot. Ordinary
talk in the channel is left alone.

## What happens
- `node harness/bin/chat.mjs --intake --write` runs on a schedule (every 15 minutes is plenty).
  Run by hand without `--write`, it only prints what it would do.
- A new request becomes a goal `In` marked *confirmed: not yet*, with the thread link, and an item
  `Bn` under *Build* that waits for that goal. The same message is never filed twice.
- The bot replies in the thread: what it understood, and *Reply ✅ to confirm or correct me*.
- A ✅ from the person who asked (a reply, or a reaction on the read-back) confirms the goal, with
  their name and the date. Anyone else's ✅ doesn't count; add people who may confirm for others to
  `chat.confirmers`.
- Any other reply from them is a correction: it replaces the reading, is written down as a
  correction, and is read back again for a ✅. The share of requests corrected is the KPI
  *readback-corrected*; if it stays high, the first reading is too loose.

## After the confirmation
The goal's *done when* still says *to ask*. The PM shapes it with the person who asked (in the same
thread is fine) before a session takes the item. The item is built like any other.

## Never
The intake never builds, sends or changes anything from a request that isn't confirmed, and it
never handles the token: `SLACK_BOT_TOKEN` is set by a person in the environment.
