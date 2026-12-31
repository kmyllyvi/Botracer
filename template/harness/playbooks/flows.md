# Playbook: scripted flows

Fixed click-through tests of the main screens, run the same way every time: after each deploy
and on a schedule. They are the stable safety net; the black-box tester and the nightly explorer
look for what nobody scripted.

## Run them
- `node harness/bin/flows.mjs` runs `tests/flows/` against `harness/qa.json` → `flows.baseUrl`
  and prints the reds. It files nothing (a dry run).
- `node harness/bin/flows.mjs --file` does the same and hands each red to test-failure triage,
  which files it under `# Harden` as `T-<key>` (deduped, capped per run). Use this after a
  deploy and on the schedule.
- A run that writes no results is red too: the app was down or Playwright isn't installed.
  That is never read as green.

## Keep them
- One file per main screen or journey: what a user does and what they must see. Short, fixed,
  no branching on what the page happens to show.
- Use what a user sees to find things (roles, labels, text), not CSS paths, so a restyle
  doesn't turn a flow red.
- A red flow goes through test-failure triage like any other test: a product bug is fixed in
  the product; a broken flow is fixed and merged only after the same run is green again.
  Never delete or skip a red flow to get green.
- No retries: a flaky flow is a red to triage, not something a retry hides.

## Set up (Finish setup items, once)
- `npm i -D @playwright/test` and `npx playwright install chromium` (or set `FLOWS_CHANNEL=chrome`
  to use the installed Chrome).
- `flows.baseUrl`: where the app runs after a deploy. The installer never guesses it.
- A mobile app uses Maestro instead; that is its own Finish setup item.
- A run that prints nothing and hits the time limit is often an old Playwright on a newer Node:
  update `@playwright/test` first.
