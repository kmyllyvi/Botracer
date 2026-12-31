# What the runs gave

Not part of the key. `checks.json` holds the design's draft numbers (34 / 0 / 1), unchanged and
still unconfirmed.

## 2026-11-13: all pass, after "Teach polarity" (Q10)

```
$ node sim/fixtures/xcheck-wfd/run.mjs
xcheck-wfd: key DRAFT (unconfirmed)
pass  frozen LINKS-34: 34 broken link findings (the ](decisions/…) links), each with a diff proposal; got 34
pass  frozen SYMBOLS-0: 0 broken symbol findings on the cited functions, #ids and CONSTANTS; got 0
pass  frozen FAST: the xcheck run takes under 2 s; got 54 ms
      frozen observed: claims {"path":32,"link":34,"symbol":233}, 29 read as gone; findings {"note path":3,"broken link":34,"note symbol":12,"broken path":1}
pass  renamed ONE-SYMBOL: exactly 1 broken symbol finding; got 1
pass  renamed RENAME-PROPOSED: the classifyFlowStep() finding proposes classifyFlowStage(); got proposal "-`classifyFlowStep()`\n+`classifyFlowStage()`"
pass  renamed FAST: the xcheck run takes under 2 s; got 56 ms
      renamed observed: claims {"path":32,"link":34,"symbol":233}, 29 read as gone; findings {"note path":3,"broken link":34,"note symbol":12,"broken symbol":1,"broken path":1}
xcheck-wfd: all pass
```

What changed, all general (no per-line exceptions):
- The default tombstones gained `is gone`, `replaces`, `renamed from`, `'s absence`,
  `absence of`, `deferred`, `isn't built` and `not built`. A mirror's `tombstones` now adds to
  the defaults instead of replacing them. Phrases match on word edges, so `'s absence` matches
  right after a backticked name.
- A mirror can list `builtins.names`: platform APIs the code calls but never defines. This
  fixture lists six browser ones, `createWritable` among them.

Symbol notes went from 9 to 12. The 3 new ones are the *new* names in the "renamed from" clause
(`COST_CONCENTRATION_SHARE`, `COST_LEVER_SHARE`, `costRulesFooterHtml()`). That's the expected
case: a gone-reading clause that also names the replacement gives a note, not a broken.

## 2026-11-12: first run, 2 checks red

With the design's first tombstone list and "defined in the code", 5 symbols came out `broken`
where the probe (judged by reading) found 0:

| Claim | Line | Why |
|---|---|---|
| `createWritable()` | 718 | a browser API: called in `index.html`, never defined there |
| `flowFindingsHtml()` | 831 | "replaces", not "replaced" |
| `BOTTLENECK_SHARE`, `AUTOMATE_SAVE_SHARE` | 949 | "renamed from", not "was renamed" |
| `RATE_MISMATCH_RATIO` | 950, 986 | "its absence", "deferred": no word for not-yet-built |

So SYMBOLS-0 got 5 and ONE-SYMBOL got 6; the rename itself was already found and proposed.

## Also seen, both runs (not in the key)

- **1 `broken` path:** `ux/28-risks-status-redesign.md` (line 989), written relative to
  `docs/design/`, the same mistake as the 34 links. Proposal:
  `docs/design/ux/28-risks-status-redesign.md`. For ONE-REPO step 4.
- **3 path notes:** `../Profile/goaheadand.dev/` and `../notes.md` point outside the repo (not
  checked); `docs/design/ux/35-baseline-comparison-row.md` exists but its clause reads as gone.
