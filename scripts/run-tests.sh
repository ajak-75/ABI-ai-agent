#!/usr/bin/env bash
# PHASE 1 offline test suite.
# Requires: node (22+), python3 (sqlite3 module). No Android SDK, no device.
set -euo pipefail

cd "$(dirname "$0")/.."
SCRATCH=".scratch"
mkdir -p "$SCRATCH"

echo "== 1/7 TypeScript strict type check =="
npx tsc --noEmit
echo "   ok"

echo "== 2/7 Compile pure modules for offline tests =="
npx tsc src/memory/schema.ts src/engine/placeholderReply.ts src/security/approvals.ts \
  --ignoreConfig --outDir "$SCRATCH" --module commonjs --target es2020 \
  --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0

node -e "
const { MIGRATION_V1, SCHEMA_VERSION } = require('$PWD/$SCRATCH/memory/schema.js');
require('fs').writeFileSync('$SCRATCH/ddl.json', JSON.stringify({ v: SCHEMA_VERSION, s: MIGRATION_V1 }));
console.log('   ddl statements:', MIGRATION_V1.length, '| schema version:', SCHEMA_VERSION);
"

echo "== 3/7 SQLite schema + repository query validation =="
python3 scripts/validate_sql.py

echo "== 4/7 Pure logic tests (routing reply, approval policy) =="
node scripts/logic_test.js

echo "== 5/7 Compile the 1-page sales site renderer =="
npx tsc src/store/types.ts src/docs/templates.ts src/docs/salesTemplate.ts \
  --ignoreConfig --outDir "$SCRATCH" --module commonjs --target es2020 \
  --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0
echo "   ok"

echo "== 6/7 1-page sales site tests (escaping, links, honest copy, white shell) =="
node scripts/sales_test.js

echo "== 7/7 v5 영업 본부장 (결정적 계산·서치 게이트) =="
npx tsc src/brain/calc.ts src/brain/intent.ts \
  --ignoreConfig --outDir "$SCRATCH" --module commonjs --target es2020 \
  --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0
node scripts/v5_test.js

echo
echo "ALL TESTS PASSED"
