#!/usr/bin/env node
/**
 * v5.7.2 — 가게 전화번호 이름, 홈페이지 만들기 하나로 주소까지 완성.
 *
 * 사용자가 실제 폰으로 보고 지적했다: 전화번호 칸이 가게 번호인지,
 * "링크 만들고 보내기"는 왜 한 번에인지, 홈페이지 만들기가 있는데
 * 주소 만들기가 또 있는 건 뭘 만드는 건지. 그래서:
 * - 전화번호 칸은 "가게 전화번호"로 분명히 한다.
 * - 사장님 화면의 "링크"는 "홈페이지 주소"로 통일한다.
 * - 주소 만들기를 따로 두지 않는다. 홈페이지 만들기 하나로
 *   저장·게시·주소 발급까지 끝나고, 주소 없이 남은 옛 홈페이지는
 *   결과 화면에서 자동으로 완성된다. 공유창은 자동으로 열지 않는다.
 */
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const repo = path.join(__dirname, '..');

let passed = 0;
function test(name, run) {
  run();
  passed += 1;
  console.log(`  ok - ${name}`);
}

function read(rel) {
  return fs.readFileSync(path.join(repo, rel), 'utf8');
}

const builder = read('src/ui/screens/SalesSiteBuilderScreen.tsx');
const settings = read('src/ui/screens/SettingsScreen.tsx');
const site = read('src/ui/screens/SalesSiteScreen.tsx');
const home = read('src/ui/screens/HomeScreen.tsx');

test('홈페이지 만들기 전화번호 칸 이름이 가게 전화번호다', () => {
  assert.ok(builder.includes('>가게 전화번호</Text>'));
  assert.ok(builder.includes('accessibilityLabel="가게 전화번호"'));
  assert.ok(!builder.includes('>전화번호</Text>'));
});

test('내 가게 전화번호 칸 이름도 가게 전화번호로 같다', () => {
  assert.ok(settings.includes('>가게 전화번호</Text>'));
  assert.ok(!settings.includes('>전화번호</Text>'));
});

test('링크라는 말은 확정된 보내기 문구에만 남았다', () => {
  for (const screen of [builder, settings, site]) {
    assert.ok(!screen.includes('링크 만들고'));
    assert.ok(!screen.includes('링크 복사하기'));
    assert.ok(!screen.includes('사진이랑 링크'));
    assert.ok(!screen.includes('아직 링크가'));
    assert.ok(!screen.includes('고객님 카톡으로'));
  }
  assert.ok(site.includes('아직 홈페이지 주소가 없어요'));
  assert.ok(site.includes('홈페이지 링크 문자로 보내기'));
  assert.ok(site.includes('홈페이지 링크 카카오톡으로 보내기'));
  assert.ok(home.includes('홈페이지 링크 카카오톡으로 보내기'));
});

test('주소 만들기 단계가 따로 없다', () => {
  assert.ok(!site.includes('홈페이지 주소 만들기'));
  assert.ok(!site.includes('makeLinkOnly'));
  assert.ok(!site.includes('makeLinkAndShare'));
  assert.ok(!builder.includes('홈페이지 주소 다시 만들기'));
});

test('주소 없이 남은 옛 홈페이지는 결과 화면에서 자동으로 완성된다', () => {
  assert.ok(site.includes('autoCompleteTried'));
  assert.ok(site.includes('void completeHomepage()'));
  assert.ok(site.includes('홈페이지 완성하고 있어요'));
});

test('완성이 안 됐을 때만 홈페이지 완성하기 버튼이 남는다', () => {
  assert.ok(site.includes('publishFailed'));
  assert.ok(site.includes('accessibilityLabel="홈페이지 완성하기"'));
  assert.ok(builder.includes('accessibilityLabel="홈페이지 완성하기"'));
});

test('홈페이지 완성은 공유창을 자동으로 열지 않는다', () => {
  const start = site.indexOf('const completeHomepage');
  const end = site.indexOf('const sendSms');
  const body = site.slice(start, end);
  assert.ok(!body.includes('copyHomepageLinkForKakao'), '완성 안에서 복사하면 안 된다');
  assert.ok(!site.includes('공유창을 열겠습니다'));
});

test('완성 뒤에는 주소와 카톡·문자 보내기 버튼만 남는다', () => {
  assert.ok(site.includes('홈페이지 완성했습니다'));
  assert.ok(site.includes('accessibilityLabel="홈페이지 링크 카카오톡으로 보내기"'));
  assert.ok(site.includes('accessibilityLabel="홈페이지 링크 문자로 보내기"'));
  assert.ok(site.includes('사진도 같이 가요'));
  assert.ok(read('src/ui/screens/ReservationsScreen.tsx').includes('사진까지 문자 보내기'));
  assert.ok(home.includes('누르면 홈페이지가 완성되고 보낼 수 있어요'));
});

test('버전이 5.7.5 / versionCode 24이다', () => {
  const app = JSON.parse(read('app.json'));
  assert.strictEqual(app.expo.version, '5.7.5');
  assert.strictEqual(app.expo.android.versionCode, 24);
  assert.strictEqual(JSON.parse(read('package.json')).version, '5.7.5');
  assert.strictEqual(JSON.parse(read('package-lock.json')).version, '5.7.5');
});

console.log(`v5.7.2 homepage-complete tests: ${passed} passed`);
