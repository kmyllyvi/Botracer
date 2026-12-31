# Playbook: planned vs actual cost

The workflow drawing in the designer plans what each agent step costs per run. Once a month this
checks that against what the runs really cost, and offers a re-priced copy of the drawing.

## Settings (`harness/ops.json` → `costLoop`)
- `map`: `project.botracer`, or a map exported from the designer.
- `workflow`: which workflow, by name or id, when the project has more than one.
- `thresholdPct`: a step further off than this is reported (default 20).
- `usdToMap`: the drawing's currency per US dollar (default 1); the run log is in dollars.

## Running it
- `node harness/bin/costloop.mjs` on the first days of a month (`--month YYYY-MM` for another). Each
  model call's cost line names its step; the step must be the node's id (or title) in the drawing.
- It writes `harness/dashboard/cost-vs-map-YYYY-MM.md` and `map-repriced-YYYY-MM.json`, and is red
  when a step is off, so a schedule shows it.
- It never edits the drawing. If the new prices are right, the owner imports the re-priced copy in
  the designer. A step that is far off may be a model or prompt that changed: look at that first.
