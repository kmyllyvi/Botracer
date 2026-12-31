# Surface: low-code

For work built as a flow in a low-code tool (n8n, Make, Zapier, Power Automate). The discipline
lands on the **exported flow**: every step has an owner (who fixes it when it breaks) and an error
path (where a failure goes), so nothing fails silently.

## Set up
- Export the flow as JSON into the repository, e.g. `flows/onboarding.json`, and export it again
  after each change (the export is what is checked, and its history is the change log).
- Name it in `harness/surfaces.json`:
  `{ "name": "Onboarding", "kind": "lowcode", "flow": "flows/onboarding.json", "owners": { "Send welcome mail": "Ana" } }`.
  An owner can also be written in the step's notes in the tool: `owner: Ana`.
- Give each step an error path: in n8n, the flow's error workflow (Settings → Error workflow), or
  the step's *On error → Continue (using error output)* with that output connected to something.
  *Continue* on its own is not an error path: the failure passes silently.
- Other tools: export the steps as `{ "steps": [{ "name", "owner", "onError" }] }`; an n8n export is
  read as it is.

## What is checked
`node harness/bin/surfaces.mjs` is red for each step with no owner and each step with no error
path, naming the step.

## Never
The check reads the export only. It never changes the flow in the tool; the owner does.
