# Playbook: secrets scan

Stops a password or key from being committed. It runs before every commit and in CI, and a hit
blocks the commit.

## What it looks for
- Well-known key shapes: cloud keys, private key blocks, tokens of common services (GitHub,
  GitLab, Slack, Stripe, Google, model providers, npm, SendGrid), a password inside a connection
  address (`postgres://user:pass@host`).
- A long, random-looking value assigned to a name like `secret`, `token`, `password` or
  `api_key`. Placeholders (`changeme`, `<your key>`, `${TOKEN}`) and reads from the environment
  (`process.env.X`) are not hits.
- Binary files, lock files, minified files and files over 1 MB are skipped and counted.

## Running it
- `node harness/bin/secrets.mjs` scans the staged files, as git will commit them. The commit hook
  runs it.
- `node harness/bin/secrets.mjs --all` scans every tracked file. CI runs it on every push, and it's
  a good first look at a repo.
- The output names the file, the line, the kind of key and a fingerprint. It never prints the
  secret, so the output is safe to paste.

## When it blocks
1. Take the secret out of the file. Read it from the environment by name instead
   (`process.env.PAYMENT_KEY`), and keep the value in the host's secret store or a local `.env`
   that git ignores.
2. If the secret was ever pushed, shared or committed anywhere, **revoke it and make a new one**.
   Removing it from the file does not remove it from history or from anyone who copied it.
3. Never commit with `--no-verify` to get past it.

## A false hit
A fake key in a test, an example in the docs: add it to `harness/secrets-allow.json`, with who
allowed it and why. An entry without both doesn't count.

```json
{
  "allow": [
    { "file": "tests/fixtures/**", "fingerprint": "1a2b3c4d5e6f", "who": "the owner", "why": "a fake key the parser test reads" }
  ]
}
```

`file` is a path or a glob. With `fingerprint` (printed by the scan) only that value is allowed;
with `rule` only that kind; with neither, every hit in those files. Keep entries narrow: a broad
one is how people learn to skip the scan. A key shape this repo has that the scan doesn't know
goes under `rules`: `{ "name": "Acme API key", "pattern": "acme_[0-9a-f]{32}" }`.
