#!/bin/sh
set -eu
npm test
npm run refund
npm run evidence
cmp runs/recorded/crew.html evidence/crew/summary.html

# Give each verification a fresh ledger so neither local runs nor a previous
# coverage pass can short-circuit any of the measured stages.
mkdir -p runs
out=$(mktemp -d runs/coverage-XXXXXXXX)
npm run audit -- --out "$out" examples/settlements examples/bookings examples/shipping
npm run replay -- "$out"
node test/verify-run.mjs "$out"
node --import tsx test/verify-order.mjs "$out"
npm run followup -- "$out"
npm run verify-followup -- "$out"
npm run summary -- "$out"
node --test "$out"/*/alibi.test.mjs
