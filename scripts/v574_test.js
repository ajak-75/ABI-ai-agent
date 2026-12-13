#!/usr/bin/env node
/**
 * v5.7.4 → v5.7.5 — 사장님 앱에 손님 창을 띄우지 않는다.
 *
 * 사용자 지적(2026-12-13): "고객이 보는 앱이 아니잖아!",
 * "사장님만을 위한 앱인데", "무슨 손님창이 떠".
 * - 결과 화면은 사장님 화면으로만: 주소 + 보내기·복사 버튼.
 * - 손님 홈페이지 미리보기 버튼·모달 자체를 띄우지 않는다.
 *   손님은 링크로만 본다.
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

const site = read('src/ui/screens/SalesSiteScreen.tsx');

test('결과 화면에 손님 미리보기 창이 없다', () => {
  assert.ok(!site.includes('<HtmlFrame'), 'HtmlFrame 없음');
  assert.ok(!site.includes('<Modal'), '미리보기 모달 없음');
  assert.ok(!site.includes('손님이 보는 모습'), '손님 모습 버튼·표시 없음');
  assert.ok(!site.includes('previewOpen'), '미리보기 상태 없음');
});

test('사장님 행동 버튼은 결과 화면에 그대로 있다', () => {
  assert.ok(site.includes('홈페이지 링크 카카오톡으로 보내기'));
  assert.ok(site.includes('홈페이지 링크 문자로 보내기'));
  assert.ok(site.includes('홈페이지 주소 복사하기'));
});

test('완성 중 상태 문구는 사장님 카드 안에만 있다', () => {
  assert.ok(site.includes('홈페이지 완성하고 있어요'));
});

test('버전이 5.7.5 / versionCode 24이다', () => {
  const app = JSON.parse(read('app.json'));
  assert.strictEqual(app.expo.version, '5.7.5');
  assert.strictEqual(app.expo.android.versionCode, 24);
  assert.strictEqual(JSON.parse(read('package.json')).version, '5.7.5');
  assert.strictEqual(JSON.parse(read('package-lock.json')).version, '5.7.5');
});

console.log(`v5.7.4 owner-only screen tests: ${passed} passed`);
