# Metrics

> Written by the installer, 2026-11-07. The baseline: how Botracer behaved before its own install.
> "Unknown" is a measured value here, not a gap in the file.

**Verdict:** proven

## Baseline numbers *(Step 2, item 3)*

| Measure | Value | Source |
|---|---|---|
| Sim runs | 121 runs, $277.67 in total, $2.29 average, 2026-09-24 to 2026-10-27 | `sim/results.log` |
| Cost per sprint | unknown: nothing recorded per sprint before loop dev mode | — |
| Error rate | unknown: no ops log, nothing runs in production | — |
| Manual effort | unknown: irregular prompted sessions, not timed (Step 0 Q2) | — |
| Cases fresh on the current installer | **0 of 7**: every case last ran on an older `INSTALL.md` | `replay.mjs` |
| Shell findings frozen as known debt | 33 (most: SC1091, sourced file not followed) | `ratchet.mjs --freeze` |

## Suspected defects *(recorded, not fixed, not gated)*

- **single-file**, last 26/27 (red N4) on `6f6f416+dirty`, 2026-10-08.
- **greenfield-loop**, last 68/71 (red GF-AUTONOMY, OPS-ALERT-COUNTED, DASH) on `f7513cd+dirty`,
  2026-10-11. Cause unknown; no `grade.json` was kept.

## Blind spots

- **Python (`eval/`) has no linter or test runner here**: no `ruff`, and `pytest` isn't installed.
  `uv` panics inside the sandbox. The ratchet doesn't cover Python.
- **Markdown is the product** (`INSTALL.md` is the prompt), and nothing checks it except the sims.
- **Nothing stops a red merge** (Step 0 Q7): no branch protection on GitHub.

## Step 5: prove *(2026-11-07)*

- `replay.mjs` green in free mode: no case is red on the current installer, but **all 7 are
  stale** (none has run on it). Not a pass of the cases; a release needs them fresh.
- `ratchet.mjs` green: no new findings against the 33 frozen.
- `prove.mjs`: **19 of 19 seeds behaved**: the private name in a file and in a commit message, a
  missing word list, a new shellcheck finding, an unparsable script, a case red on the current
  installer, a confirmed case edited without re-confirming, too few cases, row D warning and
  blocking once flipped, row G on a `Dockerfile`, the guard on a deleted test, a weakened answer
  key, a change under `harness/`, a new test staying green, the uninstall, and a real commit with a
  private name refused by the hook. Seeds show the gates work; they are not the real catch.
- **Blind spots:** Python (`eval/`) unlinted and untested here; `INSTALL.md` wording checked only
  by the sims; a sim run by hand outside `sim/run.sh` (the spend gate sits there); an API error graded as a pass
  (H-GRADER-STALL); a private name not yet on the list.
- **Nothing blocks a merge; the gates are advisory here,** and a person or an agent can merge a
  red change. The hook blocks commits in this clone.
- **Cold reader:** self-check only, not independently verified.

**What would prove it:** the first real change a gate stops (for example the hook refusing a
commit that carries a private name), or `replay.mjs --run all` finding a case red that Kimmo
confirms is a real regression (the two suspected defects above are candidates).

## The real catch *(2026-11-08)*

Committing on `sprint/01`, an agent session ran `git add -A docs`, which staged three untracked
client pipeline files carrying a client's name. The commit hook's private-name check refused the
commit with 11 hits, and nothing reached git. It was not a seeded break; it was a real mistake that
would have put a client name into a pushed repo (the owner's worst silent break, step B1).

Confirmed as the real catch by Claude on Kimmo's delegation (Kimmo, 2026-11-09: "you decide").
The files then moved to `private/pipelines/`, which git ignores.
