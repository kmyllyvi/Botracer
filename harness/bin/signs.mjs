// Shared facts for the tripwire, prove.mjs and the dashboard (INSTALL.md N49). Measures nothing.
// The owner's row D decisions are not here: their one home is harness/DECISIONS.md, which the tripwire reads (H94).
// WORST: each step's worst silent break (Kimmo, 2026-11-07) and the test that guards it, if any.
export const CASES_MIN = 5;

export const WORST = {
  'B1-push': { break: 'a private name reaches GitHub', test: 'worst-push', where: 'harness/bin/prove.mjs' },
  'B2-sim': { break: 'a sim spends past the budget and nobody notices', test: 'worst-sim-spend', where: 'harness/bin/prove.mjs' },
  'B3-grading': { break: 'a sim is reported as a pass when it was not', test: null, item: 'H-GRADER-STALL' },
  'B5-session': { break: 'an agent weakens a check or a case so things go green', test: 'worst-session', where: 'harness/bin/prove.mjs' },
};
