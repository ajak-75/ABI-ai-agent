#!/usr/bin/env bash
# PHASE 1 offline test suite.
# Requires: node (22+), python3 (sqlite3 module). No Android SDK, no device.
set -euo pipefail

cd "$(dirname "$0")/.."
SCRATCH=".scratch"
mkdir -p "$SCRATCH"

echo "== 1/12 TypeScript strict type check =="
npx tsc --noEmit
echo "   ok"

echo "== 2/12 Compile pure modules for offline tests =="
npx tsc src/memory/schema.ts src/engine/placeholderReply.ts src/security/approvals.ts \
  --ignoreConfig --outDir "$SCRATCH" --module commonjs --target es2020 \
  --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0

node -e "
const { MIGRATION_V1, SCHEMA_VERSION } = require('$PWD/$SCRATCH/memory/schema.js');
require('fs').writeFileSync('$SCRATCH/ddl.json', JSON.stringify({ v: SCHEMA_VERSION, s: MIGRATION_V1 }));
console.log('   ddl statements:', MIGRATION_V1.length, '| schema version:', SCHEMA_VERSION);
"

echo "== 3/12 SQLite schema + repository query validation =="
python3 scripts/validate_sql.py

echo "== 4/12 Pure logic tests (routing reply, approval policy) =="
node scripts/logic_test.js

echo "== 5/12 Compile the 1-page sales site renderer =="
npx tsc src/store/types.ts src/docs/templates.ts src/docs/salesTemplate.ts src/ui/screens/salesFlowShared.ts \
  --ignoreConfig --outDir "$SCRATCH" --module commonjs --target es2020 \
  --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0
echo "   ok"

echo "== 6/12 1-page sales site v6.1 tests (4 architectures, photoMode, JSON-LD, escaping) =="
node scripts/sales_test.js

echo "== 7/12 Compile the v4.2 send kit (greeting, promo card, hosting client) =="
npx tsc src/store/types.ts src/docs/templates.ts src/docs/salesTemplate.ts \
  src/docs/korean.ts src/docs/greetingCopy.ts src/docs/promoCard.ts src/docs/hosting.ts \
  --ignoreConfig --outDir "$SCRATCH" --module commonjs --target es2020 \
  --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0
echo "   ok"

echo "== 8/12 v4.2 send kit tests (greeting, card canvas, real link helpers) =="
node scripts/sendkit_test.js

echo "== 9/12 v5.9.5 SNS copy + customer reply tests (+ v7.1 SNS 초안 3종) =="
npx tsc src/docs/snsCopy.ts src/docs/replyCopy.ts src/docs/korean.ts src/docs/snsDrafts.ts \
  --ignoreConfig --rootDir src --outDir "$SCRATCH" --module commonjs --target es2020 \
  --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0
node scripts/social_test.js

echo "== 10/12 v5.9.5 natural Korean tests (particles, endings, translation-ese) =="
node scripts/korean_test.js

echo "== 11/12 v5.9.7 legacy hosting cleanup + same-name shop lookup =="
npx tsc src/store/types.ts src/docs/legacySites.ts src/docs/shopIndex.ts \
  --ignoreConfig --rootDir src --outDir "$SCRATCH" --module commonjs --target es2020 \
  --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0
node scripts/legacy_test.js

echo "== 12/12 v5.9.8 one-touch situation copy (8) + 14-day trial =="
npx tsc src/docs/quickCopy.ts src/docs/snsCopy.ts src/docs/korean.ts src/docs/trial.ts src/store/types.ts \
  --ignoreConfig --rootDir src --outDir "$SCRATCH" --module commonjs --target es2020 \
  --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0
node scripts/quick_test.js

echo
echo "ALL TESTS PASSED"
