// H38: the chat is easy to read. Chat answers, the question line and the input are 14px Inter
// (normal spacing, not the Inter Tight display cut), line height 1.55, a reading width of about
// 70 characters; code in answers is 13px IBM Plex Mono; meta lines stay small; nothing outside
// the chat changes face or size; design/concept/ names the chat's reading face (Q43).
// Static guard on plugin/app/index.html. The done-when also needs a real run in the app
// (a long answer with a list and code, screenshots at 340px and at the widest).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const concept = readFileSync(new URL('../../../design/concept/README.md', import.meta.url), 'utf8');
const rawCss = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n')
  .replace(/\/\*[\s\S]*?\*\//g, '');

// Top-level rules only (skip @media/@keyframes bodies): [{ sel: ['.a', '.b c'], decl: {prop: value} }]
function rules(src) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    const open = src.indexOf('{', i);
    if (open < 0) break;
    const head = src.slice(i, open).trim();
    let depth = 1, j = open + 1;
    while (j < src.length && depth) { if (src[j] === '{') depth++; else if (src[j] === '}') depth--; j++; }
    const body = src.slice(open + 1, j - 1);
    if (!head.startsWith('@')) {
      const decl = {};
      for (const d of body.split(';')) {
        const k = d.indexOf(':');
        if (k > 0) decl[d.slice(0, k).trim()] = d.slice(k + 1).trim();
      }
      out.push({ sel: head.split(',').map(s => s.trim().replace(/\s+/g, ' ')), decl });
    }
    i = j;
  }
  return out;
}
const R = rules(rawCss);
const root = Object.assign({}, ...R.filter(r => r.sel.includes(':root')).map(r => r.decl));
const resolve = (v) => {
  let s = String(v ?? '');
  for (let n = 0; n < 5 && /var\(/.test(s); n++) s = s.replace(/var\((--[\w-]+)(?:,([^)]*))?\)/g, (_, k, fb) => root[k] ?? fb ?? '');
  return s;
};
// The declarations a selector gets from its own top-level rules, later ones winning, with the
// `font` shorthand split into size / line-height / family.
function styleOf(selector) {
  const out = {};
  for (const r of R) {
    if (!r.sel.includes(selector)) continue;
    for (const [k, v0] of Object.entries(r.decl)) {
      const v = resolve(v0);
      if (k === 'font') {
        const m = v.match(/(\d+(?:\.\d+)?)px(?:\s*\/\s*([\d.]+(?:px)?))?\s+(.+)$/);
        if (m) { out['font-size'] = m[1] + 'px'; if (m[2]) out['line-height'] = m[2]; out['font-family'] = m[3].trim(); }
      } else out[k] = v;
    }
  }
  return out;
}
const firstFamily = (f) => String(f || '').split(',')[0].trim().replace(/^["']|["']$/g, '');

test('the page loads Inter (normal spacing) beside Inter Tight and IBM Plex Mono', () => {
  const links = [...html.matchAll(/<link[^>]+href="([^"]*fonts\.googleapis\.com[^"]*)"/g)].map(m => m[1]).join(' ');
  assert.match(links, /family=Inter(?=[:&"]|$)/, 'no font link asks for the family "Inter" (only Inter Tight today)');
  assert.match(links, /family=Inter\+Tight/, 'Inter Tight must stay loaded for the rest of the app');
  assert.match(links, /family=IBM\+Plex\+Mono/, 'IBM Plex Mono must stay loaded');
});

test('chat answers are 14px Inter, line height 1.55', () => {
  const s = styleOf('.turn');
  assert.equal(s['font-size'], '14px', `.turn font-size is ${s['font-size']}; want 14px`);
  assert.equal(firstFamily(s['font-family']), 'Inter', `.turn face is "${firstFamily(s['font-family']) || 'inherited Inter Tight'}"; want Inter`);
  assert.equal(String(s['line-height']), '1.55', `.turn line-height is ${s['line-height'] || 'inherited 1.4'}; want 1.55`);
});

test('the question line keeps the chat size and face (no smaller override)', () => {
  const s = styleOf('.turn .q');
  if (s['font-size']) assert.equal(s['font-size'], '14px', `.turn .q sets ${s['font-size']}`);
  if (s['font-family']) assert.equal(firstFamily(s['font-family']), 'Inter', `.turn .q sets face ${s['font-family']}`);
});

test('the input box is 14px Inter, line height 1.55', () => {
  const s = styleOf('.chat-in textarea');
  assert.equal(s['font-size'], '14px', `textarea font-size is ${s['font-size']}; want 14px`);
  assert.equal(firstFamily(s['font-family']), 'Inter', `textarea face is "${firstFamily(s['font-family'])}"; want Inter`);
  assert.equal(String(s['line-height']), '1.55', `textarea line-height is ${s['line-height'] || 'unset'}; want 1.55`);
});

test('code in answers is 13px IBM Plex Mono', () => {
  const c = styleOf('.turn .ans code');
  assert.equal(c['font-size'], '13px', `.turn .ans code is ${c['font-size']}; want 13px`);
  assert.equal(firstFamily(c['font-family']), 'IBM Plex Mono');
  const p = styleOf('.turn .ans pre');
  if (p['font-size']) {
    assert.equal(p['font-size'], '13px', `.turn .ans pre is ${p['font-size']}; want 13px`);
    assert.equal(firstFamily(p['font-family']), 'IBM Plex Mono');
  }
});

test('meta lines (tool calls, steps) stay small, not the 14px reading size', () => {
  for (const sel of ['.turn .tf', '.turn .steps']) {
    const s = styleOf(sel);
    assert.ok(s['font-size'], `${sel} keeps its own small size`);
    assert.ok(parseFloat(s['font-size']) <= 12, `${sel} is ${s['font-size']}; meta lines stay at 12px or under`);
  }
});

test('a wide chat caps the answer at a reading width of about 70 characters', () => {
  const caps = ['.turn .ans', '.turn', '.turn .q'].map(sel => styleOf(sel)['max-width']).filter(Boolean);
  const ch = caps.map(v => v.match(/^([\d.]+)ch$/)).filter(Boolean).map(m => Number(m[1]));
  assert.ok(ch.length, `no max-width in ch on the answer text (found: ${caps.join(', ') || 'none'})`);
  assert.ok(ch.every(n => n >= 60 && n <= 75), `reading width ${ch.join(', ')}ch; want about 70ch (60-75)`);
});

test('at 340px a long answer wraps instead of scrolling sideways, and the input row fits', () => {
  const wrap = ['.turn', '.turn .ans'].map(styleOf).some(s => /anywhere|break-word/.test(s['overflow-wrap'] || s['word-wrap'] || '') || /break-word/.test(s['word-break'] || ''));
  assert.ok(wrap, 'neither .turn nor .turn .ans sets overflow-wrap; a long path or URL pushes the chat sideways');
  const ta = styleOf('.chat-in textarea');
  assert.equal(ta['min-width'], '0', 'the textarea must keep min-width:0 so the Send button stays on its line');
  const box = styleOf('.chat-box');
  assert.ok(!/wrap/.test(box['flex-wrap'] || ''), 'the input row must not wrap the Send button under the box');
  const send = styleOf('.send');
  assert.equal(send.flex, 'none', 'the Send button keeps its size');
});

test('nothing outside the chat changes face or size', () => {
  assert.equal(firstFamily(root['--sans']), 'Inter Tight', `--sans is ${root['--sans']}; the app keeps Inter Tight`);
  const body = styleOf('body');
  assert.equal(firstFamily(body['font-family']), 'Inter Tight', 'body keeps Inter Tight');
  assert.equal(String(body['line-height']), '1.4', 'body keeps line height 1.4');
  assert.equal(styleOf('.btn')['font-size'], '14px', '.btn unchanged');
  assert.equal(firstFamily(styleOf('.btn')['font-family']), 'Inter Tight', '.btn keeps Inter Tight');
  assert.equal(styleOf('.meta')['font-size'], '12px', '.meta unchanged');
  assert.equal(styleOf('.title')['font-size'], '16px', '.title unchanged');
  // Plain Inter is used only by chat rules.
  const plain = R.filter(r => Object.entries(r.decl).some(([k, v]) => (k === 'font' || k === 'font-family' || k.startsWith('--')) && /(^|[\s,"'])Inter(?![\w ]*Tight)["']?(\s*,|\s*$)/.test(v)));
  const stray = plain.flatMap(r => r.sel).filter(s => !/(^|\s)\.(turn|chat|chat-in|chat-log|chat-box)\b/.test(s) && !s.startsWith(':root'));
  assert.deepEqual(stray, [], 'plain Inter reaches rules outside the chat');
});

test('design/concept/ names the chat reading face for the dashboard and reports (Q43)', () => {
  assert.match(concept, /\bInter\b(?! Tight)/, 'concept README never names plain Inter');
  assert.match(concept, /chat/i, 'concept README does not mention the chat');
  const para = concept.split(/\n\s*\n/).find(p => /chat/i.test(p) && /\bInter\b(?! Tight)/.test(p));
  assert.ok(para, 'no paragraph ties the chat to its reading face');
  assert.match(para, /14\s*px|\b14\b/, 'the note gives the 14px size');
  assert.match(para, /1\.55/, 'the note gives the 1.55 line height');
});
