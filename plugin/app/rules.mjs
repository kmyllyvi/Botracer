// What the chat may never do, whatever the owner's mode (Sprint 9, S9-8). Pure functions, no I/O, so each spelling
// can be tested. Two layers: this one reads the command as a shell would (quotes, separators, git's own options and
// the short forms), and the SDK's `disallowedTools` prefixes plus the sandbox's network allowlist stand behind it.
// A command built from a variable ($X) can't be read; where it names git it is refused.

// Splits a command into segments (at ; & | newline ( ) and `) and each segment into words with quotes and
// backslashes removed, so `git "pu""sh"` is the words git, push.
export function words(cmd) {
  const segs = []; let cur = [], w = '', inW = false, q = null;
  const endW = () => { if (inW) { cur.push(w); w = ''; inW = false; } };
  const endS = () => { endW(); if (cur.length) segs.push(cur); cur = []; };
  const s = String(cmd);
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === q) q = null; else if (c === '\\' && q === '"' && i + 1 < s.length) { w += s[++i]; } else w += c; continue; }
    if (c === "'" || c === '"') { q = c; inW = true; continue; }
    if (c === '\\' && i + 1 < s.length) { w += s[++i]; inW = true; continue; }
    if (/\s/.test(c) && c !== '\n') { endW(); continue; }
    if (';&|\n()`'.includes(c)) { endS(); continue; }
    if (c === '$' && s[i + 1] === '(') { endS(); i++; continue; }
    w += c; inW = true;
  }
  endS();
  return segs;
}

const WRAP = new Set(['command', 'builtin', 'exec', 'nohup', 'time', 'nice', 'stdbuf', 'xargs', 'then', 'do', 'else', '{', '!']);
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh']);
const GIT_ARG_OPTS = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--super-prefix', '--exec-path', '--config-env']);
const base = (t) => String(t).split('/').pop();

// A reason when the command crosses a hard stop, else null.
export function hardStop(cmd, depth = 0) {
  if (depth > 3) return 'a command nested too deep to read';
  for (const seg of words(cmd)) {
    let i = 0;
    for (;;) {   // leading VAR=value words and wrappers (command, env, exec, nohup …)
      const t = seg[i]; if (t === undefined) break;
      if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(t) || WRAP.has(t)) { i++; continue; }
      if (t === 'env') { i++; while (seg[i] && (seg[i].startsWith('-') || /^[A-Za-z_][A-Za-z0-9_]*=/.test(seg[i]))) i++; continue; }
      break;
    }
    const first = seg[i]; if (first === undefined) continue;
    const name = base(first);
    if (name === 'sudo' || name === 'doas' || name === 'su') return 'sudo';
    if (SHELLS.has(name)) { const c = seg.indexOf('-c', i); if (c > 0 && seg[c + 1] !== undefined) { const r = hardStop(seg.slice(c + 1).join(' '), depth + 1); if (r) return r; } continue; }
    if (name === 'eval') { const r = hardStop(seg.slice(i + 1).join(' '), depth + 1); if (r) return r; continue; }
    if (name !== 'git') {
      if (/[$`]/.test(first) && seg.some((t) => t === 'push' || t.startsWith('--no-v'))) return 'a command built from a variable that names push or --no-verify';
      continue;
    }
    // git: skip its own options, then read the subcommand
    let j = i + 1;
    while (j < seg.length && seg[j].startsWith('-')) {
      const o = seg[j];
      const arg = GIT_ARG_OPTS.has(o) ? seg[j + 1] : (o.startsWith('-c') && o.length > 2 ? o.slice(2) : o.startsWith('--config-env=') ? o.slice(13) : null);
      if ((o === '-c' || o === '--config-env' || (o.startsWith('-c') && o.length > 2) || o.startsWith('--config-env=')) && /^(alias\.|core\.hookspath|core\.fsmonitor|core\.sshcommand|core\.gitproxy)/i.test(arg || '')) return 'a git setting that makes an alias or skips the hooks';
      j += GIT_ARG_OPTS.has(o) ? 2 : 1;
    }
    const sub = seg[j]; if (sub === undefined) continue;
    const rest = seg.slice(j + 1);
    if (/[$`]/.test(sub)) return 'a git command built from a variable';
    if (sub === 'push') return 'git push';
    if (sub === 'config' && rest.some((t) => /hookspath|^alias\./i.test(t))) return 'a git setting that makes an alias or skips the hooks';
    if (['commit', 'merge', 'am', 'rebase', 'cherry-pick', 'revert', 'pull'].includes(sub)) {
      if (rest.some((t) => t.startsWith('--no-v') && '--no-verify'.startsWith(t))) return '--no-verify';
      if (sub === 'commit' && rest.some((t) => /^-[a-zA-Z]*n[a-zA-Z]*$/.test(t) && !t.startsWith('--'))) return '-n (that is --no-verify)';
    }
  }
  return null;
}

// Files the owner should see before they change: git's own folder, hooks, the agent's settings and the repo's checks.
// Accept edits still asks for these (the rest of the repo passes).
export function guardedPath(rel) {
  const p = String(rel).split('\\').join('/').replace(/^\.\//, '');
  return /^(\.git(\/|$)|\.claude\/|\.husky\/|\.githooks\/|harness\/bin\/|harness\/ready\.json$|AGENTS\.md$|CLAUDE\.md$)/.test(p);
}

// H95 (intake #30): a secret that has been in a model's context has to be rotated, so no agent reads one. A file
// shaped like a secret, by its name: .env and its variants, *.pem and *.key, SSH private keys. The same shapes as the
// Read denies the installed .claude/settings.json carries (harness/bin/ready.mjs SECRET_DENIES).
export function secretFile(p) {
  const name = String(p || '').split(/[\\/]/).pop();
  return /^\.env(\..*)?$/i.test(name) || /\.(pem|key)$/i.test(name) || /^id_(rsa|dsa|ecdsa|ed25519)(_sk)?$/i.test(name);
}

// An environment variable named like a secret: the agent gets none of them except the sign-ins it is meant to use
// (the Anthropic key, Claude Code's own token, gh's token). Everything else a secret-named variable holds stays
// with the process that has it.
export const SECRET_ENV = /SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE_KEY|API_KEY|ACCESS_KEY|CREDENTIAL/i;
export const SECRET_ENV_MEANT = new Set(['ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN', 'GH_TOKEN', 'GITHUB_TOKEN']);
export function withoutSecrets(env) {
  return Object.fromEntries(Object.entries(env).filter(([k]) => !SECRET_ENV.test(k) || SECRET_ENV_MEANT.has(k)));
}
