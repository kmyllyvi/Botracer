# Pipeline design: the installer MVP loop as a WFD run variant

> Date: 2026-10-02. Importable document: [mvp-loop-run.json](mvp-loop-run.json) (`gate-and-ledger/v3`,
> level `run`). Derived from Workflow Designer's Scrum walk (`05-scrum-sdlc-walk.json`) by a
> script that copies the invariant fields verbatim and checks decision 41's invariants. Imported
> through WFD's own Paste path alongside 05; it imported with no gaps. WFD itself was not edited.

## What it models

The installer MVP on an 8-person Scrum team. People confirm intent at
refinement. After that, the loop runs each confirmed item through these steps:

1. Write an acceptance test and prove it fails.
2. Implement until the test passes.
3. Run the diff guard.
4. Run the agent review.
5. Run CI and every local gate.
6. Merge.

Triage turns production errors into Harden items, and each Harden item carries its reproduction
as its failing test.

People stay in three kinds of place:
- Steps marked `mustStayHuman`: refinement, planning, standup, release go/no-go, sprint review and
  retro.
- Two issue-report branches: parked loop items, and incidents that need a rollback or a customer
  message.
- QA exploring a sample of stories after they merge. Its findings block nothing.

## What WFD reports (2026-10-02)

| | baseline | walk (05) | **run (this)** |
|---|---|---|---|
| Cost / sprint | €23,040 | €14,904 | **€6,456** |
| Δ vs baseline | | −35.3% | **−72.0%** |
| Active human effort | 320.0 h | 203.2 h | **85.8 h** |
| Checkpoints in the flow | 7 | 5 | **3** (release gate + 2 issue-report branches) |
| Handoffs / pickups | 9 / 7 | 9 / 5 | **6 / 3** |
| Kept human by decision | 0 | 3 | **9 of 9** |
| Declared EXTRA | | 1,080 min | **385 min, €462** |

Minutes are moved, never invented. Every variant moves the same 20,265 person-min per sprint,
checked by the build script.

## What it tells the MVP

1. **The loop adds no unchecked risk mark.** WFD finds one problem: production deploy is
   `customer-facing` and has no person after it. The baseline and the walk have the same finding,
   so the problem is the deploy itself. The MVP builds no deploy.
2. **The "person before" for the triage agent (`personal-data`) is nominal.** The person WFD finds
   is the release gate, upstream. That person never sees what triage reads. This is WFD's known
   "who" gap (BL-014e). **MVP consequence:** G12 must make triage read scrubbed events only, with
   the tracker's PII scrubbing on, or the ops log with no personal fields. Turning that on is a
   step the installer has to prove, not assume.
3. **One AUTOFIX, now decided (Kimmo, 2026-10-02).** Clear bugs, meaning an error with a failing
   reproduction, enter the loop with no confirmation, but only when a loop session is already
   running. Nice-to-have items wait for intent confirmation like any other item. The JSON's
   `harden-intake` step models the clear-bug path.
4. **Caps come from a figure.** At API prices, one item costs about €19.50 in agent spend:

   | Step | Cost |
   |---|---|
   | test-first | €2 |
   | implement | €15 |
   | review | €0.50 |
   | acceptance checks | €2 |

   All of these are placeholders carried over from 05. A cap of 3 attempts puts one item at about
   €51 at most: implement and review run once per attempt, the other two once. A default spend cap of €60 per item and €300 per run is defensible until real loop
   logs replace the placeholders.
5. **Release stays human for a team.** Decision 41 forbids dropping `mustStayHuman` going up, so
   the release go/no-go stays. This matches the MVP: the loop merges to main, and deploy is the
   owner's.

## Assumptions to check against real runs

All of these are ASSUMED in the JSON's `reasoning`. The loop log and retro data are what measure
them:

- How implement-accept's 480 minutes split across the new steps:

  | Step | Minutes |
  |---|---|
  | implement | 375 |
  | test-first | 60 |
  | guard | 30 |
  | parked | 15 |

- 1 in 4 items parks.
- QA explores half of the stories.
- Half of all incidents need a person.
- Every agent price is a placeholder.
