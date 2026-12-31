// What the installer's chat knows about Botracer (IN-9e). Two parts:
//   - briefing.md: written for the chat from the sources below, carried in every turn's system prompt
//   - the part catalogue, generated from the module manifests in chat.mjs
// Keeping it true is the Reviewer's job (harness/playbooks/reviewer.md; Kimmo, 2026-12-28): it asks which sources
// (or the sections of them the briefing uses) a change touches, and checks the briefing still holds:
//   node plugin/app/briefing.mjs --changed <base>
// The same sources (docs only) are what the chat may read for deeper questions, read-only.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '..', '..');

// [file, start marker, end marker]: no markers = the whole file.
const modules = () => { try { return readdirSync(path.join(ROOT, 'plugin/modules')).filter((d) => existsSync(path.join(ROOT, 'plugin/modules', d, 'module.json'))).sort().map((d) => [`plugin/modules/${d}/module.json`]); } catch { return []; } };
export const SOURCES = () => [
  ['docs/WIZARD.md'], ['docs/MODULES.md'], ['docs/INSTALL-PICKER.md'], ['plugin/v0/INSTALL.md'],
  ...modules(),
  ['plugin/app/lib.mjs', 'export function pretick', 'export function buildChoices'],   // what each answer ticks
  ['plugin/app/index.html', 'const Q = [', 'function qRow'],                          // the questions as the owner sees them
  ['docs/product/pitch/index.html'],                                                           // what's great: where work waits, bottlenecks
  ['loop/GOALS.md', '# Goals', '## G1.'],                                              // the bundle, free tools
];
// What the chat may open itself, read-only: Botracer's docs and manifests (not the app's code).
export const READABLE = () => ['docs/WIZARD.md', 'docs/MODULES.md', 'docs/INSTALL-PICKER.md', 'docs/LEVEL-TABLE.md', 'plugin/v0/INSTALL.md', ...modules().map(([f]) => f)]
  .map((f) => path.join(ROOT, f)).filter((f) => existsSync(f));

const key = ([f, a]) => (a ? `${f}#${a}` : f);
// The part of a source the briefing uses; null when the file or a marker isn't there.
function section(text, from, to) {
  if (text === null || !from) return text;
  const a = text.indexOf(from); const b = text.indexOf(to, a + 1);
  return a < 0 || b < 0 ? null : text.slice(a, b);
}
const here = (root, f) => { try { return readFileSync(path.join(root, f), 'utf8'); } catch { return null; } };
const git = (root, ...a) => { const r = spawnSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); return r.status === 0 ? r.stdout : null; };

// Sources that are there but whose markers aren't: the briefing's list needs an update.
export const lost = (root = ROOT, sources = SOURCES()) => sources.filter(([f, a, b]) => here(root, f) !== null && section(here(root, f), a, b) === null).map(key);

// The sources that differ between where this branch left `base` and the files as they are now, added and
// removed module manifests included. An unknown base throws: "nothing changed" must never be a failed read.
export function changed(base, root = ROOT, sources = SOURCES()) {
  const from = (git(root, 'merge-base', base, 'HEAD') || '').trim();
  if (!from) throw new Error(`no common commit with ${base}`);
  const had = (git(root, 'ls-tree', '-r', '--name-only', from, '--', 'plugin/modules') || '').split('\n').filter((f) => /^plugin\/modules\/[^/]+\/module\.json$/.test(f));
  const all = [...sources, ...had.filter((f) => !sources.some(([s]) => s === f)).map((f) => [f])];
  return all.filter(([f, a, b]) => section(git(root, 'show', `${from}:${f}`), a, b) !== section(here(root, f), a, b)).map(key);
}

export const briefing = () => readFileSync(path.join(HERE, 'briefing.md'), 'utf8').replace(/^# .*\n\n(?:.*\n)*?\n/, '').trim();

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = process.argv[2];
  if (arg === '--changed') {
    if (!process.argv[3]) { console.log('usage: node plugin/app/briefing.mjs --changed <base>'); process.exit(2); }
    try {
      const c = changed(process.argv[3]);
      console.log(c.length ? `briefing sources changed: ${c.join(', ')}. Check that plugin/app/briefing.md is still true.` : 'briefing sources changed: none');
    } catch (e) { console.log(`briefing: ${e.message}`); process.exit(1); }
  } else { console.log(briefing()); }
}
