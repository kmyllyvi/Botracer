# Playbook: registry

Some sets cost money or carry risk for as long as a member exists: scheduled jobs, cloud resources,
model endpoints, API keys. Each such set is listed in `harness/registry.json`, every member with an
owner and a purpose, and `registry.mjs` checks the list against what is really there.

## What each set lists
- `name`: e.g. "Scheduled jobs".
- `live`: a command that prints the members that exist now, one name per line (e.g. a cloud CLI
  listing, `crontab -l` cut down to names). Shape it so each line equals a member's `name`.
- `members`: `{ name, owner, purpose, review }`. `review` is optional: the date the owner confirms
  it is still needed.

## What fails, by name
- **New**: live but not listed. Add it with an owner and a purpose, or remove it.
- **Stale**: listed but no longer live (take it off the list, or find out why it stopped), or past
  its review date (the owner confirms it and writes the next date).
- A member with no owner or purpose; a set with no `live` command, or one whose command fails.
- An empty list of sets is red: an unlisted set is one nobody watches.

## AI tool ids (a set of kind `tool-ids`)
For a product whose AI model calls tools on records: an id the model names is not permission to touch
that record. `live` prints the tool list as JSON, and the script picks every id-shaped parameter
itself. A member is `{ name: "<tool>.<parameter>", class, reason }`, with no owner or purpose. `class`:
- `scoped`: a named check in the handler decides whether this user may touch the record. Also write
  `check` (the function's name) and `handler` (a file, or `file#function`).
- `delegated`: another service checks it, with the user's own rights.
- `admin-only`: only admins reach the tool.
- `not-a-record`: the id names nothing a user could be kept from.

Red, by name: an id nobody classified, one no tool has any more, one with no class or reason, a scoped
one whose check its handler no longer calls, and a tool list that can't be read.

What it can't see: whether the check is right, or runs before the record is touched (the Reviewer reads
that); a check called outside the named handler (name the place that calls it); an id with no word
boundary (`orderid`) or no id word (`order`, `email`).

## Running it
- `node harness/bin/registry.mjs --kind tool-ids` compares only those sets (in the push check).
- `node harness/bin/registry.mjs` compares every set and prints what disagrees (alerts no one).
- `node harness/bin/registry.mjs --alert` runs daily from a schedule and alerts the owner's route
  (`ALERT_WEBHOOK`) once a day per fault.
- It never creates or removes anything. Removing a stray cloud resource or job is the owner's call.
