# Playbook: nightly explorer

Each night, check from outside that yesterday's "added" and "fixed" claims really hold, and file
what doesn't. The script lists the claims and files; you only judge.

## The run (on a schedule, nightly)
1. `run=$(node harness/bin/watchdog.mjs --start explorer)` if the Watchdog is installed.
2. `node harness/bin/explorer.mjs` prints your brief: how to reach the product, the cost cap, and
   the claims (`feat:` and `fix:` commits since yesterday, capped). No claims: end as *done*.
3. Test each claim **only from outside**, as a user would: the URL, the command, the test
   account. Never read the code, the tests, the diff or the repository.
4. Judge each: **works** (you saw it hold), **broken** (you saw it fail, and can say what you
   did and what you saw), or **cant-tell** (anything else). When torn, say cant-tell; a false
   "broken" costs trust.
5. Write the verdicts to a file, `{ "costUsd": …, "verdicts": [ { "key", "verdict", "saw" } ] }`,
   and run `node harness/bin/explorer.mjs --verdicts <file> --file`. It files each new broken
   claim under `# Harden` as `X-<key>`, deduped and capped (`maxFiled`), and is red over the
   cost cap.
6. End the run: `watchdog.mjs --end explorer "$run" done "<n> broken filed"` with a `--claim
   "filed as X-…"` per item.

A run started by hand is a dry run: leave out `--file`.

## Install day
`node harness/bin/explorer.mjs --first` gives a brief to walk the main goals once. File what is
broken by hand from what you saw; there are no claims yet to key it to.
