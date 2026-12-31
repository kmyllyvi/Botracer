# Playbook: approvals in chat

A risky step (money, a customer-facing send, something that can't be undone) waits for a named
person's approval. The approval is asked and given in the team chat, and the step's approval check
reads it from there.

## Asking
`node harness/bin/chat.mjs --ask <id> "<question>"`, e.g.
`--ask S2-refund-41 "Refund 120 EUR to the client of booking 41?"`. The id starts with the step
(`S2`), then what this one is about. The message goes to the approvals channel (`chat.approvals`,
a channel or a direct message) and names the approver: `chat.approvers` by id, then by step, then
`chat.approver`. It is recorded in `harness/DECISIONS.md` as *not decided*, so it counts in
*decisions open* until it is answered.

## Checking
`node harness/bin/chat.mjs --check <id>` exits 0 only when the named approver wrote an approve word
(*approve*, *approved*) in that thread after the ask. Anyone else's approve doesn't count, and the
output says so. *Deny*, *reject*, or *I don't approve* refuses. A ✅ or *ok* is not an approval: it
has to be said. The approver's latest word wins. A new ask for the same id needs a new answer.

The step's approval check (`harness/bin/approval-check-S2.mjs`) runs this before it acts:
```js
import { spawnSync } from 'node:child_process';
const id = process.argv[2]; // e.g. S2-refund-41
process.exit(spawnSync(process.execPath, ['harness/bin/chat.mjs', '--check', id], { stdio: 'inherit' }).status ?? 1);
```

## Never
Never act on an approval that `--check` didn't pass, and never write the approval into
`DECISIONS.md` by hand for a chat ask: the thread is the record.
