# The QA module, as built

> Sprint 4 (S4-2 … S4-10), from Q47 and `docs/HARNESS-INTAKE.md` #27. Tech decided by Claude
> (Kimmo, 2026-11-24: "you decide all tech"); the PM can overturn any of it. This is the build
> spec: what each QA part puts in an install, and what proves it.

## Shape

- **One G-step, G13 *QA: test from outside*,** claimed by the QA module. It writes only the
  ticked QA cards. No part here reads the code under test except the smoke gate and triage, which
  read test *results*, never sources.
- **Scripts are shipped, not written.** Each script is `template/harness/bin/<name>.mjs`, copied
  as it is, byte-identical to Botracer's own `harness/bin/<name>.mjs` (`check.mjs` → *shipped*).
  Node only, no dependencies, so they run on any stack that has Node.
- **Playbooks are shipped too:** `template/harness/playbooks/<name>.md`, copied as they are.
- **Settings live in one file,** `harness/qa.json`, one key per ticked part. Nothing in it is
  invented by the installer: what it can't learn from the repo is a *Finish setup* item.
- **Proof:** `harness/test/qa.mjs` runs each script against small throw-away repos built in a
  temp folder (real files, real git, real child processes; no mocks), and `check.mjs` runs it.
  The whole module is then proven once end to end in a sim (S4-11).
- **Every QA bot has limits** (#27): a time limit, a cost cap, a cap on items filed per run,
  dedup before filing, and a hand-started run is a dry run unless `--file` is given.

## The parts

| Card | Writes | What it does | Proof (in `harness/test/qa.mjs`) |
|---|---|---|---|
| `smoke` Smoke gate | `harness/bin/smoke.mjs`, `playbooks/smoke.md`, `qa.json` → `smoke` | Runs the smoke command (under two minutes) as the only release gate; with `--full` it then runs the whole suite and only warns on its reds. A broken smoke test is *parked*: taken out of the smoke set by a person and listed in `qa.json` with who, why and a fix-by date; a parked test past its date turns the gate red until it's back in the set or re-parked. | seeded failing smoke test → exit 1; failing non-smoke test → exit 0 with a warning; parked → 0; parked past date → 1; over the time limit → 1 |
| `testtriage` Test-failure triage | `harness/bin/testtriage.mjs`, `playbooks/test-triage.md` | Reads a test run's results (JUnit XML or `node --test` TAP), gives each failure a stable key, drops ones already filed, and with `--write` files one item per new failure under `# Harden` in the backlog (`## [ ] T-<key>. Test fails: <name>`, the same fields as G12's error items, `source: test`). The agent then decides *bug* (an item with the evidence) or *test fix* (merged only on a green re-run). | one red run → exactly one item; the same run again → none (dedup); a timeout is filed as a timeout; cap on drafts per run |
| `blackbox` Black-box tester | `harness/bin/acceptance.mjs`, `playbooks/blackbox.md`, `harness/acceptance/` | Acceptance checks are written from an `intent.md` entry's *done when* before the build, then frozen (a hash per entry). The builder's rules forbid reading `harness/acceptance/`; the guard reds a change that edits a frozen check. The tester gets only the goal, the done-when and the public interface. | freeze then edit → red; a new check after the freeze → red; the tester's prompt built by `acceptance.mjs --prompt` carries no source path |
| `flows` Scripted flows | `harness/bin/flows.mjs`, `tests/flows/` (a Playwright scaffold: config and one example flow), `playbooks/flows.md`, `qa.json` → `flows` | Fixed end-to-end flows for the main screens, run after deploy and on a schedule; a red goes to test-failure triage. Mobile (Maestro) only when there's an app, as a *Finish setup* item. | a red run with `--file` → one triage item; again → none; dry run → none; no results written → red; a stale results file isn't read; no `baseUrl` → red. The real browser: `harness/test/flows-e2e.mjs` (by hand, needs Playwright and a port; not in `check.mjs`) |
| `watchdog` Watchdog | `harness/bin/watchdog.mjs`, `playbooks/watchdog.md`, `qa.json` → `watchdog` | Reads the run log: every helper run must end with a named outcome (done, parked, stalled, failed, with a why); a helper silent past its expected interval, a run with no outcome, or a "filed as #N" claim that the backlog doesn't hold, alerts a person through the alert route. | each of the three seeded faults → an alert line, exit 1; a clean log → exit 0 |
| `explorer` Nightly explorer | `harness/bin/explorer.mjs`, `playbooks/explorer.md` | The script lists yesterday's *feat*/*fix* claims from git, capped; the model judges each from outside: *works*, *broken*, *can't tell* (when torn, can't tell); the script files only *broken*, deduped, under `# Harden` (`## [ ] X-<key>. Broken: <claim>`, `source: explorer`). Hand-started is a dry run. | three claims judged works/broken/can't tell → exactly one item; the same night again → none; dry run → none; cap respected |

Parts without a card (they're steps, not choices):

| Part | Where | What it does | Proof |
|---|---|---|---|
| `coldreader` Cold reader | Step 6 (hand-over), `harness/bin/coldreader.mjs`, `playbooks/cold-reader.md` | Before hand-over, a fresh session with only `RUNBOOK.md` must run the gates and switch the layer off. What it can't do becomes a runbook fix. | the playbook's checklist on a fixture; the sim's hand-over check |
| `escaped` Escaped defects | G6 on existing code, `harness/bin/escaped.mjs`, `playbooks/escaped.md` | Mines fix commits that touched code a gate or reviewer passed, and drafts one lesson each, so a brownfield install starts with lessons. | a fixture history with two seeded fix commits → two drafts |

## `harness/qa.json`

```json
{
  "smoke": { "command": "npm run test:smoke", "suite": "npm test", "limitSeconds": 120,
             "parked": [ { "test": "<name>", "by": "<owner>", "fixBy": "YYYY-MM-DD", "why": "<reason>" } ] },
  "testtriage": { "results": "test-results/", "maxPerRun": 5 },
  "flows": { "baseUrl": "https://staging.example.com", "command": "npx playwright test -c tests/flows", "results": "test-results/flows/junit.xml" },
  "watchdog": { "helpers": { "<name>": { "everyHours": 24 } }, "graceMinutes": 60 },
  "explorer": { "interface": "https://staging.example.com", "maxClaims": 10, "maxFiled": 3, "costCapUsd": 1 }
}
```

The installer fills `command` from what the repo has (a `test:smoke` script, a tag, a folder);
when there's no smoke set yet, the first *Harden* item is "pick the smoke tests", and the gate
runs the whole suite until then, saying so.
