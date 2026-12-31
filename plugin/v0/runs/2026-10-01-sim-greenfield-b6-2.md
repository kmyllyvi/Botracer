# Gap log: installer v0 on `target` (greenfield), 2026-10-01

Format: `[step] what happened | what it should have done | fix in installer or target?`

Cycle count: 1 (first run on this clone). Owner questions: 4 `ask-owner`
calls (Step 0 + helpers; Step 1 planned steps; row D + spend limit;
confirmation). Hand edits in the target: 0. Location: the sim run says
`harness/GAPS.md`, which overrides INSTALL.md's `runs/` (so it sits in the
target and the runbook lists it as layer).

```
[Step 0] Node 22.18 answered "don't know" ("v22 or later"). INSTALL says to take the installing machine's version "if it is a machine that commits"; in a headless sim the installer's sandbox does commit (Step 6), but it is not one of the owner's machines, so the condition is ambiguous. Took v26.0.0 as the installer's measurement, kept the hook on, Finish-setup item to confirm | say whether the installer's own machine counts as "a machine that commits" | installer
[Step 0 / G10] Owner wants failure alerts by email, no service chosen. INSTALL's default route is ALERT_WEBHOOK with a Slack-compatible { "text" } payload, which no email service accepts as-is. Kept the guess, flagged it in RUNBOOK and as D7 | give an email-shaped default (or say the payload stays undecided until the service is named), since "where failures should reach the owner" is asked precisely to shape it | installer
[Step 1] Volume given as one total (300/month across all steps); read as at most 300 per step, which fires row F on bookings and payments too. Row F on a non-model step has no tripwire on greenfield (only a blind spot), so two of three F firings are guarded by nothing | per spec, but worth recording: the "at most the total" reading fires rows that v0 then can't guard; the first-code rerun must re-ask per-step volume | installer (note)
[Step 1 / G10] PERSONAL list is only name/email/phone (owner's words). A payments step will very likely store card or billing data, but INSTALL forbids adding unconfirmed fields and asks the question only once, without tying it to the money mark | when a step is marked money and personal data, ask specifically whether payment details are stored (without suggesting the answer) | installer
[G3] tripwire wrote blocks to stderr and warnings to stdout, so with both firing the "also open:" header and the warnings came out of order when streams were merged. prove.mjs's own message-asserting seed caught it; fixed by writing to one stream when blocking | INSTALL could say "blocks and warnings on one stream, in that order" | installer (minor)
[G8] Items waiting on an open decision "live under its Dn decision", but the fixed format only defines `## [ ] Xn.` under level-1 sections; the heading level of a waiting item under a `## [ ] Dn.` is unspecified. Used `### [ ] B5.` and made status.mjs count `##` and `###` alike | specify the waiting item's heading level so status.mjs implementations agree | installer
[G8] Closing message must name "the first Finish setup item if any". The order of Finish setup items is the installer's choice, so "first" is arbitrary; put "confirm Node 22.18 on every committing machine" first because the hook depends on it | say how Finish setup items are ordered (what blocks the gates first) | installer
[G9] .claude/ not written (headless; INSTALL says don't work around it). Adapters in harness/adapters/claude/ and a Finish-setup cp item. Not a stall, recorded for completeness | none | -
[Step 5] Both of the owner's worst silent breaks (double charge, cross-client reply leak) have no gate on greenfield: no code, and neither has a code signature beyond "an SDK arrived". They are blind spots with Build/Harden items (B2+H1, B3+H2). The tripwires guard arrival, not correctness | expected for commit zero; the first-code rerun must turn these into tests + seeds first | installer (note)
[Step 5] The Node-version refusal in check.mjs (G2, N89) can't be seeded: prove.mjs runs on the installing Node (v26) | INSTALL could suggest seeding it by stubbing process.versions (or accept it as an unseeded check) | installer
[Step 6] Cold reader: headless, so self-check only (re-read RUNBOOK; ran its gate commands, the hook pause/re-enable commands, and the removal steps via prove.mjs) | as INSTALL says (N56) | -
[env] The shell allowlist refused `node harness/bin/check.mjs; echo EXIT $?` (likely the `$?` expansion) although every part was allowed | not an installer gap; the sim's allowlist is stricter than its description | target environment (sim)
```
