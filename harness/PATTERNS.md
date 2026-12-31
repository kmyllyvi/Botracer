# Patterns

> Proposals, not findings. Written by `harness/bin/patterns.mjs` from `harness/sightings/`; regenerated, never edit above the marker.
> Read the evidence under each one, then write your own reading in `harness/ANOMALIES.md`. Where you read it differently, yours counts.

403 sightings read (28 text, 370 numbers, 5 source reads).

## Repeats

None: no two sightings, in different weeks or sources, say much the same.

## Numbers that moved

- lessons moved up three times in a row (4 to 11). Suggested lean: **unclear**.
  - 2026-11-08: 4 to 7 (STATUS.md row 2026-11-08 15:36)
  - 2026-11-09: 7 to 8 (STATUS.md row 2026-11-09 10:46)
  - 2026-11-16: 8 to 11 (STATUS.md row 2026-11-16 10:50)

## Silence

None: every connected source has been read within its schedule.

## Sightings per week

| source | 2026-11-02 | 2026-11-09 | 2026-11-16 |
|---|---|---|---|
| lessons | 1 | 1 | 0 |
| questions | 0 | 4 | 1 |
| retro | 7 | 6 | 2 |
| sprint-logs | 1 | 4 | 1 |

<!-- END:script -->

## Model reading

_Written by the anomaly-finder, 2026-11-20, first pass, from 28 text sightings on 2026-11-07 to 2026-11-19. Proposals, with their evidence and another way to read each. The owner's reading goes in `harness/ANOMALIES.md`._

**Read this first.** The script found no repeats because the sightings are paraphrased and its matcher wants near-identical words; the groups below are the model's. The *Sightings per week* table above shows how much the logger read per week (7, 6, 2 from the retros), not how the team behaved: don't read a signal in it.

### 1. Work that only the owner can do keeps stalling things

- **Evidence:** 2026-11-13 the skill trial and the page walk both wait on the owner's time (`01/log.md`, Fri 13 Nov) · 2026-11-15 three outside trials can't happen without the owner, goal half met (`02/retro.md` #1, `02/log.md` S2-1) · 2026-11-15 lesson L10 proposed, same wait named (`02/retro.md`) · 2026-11-15 the contact-address question raised as owner-only, still open on 2026-11-19 beside Q40 to Q44 (`QUESTIONS.md` Q38, open list).
- **Since:** sprint 1. **Trend:** steady, now with a rule (L10) that is only days old.
- **Confidence:** high that it repeats, low that it is growing.
- **Another reading:** one person holds the roles of owner, tester and only contact; this is capacity, not a process fault. Or it is a choice: this week's new work came from the owner (Q41 to Q44) while Q38 waited.
- **Would confirm:** at the next review, an owner-only item still unbooked by Wednesday despite L10. **Would show it wrong:** Q38 and the next such item are done early.

### 2. Decisions come back in bulk, and more of them are delegated

- **Evidence:** 'you decide' 2026-11-08 and 2026-11-09 (`00/retro.md` Decided, `01/log.md` Mon 9 Nov) · 'accept all' 2026-11-08 and 2026-11-16 on sprint reviews (`00/review.md`, `02/review.md`) · 'Yes, accept all' on three questions 2026-11-12 · 'yes to all' on fifteen challenges 2026-11-14 · the PM told to decide open topics 2026-11-15 (`02/log.md`). The unit answered in one line grows from one item to three to fifteen.
- **Since:** the first sprint. **Trend:** growing.
- **Confidence:** medium. **No reversal of a delegated decision appears in these sources.**
- **Another reading:** earned trust. The proposals have been right, so a one-line yes is the efficient and intended way to work; the rules *PM never accepts needs-human points* and *confirmed apart* were written to keep it safe. Or it is the same capacity squeeze as 1.
- **Would confirm:** a later look finds an accepted batch that was never really read. **Would show it wrong:** a decision the owner overrules, which would show the review is live.
- **Possible gap to say aloud:** zero reversals can mean the decisions are good or that nobody is checking them. The sources cannot tell which.

### 3. Spend keeps surprising and the measuring gap hasn't closed

- **Evidence:** 2026-11-08 the cap was never checked, no readable figure (`00/retro.md` #4) · 2026-11-15 one install used most of a month's allowance (`02/retro.md` #4) · 2026-11-16 the replay cost $44.87 against about $21, and 'no usage figure readable, as in earlier sprints' (`02/review.md` Spend).
- **Since:** sprint 0. **Trend:** steady; two sprints later the same gap is named again.
- **Confidence:** high.
- **Another reading:** loop and sim costs *are* now recorded per run; the unreadable figure is only the owner's attended sessions, so the real exposure is smaller than the wording suggests.
- **Would confirm:** a third sprint ends with no end-of-sprint figure. **Would show it wrong:** the spend gate (H-SIM-SPEND) lands and the review states a real figure.

### 4. A mistake stopped by a gate (good, and probably holding)

- **Evidence:** 2026-11-07 private names cleaned out of a pushed repo once (`LESSONS.md`) · 2026-11-08 planning files named them again, caught by hand (`00/retro.md` #3) · 2026-11-08 an agent staged untracked client files and the commit hook refused (`01/log.md`). Three near-misses in two days, none after.
- **Trend:** fading after the gates. **Confidence:** medium: nothing since could also mean nobody looked.
- **Another reading:** the work moved into `designer/` and `design/`, where fewer such names live.
- **Would confirm:** the hook refuses again and the commit is fixed, not bypassed. **Would show it wrong:** a private name in a pushed commit.

### 5. Scope arrives mid-sprint and tracks what the owner is waiting on (low confidence)

- **Evidence:** three scope changes absorbed on day one of sprint 0 (`00/retro.md` What worked) · plan rewritten four times (`00/retro.md` #1) · four items pulled in during sprint 2 at the owner's request (`02/review.md`), the same sprint whose owner-only item stalled.
- **Confidence:** low. This is a guess that the pulled-in items fill the time when an owner-only item cannot move.
- **Another reading:** pulling work forward is how the loop is meant to run; the goal held in sprint 0.
- **Would confirm:** the sprint 3 review shows pulled-in items again beside a stalled owner-only item. **Would show it wrong:** pulled-in items appear with no stalled item.
