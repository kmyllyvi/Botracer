# Playbook: loop

The loop is **installed paused** (`harness/autonomy.json`, `"paused": true`). `loop.mjs` isn't
written yet: Botracer's backlog (`backlog.md`) and tests (sims, pytest) don't fit the
installer's loop, which expects `backlog.md` items and TypeScript tests. Sprint 1 writes it after
N138 (brownfield autonomy). Until then:

- **What exists now:** the kill switch (`autonomy.json`) and the guard (`guard.mjs`), which any
  session can run against its start commit to show it didn't weaken a test, a case or a protected
  path.
- **Pausing**, once it runs: set `"paused": true` in `harness/autonomy.json`; the loop stops
  before its next item.
- **Never** loosen the guard, a fixture's answer key or a confirmed case to get an item through.
  A parked item is re-scoped by the PM agent at its next pass (Kimmo may do it first).
