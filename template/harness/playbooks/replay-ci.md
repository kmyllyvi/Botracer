# Playbook: replay in CI

At high volume a model step that gets worse repeats its mistake hundreds of times before a person
looks. So the confirmed cases are replayed on every change to a prompt, the model config or the
gateway, on the server, not when someone remembers.

## What it watches (`harness/replay.json`)
- `prompts`, `model`, `gateway`: the files that change what the model does (globs: `**` any
  depth, `*` one name). A file the model reads its instructions from is a prompt, wherever it lives.
- `command`: the replay the install wrote (`node harness/bin/replay.mjs`).
- `casesMin`: how many confirmed cases cover a model step (default 5).

## How it runs
- CI (`.github/workflows/replay.yml`) runs `replay-ci.mjs <base>..<head> --run` on every push and
  pull request that touches those files: it runs the replay and records the result for that commit.
- Locally, `node harness/bin/replay-ci.mjs` (default: the last commit) is a gate: a change to a
  watched file with no green replay recorded for its commit is red. `--run` replays it there.
- A change that touches none of them passes and says why. A replay run with uncommitted changes to
  the watched files doesn't count.
- It prints `cases-cover`: confirmed cases against `casesMin`. Below 100% the replay proves less
  than it looks; drafts don't count.

## When it is red
- **No green replay recorded**: run it (`--run`), don't skip it.
- **Replay failed**: the change made the model worse on a case a person confirmed. Fix the prompt
  or model change. Never edit a confirmed case to fit the new output; only its confirmer changes it.
- **A new file the model reads isn't watched**: add it to `harness/replay.json` and to the
  workflow's `paths`, in the same change.
