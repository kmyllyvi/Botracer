// The gate. Runs every check, exits 1 if any fails. Plain runner: no main-module guard (rule 6).
//   node harness/bin/check.mjs            all checks
//   node harness/bin/check.mjs syntax     the page script parses (node --check)
//   node harness/bin/check.mjs rules      AGENTS.md's structural rules (one script block, no package.json)
//   node harness/bin/check.mjs layer      the harness's own scripts parse (node --check)
// No package manager, on purpose (AGENTS.md): every check here is node alone.
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { ROOT } from './cases.mjs';
import { PAGE, scriptBlocks } from './page.mjs';

const [major] = process.versions.node.split('.').map(Number);
if (major < 18) { console.log(`check: needs Node 18 or later (this is ${process.versions.node})`); process.exit(1); }

const want = process.argv[2];
const findings = [];

function syntax() {
  const file = join(ROOT, PAGE);
  if (!existsSync(file)) { findings.push(`syntax: ${PAGE} not found`); return; }
  const blocks = scriptBlocks(readFileSync(file, 'utf8'));
  if (!blocks.length) { findings.push(`syntax: ${PAGE} has no script block to check`); return; }
  const dir = mkdtempSync(join(tmpdir(), 'qb-check-'));
  try {
    blocks.forEach((src, i) => {
      const f = join(dir, `script-${i}.js`);
      writeFileSync(f, src);
      const r = spawnSync(process.execPath, ['--check', f], { cwd: dir, encoding: 'utf8' });
      if (r.status !== 0) findings.push(`syntax: ${PAGE} script block ${i + 1} does not parse:\n${r.stderr.trim()}`);
    });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

function rules() {
  // AGENTS.md: "One file. all logic stays inside its single script block." / "No package.json, no dependencies."
  const html = existsSync(join(ROOT, PAGE)) ? readFileSync(join(ROOT, PAGE), 'utf8') : '';
  const n = (html.match(/<script\b/gi) || []).length;
  if (n !== 1) findings.push(`rules: ${PAGE} has ${n} script blocks; AGENTS.md says all logic stays inside its single script block`);
  if (/<script\b[^>]*\bsrc\s*=/i.test(html)) findings.push(`rules: ${PAGE} loads an external script; AGENTS.md says everything lives in index.html`);
  for (const f of ['package.json', 'package-lock.json', 'node_modules']) {
    if (existsSync(join(ROOT, f))) findings.push(`rules: ${f} exists; AGENTS.md says no package.json, no dependencies (on purpose)`);
  }
}

function layer() {
  for (const dir of ['harness/bin']) {
    const abs = join(ROOT, dir);
    if (!existsSync(abs)) continue;
    for (const f of readdirSync(abs).filter((x) => x.endsWith('.mjs'))) {
      const r = spawnSync(process.execPath, ['--check', join(dir, f)], { cwd: ROOT, encoding: 'utf8' });
      if (r.status !== 0) findings.push(`layer: ${dir}/${f} does not parse:\n${r.stderr.trim()}`);
    }
  }
}

const parts = { syntax, rules, layer };
if (want && !parts[want]) { console.log(`check: unknown part "${want}" (syntax, rules, layer)`); process.exit(1); }
const ran = want ? [want] : Object.keys(parts);
for (const p of ran) parts[p]();

for (const f of findings) console.log(`RED   ${f}`);
console.log(`check: ${ran.join(', ')}: ${findings.length ? `${findings.length} RED` : 'green'}`);
process.exit(findings.length ? 1 : 0);
