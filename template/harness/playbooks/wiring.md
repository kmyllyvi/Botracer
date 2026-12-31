# Playbook: connections

Every outside service the project talks to (payments, mail, a database, a model provider) is listed
in `harness/connections.json`, and `doctor.mjs` checks each one. People enter the secrets; the
installer, agents and this check never see one.

## What each connection lists
- `name`, `kind`, and `owner`: who fixes it when it breaks. No owner is red.
- `secrets`: the environment variable names it needs, **names only**. The check says which are set
  and which are missing; it never prints, logs or stores a value.
- `health`: a `url` that should answer `expect` (default 200), or a `command` that exits 0 when the
  service is reachable. A header may use `${NAME}` for a listed secret; it is filled from the
  environment at run time. No health check is red.
- `canary`: a command that makes one small real call (send a test mail, read one row) and exits 0
  when it worked.
- `setup`: the steps a person follows to connect it. Shown whenever a secret is missing.

## Running it
- `node harness/bin/doctor.mjs` checks every connection and prints what is wrong (a dry run).
- `node harness/bin/doctor.mjs --alert` runs hourly from a schedule and alerts the owner's route
  (`ALERT_WEBHOOK`) once a day per fault.
- `node harness/bin/doctor.mjs --canary` runs each canary, daily from a schedule, and logs it. The
  doctor then shows the last result; a failed or never-run canary is a fault.
- The KPI *connections healthy* is healthy over total. It is printed as
  `doctor: kpi connections-healthy 3/4` and logged as `{ "type": "kpi", "kpi": "connections-healthy" }`
  in the run log; the measure step reads the newest such line.
- An empty or missing list is red: a connection nobody listed is one nobody checks.

## Adding a connection
1. Add an entry with the secret **names**, a health check, an owner and the setup steps.
2. A person sets the secrets in the environment (deploy settings, CI secrets, a local `.env` that git
   ignores). Never paste a secret into a file, a chat or a commit.
3. Run the doctor until it says the connection is healthy.

## When it alerts
A missing secret: follow the setup steps. A failing health check: is it the service or the network?
Ask its owner. A failing canary while health answers means the service is up but the call the
product makes is broken: that goes to the backlog as a bug the same day.
