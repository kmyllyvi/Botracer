#!/usr/bin/env node
// End-to-end proof for Scripted flows (docs/QA-MODULE.md): the shipped scaffold (template/tests/flows/)
// runs in a real browser against a fixture web app. Green when the app is well; when a screen
// breaks, the flow turns red and flows.mjs --file hands it to test-failure triage as one item.
// Not in check.mjs: it needs Playwright, a browser and a local port. Run it by hand:
//   FLOWS_PW=<folder with node_modules/@playwright/test> [FLOWS_CHANNEL=chrome] node harness/test/flows-e2e.mjs
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PW = process.env.FLOWS_PW && path.resolve(process.env.FLOWS_PW, 'node_modules');
if (!PW || !existsSync(path.join(PW, '@playwright/test'))) { console.log('flows-e2e: set FLOWS_PW to a folder where @playwright/test is installed'); process.exit(2); }

// The fixture app: a home screen. Broken, its script throws, as a bad deploy would.
let broken = false;
const page = () => `<!doctype html><title>Fixture shop</title><h1>Shop</h1><div id="cart"></div><script>${broken ? 'document.getElementById("cart").textContent = window.cart.items.length;' : 'document.getElementById("cart").textContent = "0 items";'}</script>`;
const server = createServer((q, s) => { s.writeHead(q.url === '/' ? 200 : 404, { 'content-type': 'text/html' }); s.end(q.url === '/' ? page() : 'not found'); });
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;

// An install as G13 leaves it: the scaffold, the two scripts, qa.json, a backlog.
const d = mkdtempSync(path.join(tmpdir(), 'botracer-flows-'));
cpSync(path.join(ROOT, 'template/tests/flows'), path.join(d, 'tests/flows'), { recursive: true });
mkdirSync(path.join(d, 'harness/bin'), { recursive: true });
for (const f of ['flows.mjs', 'testtriage.mjs', 'backlog.mjs']) cpSync(path.join(ROOT, 'template/harness/bin', f), path.join(d, 'harness/bin', f));
writeFileSync(path.join(d, 'harness/qa.json'), JSON.stringify({ flows: { baseUrl: base, command: 'node_modules/.bin/playwright test -c tests/flows' }, testtriage: { maxPerRun: 5 } }, null, 2));
writeFileSync(path.join(d, 'backlog.md'), '# Backlog\n\n# Harden\n');
symlinkSync(PW, path.join(d, 'node_modules'));

const run = (...a) => new Promise((ok) => {
  const c = spawn(process.execPath, ['harness/bin/flows.mjs', ...a], { cwd: d, env: process.env });
  let out = ''; c.stdout.on('data', (b) => { out += b; }); c.stderr.on('data', (b) => { out += b; });
  c.on('close', (code) => ok({ code, out }));
});
const items = () => (readFileSync(path.join(d, 'backlog.md'), 'utf8').match(/^## \[ \] T-.*$/gm) || []);

let bad = 0;
const expect = (name, cond, out) => { if (cond) console.log(`green ${name}`); else { bad++; console.log(`RED   ${name}\n${out}`); } };
const g = await run('--file');
expect('flows-e2e: the well app runs green in a real browser', g.code === 0 && /flows: green/.test(g.out) && items().length === 0, g.out);
broken = true;
const r = await run('--file');
expect('flows-e2e: a broken screen turns the flow red and files one triage item', r.code === 1 && items().length === 1 && /Test fails: home screen opens without an error/.test(items()[0]), `${r.out}\n${items().join('\n')}`);
const again = await run('--file');
expect('flows-e2e: the same break again files nothing new', again.code === 1 && items().length === 1, again.out);
broken = false;
const back = await run('--file');
expect('flows-e2e: fixed, it is green again', back.code === 0, back.out);

server.close();
if (!bad) rmSync(d, { recursive: true, force: true }); else console.log(`flows-e2e: kept ${d}`);
console.log(bad ? `flows-e2e: ${bad} red` : 'flows-e2e: all 4 green');
process.exit(bad ? 1 : 0);
