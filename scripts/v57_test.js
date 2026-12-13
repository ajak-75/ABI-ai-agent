#!/usr/bin/env node
/**
 * v5.7 — 사진+링크 문자 보내기.
 *
 * 카카오는 전화번호만으로 보낼 수 없어서 문자가 길이다. 예약 손님 번호로
 * 가게 사진과 홈페이지 링크를 문자로 보낸다. 손님에게 가는 본문에
 * 본부장 이야기는 없다 — 손님을 맞는 건 가게다.
 */
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '.scratch');
const repo = path.join(__dirname, '..');
const { homepageSmsMessage, normalizeSmsPhone, smsComposeUrl } = require(path.join(
  root,
  'homepage/model.js'
));

let passed = 0;
function test(name, run) {
  run();
  passed += 1;
  console.log(`  ok - ${name}`);
}

function read(rel) {
  return fs.readFileSync(path.join(repo, rel), 'utf8');
}

const url = 'https://example.com/home/happy-bakery';

test('예약 문자 본문 — 가게 인사와 예약 확인, 링크', () => {
  const body = homepageSmsMessage({ businessName: '행복빵집', url, reservation: true });
  assert.strictEqual(body, `안녕하세요, 행복빵집입니다. 예약 확인했어요.\n${url}`);
});

test('일반 문자 본문 — 가게 인사와 링크', () => {
  const body = homepageSmsMessage({ businessName: '행복빵집', url });
  assert.ok(body.startsWith('안녕하세요, 행복빵집입니다.'));
  assert.ok(body.endsWith(url));
});

test('문자 본문에 본부장 이야기가 없다', () => {
  for (const reservation of [true, false]) {
    const body = homepageSmsMessage({ businessName: '행복빵집', url, reservation });
    assert.ok(!body.includes('본부장'), body);
    assert.ok(!body.includes('아비'), body);
  }
});

test('번호 정리와 예비 문자 주소', () => {
  assert.strictEqual(normalizeSmsPhone('010-1234-5678'), '01012345678');
  const compose = smsComposeUrl('010-1234-5678', '안녕\nhttps://example.com');
  assert.ok(compose.startsWith('sms:01012345678?body='));
  assert.ok(compose.includes(encodeURIComponent('https://example.com')));
});

test('예약 화면과 카톡 보내기 화면에 문자 버튼이 있다', () => {
  assert.ok(read('src/ui/screens/ReservationsScreen.tsx').includes('사진이랑 링크 문자 보내기'));
  assert.ok(read('src/ui/screens/SalesSiteScreen.tsx').includes('사진이랑 링크 문자 보내기'));
  // 홈페이지가 없으면 먼저 만들라고 안내한다.
  assert.ok(read('src/ui/screens/ReservationsScreen.tsx').includes('먼저 홈페이지를 만들고 링크를 만들어주세요'));
  assert.ok(read('src/ui/screens/SalesSiteScreen.tsx').includes('먼저 홈페이지를 만들고 링크를 만들어주세요'));
});

test('사진 첨부 실패 시 링크만으로 여는 예비 길이 있다', () => {
  const sms = read('src/homepage/sms.ts');
  assert.ok(sms.includes('sendSMSAsync'));
  assert.ok(sms.includes('attachments'));
  assert.ok(sms.includes('getContentUriAsync'));
  assert.ok(sms.includes('smsComposeUrl'));
});

test('expo-sms가 package.json과 잠금 파일에 함께 있다', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.ok(pkg.dependencies['expo-sms']);
  const lock = JSON.parse(read('package-lock.json'));
  assert.ok(lock.packages['node_modules/expo-sms']);
  assert.strictEqual(lock.version, pkg.version);
});

test('버전이 5.7.0 / versionCode 19이다', () => {
  const app = JSON.parse(read('app.json'));
  assert.strictEqual(app.expo.version, '5.7.0');
  assert.strictEqual(app.expo.android.versionCode, 19);
  assert.strictEqual(JSON.parse(read('package.json')).version, '5.7.0');
});

console.log(`v5.7 sms tests: ${passed} passed`);
