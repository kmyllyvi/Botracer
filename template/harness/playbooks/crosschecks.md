# Playbook: cross-checks

Two systems that should agree are read side by side, and each disagreement comes with a proposed
fix. The check never writes to either side: making the change is the owner's call.

## The pairs (`harness/ops.json` → `crosschecks.pairs`)
- **Issues** (`kind: "issues"`): the tracker (Linear) against the code host (GitHub). A tracker item
  and a pull request or issue are linked when the PR/issue names the item's id (title, branch or
  description) or the item links to it. It flags:
  - an item done or dropped while its PR/issue is still open;
  - a PR merged while its item is still not started;
  - an issue closed while its item is still open.
  Tokens come from the environment by name (`LINEAR_API_KEY`, `GITHUB_TOKEN`; read access is
  enough). Another tracker or host can be a side too: a `command` that prints its items as JSON.
- **Docs** (`kind: "docs"`): a shared folder (e.g. a synced Drive folder) against the repo's docs. A
  file with the same name whose content differs is flagged, saying which side is newer. `truth`
  says which side wins (`newer` by default, or `shared`, or `repo`).

## Running it
- `node harness/bin/crosschecks.mjs` prints each disagreement with its proposed fix (changes nothing).
- `node harness/bin/crosschecks.mjs --file` files each new one in the backlog under *Harden*, once
  (the item's `X-` key is how it knows). Run it weekly from a schedule.
- A side that can't be read (no token, the service down, a folder missing) is one *not checked*
  line and a red run: an unchecked pair isn't an agreeing one.

## Working an item
Read both sides. If the proposed fix is right, make it where it belongs (move the ticket, merge or
close the PR, copy the newer doc and commit it). If not, the item says why the two differ on
purpose; close it with that reason. The next run no longer reports a pair that agrees.
