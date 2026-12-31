# Anomaly log (Poikkeamaloki)

> The person's journal of how they read the patterns, small or big, good or worrying, written
> down before anything breaks. **Yours, not the machine's.** Two helpers feed it and never write in it
> on their own:
> - **anomaly-logger** (`/anomaly-logger`): writes raw sightings to `harness/sightings/`. No
>   judgement.
> - **anomaly-finder** (`/anomaly-finder`): finds patterns in them (`harness/PATTERNS.md`) and
>   shows you the evidence. It proposes; you read it your way.
>
> `LESSONS.md` records what went wrong; this records what started to look different. A warning,
> never a gate: a pattern that proves real graduates into a lesson and a gate.

## How to read an entry

`- **date** <the pattern, one line> · proposed: <the finder's reading> · reading: <agree | differently | noise> <your words> · status: <status> · by: <who>`

- **proposed** is what the finder said. **reading** is yours, in your words, and is never edited by
  a helper. Where they differ, both stay.
- **status**: `watching` (open) · `noted` (recorded, nothing to do) · `escalated` (asked in
  `loop/QUESTIONS.md`) · `closed` (gone, or turned into a lesson).
- At most **3** entries are `watching` at once. A fourth means closing or escalating one first,
  so the log stays read.
- A hunch counts. Write it in plain words, with no number needed. Add `proposed: none`.
- Never delete an entry. Change its status and add a dated line under it.
- Team level only: no named people, nothing scored or ranked.

## Log
