#!/usr/bin/env node
/**
 * v5.7.5 — 보내기 버튼 확정 문구·카톡 복사 버튼·홈 캐릭터 크기.
 *
 * 사용자 확정(2026-12-13):
 * - "홈페이지 링크 문자로 보내기", "홈페이지 링크 카카오톡으로 보내기"
 * - "복사버튼 만들라니까" — 카톡 보내기는 복사 버튼으로 분명히 보이게.
 * - 홈 캐릭터는 너무 작아져서 132의 3분의 2인 88로.
 */
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const repo = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(repo, rel), 'utf8');

let passed = 0;
function test(name, run) {
  run();
  passed += 1;
  console.log(`ok - ${name}`);
}

const home = read('src/ui/screens/HomeScreen.tsx');
const site = read('src/ui/screens/SalesSiteScreen.tsx');
const builder = read('src/ui/screens/SalesSiteBuilderScreen.tsx');
const reservations = read('src/ui/screens/ReservationsScreen.tsx');

test('보내기 버튼 문구가 확정 문구다', () => {
  for (const screen of [home, site, builder]) {
    assert.ok(screen.includes('홈페이지 링크 카카오톡으로 보내기'));
  }
  for (const screen of [site, reservations]) {
    assert.ok(screen.includes('홈페이지 링크 문자로 보내기'));
  }
  for (const screen of [home, site, builder, reservations]) {
    assert.ok(!screen.includes('홈페이지 링크 문자 보내기'), '옛 문자 문구 없음');
    assert.ok(!screen.includes('홈페이지 링크 카카오톡 보내기'), '옛 카톡 문구 없음');
  }
});

test('카톡 버튼이 복사 동작임이 분명히 보인다 (홈·결과·완성 화면)', () => {
  for (const screen of [home, site, builder]) {
    assert.ok(screen.includes('누르면 복사돼요. 카톡에 붙여넣어주세요'));
    assert.ok(screen.includes('copy-outline'), '복사 아이콘');
  }
  // 결과 화면에는 큰 복사 버튼이 따로 있다.
  assert.ok(site.includes('홈페이지 주소 복사하기'));
  assert.ok(builder.includes('홈페이지 주소 복사하기'));
});

test('홈 캐릭터 크기가 88이다 (132의 3분의 2)', () => {
  assert.ok(home.includes('<DirectorCharacter size={88}'));
});

test('버전이 5.7.5 / versionCode 24이다', () => {
  const app = JSON.parse(read('app.json'));
  assert.strictEqual(app.expo.version, '5.7.5');
  assert.strictEqual(app.expo.android.versionCode, 24);
  assert.strictEqual(JSON.parse(read('package.json')).version, '5.7.5');
  assert.strictEqual(JSON.parse(read('package-lock.json')).version, '5.7.5');
});

console.log(`v5.7.5 send-button wording tests: ${passed} passed`);
