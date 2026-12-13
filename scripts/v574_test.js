#!/usr/bin/env node
/**
 * v5.7.4 — 사장님 화면과 손님 미리보기 분리.
 *
 * 사용자 지적(2026-12-13): "고객이 보는 앱이 아니잖아!"
 * 결과 화면 위쪽 사장님 카드 아래에 손님 홈페이지 미리보기가
 * 같은 화면에 섞여 보여 헷갈렸다.
 * - 결과 화면은 사장님 화면으로만: 주소 + 보내기 버튼.
 * - 손님 미리보기는 "손님이 보는 모습 보기"를 눌렀을 때만
 *   전체 화면으로 따로 뜨고, "손님이 보는 모습이에요" 표시와
 *   닫기 버튼이 분명히 있다.
 * - 완성 중 상태에서도 미리보기가 섞여 보이지 않는다.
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

test('결과 화면에 손님 미리보기가 인라인으로 섞여 있지 않다', () => {
  // HtmlFrame은 미리보기 모달 안에서 한 번만 쓴다.
  assert.strictEqual(site.split('<HtmlFrame').length - 1, 1);
  const modalAt = site.indexOf('<Modal');
  const frameAt = site.indexOf('<HtmlFrame');
  assert.ok(modalAt > -1 && frameAt > modalAt, 'HtmlFrame은 모달 안에 있어야 한다');
});

test('"손님이 보는 모습 보기" 버튼이 따로 있다', () => {
  assert.ok(site.includes('손님이 보는 모습 보기'));
  assert.ok(site.includes('setPreviewOpen(true)'));
});

test('미리보기에는 "손님이 보는 모습이에요" 표시와 닫기가 있다', () => {
  assert.ok(site.includes('손님이 보는 모습이에요'));
  assert.ok(site.includes('미리보기 닫기'));
  assert.ok(site.includes('onRequestClose'));
});

test('사장님 행동 버튼은 결과 화면에 그대로 있다', () => {
  assert.ok(site.includes('홈페이지 링크 카카오톡 보내기'));
  assert.ok(site.includes('홈페이지 링크 문자 보내기'));
  assert.ok(site.includes('홈페이지 주소 복사하기'));
});

test('완성 중 상태 문구는 사장님 카드 안에만 있다', () => {
  assert.ok(site.includes('홈페이지 완성하고 있어요'));
  // 완성 중에도 미리보기는 버튼을 눌러야만 열린다.
  assert.ok(site.includes('visible={previewOpen}'));
});

test('버전이 5.7.4 / versionCode 23이다', () => {
  const app = JSON.parse(read('app.json'));
  assert.strictEqual(app.expo.version, '5.7.4');
  assert.strictEqual(app.expo.android.versionCode, 23);
  assert.strictEqual(JSON.parse(read('package.json')).version, '5.7.4');
  assert.strictEqual(JSON.parse(read('package-lock.json')).version, '5.7.4');
});

console.log(`v5.7.4 preview-separation tests: ${passed} passed`);
