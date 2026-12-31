// Drives index.html's script the way a person does: put the quote in the textarea, press
// "Price it", read what the page shows. The pricing logic is private to a closure in the page,
// so this is the only way in (ASSESSMENT.md: reachable only through the UI). index.html is never
// edited. A minimal stand-in for the few page elements the script touches; no dependencies.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT } from './cases.mjs';

export const PAGE = 'index.html';

export function scriptBlocks(html) {
  return [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
}

function element(tag) {
  return {
    tag, value: '', children: [], listeners: {},
    _text: '',
    get textContent() { return this.children.length ? this.children.map((c) => c.textContent).join('\t') : this._text; },
    set textContent(v) { this._text = String(v); this.children = []; },
    addEventListener(type, fn) { this.listeners[type] = fn; },
    appendChild(c) { this.children.push(c); return c; },
  };
}

// Returns { total, discount, vat, lines, totalText } as the page displays them.
export function priceViaPage(input, root = ROOT) {
  const html = readFileSync(join(root, PAGE), 'utf8');
  const els = {};
  const document = {
    getElementById: (id) => (els[id] ??= element('#' + id)),
    createElement: (tag) => element(tag),
  };
  for (const src of scriptBlocks(html)) vm.runInNewContext(src, { document, console }, { filename: PAGE, timeout: 2000 });
  if (!els.price?.listeners.click) throw new Error('the page has no "Price it" click handler on #price');
  document.getElementById('input').value = JSON.stringify(input);
  els.price.listeners.click();
  const rows = (document.getElementById('lines').children).map((tr) => tr.children.map((td) => td.textContent));
  const find = (label) => rows.find((r) => r[0].startsWith(label))?.[1] ?? null;
  const totalText = document.getElementById('total').textContent;
  const m = totalText.match(/TOTAL\s+(\S+)/);
  return { total: m ? m[1] : null, discount: find('Discount'), vat: find('VAT'), lines: rows, totalText };
}
