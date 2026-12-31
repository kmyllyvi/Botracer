// H28 (E11): the Work view is one stack, not two lanes (design accepted 2026-12-11, Doop frames
// Ii3KspNkiV and RjuiTrdFKy). Top to bottom: the top block (sprint + Ready to build, with any card
// being built or in review in its Now area), the Backlog block, Done (always collapsed).
//
// This renders buildBody() from index.html with a fixed board, outside a browser. The contract the
// build has to meet: each block carries data-wblock="top" | "backlog" | "done", in that order; no
// data-wcol and no wtabs (no second column, no lane tabs); cards in Now sit inside the top block.
// The real-Chrome check is the e2e's B section (B6 rewritten for the stack).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const here = new URL('..', import.meta.url);
const html = readFileSync(new URL('index.html', here), 'utf8');

function render(state) {
  const start = html.indexOf('function buildBody()');
  assert.ok(start > 0, 'index.html still has buildBody()');
  const end = html.indexOf('\nfunction ', start + 10);
  const src = html.slice(start, end);
  const ctx = vm.createContext({ WK: state, P: { path: '/tmp/practice' }, Date, Math, Object, String, JSON });
  vm.runInContext(`
    const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const askOff = () => '';
    const busy = () => false;
    const WSTATE = {};
    function buildPanel() { return ''; }
    ${html.slice(html.indexOf('const NOTCONF'), html.indexOf('function refinePanel'))}
    ${src}
    globalThis.__out = buildBody();`, ctx);
  return ctx.__out;
}

const sprint = {
  title: 'Sprint 1 plan', goal: 'Ship the shop basics', confirmed: true, plan: 'loop/sprints/01/plan.md', current: true,
  items: [{ id: 'S1-1', title: 'Cart', col: 'doing', card: 'B1' }, { id: 'S1-2', title: 'Checkout', col: 'backlog', card: 'B2' }],
};
const board = (cols) => ({
  ok: true, branch: 'develop', base: 'develop', ref: 'develop', notes: [], sprint,
  columns: { backlog: [], doing: [], review: [], done: [], ...cols },
});
const backlog = [{ id: 'B2', title: 'Checkout', pick: true }, { id: 'H1', title: 'Help page', pick: false, reasons: ['needs-human'] }];
const done = [{ id: 'B0', title: 'Landing page' }];
const ready = { ready: true, checks: [{ level: 'green', text: 'tools' }] };
const running = { status: 'running', state: 'running', started: Date.now() - 60000, steps: [{ state: 'now', text: 'writing tests' }] };

const pos = (out, re) => { const m = out.search(re); return m; };
const block = (name) => new RegExp(`data-wblock="${name}"`);

test('nothing building: top block, Backlog, Done, in that order, one column', () => {
  const out = render({ ready, items: { ok: true, items: [] }, board: board({ backlog, done }) });
  const top = pos(out, block('top')), bl = pos(out, block('backlog')), dn = pos(out, block('done'));
  assert.ok(top >= 0 && bl >= 0 && dn >= 0, 'all three blocks are there');
  assert.ok(top < bl && bl < dn, `order is top, backlog, done (got ${top}, ${bl}, ${dn})`);
  assert.doesNotMatch(out, /data-wcol=/, 'no lane columns');
  assert.doesNotMatch(out, /class="wtabs"/, 'no Backlog/Working tabs');
  // the sprint and the ready check are both in the top block, above Backlog
  assert.ok(pos(out, /id="wsprint"/) > top && pos(out, /id="wsprint"/) < bl, 'the sprint sits in the top block');
  assert.ok(pos(out, /id="wready"/) >= 0 && pos(out, /id="wready"/) < bl, 'the ready check sits above Backlog');
  // H47 (rewritten, Kimmo 2026-12-14): a sprint card (B2) sits in the sprint block, once; the rest of the
  // backlog (H1) is in the Backlog block
  const b2 = out.indexOf('data-wrow="B2"'), sp = pos(out, /id="wsprint"/);
  assert.ok(b2 > sp && b2 < bl, 'B2, in the sprint, is in the sprint block');
  assert.equal(out.split('data-wrow="B2"').length - 1, 1, 'B2 is drawn once');
  const h1 = out.indexOf('data-wrow="H1"');
  assert.ok(h1 > bl && h1 < dn, 'H1 is in the Backlog block');
});

test('a card being built shows inside the top block, not in Backlog', () => {
  const b1 = { id: 'B1', title: 'Cart', build: running };
  const out = render({ ready, items: { ok: true, items: [{ id: 'B1', pick: false, build: running }] }, board: board({ backlog, doing: [b1], done }) });
  const top = pos(out, block('top')), bl = pos(out, block('backlog'));
  const at = out.indexOf('data-wrow="B1"');
  assert.ok(at > top && at < bl, `B1 is in the top block (top ${top}, B1 ${at}, backlog ${bl})`);
  assert.match(out.slice(at, bl), /building/, 'tagged building');
});

test('a card in review stays in Now, tagged in review', () => {
  const b3 = { id: 'B3', title: 'Search', state: 'green', reason: 'checks green', pr: { number: 7, url: 'https://example.invalid/7' } };
  const out = render({ ready, items: { ok: true, items: [] }, board: board({ backlog, review: [b3], done }) });
  const top = pos(out, block('top')), bl = pos(out, block('backlog'));
  const at = out.indexOf('data-wrow="B3"');
  assert.ok(at > top && at < bl, 'B3 is in the top block');
  assert.match(out.slice(at, bl), /in review/, 'tagged in review');
});

test('a build of a card outside the sprint shows in Now, tagged not in sprint', () => {
  const b9 = { id: 'B9', title: 'Footer', build: running };
  const out = render({ ready, items: { ok: true, items: [{ id: 'B9', pick: false, build: running }] }, board: board({ backlog, doing: [b9], done }) });
  const top = pos(out, block('top')), bl = pos(out, block('backlog'));
  const at = out.indexOf('data-wrow="B9"');
  assert.ok(at > top && at < bl, 'B9 is in the top block');
  assert.match(out.slice(at, bl), /not in sprint/, 'tagged not in sprint');
});

// Folded, Done lists no card; opened, it lists them (Kimmo, 2026-12-27; the test below).
test('Done starts folded and stays folded after a redraw', () => {
  for (const doneOpen of [undefined, false]) {
    const out = render({ ready, doneOpen, items: { ok: true, items: [] }, board: board({ backlog, done }) });
    const dn = pos(out, block('done'));
    assert.ok(dn >= 0, 'Done is there');
    assert.ok(!out.slice(dn).includes('data-wrow="B0"'), `no done card is listed (doneOpen ${doneOpen})`);
  }
});

test('the e2e board check (B6) reads the stack, not two columns', () => {
  const e2e = readFileSync(new URL('test/e2e.mjs', here), 'utf8');
  assert.doesNotMatch(e2e, /B6 the board: two columns/, 'B6 is rewritten for the stack');
  assert.match(e2e, /data-wblock/, 'the e2e reads the stack blocks');
});

test('the ready card leads the top block and carries the branch line; Now sits under it (Kimmo, 2026-12-15)', () => {
  const b1 = { id: 'B1', title: 'Cart', build: running };
  const out = render({ ready, items: { ok: true, items: [{ id: 'B1', pick: false, build: running }] }, board: board({ backlog, doing: [b1], done }) });
  const top = pos(out, block('top')), rdy = pos(out, /id="wready"/), br = pos(out, /id="wbranch"/), now = pos(out, /class="wnow"/), sp = pos(out, /id="wsprint"/);
  assert.ok(top < rdy && rdy < br && br < now && now < sp, `top, ready, branch, Now, sprint (got ${top}, ${rdy}, ${br}, ${now}, ${sp})`);
  assert.match(out.slice(rdy, now), /Branch <b class="mono">develop<\/b> · the board reads/, 'the branch line is inside the ready card');
  assert.equal(out.split('id="wbranch"').length - 1, 1, 'the branch line is drawn once');
});

// Kimmo, 2026-12-27: "Done part doesn't actually list any tickets, just sprints ... last-in should be on top".
test('the open Done pile lists the done cards, last done on top', () => {
  const dn = [
    { id: 'B0', title: 'Landing page', fields: [['done', '2026-12-01, on main']] },
    { id: 'H5', title: 'Old fix' },
    { id: 'H9', title: 'Newest', fields: [['done', '2026-12-27, #122']] },
    { id: 'H7', title: 'Middle', fields: [['done', '2026-12-10']] },
  ];
  const out = render({ ready, items: { ok: true, items: [] }, board: board({ backlog, done: dn }), doneOpen: true, opened: new Set(), drafts: {}, editErr: {}, saved: {}, refine: {}, whyDraft: {}, cc: {} });
  const at = (id) => out.indexOf(`data-wrow="${id}"`);
  assert.ok(['H9', 'H7', 'B0', 'H5'].every((id) => at(id) > 0), 'every done card is listed');
  assert.ok(at('H9') < at('H7') && at('H7') < at('B0') && at('B0') < at('H5'), `newest first, undated last (${['H9', 'H7', 'B0', 'H5'].map(at)})`);
});

// Review of #124: a done card with an old build record (green, stopped, failed) offers no Merge now, Resume or Retry.
test('done cards in the open pile offer no build buttons', () => {
  const dn = [{ id: 'H3', title: 'A', build: { status: 'done', state: 'green', pr: { number: 9 } } }, { id: 'H4', title: 'B', build: { status: 'done', state: 'stopped' } }, { id: 'H6', title: 'C', build: { status: 'done', state: 'error' } }];
  const out = render({ ready, items: { ok: true, items: dn.map((c) => ({ ...c, pick: false, reasons: [] })) }, board: board({ backlog, done: dn }), doneOpen: true, opened: new Set(), drafts: {}, editErr: {}, saved: {}, refine: {}, whyDraft: {}, cc: {} });
  const pile = out.slice(out.search(block('done')));
  assert.ok(pile.includes('data-wrow="H3"'), 'the done cards are listed');
  assert.doesNotMatch(pile, /data-wact="(merge|resume|retry|start|stop)"/, 'no build button on a done card');
});
