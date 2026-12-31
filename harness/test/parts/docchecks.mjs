#!/usr/bin/env node
// Proof for doc checks (Core, card `docchecks`). Each case builds a throw-away repo in a temp folder
// (real files, a real child process; no mocks) with a README and docs, runs the shipped copy from
// template/harness/bin/ there as an install would, and checks its exit code, its output and what it
// wrote. One case uses real git (for .gitignore); none needs a local port.
//   node harness/test/parts/docchecks.mjs [filter]
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0, skipped = 0;

function repo(files = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-docchecks-'));
  made.push(d);
  for (const [f, v] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    writeFileSync(path.join(d, f), typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`);
  }
  return d;
}
const script = (name, cwd, a = [], env = {}) => new Promise((resolve) => {
  mkdirSync(path.join(cwd, 'harness/bin'), { recursive: true });
  copyFileSync(path.join(SHIP, name), path.join(cwd, 'harness/bin', name));
  copyFileSync(path.join(SHIP, 'backlog.mjs'), path.join(cwd, 'harness/bin/backlog.mjs'));   // the door (H13)
  const p = spawn(process.execPath, [path.join('harness/bin', name), ...a], { cwd, env: { ...process.env, ...env } });
  let out = ''; p.stdout.on('data', (b) => { out += b; }); p.stderr.on('data', (b) => { out += b; });
  const t = setTimeout(() => p.kill(), 60000);
  p.on('close', (code) => { clearTimeout(t); resolve({ code, out }); });
});
async function check(name, fn, expect) {
  if (only && !name.includes(only)) return;
  let r;
  try { r = await fn(); } catch (e) { r = { code: 'threw', out: e.stack }; }
  if (r === 'skip') { skipped++; console.log(`skip  ${name}: no local port here`); return; }
  ran++;
  const why = [];
  if (expect.code !== undefined && r.code !== expect.code) why.push(`exit ${r.code}, wanted ${expect.code}`);
  for (const m of [].concat(expect.match || [])) if (!m.test(r.out)) why.push(`output lacks ${m}`);
  for (const m of [].concat(expect.not || [])) if (m.test(r.out)) why.push(`output has ${m}`);
  if (why.length) { bad++; console.log(`RED   ${name}: ${why.join('; ')}\n${String(r.out).split('\n').map((l) => `      ${l}`).join('\n')}`); }
  else console.log(`green ${name}`);
}
const read = (d, f) => (existsSync(path.join(d, f)) ? readFileSync(path.join(d, f), 'utf8') : '');
const hash = (d, fs) => createHash('sha1').update(fs.map((f) => read(d, f)).join('\0')).digest('hex');

// The fixture: a small repo whose README and one doc name one existing and one missing path, one
// broken link, and one command naming a missing script; the rest of what they say is true.
const FIX = {
  'package.json': { name: 'shop', type: 'module', scripts: { test: 'node --test', build: 'node build.mjs', 'db:migrate': 'node scripts/migrate.mjs' } },
  'src/app.js': 'export const app = 1;\n',
  'scripts/migrate.mjs': '// migrate\n',
  'docs/guide.md': '# Guide\n\n## Running locally\n\nRun the app.\n\n## Deploy\n\nNot yet.\n',
  'docs/setup.md': [
    '# Setup', '',
    'The entry point is `src/app.js`; migrations live in `scripts/migrate.mjs`.',
    'See [the guide](guide.md#running-locally) and [the README](../README.md).', '',
    '```sh', 'npm install', 'npm run db:migrate', 'node scripts/migrate.mjs --dry', '```', '',
  ].join('\n'),
  'README.md': [
    '# Shop', '',
    'The app starts in `src/app.js`. Settings are read by `src/config.js`.',
    'Read [the guide](docs/gide.md) before you start, and [setup](docs/setup.md).', '',
    '## Run it', '',
    '```bash', '$ npm install', '$ npm test', '$ npm run deploy', '```', '',
    '```js', "// not a shell block: `src/nowhere.js` and npm run nothing are not claims here", "import x from './lib/x.js';", '```', '',
  ].join('\n'),
  'harness/docchecks.json': { docs: ['README.md', 'docs/**/*.md'] },
};
const FIXDOCS = ['README.md', 'docs/setup.md', 'docs/guide.md'];

// ── the four drifts in the fixture, and nothing else ─────────────────────────
await check('docchecks: an existing path is not a drift; a missing one is', () => script('docchecks.mjs', repo(FIX)), { code: 0, match: [/README\.md:3 {2}path: src\/config\.js doesn't exist/, /proposed fix: update the doc to the path that exists now/], not: [/src\/app\.js doesn't exist/, /scripts\/migrate\.mjs doesn't exist/] });
await check('docchecks: a broken link is a drift, with the link to the file that exists', () => script('docchecks.mjs', repo(FIX)), { code: 0, match: [/README\.md:4 {2}link: docs\/gide\.md doesn't exist/, /- \]\(docs\/gide\.md\)\n\s+\+ \]\(docs\/guide\.md\)/], not: /link: .*setup\.md|README\.md doesn't exist/ });
await check('docchecks: a command naming a missing script is a drift; real scripts are not', () => script('docchecks.mjs', repo(FIX)), { code: 0, match: [/README\.md:11 {2}command: package\.json has no "deploy" script \(it has: test, build, db:migrate\)/, /add a "deploy" script to package\.json, or take the command out of the doc/], not: [/no "test" script/, /no "db:migrate" script/, /install/] });
await check('docchecks: the fixture has exactly its three drifts, and code blocks in other languages are not read', () => script('docchecks.mjs', repo(FIX)), { code: 0, match: [/3 docs read; 3 drifts/, /these are proposals: nothing was changed/], not: [/nowhere\.js/, /no "nothing" script/, /lib\/x\.js/] });
await check('docchecks: it never edits a doc, with or without --file', async () => {
  const d = repo({ ...FIX, 'backlog.md': '# Backlog\n\n# Harden\n' });
  const before = hash(d, FIXDOCS);
  const a = await script('docchecks.mjs', d); const b = await script('docchecks.mjs', d, ['--file']);
  return { code: b.code, out: `${a.out}${b.out}same=${hash(d, FIXDOCS) === before}` };
}, { code: 0, match: /same=true/ });

// ── --file: backlog items, deduped ───────────────────────────────────────────
await check('docchecks: a hand run files nothing; --file files each drift once', async () => {
  const d = repo({ ...FIX, 'backlog.md': '# Backlog\n\n# Build\n\n# Harden\n' });
  const a = await script('docchecks.mjs', d); const afterDry = read(d, 'backlog.md');
  const b = await script('docchecks.mjs', d, ['--file']); const c = await script('docchecks.mjs', d, ['--file']);
  const bl = read(d, 'backlog.md');
  return { code: c.code, out: `${a.out}${b.out}${c.out}dry-untouched=${afterDry === '# Backlog\n\n# Build\n\n# Harden\n'} items=${(bl.match(/^## \[ \] D-[0-9a-f]{8}\. Doc drift/gm) || []).length}\n${bl}` };
}, { code: 0, match: [/run with --file to put the new ones in the backlog/, /filed 3 under # Harden in backlog\.md/, /3 drifts, 3 already in the backlog/, /nothing new to file/, /dry-untouched=true items=3/, /proposed fix\*\*: link to docs\/guide\.md: `\]\(docs\/gide\.md\)` → `\]\(docs\/guide\.md\)`/, /\*\*source\*\*: docs, \*\*ref\*\*: D-/] });
await check('docchecks: a drift keeps its key when lines above it move', async () => {
  const d = repo({ ...FIX, 'backlog.md': '# Harden\n' });
  await script('docchecks.mjs', d, ['--file']);
  writeFileSync(path.join(d, 'README.md'), `New intro line.\n\nAnother.\n${read(d, 'README.md')}`);
  return script('docchecks.mjs', d, ['--file']);
}, { code: 0, match: [/README\.md:6 {2}path: src\/config\.js/, /nothing new to file/] });
await check('docchecks: --file with no backlog is red with a sentence', () => script('docchecks.mjs', repo(FIX), ['--file']), { code: 1, match: /no backlog file to write to/ });
await check('docchecks: at most maxPerRun are filed per run', async () => {
  const d = repo({ ...FIX, 'backlog.md': '# Harden\n', 'harness/docchecks.json': { docs: ['README.md', 'docs/**/*.md'], maxPerRun: 2 } });
  return script('docchecks.mjs', d, ['--file']);
}, { code: 0, match: /filed 2 under # Harden in backlog\.md; 1 over the cap of 2, next run/ });

// ── fixes it proposes ────────────────────────────────────────────────────────
await check('docchecks: a moved file gets its new path proposed; a typo script gets the near one', () => script('docchecks.mjs', repo({
  ...FIX, 'README.md': 'Config is in `lib/config.js`.\n\n```sh\nnpm run biuld\nnode tools/seed.mjs\n```\n', 'src/config/config.js': '', 'scripts/seed.mjs': '',
})), { code: 0, match: [/the file is at src\/config\/config\.js now/, /- `lib\/config\.js`\n\s+\+ `src\/config\/config\.js`/, /change the command to use "build"/, /\+ npm run build/, /tools\/seed\.mjs doesn't exist/, /point the command at scripts\/seed\.mjs/] });
await check('docchecks: a link to a missing heading is a drift with the near heading', () => script('docchecks.mjs', repo({ ...FIX, 'README.md': 'See [deploy](docs/guide.md#deploying) and [run](docs/guide.md#running-locally).\n' })), { code: 0, match: [/link: docs\/guide\.md has no heading "#deploying"/, /link to #deploy/, /1 drift\b/] });
await check('docchecks: a make target that does not exist is a drift', () => script('docchecks.mjs', repo({ ...FIX, Makefile: 'build:\n\tnode build.mjs\ntest:\n\tnode --test\n', 'README.md': '```\nmake build\nmake tset\n```\n' })), { code: 0, match: [/the Makefile has no "tset" target/, /change it to "make test"/, /1 drift\b/] });

// ── what it leaves alone ─────────────────────────────────────────────────────
await check('docchecks: a path named as removed, or under a history heading, is not a drift', () => script('docchecks.mjs', repo({
  ...FIX, 'README.md': 'The old `src/legacy.js` was removed in May.\n\n## Changelog\n\n- moved `src/old/api.js` out\n\nURLs like `https://example.com/a.js`, globs like `src/**/*.js` and packages like `@types/node` are not paths.\n',
})), { code: 0, match: /1 doc read; 0 drifts|3 docs read; 0 drifts/ });
await check('docchecks: an ignored claim is not a drift', () => script('docchecks.mjs', repo({ ...FIX, 'harness/docchecks.json': { docs: ['README.md', 'docs/**/*.md'], ignore: [{ claim: 'src/config.js', why: 'written before the config module lands' }, { claim: 'docs/gide.md', why: 'x' }, { claim: 'npm run deploy', why: 'x' }] } })), { code: 0, match: /3 docs read; 0 drifts/ });

await check('docchecks: a path git ignores (made at run time) is not a drift; one it keeps is', () => {
  const d = repo({ ...FIX, '.gitignore': 'dist/\n*.db\n', 'README.md': 'Builds go to `dist/`, the data to `data/app.db`; settings in `src/settings.js`.\n' });
  execFileSync('git', ['init', '-q'], { cwd: d, env: Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_'))), stdio: 'ignore' });
  return script('docchecks.mjs', d);
}, { code: 0, match: [/path: src\/settings\.js doesn't exist/, /3 docs read; 1 drift\b/], not: [/dist\/ doesn't exist/, /app\.db doesn't exist/] });
await check('docchecks: a path written from a subfolder, a script in a nested package and a volume mount are not drifts', () => script('docchecks.mjs', repo({
  ...FIX, 'web/package.json': { scripts: { 'test:run': 'vitest run' } }, 'web/hooks/useCart.ts': '',
  'README.md': 'The cart lives in `hooks/useCart.ts`. Mount `./data:/app/data` on the host.\n\n```sh\ncd web && npm run test:run\n```\n',
})), { code: 0, match: /3 docs read; 0 drifts/ });

// ── counts: only where the doc marks them ────────────────────────────────────
await check('docchecks: an unmarked count is never flagged; a marked wrong one is, with the right number', () => script('docchecks.mjs', repo({
  ...FIX, 'checks/a.mjs': '', 'checks/b.mjs': '', 'checks/c.mjs': '',
  'README.md': 'We run 12 checks on every commit.\n\nThe harness has 5 checks <!-- count: checks/*.mjs --> in all.\n\nAnd 3 checks <!-- count: checks/*.mjs --> is right.\n',
})), { code: 0, match: [/README\.md:3 {2}count: 3 files match checks\/\*\.mjs, not 5/, /change 5 to 3/, /- 5 checks \n\s+\+ 3 checks /, /3 docs read; 1 drift\b/], not: /README\.md:1 / });

// ── no settings is red ───────────────────────────────────────────────────────
await check('docchecks: no settings is red, not a silent pass', () => script('docchecks.mjs', repo({ 'README.md': '# x\n' })), { code: 1, match: /no settings: add harness\/docchecks\.json/ });
await check('docchecks: docs that match no file are red', () => script('docchecks.mjs', repo({ 'harness/docchecks.json': { docs: ['docs/**/*.md'] } })), { code: 1, match: /match no file/ });
await check('docchecks: --json gives each drift with its key, place and fix', async () => {
  const r = await script('docchecks.mjs', repo(FIX), ['--json']);
  const j = JSON.parse(r.out);
  return { code: r.code, out: `kinds=${j.drifts.map((x) => x.kind).sort().join(',')} keys=${j.drifts.every((x) => /^D-[0-9a-f]{8}$/.test(x.key) && x.where && x.fix)}` };
}, { code: 0, match: /kinds=command,link,path keys=true/ });

for (const d of made) rmSync(d, { recursive: true, force: true });
const sk = skipped ? `, ${skipped} skipped (no local port: run outside the sandbox)` : '';
console.log(bad ? `docchecks: ${bad} of ${ran} red${sk}` : `docchecks: all ${ran} green${sk}`);
process.exit(bad ? 1 : 0);
