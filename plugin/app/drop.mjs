// H102 (E11): files dragged from Finder into the chat. The drop's logic only: no DOM, no node modules, so the
// page loads it as it is (served at /drop.mjs) and chat.mjs uses the same code to build what Claude gets.
// An image goes to Claude as an image, a text file as its text, anything else (a folder too) by its full path.
// A file too big to send says so and goes by its path. Files are only read, never copied or written.

const IMAGE_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
const TEXT_EXT = new Set(['md', 'markdown', 'txt', 'text', 'log', 'csv', 'tsv', 'json', 'jsonl', 'yaml', 'yml', 'toml', 'ini', 'cfg', 'conf', 'env', 'xml', 'html', 'htm', 'css', 'scss', 'js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'py', 'rb', 'go', 'rs', 'java', 'kt', 'swift', 'c', 'h', 'cpp', 'hpp', 'cs', 'php', 'sh', 'bash', 'zsh', 'sql', 'svg', 'vue', 'svelte', 'lua', 'r', 'pl', 'gradle', 'properties', 'tex', 'rst', 'adoc']);

// The API takes an image up to 5 MB once base64 (4/3 the size): 3.75 MB of file. Text: about 50k tokens.
export const MAX_IMAGE_BYTES = 3.75 * 1024 * 1024;
export const MAX_TEXT_BYTES = 200 * 1024;

const extOf = (name) => { const m = String(name || '').toLowerCase().match(/\.([a-z0-9]+)$/); return m ? m[1] : ''; };
const nameOf = (p) => String(p || '').split(/[\\/]/).filter(Boolean).pop() || String(p || '');

// What a file is, by its kind alone (no size limit).
const baseKind = (f) => (f.dir ? 'path' : IMAGE_TYPES[extOf(f.name)] ? 'image' : TEXT_EXT.has(extOf(f.name)) ? 'text' : 'path');
const tooBig = (f, k) => (k === 'image' ? Number(f.size) > MAX_IMAGE_BYTES : k === 'text' ? Number(f.size) > MAX_TEXT_BYTES : false);

export function kindOf(f) {
  const k = baseKind(f || {});
  return tooBig(f, k) ? 'path' : k;
}

// One dropped file as a chip: { name, path, kind, note? }.
export function itemOf(f) {
  const name = String(f.name || nameOf(f.path)), k = baseKind({ ...f, name });
  if (tooBig(f, k)) return { name, path: String(f.path), kind: 'path', note: `${name} is too big to send as ${k === 'image' ? 'an image' : 'text'}, so Claude gets its path instead.` };
  return { name, path: String(f.path), kind: k };
}

// The chat's drop state: the zone while dragging, the chips after. Dropping sends nothing.
export function createDrop({ onChange } = {}) {
  const d = {
    active: false,
    items: [],
    over() { if (!d.active) { d.active = true; onChange?.(); } },
    leave() { if (d.active) { d.active = false; onChange?.(); } },
    drop(files) {
      d.active = false;
      for (const f of files || []) {
        if (!f || !f.path) continue;
        if (d.items.some((i) => i.path === String(f.path))) continue;   // the same file twice is one chip
        d.items.push(itemOf(f));
      }
      onChange?.();
    },
    remove(p) { d.items = d.items.filter((i) => i.path !== p); onChange?.(); },
    clear() { d.items = []; onChange?.(); },
  };
  return d;
}

const toBase64 = (bytes) => {
  if (typeof bytes?.toString === 'function' && bytes.constructor?.name === 'Buffer') return bytes.toString('base64');
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
};
const toText = (bytes) => (typeof bytes === 'string' ? bytes : new TextDecoder('utf-8').decode(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)));

// The question and the dropped files as Messages API content blocks. read(path) gives a file's bytes; only
// images and text files that fit are read. A file that can't be read goes by its path.
export function blocksOf(question, items, read) {
  const blocks = [{ type: 'text', text: String(question || '') }];
  const byPath = [];
  for (const it of items || []) {
    if (it.kind === 'image') {
      try {
        blocks.push({ type: 'text', text: `Dropped image: ${it.path}` });
        blocks.push({ type: 'image', source: { type: 'base64', media_type: IMAGE_TYPES[extOf(it.name || it.path)], data: toBase64(read(it.path)) } });
        continue;
      } catch { blocks.pop(); }
    } else if (it.kind === 'text') {
      try { blocks.push({ type: 'text', text: `Dropped file: ${it.path}\n\n${toText(read(it.path))}` }); continue; } catch { /* goes by its path */ }
    }
    byPath.push(it.path);
  }
  if (byPath.length) blocks.push({ type: 'text', text: `Dropped by path (read them yourself if you need to; they are outside the conversation):\n${byPath.map((p) => '- ' + p).join('\n')}` });
  return blocks;
}
