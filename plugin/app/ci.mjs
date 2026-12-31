// Whether a pull request into a base gets checks from GitHub Actions (H43, the review of 2026-12-28). GitHub lists a
// new pull request's checks a moment late, so an empty list means "none yet" or "none ever"; the repo's own workflow
// files tell which. Build waits for the first and merges on the second. Only the `on:` part is read, with the filters
// that decide it: types, branches, branches-ignore, paths, paths-ignore. What can't be read counts as CI: Build then
// waits a limited time and leaves the card to a person, never merges unchecked.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const bare = (s) => s.trim().replace(/^(["'])(.*)\1$/, '$2');
// One value as written. Without quotes, *name and &name are a YAML alias and anchor: what they stand for isn't read here.
const valueOf = (s) => { if (/^[*&]/.test(s.trim())) throw new Error(`a YAML alias or anchor: ${s.trim()}`); return bare(s); };
const listOf = (s) => s.replace(/^\[|\]$/g, '').split(',').map(valueOf).filter(Boolean);
const PR_EVENT = /^pull_request(_target)?$/;

// GitHub's filter patterns: * stops at a slash, ** doesn't, ? and + repeat the character before them.
function matches(pattern, value) {
  const rx = pattern.replace(/\*\*\/|\*\*|\*|[.^$(){}|\\]/g, (m) => ({ '**/': '(?:.*/)?', '**': '.*', '*': '[^/]*' }[m] || `\\${m}`));
  return new RegExp(`^${rx}$`).test(value);
}
// The last pattern that matches decides; a leading ! takes the value out again.
const picked = (patterns, value) => patterns.reduce((on, p) => (p.startsWith('!') ? on && !matches(p.slice(1), value) : on || matches(p, value)), false);

// The pull request triggers of one workflow: a list of { <filter>: [values] }, or null (or a throw) when they can't be read.
function triggers(text) {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/(^|\s)#.*$/, '').trimEnd()).filter(Boolean);
  const at = lines.findIndex((l) => /^(["']?)on\1\s*:/.test(l));
  if (at < 0) return [];
  const inline = lines[at].replace(/^[^:]*:\s*/, '');
  if (inline) {
    if (/^\[.*\]$/.test(inline) || /^["']?\w+["']?$/.test(inline)) return listOf(inline).filter((e) => PR_EVENT.test(e)).map(() => ({}));
    // Only a whole {…} on this line can rule a pull request out; anything else goes on below, or points elsewhere.
    return /^\{.*\}$/.test(inline) && !/\bpull_request(_target)?\b|<<|[\s{,:][*&]\w/.test(inline) ? [] : null;
  }
  const indent = (l) => l.search(/\S/);
  const block = [];
  for (const l of lines.slice(at + 1)) { if (indent(l) === 0 && !l.startsWith('-')) break; block.push(l); }
  const level = block.length ? indent(block[0]) : 0;
  const out = [];
  let event = null, key = null, open = false;
  for (const l of block) {
    const t = l.trim();
    if (indent(l) === level) {
      const m = t.match(/^(?:-\s+)?(["']?)([\w-]+)\1\s*(?::\s*(.*))?$/);
      event = null; key = null; open = false;
      if (!m) return null;
      if (!PR_EVENT.test(m[2])) continue;
      if (m[3] && !/^(null|~)$/.test(m[3])) return null;
      out.push(event = {});
    } else if (event) {
      const m = !open && t.match(/^(["']?)([\w-]+)\1\s*:\s*(.*)$/);
      if (m) { key = m[2]; event[key] = m[3] ? listOf(m[3]) : []; open = m[3].startsWith('[') && !m[3].endsWith(']'); }
      else if (!key) return null;
      else if (open) { event[key].push(...listOf(t)); open = !t.endsWith(']'); }
      else if (t.startsWith('- ')) event[key].push(valueOf(t.slice(2)));
      else return null;
    }
  }
  return out;
}

// files: the paths the pull request changes, or null when they are not known (a paths filter then counts as met).
export function runsOnPullRequest(text, base, files = null) {
  try {
    const all = triggers(text);
    return !all || all.some((f) => (!f.types || f.types.some((t) => ['opened', 'synchronize', 'reopened'].includes(t)))
      && (!f.branches || picked(f.branches, base))
      && (!f['branches-ignore'] || !picked(f['branches-ignore'], base))
      && (!files || !f.paths || files.some((x) => picked(f.paths, x)))
      && (!files || !f['paths-ignore'] || files.some((x) => !picked(f['paths-ignore'], x))));
  } catch { return true; }   // an alias, or a pattern this can't turn into a rule
}

export function expectsChecks(tree, base, files = null) {
  const dir = path.join(tree, '.github', 'workflows');
  if (!existsSync(dir)) return false;
  return readdirSync(dir).filter((f) => /\.ya?ml$/.test(f)).some((f) => runsOnPullRequest(readFileSync(path.join(dir, f), 'utf8'), base, files));
}
