# Architecture

> Draft, 2026-11-07: written from the code by the installer. Check before relying on it.
> Rules a change must follow are in [`../harness/architecture-rules.md`](../harness/architecture-rules.md);
> this file only describes.

## The pieces

- **The installer** is a document, not code: `plugin/v0/INSTALL.md`, read by a coding agent on a
  target repo. Its decision table is `docs/LEVEL-TABLE.md`. Changing either changes every future
  install; the sims are how a change is tested.
- **The catalogue** it installs from: `template/harness/` (KPI catalogue, part map) and
  `constitution/` (seed constitution and lessons ledger).
- **The sims** (`sim/`): `run.sh <fixture>` copies a fixture into a sandbox, runs the installer
  headless with a second model playing the owner, grades the result with `grade.mjs` against the
  fixture's `checks.json`, and appends one line to `results.log`. Each fixture has `target/`,
  `truth.md` (the simulated owner's facts) and `checks.json` (the answer key).
- **The eval layer** (`eval/`, Python, uv): ingests `results.log` and kept grades into SQLite,
  compares runs across installer revisions, writes weekly reports.
- **Botracer's own dashboard** (`dashboard/build.mjs`): how far the product has got on each
  catalogue part. Separate from the installed KPI dashboard in `harness/dashboard/`.
- **The plan** (`loop/`) and the **method docs** (`docs/`).

## Where model calls happen

Only in `sim/run.sh` (the installer and the simulated owner, through the `claude` CLI on the
subscription), and in agent sessions.

## Data

No production, no users, no personal data. Confidential material (client assessments, private
sources, the private-name list) lives in `private/`, which git ignores.
