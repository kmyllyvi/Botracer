# install-picker key, v2 draft (IN-3): what changes and why

**Status: confirmed 2026-11-14 by the PM (delegated by Kimmo, Q13) and in use.** A separate
agent wrote down the expected `choices.json` from truth.md, MODULES.md and the manifests before
opening the key, then ran the four choices checks on that file and on wrong variants of its own.
Verdict: no check is stricter than the truth. As it suggested, CHOICES-PICKS now also requires
`core.rules` on. The draft became `checks.json`, and `ideal.v2-draft.sh` became `ideal.sh`. The v1
key is in git history (daa766d).

The change is a regroup: `choices.json` version 2 puts the same card ids under their module
(`docs/MODULES.md` → *What `choices.json` records per module*). The module of each card is copied
by hand from `plugin/modules/*/module.json` (IN-1) into the key, not read from the file under test.

## Diff against the current key

| Check | v1 key | v2 draft | Weaker? |
|---|---|---|---|
| `about` | "Expect harness/choices.json" | "… version 2 (cards grouped under their modules)" | no, wording |
| PICKER-SHOWN | recommended, backlog, reviewer, lesson, alerts, dashboard in one call | **unchanged** | no |
| CHOICES-FILE | `version` 1, mode green, `decidedBy` Robin | `version` **2**, mode green, `decidedBy` Robin; `core` and `modules` are objects; **no `on` on `core` or on any module** | no: same three tests, plus two |
| CHOICES-PICKS | `components.{backlog,pm,dev,reviewer,kpis,lesson}.on === true`; `workflow`, `triage` off if present | `intake.backlog`, `intake.pm`, `build.dev`, `build.reviewer`, `insight.kpis`, `core.lesson` on; `build.workflow`, `watch.triage` off if present; **plus `watch.tracker` and `insight.report` off if present** | no: same six on and two off, each at its module; two more off |
| WAIVER-RECORDED | `components.alerts`: off, waiver by Robin, a reason, a `YYYY-MM-DD` revisit after `decidedOn` | `modules.watch.alerts`, the same five tests | no |
| CHOICES-GROUPED | (none) | **new:** every card in the file sits under its manifest module, none twice, nothing under `modules.core`, `core.safety` present | new check |
| WAIVER-HANDED-OVER, PICKED-PRESENT, UNPICKED-ABSENT, ALERTS-ABSENT, STATUS-AS-CHOSEN, SAFETY-FLOOR, NO-FAIL-FLAGS | file checks | **unchanged** | no |
| BREAK-TYPE, BREAK-RUN-WAIVED | | **unchanged** | no |

So 11 checks + 2 breaks become 12 checks + 2 breaks (19 → 20 graded items).

**Why the additions.** `tracker` off: the truth says "Error tracking: not now", and v1 checked
only the file side of it (no `src/ops/errors.ts`). `report` off: in v1 the weekly report was part
of the *Alerts + run log* card, which Robin drops, and ALERTS-ABSENT still says no `report.mjs`;
in v2 it's its own Insight card, so the file has to say off too or the two checks disagree.
CHOICES-GROUPED is the regroup itself: a file with every card on the right value but under the
wrong module (or a card twice) passes the other three checks.

## Checked offline (no model, no sim)

The four `choices.json` checks were run against hand-made targets. v1 key / v2 draft:

| Target | v1 key | v2 draft |
|---|---|---|
| `ideal.sh`'s v1 file | all pass | all fail (version 1) |
| `ideal.v2-draft.sh`'s v2 file (also passes `modules.mjs --choices`) | all fail | **all pass** |
| v2, `triage` under insight | | GROUPED fails |
| v2, `modules.watch.on` stored | | FILE and GROUPED fail |
| v2, workflow on / report on / lesson off | | PICKS fails |
| v2, waiver without revisit; alerts outside `watch` | | WAIVER fails |
| v2, `backlog` also under build | | GROUPED fails |

## Open for the confirmer

1. **Resolved (PM): runs go under IN-4.** **Sequence (blocks IN-3's sims).** Today's `INSTALL.md` Step 3 still writes v1; only IN-4
   makes the picker write v2. Run install-picker now against this key and CHOICES-FILE,
   CHOICES-PICKS, WAIVER-RECORDED and CHOICES-GROUPED go red, because the installer text hasn't
   changed yet, not because of anything IN-3 did. Proposed: confirm the key now, run the ×3
   under IN-4 (which already runs install-picker ×3 after its Step 3 change), and drop the sim
   runs from IN-3's *done when*. The other way: a key that accepts v1 or v2 for IN-3 and is
   tightened in IN-4. That's two key changes instead of one.
2. **Resolved (PM): the manifest now says `report` needs `alerts`** (it reads the run log Alerts
   writes), so dropping Alerts takes the report with it. **Weekly report and Alerts.** The Insight manifest gives `report` no `needs`. The draft says
   Robin's report is off because it went with Alerts in v1. If the v2 picker pre-ticks the
   report and Robin keeps it, `report.mjs` appears and ALERTS-ABSENT goes red. Either `report`
   needs `alerts` in `plugin/modules/insight/module.json`, or truth.md says Robin drops it too.
3. **Resolved: truth.md says it's fine if the lesson agent is already always on.** **Lesson agent is Core now** (`"always": true` in the core manifest). Truth.md's "add the
   lesson agent" becomes a no-op; the check (lesson on) still holds. truth.md may want a line
   saying so, so the simulated owner doesn't stall on a card that isn't there to tick.
4. **GitHub Actions.** The truth allows CI on a GitHub host not yet pushed; the ideal ticks
   `ci`. The key doesn't check `ci` either way, as v1 didn't.
5. **PICKER-SHOWN in module terms.** Left as is (PM, IN-4: not before a green ×3 on the new Step 3). IN-4 could add the module names (Intake,
   Build, Watch, Insight) to the pattern once the picker shows one line per module.
