#!/usr/bin/env bash
# PHASE 1 offline test suite.
# Requires: node (22+), python3 (sqlite3 module). No Android SDK, no device.
set -euo pipefail

cd "$(dirname "$0")/.."
SCRATCH=".scratch"
mkdir -p "$SCRATCH"

echo "== 1/8 TypeScript strict type check =="
npx tsc --noEmit
echo "   ok"

echo "== 2/8 Compile pure modules for offline tests =="
npx tsc src/memory/schema.ts src/engine/placeholderReply.ts src/security/approvals.ts \
  --ignoreConfig --outDir "$SCRATCH" --module commonjs --target es2020 \
  --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0

node -e "
const { MIGRATION_V1, SCHEMA_VERSION } = require('$PWD/$SCRATCH/memory/schema.js');
require('fs').writeFileSync('$SCRATCH/ddl.json', JSON.stringify({ v: SCHEMA_VERSION, s: MIGRATION_V1 }));
console.log('   ddl statements:', MIGRATION_V1.length, '| schema version:', SCHEMA_VERSION);
"

echo "== 3/8 SQLite schema + repository query validation =="
python3 scripts/validate_sql.py

echo "== 4/8 Pure logic tests (routing reply, approval policy) =="
node scripts/logic_test.js

echo "== 5/8 Compile the 1-page sales site renderer =="
npx tsc src/store/types.ts src/docs/templates.ts src/docs/salesTemplate.ts \
  --ignoreConfig --outDir "$SCRATCH" --module commonjs --target es2020 \
  --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0
echo "   ok"

echo "== 6/8 1-page sales site tests (escaping, links, honest copy, white shell) =="
node scripts/sales_test.js

echo "== 7/8 v5 영업 본부장 (결정적 계산·서치 게이트) =="
npx tsc src/brain/calc.ts src/brain/intent.ts \
  --ignoreConfig --outDir "$SCRATCH" --module commonjs --target es2020 \
  --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0
node scripts/v5_test.js

echo "== 8/8 v5.1 홈페이지 링크·예약 모델 =="
npx tsc src/homepage/model.ts src/docs/salesTemplate.ts src/store/types.ts src/docs/templates.ts \
  --ignoreConfig --outDir "$SCRATCH" --module commonjs --target es2020 \
  --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0
node scripts/v51_test.js

echo "== 9/9 v5.2 자동 히어로 디자인 카드 =="
npx tsc src/homepage/hero.ts src/homepage/model.ts src/docs/salesTemplate.ts src/store/types.ts src/docs/templates.ts \
  --ignoreConfig --outDir "$SCRATCH" --module commonjs --target es2020 \
  --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0
node scripts/v52_test.js
echo "== 10/10 v5.4 구글 계정에 묶기 =="
npx tsc src/account/model.ts src/store/types.ts \
  --ignoreConfig --outDir "$SCRATCH" --module commonjs --target es2020 \
  --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0
node scripts/v54_test.js

echo "== 11/11 v5.5 홈페이지 디자인·쉬운 말 =="
npx tsc src/homepage/hero.ts src/homepage/model.ts src/docs/salesTemplate.ts src/store/types.ts src/docs/templates.ts \
  --ignoreConfig --outDir "$SCRATCH" --module commonjs --target es2020 \
  --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0
node scripts/v55_test.js
echo "== 12/12 v5.6 아비 본부장·카톡 분리·고급 홈페이지 =="
npx tsc src/homepage/hero.ts src/homepage/model.ts src/account/model.ts src/docs/salesTemplate.ts src/store/types.ts src/docs/templates.ts \
  --ignoreConfig --outDir "$SCRATCH" --module commonjs --target es2020 \
  --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0
node scripts/v56_test.js
echo "== 13/13 v5.6.1 손님 홈페이지에 본부장 없음 =="
node scripts/v561_test.js
echo "== 14/15 v5.7 사진+링크 문자 보내기 =="
node scripts/v57_test.js
echo "== 15/16 v5.7.1 홈 화면 다듬기 =="
node scripts/v571_test.js
echo "== 16/17 v5.7.2 가게 전화번호·홈페이지 완성 =="
node scripts/v572_test.js
echo "== 17/18 v5.7.3 문자 바로 보내기·카톡 복사 =="
node scripts/v573_test.js
echo "== 18/19 v5.7.4 사장님 화면·손님 미리보기 분리 =="
node scripts/v574_test.js
echo "== 19/20 v5.7.5 보내기 버튼 문구·카톡 복사·캐릭터 크기 =="
node scripts/v575_test.js
echo "== 20/20 v5.7.6 보내기 흐름 한곳으로 =="
node scripts/v576_test.js

echo
echo "ALL TESTS PASSED"
