# Playbook: audit trail and retention

For a product holding a lot of personal data: a record of who touched which record and why, a named
person who answers for the data, and deletion that really happens on time.

## In the product (`src/ops/audit.mjs`)
- Every read, export, change or deletion of a person's record:
  `audit({ who: 'user:118', what: 'export', record: 'customer:5521', why: 'support ticket 1932' })`.
- Use ids for `who` and `record`, never names or emails. Emails and phone numbers in `why` are
  hidden anyway.
- The trail is append-only and chained: each line carries the hash of the one before. Never edit
  or trim it by hand; that is exactly what the check finds.

## Settings (`harness/audit.json`)
- `owner`: the data owner, a named person. Not a team, not "us".
- `kinds`: each kind of personal data, with `days` (how long it is kept) and `delete` (a command
  that deletes what is older, prints one line per thing deleted, and exits 0). It runs from the
  repo root with `RETENTION_DAYS` and `RETENTION_CUTOFF` set.
- No owner, no kinds, or a kind with no deletion command is red: retention only written down isn't
  enforced.

## Running it
- `node harness/bin/audit.mjs --verify`: checks the chain. Red names the first line edited or
  removed.
- `node harness/bin/audit.mjs --retention`: shows what each delete would run (a dry run).
- `node harness/bin/audit.mjs --retention --apply`: deletes, daily from a schedule. Each deletion
  is written to the trail and the run log, with the count.
- `node harness/bin/audit.mjs`: settings, the chain, and red when retention hasn't run on time.

## When it is red
- **The chain is broken**: someone changed the trail. That is an incident for the data owner,
  not a fix for a session. Keep the file as it is and tell the owner the same day.
- **A deletion failed**: data is kept past its time. Fix the command (it goes to the backlog as a
  bug) and run `--retention --apply` again.
