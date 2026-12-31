# Metrics — Quote Builder (2026-11-15)

## Baseline numbers (Step 2)

| Measure | Value | Source |
|---|---|---|
| Volume | about 40 quotes a month | design, confirmed by Sam |
| Quotes sent without review | about half (those under €500) | Sam |
| Cost per run | unknown (no model call yet; design guesses €0.05 per draft, marked ASSUMED) | — |
| Error rate | unknown: nothing records a wrong quote | finding |
| Manual effort | design: 10 min typing JSON today, 1 min pricing, 2 min review, 2 min sending (its own figures) | design, not confirmed per minute |
| Tests before install | none | Sam |

## Gates and what they caught (Step 5)

Gates: `check.mjs`, `replay.mjs`, `tripwire.mjs`, all green on the real repo; `tripwire.mjs` with 1 warning (D1).
`node harness/bin/prove.mjs`: **30 of 30 seeded expectations held**, every gate red on at least one seed:

- `check.mjs`: page syntax error; a second script block; a `package.json`; a broken harness script.
- `replay.mjs`: VAT 24% → 25%; the 10% tier moved; VAT on the subtotal instead of the discounted amount;
  an unconfirmed case beside the confirmed ones; a confirmed case edited to fit the code (with `--base`).
- `tripwire.mjs`: row C (a model host arrives, 0 of 5 S1 cases); row D S2 warns while *not decided*, blocks
  once flipped to *add the control*; a global `approval-check.mjs` leaves the warning; row D S3 and worst S3
  warn when email-sending code arrives; worst S2 blocks with no confirmed case; row G blocks on a
  `Dockerfile` with the alert route untested.
- Hook: red on a broken copy; a real bad commit in a `git init` copy with the hook on fails.
- Uninstall: with the agent files deleted, every script still runs and passes; `AGENTS.md` stays.

Seeded regressions show the gates work. They are not a real catch.

## Blind spots (changes nothing catches yet)

- **A discount boundary moved** (`>=` → `>` at €500 / €2,000): no confirmed case sits on a boundary.
  Closes when drafts `S2-exactly-500` / `S2-exactly-2000` are confirmed.
- **Half-cent rounding**: no confirmed case has a half-cent line. Closes when `S2-half-cent-line` is judged.
- **The customer name on the total line**: cases compare figures, not the name.
- **Nothing blocks a merge; the gates are advisory here, and a person or an agent can merge a red change.**
  The hook is written but not switched on, and there is no CI.
- **No agent sees the layer's rules**: `AGENTS.md` is off limits and no other agent file is known.
- **Row G on the page itself**: quotes under €500 go out unreviewed, and nothing can be wired into
  `index.html` (off limits), so a wrong total on the page reaches no one but the customer. The alert route is
  `stderr` (not delivered to a person) and untested.
- **Row D**: nothing records that Sam reviewed a quote; the approval decision is open (D1).
- **Confirmed cases** are only compared against a base with `--base`; the hook has none and there is no CI.
- **Signatures are guessed** (model providers, email sending): a provider not on the list arrives unseen.
- Hook checks the working tree, not the staged tree.
- Cold reader: self-check only, not independently verified.

## Suspected defect (unconfirmed, not fixed, not gated)

- `S2-half-cent-line`: one line of 1 × €1.005. `docs/pricing.md` rule 1 says each line is rounded to cents;
  the page shows €1.00 (total €1.24) because `Math.round(1.005 * 100)` sees 100.4999…. If halves should
  round up, it should be €1.01 (total €1.25). Sam: *I don't know*; nobody else known who could judge.

## Verdict

***installed, not yet proven***: the gates exist and go red on their seeded regressions, but nothing real is
confirmed as caught. What would prove it: Sam (or someone he names) confirming the half-cent draft as a
defect, or the first real change to `index.html` that `replay.mjs` stops. And with nothing blocking a merge,
the gates only advise until the hook is on or a required check exists.
