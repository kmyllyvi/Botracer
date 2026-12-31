# 83. A legacy step with no `mode` stays a subscription after import (found by golden case G11)

Date: 2026-11-14. Built from: PM decision on the G11 drift (decision 82; key `loop/publish/WFD-golden-cases-2.md`, G11); rule is decision 08 §1.6 part A.

## Bug
Importing a v1/v2 document derived a seat for a step with no `mode` (legacy rule: anything but "api" is a subscription), but `validatePipeline()` then read the same absent mode through `v3ModeAlias()` as api. The step was priced twice: seat and API. G11 showed €1,365 / month, 75-run breakeven, API cheaper by €10; the key says €1,345, 38 runs, seats cheaper by €10.

## Change (`index.html`, `migrateLegacyDocument()` only)
For each agent/augmented node, if the legacy mode is a subscription (`legacyModeIsSub`) and not already a recognised subscription spelling, write `config.mode = "subscription"` (creating `config` when missing) before validation, next to the existing `config.sub` removal. `v3ModeAlias()` is unchanged: an absent mode in a v3 document is still api (decision 08 §1.3). Stored-pipeline migration (`migrateStoredPipeline`) is not touched.

## Verified
Full runner 114/114 (round 1 still 41/41). G11 imports at €1,345/month with one warning; its stored form re-imported as a v3 document also gives €1,345 with no warnings. A fresh first run loads, no console errors. `node --check` on the script passes.

## Side effect
A legacy mode string that is neither blank nor a known spelling ("foo") used to warn "priced as api"; on a v1/v2 document it is now read as the subscription the legacy rule says it was, silently. No golden case or seed has one.

## Docs
`designer/AGENTS.md` Export/Import migration sentence names the rule. Decision 82's drift note points here.
