#!/usr/bin/env node
// Push gate (B1): fails if any commit in the range carries a private name in its message or its
// added lines. Called by harness/hooks/pre-push with git rev-list arguments. Fails closed.
import { patterns, scanRange, ROOT } from './names.mjs';

const pats = patterns();
if (!pats || !pats.length) { console.log('RED   push: no word list at private/harness-names.txt; refusing to push'); process.exit(1); }
const range = process.argv.slice(2).join(' ');
if (!range) { console.log('RED   push: no commit range given'); process.exit(1); }
const hits = scanRange(range.includes(' ') ? range.split(' ')[0] : range, ROOT, pats);
for (const h of hits) console.log(`RED   push: private name in ${h}`);
console.log(hits.length ? `push: ${hits.length} red, not pushed` : 'push: no private names in the commits');
process.exit(hits.length ? 1 : 0);
