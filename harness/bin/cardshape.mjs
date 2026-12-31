// The card shape (H36): every new card under Build or Harden carries acceptance criteria and a test plan,
// and the blocker rule reads both *blocked by* on the card and *blocks* on the others.
//   cardWarnings(text) -> [{ id, missing }]   advisory: check.mjs prints these as warnings, never red
//   blockersOf(items)  -> Map(id -> [open ids it waits on])   re-exported from backlog.mjs; loop.mjs imports it there
// Old cards are left alone until the PM next refines them (AC 5): a card is new-shape only when it has a
// *kind* or a *description*, and never when it has a *done when* (review findings like R3 have neither).
import { parse } from './backlog.mjs';

export function cardWarnings(text) {
  const out = [];
  for (const it of parse(text).items) {
    if (it.done || !/^(build|harden)\b/i.test(it.section) || it.fields['done when'] !== undefined) continue;
    if (it.fields.kind === undefined && it.fields.description === undefined) continue;
    const missing = ['acceptance criteria', 'test plan'].filter((f) => it.fields[f] === undefined);
    if (missing.length) out.push({ id: it.id, missing });
  }
  return out;
}

// The blocker rule lives in backlog.mjs, which every install already ships with loop.mjs (INSTALL G11).
export { blockersOf } from './backlog.mjs';
