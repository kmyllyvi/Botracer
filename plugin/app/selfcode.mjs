// H48 (Kimmo, 2026-12-12: "Check again reran the checks but the app still ran its old code; only Cmd-Q
// picked up the change"). Notes what the app's own code looks like when the server starts and says,
// when asked, whether it has changed since: only the page (index.html is read on every request, so a
// page reload brings it in) or a server file (the working part has to restart).
// Reads the folder the app runs from; tests, packages and dot folders are not the app's code.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const SKIP = new Set(['test', 'node_modules', 'dist', 'out']);
const CODE = /\.(mjs|cjs|js|html|json)$/;
const PAGE = new Set(['index.html']);

function snapshot(dir) {
  const out = new Map();
  const walk = (d, rel) => {
    let names = [];
    try { names = readdirSync(d); } catch { return; }
    for (const n of names) {
      if (n.startsWith('.') || SKIP.has(n)) continue;
      const p = path.join(d, n), r = rel ? `${rel}/${n}` : n;
      let st; try { st = statSync(p); } catch { continue; }
      if (st.isDirectory()) walk(p, r);
      else if (CODE.test(n) && n !== 'package-lock.json') {
        try { out.set(r, createHash('sha1').update(readFileSync(p)).digest('hex')); } catch { /* gone mid-read: next ask sees it */ }
      }
    }
  };
  walk(dir, '');
  return out;
}

export function watcher(dir) {
  const first = snapshot(dir);
  return {
    // The page was just served: what it shows now is current (a page reload has brought it in).
    served(file = 'index.html') { const now = snapshot(dir); if (now.has(file)) first.set(file, now.get(file)); else first.delete(file); },
    state() {
      const now = snapshot(dir);
      const files = [...new Set([...first.keys(), ...now.keys()])].filter((f) => first.get(f) !== now.get(f)).sort();
      if (!files.length) return { changed: false, needs: null, files: [] };
      return { changed: true, needs: files.every((f) => PAGE.has(f)) ? 'page' : 'restart', files };
    },
  };
}
