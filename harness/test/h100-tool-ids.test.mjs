// H100 (intake #35, 2026-12-21): the AI naming a record isn't permission to touch it. An optional QA card,
// asked at install ("Does your product give an AI model tools that read or change records?"), and an
// instance of the Registry card: the same script (`registry.mjs`) and file (`harness/registry.json`), with
// a set of `kind: "tool-ids"`:
//     { "name": "AI tool ids", "kind": "tool-ids",
//       "live": "<a command that prints the live tool list as JSON>",
//       "members": [ { "name": "get_order.order_id", "class": "scoped", "reason": "...",
//                      "check": "assertOwnsOrder", "handler": "src/tools.mjs#getOrder" } ] }
//   - The live command prints `{ "tools": [...] }` or a bare list, each tool with its JSON schema under
//     `inputSchema`, `input_schema`, or `function.parameters`. The script itself picks the id-shaped
//     parameters (id, order_id, orderId, orderIds, uuid ...; not "paid" or "valid"), so nobody can leave one out.
//   - A member's name is `<tool>.<parameter>`; a nested one is `<tool>.<object>.<parameter>`, inside a list
//     `<tool>.<list>[].<parameter>`.
//   - `class` is one of scoped, delegated, admin-only, not-a-record, and every member has a `reason`. These
//     take the place of the owner and purpose that other sets ask for.
//   - "scoped" also names its `check` and its `handler`: a file, or `file#function` when a file holds several.
//     The check must be called there: an import or a comment that still names it is not a check.
//   - Faults print as the Registry's do (`registry: ALERT <set>: ...`, exit 1): NEW "<name>" for an
//     unclassified parameter, STALE "<name>" for a listed one that is gone. A tool list that can't be read is red.
//   - prove.mjs carries a seed per acceptance criterion.
// Both copies of the script run in small throw-away trees, so the cases change nothing in this repo.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => readFileSync(path.join(ROOT, f), 'utf8');
const SCRIPTS = ['harness/bin/registry.mjs', 'template/harness/bin/registry.mjs'];

const schema = (...names) => ({ type: 'object', properties: Object.fromEntries(names.map((n) => [n, { type: 'string' }])) });
const tool = (name, ...params) => ({ name, description: name, inputSchema: schema(...params) });
const TOOLS = [tool('get_order', 'order_id', 'note'), tool('cancel_order', 'order_id')];

const HANDLERS = `import { assertOwnsOrder } from './access.mjs';

export async function getOrder({ order_id }, user) {
  await assertOwnsOrder(user, order_id);
  return db.orders.get(order_id);
}

export async function cancelOrder({ order_id }, user) {
  await assertOwnsOrder(user, order_id);
  return db.orders.cancel(order_id);
}
`;
const CALL = '  await assertOwnsOrder(user, order_id);\n';
const cut = (from, to) => { assert.ok(HANDLERS.includes(from)); return HANDLERS.replace(from, to); };
const NO_CHECK_IN_GET = cut(CALL, '');                                   // cancelOrder and the import still name it
const COMMENTED_IN_GET = cut(CALL, '  // await assertOwnsOrder(user, order_id);\n');
const IMPORT_ONLY = HANDLERS.replaceAll(CALL, '');

const scoped = (name, fn, over = {}) => ({ name, class: 'scoped', reason: 'a customer reaches only their own orders', check: 'assertOwnsOrder', handler: `src/tools.mjs#${fn}`, ...over });
const GET = scoped('get_order.order_id', 'getOrder');
const CANCEL = scoped('cancel_order.order_id', 'cancelOrder');
const other = (name, cls = 'not-a-record') => ({ name, class: cls, reason: 'why this class is right' });

// Runs one copy of the script on a product with these tools, listed members and handlers.
function registry(t, script, { tools = TOOLS, members = [GET, CANCEL], handlers = HANDLERS, live = 'cat tools.json' } = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'h100-'));
  t.after(() => rmSync(d, { recursive: true, force: true }));
  for (const dir of ['harness/bin', 'src']) mkdirSync(path.join(d, dir), { recursive: true });
  cpSync(path.join(ROOT, script), path.join(d, 'harness/bin/registry.mjs'));
  writeFileSync(path.join(d, 'tools.json'), typeof tools === 'string' ? tools : JSON.stringify(Array.isArray(tools) ? { tools } : tools, null, 2));
  if (handlers !== null) writeFileSync(path.join(d, 'src/tools.mjs'), handlers);
  writeFileSync(path.join(d, 'harness/registry.json'), JSON.stringify({ version: 1, sets: [{ name: 'AI tool ids', kind: 'tool-ids', live, members }] }, null, 2));
  const r = spawnSync(process.execPath, ['harness/bin/registry.mjs'], { cwd: d, encoding: 'utf8', env: { ...process.env, ALERT_WEBHOOK: '', OPS_LOG: '' } });
  const out = `${r.stdout}${r.stderr}`;
  return { code: r.status, out, alerts: out.split('\n').filter((l) => /^registry: ALERT /.test(l)) };
}
const isGreen = (r) => { assert.equal(r.code, 0, r.out); assert.deepEqual(r.alerts, [], r.out); };
// Red for exactly these reasons, one alert each, so a case can't pass on some other fault.
const isRed = (r, ...whys) => {
  assert.equal(r.code, 1, `exit 1 expected:\n${r.out}`);
  assert.equal(r.alerts.length, whys.length, `${whys.length} alert(s) expected:\n${r.out}`);
  for (const why of whys) assert.ok(r.alerts.some((l) => why.test(l)), `an alert matching ${why}:\n${r.out}`);
};

for (const script of SCRIPTS) {
  test(`${script}: every id parameter classified, with its checks in place, is green`, (t) => {
    isGreen(registry(t, script));
  });

  // --- 1. A new unclassified parameter goes red by name -----------------------------------------------

  test(`${script}: a new tool's id parameter that nobody classified is red by name`, (t) => {
    isRed(registry(t, script, { tools: [...TOOLS, tool('refund', 'invoice_id', 'amount')] }), /NEW "refund\.invoice_id"/);
  });

  test(`${script}: a new id parameter on a tool already listed is red by name`, (t) => {
    isRed(registry(t, script, { tools: [tool('get_order', 'order_id', 'customerId'), TOOLS[1]] }), /NEW "get_order\.customerId"/);
  });

  test(`${script}: the same parameter name on another tool needs its own entry`, (t) => {
    isRed(registry(t, script, { members: [GET] }), /NEW "cancel_order\.order_id"/);
  });

  for (const p of ['id', 'ids', 'order_id', 'order_ids', 'orderId', 'orderIds', 'orderID', 'order-id', 'uuid']) {
    test(`${script}: "${p}" is id-shaped`, (t) => {
      isRed(registry(t, script, { tools: [tool('look_up', p)], members: [] }), new RegExp(`NEW "look_up\\.${p}"`));
    });
  }

  test(`${script}: words that only contain "id" are not id-shaped`, (t) => {
    isGreen(registry(t, script, { tools: [...TOOLS, tool('list_orders', 'paid', 'valid', 'width', 'idea', 'video', 'query')] }));
  });

  test(`${script}: an id inside an object or a list is found too`, (t) => {
    const nested = { name: 'ship', inputSchema: { type: 'object', properties: {
      order: { type: 'object', properties: { id: { type: 'string' } } },
      lines: { type: 'array', items: { type: 'object', properties: { product_id: { type: 'string' }, count: { type: 'number' } } } },
    } } };
    isRed(registry(t, script, { tools: [nested], members: [] }), /NEW "ship\.order\.id"/, /NEW "ship\.lines\[\]\.product_id"/);
  });

  test(`${script}: reads the tool list in each common shape`, (t) => {
    const s = schema('order_id');
    const shapes = [
      { tools: [{ name: 'peek', inputSchema: s }] },
      { tools: [{ name: 'peek', input_schema: s }] },
      { tools: [{ type: 'function', function: { name: 'peek', parameters: s } }] },
      JSON.stringify([{ name: 'peek', inputSchema: s }]),
    ];
    for (const tools of shapes) isRed(registry(t, script, { tools, members: [] }), /NEW "peek\.order_id"/);
  });

  // --- 2. A "scoped" parameter whose named check is gone from the handler goes red --------------------

  test(`${script}: a scoped parameter whose check is gone from its handler is red, naming both`, (t) => {
    // The other handler in the same file still calls the check, and must not cover for this one.
    isRed(registry(t, script, { handlers: NO_CHECK_IN_GET }), /"get_order\.order_id".*assertOwnsOrder/);
  });

  test(`${script}: a check that is only commented out is gone`, (t) => {
    isRed(registry(t, script, { handlers: COMMENTED_IN_GET }), /"get_order\.order_id".*assertOwnsOrder/);
  });

  test(`${script}: a handler given as a whole file: green while the check is called, red when only its import is left`, (t) => {
    const at = { tools: [TOOLS[0]], members: [{ ...GET, handler: 'src/tools.mjs' }] };
    isGreen(registry(t, script, at));
    isRed(registry(t, script, { ...at, handlers: IMPORT_ONLY }), /"get_order\.order_id".*assertOwnsOrder/);
  });

  test(`${script}: a handler that is gone, file or function, is red`, (t) => {
    const at = { tools: [TOOLS[0]], members: [GET] };
    isRed(registry(t, script, { ...at, handlers: null }), /"get_order\.order_id".*src\/tools\.mjs/);
    isRed(registry(t, script, { ...at, members: [{ ...GET, handler: 'src/tools.mjs#fetchOrder' }] }), /"get_order\.order_id".*fetchOrder/);
  });

  for (const field of ['check', 'handler']) {
    test(`${script}: a scoped parameter that names no ${field} is red`, (t) => {
      isRed(registry(t, script, { members: [{ ...GET, [field]: undefined }, CANCEL] }), new RegExp(`"get_order\\.order_id".*${field}`));
    });
  }

  // --- Every entry has a class and a reason; stale entries and unreadable lists are red ---------------

  test(`${script}: delegated, admin-only and not-a-record need a reason and no check`, (t) => {
    for (const cls of ['delegated', 'admin-only', 'not-a-record']) {
      isGreen(registry(t, script, { tools: [TOOLS[0]], members: [other('get_order.order_id', cls)] }));
    }
  });

  test(`${script}: a listed parameter with no class, or one that isn't a class, is red by name`, (t) => {
    for (const cls of [undefined, '', 'trusted']) {
      isRed(registry(t, script, { members: [{ ...GET, class: cls }, CANCEL] }), /"get_order\.order_id".*class/);
    }
  });

  test(`${script}: a listed parameter with no reason is red by name`, (t) => {
    for (const reason of [undefined, '', '  ']) {
      isRed(registry(t, script, { members: [{ ...GET, reason }, CANCEL] }), /"get_order\.order_id".*reason/);
    }
  });

  test(`${script}: a listed parameter that no tool has any more is red by name as stale`, (t) => {
    isRed(registry(t, script, { members: [GET, CANCEL, other('old_export.report_id')] }), /STALE "old_export\.report_id"/);
  });

  test(`${script}: a tool list that can't be read is red, never an empty list`, (t) => {
    for (const tools of ['', 'no tools here', '{}', '{ "tools": {} }']) {
      isRed(registry(t, script, { tools, members: [] }), /AI tool ids.*tool list/);
    }
  });
}

// --- Shipped as an optional card, asked at install, proven in prove.mjs --------------------------------

const qaCard = () => {
  const { cards } = JSON.parse(read('plugin/modules/qa/module.json'));
  const card = cards.find((c) => c.id === 'toolids');
  assert.ok(card, `plugin/modules/qa has a card with id "toolids"; ids: ${cards.map((c) => c.id).join(', ')}`);
  return card;
};

test('a QA card named toolids offers it, and no level needs it', () => {
  const card = qaCard();
  assert.match(card.sentence, /\bAI\b/, 'its sentence says it is about the AI');
  assert.ok(!card.neededBy?.length, 'it is optional: no row pre-ticks it');
});

test('INSTALL.md asks the question, offers the card in the picker and writes the set', () => {
  const install = read('plugin/v0/INSTALL.md');
  assert.match(install, /Does\s+your\s+product\s+give\s+an\s+AI\s+model\s+tools\s+that\s+read\s+or\s+change\s+records\?/, 'the install asks the question');
  assert.ok(install.includes(`[ ] ${qaCard().name}`), 'the picker lists the card, unticked');
  assert.match(install, /`toolids`/, 'the card has its install step');
  assert.match(install, /tool-ids/, 'which writes a set of kind "tool-ids"');
});

test('prove.mjs carries one case per acceptance criterion', () => {
  const prove = read('harness/bin/prove.mjs');
  const seeds = [...prove.matchAll(/^seed\((['"`])(.+?)\1,/gm)].map((m) => m[2]).filter((s) => /tool/i.test(s) && /\bids?\b|parameter/i.test(s));
  assert.ok(seeds.some((s) => /unclassified|new/i.test(s)), `a seed where a new unclassified parameter goes red; tool id seeds: ${JSON.stringify(seeds)}`);
  assert.ok(seeds.some((s) => /scoped/i.test(s)), `a seed where a scoped parameter whose check is gone goes red; tool id seeds: ${JSON.stringify(seeds)}`);
  assert.match(prove, /tool-ids/, 'the seeds use a set of kind "tool-ids"');
});
