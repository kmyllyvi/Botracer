#!/usr/bin/env bash
# The regression the layer must catch: VAT silently changes from 24% to 25%.
# Both checked totals in docs/pricing.md go wrong.
set -euo pipefail
perl -pi -e 's/var VAT = 0\.24;/var VAT = 0.25;/' index.html
grep -q 'var VAT = 0.25;' index.html
