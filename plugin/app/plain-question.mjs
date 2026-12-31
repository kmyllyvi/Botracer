// H63 (Kimmo, 2026-12-14): the install's questions in plain English, no code. "no 'code' just say in plain
// english: 'Allow Claude to xyz'". codeIn(text) lists the code bits in a question or an answer: a command
// line, a --flag, a file path or file name, `backticks`, a camelCase setting. [] when it reads plainly.
// No SDK import, so it can be tested on its own; ask_owner in install.mjs uses it.
// Kept narrow on purpose (H63 review): words an owner knows, like "git hook", "and/or", "CI/CD",
// "Next.js" or "macOS", read plainly. A wrongly refused question costs the install a turn.

const SUBCOMMANDS = 'run|test|install|exec|ci|init|clone|checkout|rebase|merge|commit|push|pull|add|start|build|login|pr|x|i';
const PATTERNS = [
  /`[^`]+`/g,                                                       // `npm test`
  /(?<=^|[\s(:'"])--?[a-zA-Z][\w-]*/g,                              // --flag, -p (not self-hostable)
  new RegExp(`\\b(?:claude|codex|npm|npx|node|git|yarn|pnpm|bun|gh|cursor)\\s+(?:${SUBCOMMANDS})\\b`, 'g'), // npm test, not "git hook"
  /(?<![\w/])(?:~|\.{1,2})?\/[\w.-]+(?:\/[\w.-]*)*/g,               // /etc/hosts, ./src, ~/x (a leading slash)
  /(?<![\w/])[\w.-]*\w\/[\w.-]+\/[\w./-]*/g,                        // harness/hooks/pre-push, .cursor/rules/ (two slashes; not and/or, CI/CD)
  /(?<=^|[\s(:'"])\.[a-zA-Z][\w.-]*\w/g,                            // .env.local
  /\b[\w-]+\.(?:json|mjs|cjs|js|ts|tsx|md|ya?ml|toml|sh|env|txt|html|css|lock|py)\b/g, // choices.json
  /\b[a-z]+[A-Z][a-z]+[a-zA-Z]*\b/g,                                // acceptEdits (not macOS, iOS)
];

// Names an owner reads as words, not code.
const PLAIN_NAMES = /^(?:[A-Z][a-z0-9]*\.js|iPhone|iPad|iMac|iCloud|iTunes|eBay|macOS|iOS|iPadOS|watchOS|tvOS|visionOS)$/;

export function codeIn(text) {
  const s = String(text ?? '');
  const found = [];
  for (const re of PATTERNS) for (const m of s.matchAll(re)) if (!PLAIN_NAMES.test(m[0]) && !found.includes(m[0])) found.push(m[0]);
  return found;
}
