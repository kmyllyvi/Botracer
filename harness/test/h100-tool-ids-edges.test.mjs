// H100: edges of the "tool-ids" sets in registry.mjs that h100-tool-ids.test.mjs doesn't cover: other ways
// to write a handler, names in strings, schemas with references, the --kind filter, and the install text.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => readFileSync(path.join(ROOT, f), 'utf8');
const TOOL = { name: 'get', inputSchema: { type: 'object', properties: { order_id: { type: 'string' } } } };
const member = (handler) => ({ name: 'get.order_id', class: 'scoped', reason: 'own orders only', check: 'mayRead', handler });

function registry(t, { tools = [TOOL], members, files = {}, sets, args = [] }) {
  const d = mkdtempSync(path.join(tmpdir(), 'h100e-'));
  t.after(() => rmSync(d, { recursive: true, force: true }));
  mkdirSync(path.join(d, 'harness/bin'), { recursive: true });
  cpSync(path.join(ROOT, 'harness/bin/registry.mjs'), path.join(d, 'harness/bin/registry.mjs'));
  for (const [f, text] of Object.entries({ 'tools.json': JSON.stringify(tools), ...files })) writeFileSync(path.join(d, f), text);
  writeFileSync(path.join(d, 'harness/registry.json'), JSON.stringify({ sets: sets ?? [{ name: 'ids', kind: 'tool-ids', live: 'cat tools.json', members }] }));
  const r = spawnSync(process.execPath, ['harness/bin/registry.mjs', ...args], { cwd: d, encoding: 'utf8', env: { ...process.env, ALERT_WEBHOOK: '', OPS_LOG: '' } });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}
const handled = (t, file, text) => registry(t, { members: [member(`${file}#getOrder`)], files: { [file]: text } });

test('both copies of the script are the same', () => {
  assert.equal(read('template/harness/bin/registry.mjs'), read('harness/bin/registry.mjs'));
});

// Each handler: CHECK stands for the call. With it green, without it red, though another function still calls it.
const other = (open, close = '}') => `\n${open}\n  mayRead(user, id)\n${close}\n`;
const HANDLERS = {
  'an arrow function': ['a.ts', `export const getOrder = async ({ id }: { id: string }, user: User): Promise<Order> => {\n  CHECK\n  return get(id)\n}${other('export const cancelOrder = async (id) => {')}`],
  'an arrow function with no block': ['a.js', `const getOrder = (id, user) =>\n  CHECK && get(id)\nconst cancelOrder = (id, user) => mayRead(user, id) && cancel(id)\n`],
  'a wrapped function': ['a.ts', `export const getOrder = tool({\n  run: async ({ id }) => { CHECK; return get(id) },\n})\nexport const cancelOrder = tool({ run: () => mayRead(user, id) })\n`],
  'an object method': ['a.js', `export const tools = {\n  async getOrder({ id }, user) {\n    CHECK\n    return get(id)\n  },\n  cancelOrder(id) { mayRead(user, id) },\n}\n`],
  'an object property': ['a.js', `export const tools = {\n  getOrder: async (id) => { CHECK; return get(id) },\n  cancelOrder: (id) => mayRead(user, id),\n}\n`],
  'a function with an object return type': ['a.ts', `export function getOrder(id: string): { ok: boolean } {\n  CHECK\n  return get(id)\n}${other('function cancelOrder(id) {')}`],
  'a function also listed in a tool table and called elsewhere': ['a.js', `export async function getOrder(id) {\n  CHECK\n  return get(id)\n}\nexport const tools = { getOrder, get: getOrder, getOrder: getOrder }\nif (getOrder(1)) { log() }\n`],
  'a Go method': ['a.go', `func (s *Server) getOrder(ctx Ctx, id string) (*Order, error) {\n\tCHECK\n\treturn s.get(id)\n}${other('func (s *Server) cancelOrder(id string) error {')}`],
  'a Java method': ['A.java', `class A {\n  public Order getOrder(String id) throws Denied {\n    CHECK;\n    return get(id);\n  }\n  void cancelOrder(String id) { mayRead(user, id); }\n}\n`],
  'a C# method': ['A.cs', `class A {\n  public async Task<Order> getOrder(string id)\n  {\n    CHECK;\n    return Get(id);\n  }\n  void Cancel(string id) { mayRead(user, id); }\n}\n`],
  'a Python function': ['a.py', `async def getOrder(\n    id: str,\n) -> Order:\n    """Calls mayRead(user, id) first."""\n    if id:\n        CHECK\n\n    return get(id)  # it's fine\n\ndef cancel_order(id):\n    mayRead(user, id)\n`],
};
for (const [what, [file, text]] of Object.entries(HANDLERS)) {
  test(`${what}: green while it calls the check, red when it doesn't`, (t) => {
    const good = handled(t, file, text.replace('CHECK', 'mayRead(user, id)'));
    assert.equal(good.code, 0, good.out);
    const gone = handled(t, file, text.replace('CHECK', 'log(id)'));
    assert.equal(gone.code, 1, gone.out);
    assert.match(gone.out, /"get\.order_id" is scoped by mayRead, but .*#getOrder no longer calls it/);
  });
}

test('the check named in a string, or as a longer name, is not a call; odd quotes and regexes don\'t hide a real one', (t) => {
  const fn = (body) => `function getOrder(id) {\n${body}\n}\n`;
  for (const body of ['  log("mayRead(user, id)")', '  log(`${id} mayRead(user, id)`)', '  mayReadAll(user, id)', '  /* mayRead(user, id) */', '  const mayRead = null']) {
    const r = handled(t, 'a.js', fn(body)); assert.equal(r.code, 1, `${body}\n${r.out}`);
  }
  for (const body of ['  const q = s.replace(/[\'"`{]/g, "")\n  mayRead(user, id)', '  log(`a ${`b }`} {`)\n  access.mayRead(user, id)', '  const u = "http://x" // it\'s {\n  mayRead?.(user, id)']) {
    const r = handled(t, 'a.js', fn(body)); assert.equal(r.code, 0, `${body}\n${r.out}`);
  }
});

test('a whole-file handler that only defines the check is red', (t) => {
  const r = registry(t, { members: [member('a.js')], files: { 'a.js': 'export function mayRead(user, id) {\n  return true\n}\n' } });
  assert.equal(r.code, 1, r.out);
});

test('ids behind $ref, anyOf and free-form keys are found; a recursive schema ends; a broken $ref is red', (t) => {
  const tools = (properties, $defs = {}) => [{ name: 'get', inputSchema: { type: 'object', properties, $defs } }];
  const found = registry(t, { members: [], tools: tools(
    { node: { $ref: '#/$defs/Node' }, by: { anyOf: [{ type: 'string' }, { properties: { userID: {} } }] }, extra: { additionalProperties: { properties: { file_id: {} } } } },
    { Node: { properties: { id: {}, child: { $ref: '#/$defs/Node' } } } }) });
  for (const n of ['get.node.id', 'get.by.userID', 'get.extra.*.file_id']) assert.ok(found.out.includes(`NEW "${n}"`), found.out);
  const broken = registry(t, { members: [], tools: tools({ node: { $ref: '#/$defs/Gone' } }) });
  assert.equal(broken.code, 1); assert.match(broken.out, /tool list can't be read.*Gone/);
});

test('a tool with no schema, an empty tool list, a name listed twice and an unknown kind are red', (t) => {
  const one = { name: 'get.order_id', class: 'admin-only', reason: 'admins only' };
  assert.match(registry(t, { members: [], tools: [{ name: 'get' }] }).out, /tool list can't be read.*"get" has no input schema/);
  assert.match(registry(t, { members: [], tools: [] }).out, /tool list can't be read/);
  assert.match(registry(t, { members: [one, one] }).out, /"get\.order_id" is listed twice/);
  assert.match(registry(t, { sets: [{ name: 'x', kind: 'tool-id', live: 'true', members: [] }] }).out, /kind "tool-id" is not one/);
});

test('--kind tool-ids checks only those sets, and is red when there are none', (t) => {
  const jobs = { name: 'Jobs', live: 'exit 3', members: [] };
  const ids = { name: 'ids', kind: 'tool-ids', live: 'cat tools.json', members: [{ name: 'get.order_id', class: 'admin-only', reason: 'admins only' }] };
  const r = registry(t, { sets: [jobs, ids], args: ['--kind', 'tool-ids'] });
  assert.equal(r.code, 0, r.out);
  for (const args of [['--kind', 'tool-ids'], ['--kind']]) assert.equal(registry(t, { sets: [jobs], args }).code, 1);
});

test('INSTALL.md lists the card everywhere a card is listed', () => {
  const install = read('plugin/v0/INSTALL.md');
  assert.match(install, /\(`toolids`, qa\) \|/);
  assert.match(install, /"toolids": \{ "on": false \}/);
  assert.match(install, /\| `toolids` \| G13:/);
  assert.match(install, /^QA: .*\n(?: {2}\[.*\n)*? {2}\[.*\[ \] AI record access$/m);
});
