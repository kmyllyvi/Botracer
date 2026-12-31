// H47 (E11): one card everywhere, folding open in place (design accepted by Kimmo 2026-12-12, Doop canvas
// 2Wn5inu0zd, "Work · One card everywhere, folds open in place …"). This half runs without a browser: it
// loads the page's whole script into a stub DOM and draws buildBody() for a fixed board. The real-Chrome
// half (pressing, Enter, Refresh, labels) is one-card-browser.test.mjs.
//
// The contract: every card carries data-wrow="<id>" on its root, wherever it sits; a card in the sprint
// sits in the sprint block (id="wsprint") and only there, not in the Backlog as well; a card's shape is
// the same in the Backlog, the sprint block and under Now (only its id, title, status text and its
// state tags, the .wtag elements, differ); there is no right-hand "Opened card" panel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// The page's own script: the first plain <script> up to its own </script>. A later tag (H70's mic module) is not part of it.
const start = html.indexOf('<script>') + 8;
const src = html.slice(start, html.indexOf('</script>', start));

// A DOM that swallows everything, so the page's own start-up code runs harmlessly; any global the page
// uses that isn't here is stubbed on the next try.
const stub = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : stub()), apply: () => stub(), construct: () => stub(), set: () => true });
function page() {
  const extra = ['addEventListener', 'removeEventListener', 'alert', 'confirm', 'prompt', 'getComputedStyle', 'ResizeObserver', 'MutationObserver', 'EventSource'];
  for (let n = 0; n < 60; n++) {
    const ctx = vm.createContext({ document: stub(), window: stub(), localStorage: stub(), sessionStorage: stub(), navigator: stub(), location: stub(), history: stub(),
      fetch: () => new Promise(() => {}), setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {}, requestAnimationFrame: () => 0,
      console: { log() {}, error() {}, warn() {}, info() {} }, ...Object.fromEntries(extra.map((k) => [k, stub()])) });
    try { vm.runInContext(src, ctx); return ctx; } catch (e) {
      const m = /^(\w+) is not defined/.exec(e.message || '');
      if (!m) throw e;
      extra.push(m[1]);
    }
  }
  throw new Error('the page script would not load in the stub DOM');
}
const ctx = page();
function render(wk) {
  ctx.__wk = wk;
  return vm.runInContext(`P.path = '/tmp/practice'; Object.assign(WK, { sel: null, open: false, busy: '', err: '' }, globalThis.__wk); buildBody()`, ctx);
}

const running = { status: 'running', state: 'running', started: Date.now() - 60000, steps: [{ state: 'now', text: 'writing tests' }] };
const sprint = {
  title: 'Sprint 1 plan', goal: 'Show free seats', confirmed: true, plan: 'loop/sprints/01/plan.md', current: false,
  items: [{ id: 'S1-1', card: 'B2', title: 'Show free seats on the class card', col: 'backlog' }],
};
// B2 is in the sprint and still in git's backlog column (not started); H1 is a plain Backlog card; B1 is being built (Now).
const board = {
  ok: true, branch: 'main', base: 'main', ref: 'main', notes: [], sprint, caps: { n: 3, stopAfter: 2 }, batchNext: ['B2'], batchFromBacklog: [],
  columns: {
    backlog: [{ id: 'B2', title: 'Show free seats on the class card', pick: true, reasons: [] }, { id: 'H1', title: 'Log slow requests', pick: false, reasons: ['not confirmed'] }],
    doing: [{ id: 'B1', title: 'Show free seats in a class', build: running, here: true, pushed: false }],
    review: [], done: [{ id: 'B0', title: 'Landing page' }],
  },
};
const state = {
  ready: { ready: true, checks: [{ level: 'green', text: 'tools' }] },
  items: { ok: true, items: [{ id: 'B1', pick: false, reasons: [], build: running }, { id: 'B2', pick: true, reasons: [] }, { id: 'H1', pick: false, reasons: ['not confirmed'] }] },
  board,
};

// The element whose start tag carries data-wrow="<id>", whole (from its start tag to its matching end tag).
function cardAt(out, id, from = 0) {
  const at = out.indexOf(`data-wrow="${id}"`, from);
  if (at < 0) return null;
  const start = out.lastIndexOf('<', at);
  const tag = /^<(\w+)/.exec(out.slice(start))[1];
  const re = new RegExp(`<${tag}\\b|</${tag}>`, 'g');
  re.lastIndex = start;
  let depth = 0, m;
  while ((m = re.exec(out))) {
    depth += m[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return { start, end: re.lastIndex, html: out.slice(start, re.lastIndex) };
  }
  return null;
}
// A card's shape: its root's first class and the tag names inside it, in order, with its state tags
// (.wtag elements, a span or a button) and its folded action (.wquick, Kimmo 2026-12-25) left out. Text and attribute values don't count.
function shape(h) {
  const root = /^<\w+[^>]*\bclass="([^"\s]*)/.exec(h)?.[1] || '';
  const noTags = h.replace(/<(span|button)\b[^>]*\bclass="[^"]*\bw(?:tag|quick)\b[^"]*"[^>]*>[\s\S]*?<\/\1>/g, '');
  return `${root}: ${[...noTags.matchAll(/<(\w+)/g)].map((m) => m[1]).join(' ')}`;
}
const blockAt = (out, name) => out.search(new RegExp(`data-wblock="${name}"`));

test('a sprint card is drawn once, in the sprint block, and not in the Backlog as well', () => {
  const out = render(state);
  const n = out.split('data-wrow="B2"').length - 1;
  assert.equal(n, 1, `B2 is drawn exactly once (drawn ${n} times)`);
  const sp = out.search(/id="wsprint"/), bl = blockAt(out, 'backlog');
  assert.ok(sp >= 0 && bl > sp, 'the sprint block sits above the Backlog block');
  const at = out.indexOf('data-wrow="B2"');
  assert.ok(at > sp && at < bl, `B2 sits in the sprint block (sprint ${sp}, B2 ${at}, backlog ${bl})`);
  const blEnd = blockAt(out, 'done');
  assert.ok(!out.slice(bl, blEnd).includes('data-wrow="B2"'), 'B2 is not in the Backlog block');
  assert.ok(out.slice(bl, blEnd).includes('data-wrow="H1"'), 'H1, not in the sprint, is in the Backlog block');
});

test('a card in the Backlog, in the sprint block and under Now has the same shape', () => {
  const out = render(state);
  const top = blockAt(out, 'top'), sp = out.search(/id="wsprint"/), bl = blockAt(out, 'backlog');
  const now = cardAt(out, 'B1', top), inSprint = cardAt(out, 'B2', sp), inBacklog = cardAt(out, 'H1', bl);
  assert.ok(now && now.start < bl, 'B1, being built, is drawn as a card in the top block (Now)');
  assert.ok(inSprint && inSprint.start > sp && inSprint.start < bl, 'B2 is drawn as a card in the sprint block');
  assert.ok(inBacklog && inBacklog.start > bl, 'H1 is drawn as a card in the Backlog block');
  for (const [c, id, title] of [[now, 'B1', 'Show free seats in a class'], [inSprint, 'B2', 'Show free seats on the class card'], [inBacklog, 'H1', 'Log slow requests']]) {
    assert.ok(c.html.includes(id) && c.html.includes(title), `${id}'s card shows its id and title`);
    assert.match(c.html, /class="[^"]*\bwtag\b/, `${id}'s card has a state tag`);
  }
  assert.equal(shape(inSprint.html), shape(now.html), 'the sprint card is shaped like the Now card');
  assert.equal(shape(inBacklog.html), shape(now.html), 'the Backlog card is shaped like the Now card');
});

test('no right-hand panel: a card opens where it stands', () => {
  for (const sel of ['B2', 'H1', 'B1']) {
    const out = render({ ...state, sel, open: true });
    assert.doesNotMatch(out, /id="wpanel"|class="wpanel\b|id="widle"/, `no "Opened card" panel with ${sel} selected`);
    assert.doesNotMatch(out, /Opened card/, `no "Opened card" heading with ${sel} selected`);
  }
});
