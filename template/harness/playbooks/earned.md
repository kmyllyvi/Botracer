# Playbook: earned autonomy

When a person has approved something unchanged run after run, asking every time costs their
attention for little. After a clean run (default 20 in a row) the approval can drop to a sample.
The owner decides; the first miss brings it back to every run.

## Recording approvals
Every approval step records its result in the run log:
`node harness/bin/earned.mjs --record <kind> <run> <as-is|changed> [--minutes N]`.
`as-is` means the person passed it unchanged; `changed` means they had to change something.

## Asking or not
Before an approval step asks a person: `node harness/bin/earned.mjs --should-ask <kind> --run <id>`
prints `yes` or `no`. It is always `yes` unless the kind is signed off. The same run always gets the
same answer, and every skipped run is logged.

## Proposals and the sign-off
- `node harness/bin/earned.mjs` shows each kind: its clean run, proposals, what is sampled, what came
  back. `--write` adds each proposal to `harness/autonomy.json`, unsigned.
- Sampling starts only when the owner writes their name and the date in `harness/autonomy.json`
  (`signedBy`, `signedOn`). Never sign for them.
- A `changed` approval after the sign-off puts that kind back to every run at once. The daily run
  with `--alert` tells the owner through the alert route, once per miss. To sample it again it needs
  a new clean run and a new sign-off with a later date.
