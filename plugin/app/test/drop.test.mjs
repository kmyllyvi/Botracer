// H102 (E11): drag files into the chat. Drop one or more files (or a folder) from Finder on the chat:
// each shows as a chip in the box, removable, and nothing goes until Send. An image reaches Claude as an
// image, a text file as its text, anything else (a folder too) as its full path. A file too big to send
// says so in plain words and goes as its path. Dropped files are only read; nothing is copied into the repo.
//   node --test plugin/app/test/drop.test.mjs
//
// The contract these tests set for the build:
//   plugin/app/drop.mjs   the drop's logic, no DOM and no node:fs, so the page loads it and the tests drive it:
//     kindOf({ name, dir?, size? }) -> 'image' | 'text' | 'path'
//       image: png, jpg, jpeg, gif, webp; text: plain-text files (md, txt, js, mjs, json, csv, ...);
//       a folder, anything else, and an image or text file over its limit: 'path'.
//     MAX_IMAGE_BYTES, MAX_TEXT_BYTES   the limits (numbers).
//     createDrop({ onChange? }) -> { over(), leave(), drop(files), remove(path), clear(), active, items }
//       files: [{ name, path, size, type?, dir? }] (the page gets each path from Electron's
//       webUtils.getPathForFile through preload.cjs). active is true while dragging over the chat.
//       items: [{ name, path, kind, note? }]; note is a plain sentence when a file is too big.
//       The same path dropped twice is one chip. Dropping sends nothing.
//     blocksOf(question, items, read) -> content blocks for Claude (the Messages API shape):
//       the question as text; an image as { type: 'image', source: { type: 'base64', media_type, data } };
//       a text file as a text block holding its full path and its content; a folder or other file as a
//       text block holding its full path. read(path) returns the file's bytes; blocksOf never writes.
//   plugin/app/chat.mjs   ask({ path, question, files }) reads the dropped files (read only) and sends them with
//     the question; the turn shows them: turn(id).files = [{ name, kind }, ...]. Works with BOTRACER_CHAT_FAKE.
//   The page: a drop zone on the chat while dragging, a chip per file with a remove button, drop.mjs loaded
//   and served, and preload.cjs handing the page each dropped file's path.
// The real run (drag an image, a text file and a folder in the app, send, Claude answers about each) is the
// test plan's second half.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { registerHooks } from 'node:module';

// The scripted chat (BOTRACER_CHAT_FAKE) never calls the Agent SDK; where plugin/app has no `npm install` (CI, a
// fresh worktree) a stand-in answers the import, as in skill-args.test.mjs. The real SDK is used when it is there.
const STUBS = {
  '@anthropic-ai/claude-agent-sdk': 'data:text/javascript,' + encodeURIComponent('export const query=()=>{throw new Error("no Agent SDK in this test")};export const tool=()=>({});export const createSdkMcpServer=()=>({});'),
  zod: 'data:text/javascript,' + encodeURIComponent('const p=new Proxy(function(){},{get:()=>p,apply:()=>p});export const z=p;'),
};
registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { if (STUBS[spec]) return { url: STUBS[spec], shortCircuit: true }; throw e; } } });

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(HERE, '..');
const src = (f) => readFileSync(path.join(APP, f), 'utf8');
const D = existsSync(path.join(APP, 'drop.mjs')) ? await import('../drop.mjs') : null;
const need = () => assert.ok(D, 'plugin/app/drop.mjs does not exist yet (the drop\'s logic)');

// A 1x1 PNG, a real image.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const base = mkdtempSync(path.join(tmpdir(), 'botracer-drop-'));
const finder = path.join(base, 'Desktop');   // where the owner drags from: outside the repo
mkdirSync(path.join(finder, 'screens'), { recursive: true });
const F = {
  png: path.join(finder, 'shot.png'), jpg: path.join(finder, 'photo.JPG'), txt: path.join(finder, 'notes.md'),
  pdf: path.join(finder, 'contract.pdf'), dir: path.join(finder, 'screens'),
};
writeFileSync(F.png, PNG); writeFileSync(F.jpg, PNG);
writeFileSync(F.txt, '# Notes\nThe booking page needs a cancel button.\n');
writeFileSync(F.pdf, '%PDF-1.4 not really');
const fake = (p, extra = {}) => ({ name: path.basename(p), path: p, size: statSync(p).isDirectory() ? 0 : statSync(p).size, dir: statSync(p).isDirectory(), ...extra });
const readBytes = (p) => readFileSync(p);

test('2: each kind is told apart: images, text, and everything else by path', () => {
  need();
  for (const n of ['a.png', 'b.jpg', 'c.jpeg', 'd.gif', 'e.webp', 'F.PNG']) assert.equal(D.kindOf({ name: n, size: 10 }), 'image', n);
  for (const n of ['a.md', 'b.txt', 'c.js', 'd.mjs', 'e.json', 'f.csv']) assert.equal(D.kindOf({ name: n, size: 10 }), 'text', n);
  for (const n of ['a.pdf', 'b.zip', 'c.mov', 'd.heic', 'no-extension']) assert.equal(D.kindOf({ name: n, size: 10 }), 'path', n);
  assert.equal(D.kindOf({ name: 'screens', dir: true, size: 0 }), 'path', 'a folder goes by its path');
  assert.equal(D.kindOf({ name: 'screens.png', dir: true, size: 0 }), 'path', 'a folder named like an image is still a folder');
});

test('1: a drop zone shows while dragging; dropping makes one chip per file and sends nothing', () => {
  need();
  const seen = [];
  const d = D.createDrop({ onChange: () => seen.push(d.active) });
  assert.equal(d.active, false);
  d.over();
  assert.equal(d.active, true, 'dragging over the chat shows the drop zone');
  d.leave();
  assert.equal(d.active, false, 'leaving hides it');
  d.over();
  d.drop([fake(F.png), fake(F.txt), fake(F.pdf), fake(F.dir)]);
  assert.equal(d.active, false, 'the zone goes after the drop');
  assert.equal(d.items.length, 4, 'one chip per dropped file');
  assert.deepEqual(d.items.map((i) => i.kind), ['image', 'text', 'path', 'path']);
  assert.deepEqual(d.items.map((i) => i.name), ['shot.png', 'notes.md', 'contract.pdf', 'screens']);
  assert.ok(d.items.every((i) => path.isAbsolute(i.path)), 'each chip keeps the full path');
  assert.ok(seen.length >= 3, 'the page is told when the zone or the chips change');
  d.drop([fake(F.png)]);
  assert.equal(d.items.length, 4, 'the same file dropped again is still one chip');
});

test('1: a chip can be removed before sending; clear empties the box after Send', () => {
  need();
  const d = D.createDrop({});
  d.drop([fake(F.png), fake(F.txt), fake(F.dir)]);
  d.remove(F.txt);
  assert.deepEqual(d.items.map((i) => i.name), ['shot.png', 'screens']);
  d.clear();
  assert.deepEqual(d.items, []);
});

test('3: a file too big to send says so in plain words and goes as its path', () => {
  need();
  assert.ok(Number.isFinite(D.MAX_IMAGE_BYTES) && D.MAX_IMAGE_BYTES > 0, 'MAX_IMAGE_BYTES');
  assert.ok(Number.isFinite(D.MAX_TEXT_BYTES) && D.MAX_TEXT_BYTES > 0, 'MAX_TEXT_BYTES');
  const d = D.createDrop({});
  d.drop([
    { name: 'huge.png', path: path.join(finder, 'huge.png'), size: D.MAX_IMAGE_BYTES + 1 },
    { name: 'huge.log.txt', path: path.join(finder, 'huge.log.txt'), size: D.MAX_TEXT_BYTES + 1 },
    { name: 'small.png', path: F.png, size: PNG.length },
  ]);
  const [img, txt, ok] = d.items;
  for (const big of [img, txt]) {
    assert.equal(big.kind, 'path', `${big.name} goes as its path`);
    assert.ok(big.note, `${big.name} says it is too big`);
    assert.match(big.note, /too big|too large/i, `note: "${big.note}"`);
    assert.match(big.note, /path/i, 'says it goes as its path instead');
    assert.ok(big.note.length < 200, 'a short sentence');
    assert.doesNotMatch(big.note, /\d{6,}|bytes|undefined|null|error/i, 'plain words, no raw byte counts');
  }
  assert.equal(ok.kind, 'image');
  assert.ok(!ok.note, 'a file that fits has no note');
});

test('2: blocksOf: the image as an image, the text as its text, the rest by full path', () => {
  need();
  const d = D.createDrop({});
  d.drop([fake(F.png), fake(F.jpg), fake(F.txt), fake(F.pdf), fake(F.dir)]);
  const reads = [];
  const blocks = D.blocksOf('What are these?', d.items, (p) => { reads.push(p); return readBytes(p); });
  assert.ok(Array.isArray(blocks), 'a list of content blocks');
  const texts = blocks.filter((b) => b.type === 'text').map((b) => b.text).join('\n');
  assert.match(texts, /What are these\?/, 'the question is there');
  const imgs = blocks.filter((b) => b.type === 'image');
  assert.equal(imgs.length, 2, 'two images reach Claude as images');
  assert.equal(imgs[0].source.type, 'base64');
  assert.equal(imgs[0].source.media_type, 'image/png');
  assert.equal(imgs[0].source.data, PNG.toString('base64'));
  assert.equal(imgs[1].source.media_type, 'image/jpeg', '.JPG is image/jpeg');
  assert.match(texts, /The booking page needs a cancel button\./, 'the text file\'s content is sent');
  assert.ok(texts.includes(F.txt), 'the text file is named by its full path');
  assert.ok(texts.includes(F.pdf), 'another kind of file goes by its full path');
  assert.ok(texts.includes(F.dir), 'a folder goes by its full path');
  assert.doesNotMatch(texts, /%PDF/, 'a file sent by path is not read into the message');
  assert.ok(!reads.includes(F.pdf) && !reads.includes(F.dir), 'only images and text files are read');
});

test('3: an oversize file sent by path is not read at all', () => {
  need();
  const big = { name: 'huge.png', path: F.png, size: D.MAX_IMAGE_BYTES + 1 };
  const d = D.createDrop({}); d.drop([big]);
  const reads = [];
  const blocks = D.blocksOf('look', d.items, (p) => { reads.push(p); return readBytes(p); });
  assert.deepEqual(reads, [], 'not read');
  assert.equal(blocks.filter((b) => b.type === 'image').length, 0);
  assert.ok(blocks.some((b) => b.type === 'text' && b.text.includes(F.png)), 'named by its path');
});

test('drop.mjs runs in the page: no node modules, no network', () => {
  need();
  const s = src('drop.mjs');
  assert.doesNotMatch(s, /from\s+['"]node:|require\(|\bfetch\(|XMLHttpRequest/, 'drop.mjs must load in the page as it is');
});

// The server side: the files reach the turn, are read in place, and nothing lands in the repo.
const sh = (cwd, ...a) => spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8' });
const list = (dir) => { const out = []; const walk = (d) => { for (const f of readdirSync(d)) { if (f === '.git') continue; const p = path.join(d, f); statSync(p).isDirectory() ? walk(p) : out.push(path.relative(dir, p)); } }; walk(dir); return out.sort(); };

test('4: ask() with dropped files: the turn lists them, and nothing is copied into the repo', async () => {
  process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
  process.env.BOTRACER_CHAT_FAKE = '1';
  const C = await import('../chat.mjs');
  const repo = path.join(base, 'repo'); mkdirSync(repo);
  sh(repo, 'init', '-q'); sh(repo, 'config', 'user.email', 't@example.com'); sh(repo, 'config', 'user.name', 't');
  writeFileSync(path.join(repo, 'README.md'), '# r\n'); sh(repo, 'add', '.'); sh(repo, 'commit', '-qm', 'init');
  const before = list(repo), finderBefore = Object.fromEntries([F.png, F.txt, F.pdf].map((p) => [p, statSync(p).mtimeMs]));
  const files = [fake(F.png), fake(F.txt), fake(F.dir)];
  const r = C.ask({ path: repo, question: 'What are these?', files });
  assert.equal(r.ok, true, `ask refused: ${r.error}`);
  let t; for (let i = 0; i < 200; i++) { t = C.turn(r.id); if (t.status !== 'running') break; await new Promise((res) => setTimeout(res, 10)); }
  assert.equal(t.status, 'done');
  assert.ok(Array.isArray(t.files), 'the turn shows the dropped files');
  assert.deepEqual(t.files.map((f) => [f.name, f.kind]), [['shot.png', 'image'], ['notes.md', 'text'], ['screens', 'path']]);
  assert.deepEqual(list(repo), before, 'no file was copied into the repo');
  assert.equal(sh(repo, 'status', '--porcelain').stdout, '', 'the repo is unchanged');
  for (const [p, m] of Object.entries(finderBefore)) assert.equal(statSync(p).mtimeMs, m, `${path.basename(p)} was only read`);
});

test('ask() without files works as before', async () => {
  const C = await import('../chat.mjs');
  const repo = path.join(base, 'repo');
  const r = C.ask({ path: repo, question: 'hello' });
  assert.equal(r.ok, true);
  let t; for (let i = 0; i < 200; i++) { t = C.turn(r.id); if (t.status !== 'running') break; await new Promise((res) => setTimeout(res, 10)); }
  assert.equal(t.status, 'done');
  assert.ok(!t.files || t.files.length === 0);
});

test('1: the page has a drop zone on the chat and removable chips, wired to the Mac', () => {
  const html = src('index.html');
  assert.match(html, /addEventListener\(\s*['"]dragover['"]|ondragover|['"]dragover['"]/, 'the chat does not handle dragover');
  assert.match(html, /addEventListener\(\s*['"]drop['"]|ondrop|['"]drop['"]\s*[,)]/, 'the chat does not handle drop');
  assert.match(html, /drop\.mjs/, 'the page does not load drop.mjs (the logic tested here)');
  assert.match(html, /class="[^"]*\bchip\b[^"]*"[\s\S]{0,400}?aria-label="Remove/, 'no chip with a Remove button');
  assert.match(src('server.mjs'), /drop\.mjs/, 'the server does not serve drop.mjs');
  assert.match(src('preload.cjs'), /webUtils[\s\S]*getPathForFile|getPathForFile/, 'preload.cjs does not give the page a dropped file\'s path');
});
