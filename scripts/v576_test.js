#!/usr/bin/env node
/**
 * v5.7.6 — 보내기 흐름을 한곳으로.
 *
 * 사용자(2026-12-13): "홈페이지 만들어 링크 나오면 링크를 두번째에
 * 붙여놓고 복사 누르면 문자, 카카오톡으로 보내기가 뭐 이렇게 힘들어!"
 * - 홈 두 번째 버튼에 홈페이지 주소를 그대로 붙여놓는다.
 * - 누르면 보내기 화면 하나: 주소 크게 + 복사·문자·카톡 세 버튼 한곳에.
 * - 완성 직후 결과 화면도 같은 구성.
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

test('홈 두 번째 버튼에 홈페이지 주소가 붙어 있다', () => {
  assert.ok(home.includes("'홈페이지 링크 보내기'"));
  assert.ok(home.includes("homepage?.meta.publishedUrl ?? '먼저 홈페이지를 만들어주세요'"));
  // 누르면 보내기 화면 하나로 간다. 홈에서 바로 복사하지 않는다.
  assert.ok(home.includes('openSendScreen'));
  assert.ok(!home.includes('copyHomepageLinkForKakao'));
});

test('보내기 화면에 주소 크게, 복사·문자·카톡 세 버튼이 한곳에 있다', () => {
  assert.ok(site.includes('selectable numberOfLines={1} ellipsizeMode="tail" style={styles.resultUrl}'), '링크 한 줄');
  assert.ok(site.includes('styles.linkRow'), '링크 옆 복사 버튼 줄');
  const order = [
    'accessibilityLabel="복사하기"',
    'accessibilityLabel="문자로 보내기"',
    'accessibilityLabel="카카오톡으로 보내기"',
  ].map((label) => site.indexOf(label));
  assert.ok(order.every((index) => index >= 0), '세 버튼이 모두 있다');
  assert.deepStrictEqual([...order].sort((a, b) => a - b), order, '복사·문자·카톡 순서');
  assert.ok(site.indexOf('styles.linkRow') < order[1], '복사가 문자보다 위, 링크 바로 옆');
  // 예약 확인·파일로 보내기는 아래 작은 글씨로 내려갔다.
  assert.ok(site.indexOf('예약 확인하기') > order[2]);
  assert.ok(site.indexOf('파일로 보내기') > order[2]);
});

test('완성 직후 화면도 주소와 세 버튼이 한곳에 있다', () => {
  const order = [
    'accessibilityLabel="복사하기"',
    'accessibilityLabel="문자로 보내기"',
    'accessibilityLabel="카카오톡으로 보내기"',
  ].map((label) => builder.indexOf(label));
  assert.ok(order.every((index) => index >= 0), '세 버튼이 모두 있다');
  assert.deepStrictEqual([...order].sort((a, b) => a - b), order, '복사·문자·카톡 순서');
  assert.ok(builder.includes('selectable numberOfLines={1} ellipsizeMode="tail" style={styles.resultUrl}'), '링크 한 줄');
  assert.ok(builder.includes('styles.linkRow'), '링크 옆 복사 버튼 줄');
  assert.ok(builder.indexOf('예약 확인하기') > order[2], '예약 확인은 아래로');
});

test('문자와 카톡 모두 인사말·이미지·링크가 뜬다', () => {
  const model = read('src/homepage/model.ts');
  assert.ok(model.includes('안녕하세요, ${shop}입니다.'), '사장님 인사말');
  assert.ok(model.includes('홈페이지에서 소개를 보고 예약하실 수 있습니다.'));
  assert.ok(!model.includes('본부장이 챙기'), '본부장 언급 없음');
  for (const screen of [site, builder]) {
    assert.ok(screen.includes('사진·인사말·링크가 같이 가요'), '문자 안내');
    assert.ok(screen.includes('카톡에 붙여넣으면 사진 카드로 떠요'), '카톡 미리보기 안내');
    assert.ok(screen.includes('cardDataUrl'), '사진 없으면 대표 카드 이미지');
  }
});

test('손님 미리보기 창은 여전히 없다', () => {
  assert.ok(!site.includes('<HtmlFrame'));
  assert.ok(!site.includes('손님이 보는 모습'));
  assert.ok(site.includes('Clipboard.setStringAsync(site.meta.publishedUrl)'), '복사는 전체 주소');
  assert.ok(builder.includes('Clipboard.setStringAsync(result.url)'), '복사는 전체 주소');
});

test('버전이 5.7.6 / versionCode 25이다', () => {
  const app = JSON.parse(read('app.json'));
  assert.strictEqual(app.expo.version, '5.7.6');
  assert.strictEqual(app.expo.android.versionCode, 25);
  assert.strictEqual(JSON.parse(read('package.json')).version, '5.7.6');
  assert.strictEqual(JSON.parse(read('package-lock.json')).version, '5.7.6');
});

console.log(`v5.7.6 one-place send tests: ${passed} passed`);
