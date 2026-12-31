# Playbook: traces

What each run did, how long it took and what it cost, in one place. A run is one job, one request
or one agent task. Its steps, model calls and how it ended are written to the run log together.

## In the product (`src/ops/trace.mjs`)
- Wrap each run: `const run = startRun('nightly-digest')`, then `run.end('done')` (or `'failed'`).
  `traced(name, fn)` does both and marks a throw as failed.
- Wrap each step that matters: `await run.step('fetch', async (span) => …)`. A step that throws is
  logged as failed, with its error.
- Model calls: pass `run` to the gateway (`call({ task, run, … })`), and it ties the call to the
  run. A call made some other way: `run.model({ model, inputTokens, outputTokens })`.
- Personal data is hidden before anything is written: a field whose name holds a word from
  `harness/ops.json` → `personal` becomes `[redacted]`, and emails and phone numbers in text become
  `[email]` and `[phone]`. Still, put ids in attributes, not names.

## Reading it
- `node harness/bin/traces.mjs`: the last 7 days' runs, each with its time, cost and outcome; the
  slowest and costliest three; runs that started and never ended; and **cost-known**, the share of
  model calls whose cost is known. `--days 30` for longer, `--run <id>` for one run step by step.
- No run log or no traced run is red: wrap a run first.

## When something stands out
- **cost-known below 100%**: a model has no price. Add it to `harness/ops.json` →
  `gateway.prices` (USD per million tokens), from the provider's price page.
- **A run much slower or costlier than its peers**: open it with `--run <id>`, find the step, and
  file a backlog item with the run id as evidence. Don't change the code from here.
- **Unfinished runs**: the run crashed before `end`, or never calls it. Fix the wrapping first.
