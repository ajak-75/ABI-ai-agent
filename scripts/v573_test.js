#!/usr/bin/env node
/**
 * v5.7.3 — 문자 바로 보내기, 카톡은 복사 기능.
 *
 * 사용자 결정(2026-12-13):
 * - 문자는 손님 예약 번호로 버튼만 누르면 바로 가게 한다.
 *   처음 한 번 문자 허용(SEND_SMS)을 묻고, 안 되거나 실패하면
 *   이유를 알리고 기존 사진 문자 화면 방식으로 폴백한다.
 *   바로 보내기는 인사말+홈페이지 링크 글자 문자이고,
 *   사진까지 보내기는 작은 버튼으로 남긴다.
 * - 카톡은 복사 기능이다. "홈페이지 링크 카카오톡으로 보내기"를 누르면
 *   인사말+홈페이지 링크가 복사되고 "복사했어요. 카톡에 붙여넣어주세요."
 *   안내가 뜬다. 공유창은 열지 않는다. 홈 두 번째 버튼도 같다.
 * - 손님에게 가는 문구에 본부장 이야기는 없다.
 */
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '.scratch');
const repo = path.join(__dirname, '..');
const {
  KAKAO_COPY_NOTICE,
  directSmsFailureMessage,
  homepageShareMessage,
  homepageSmsMessage,
} = require(path.join(root, 'homepage/model.js'));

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
const reservations = read('src/ui/screens/ReservationsScreen.tsx');
const home = read('src/ui/screens/HomeScreen.tsx');
const site = read('src/ui/screens/SalesSiteScreen.tsx');
const builder = read('src/ui/screens/SalesSiteBuilderScreen.tsx');
const api = read('src/homepage/api.ts');
const directSms = read('src/homepage/directSms.ts');

test('카톡 복사 안내 문구가 확정 문구다', () => {
  assert.strictEqual(KAKAO_COPY_NOTICE, '복사했어요. 카톡에 붙여넣어주세요.');
  assert.ok(builder.includes('복사했어요. 카톡에 붙여넣어주세요.'));
});

test('카톡 복사 내용은 가게 인사말과 홈페이지 링크다', () => {
  const body = homepageShareMessage({ businessName: '행복빵집', url });
  assert.ok(body.startsWith('안녕하세요, 행복빵집입니다.'));
  assert.ok(body.endsWith(url));
  assert.ok(!body.includes('본부장'), body);
  assert.ok(!body.includes('아비'), body);
});

test('카톡 버튼은 공유창이 아니라 복사 기능이다', () => {
  assert.ok(api.includes('copyHomepageLinkForKakao'));
  assert.ok(api.includes('Clipboard.setStringAsync(homepageShareMessage(args))'));
  assert.ok(!api.includes('Share.share'));
  for (const screen of [site, builder]) {
    assert.ok(screen.includes('copyHomepageLinkForKakao'));
    assert.ok(screen.includes('카카오톡으로 보내기'));
    assert.ok(!screen.includes('shareHomepageLink'));
  }
  // 홈 두 번째 버튼은 주소를 붙여놓고 보내기 화면 하나로 간다.
  assert.ok(home.includes('홈페이지 링크 보내기'));
  assert.ok(!home.includes('shareHomepageLink'));
});

test('문자 바로 보내기 본문은 인사말과 링크 글자 문자다', () => {
  const body = homepageSmsMessage({ businessName: '행복빵집', url, reservation: true });
  assert.strictEqual(body, `안녕하세요, 행복빵집입니다. 예약 확인했어요.\n${url}`);
  assert.ok(!body.includes('본부장'), body);
});

test('문자 허용을 처음 한 번만 묻고 바로 보낸다', () => {
  assert.ok(directSms.includes('PermissionsAndroid.PERMISSIONS.SEND_SMS'));
  assert.ok(directSms.includes('PermissionsAndroid.check'));
  assert.ok(directSms.includes('PermissionsAndroid.request'));
  assert.ok(directSms.includes('한 번만 허용해주세요'));
  assert.ok(directSms.includes("requireOptionalNativeModule"));
  assert.ok(directSms.includes("'AbiDirectSms'"));
  assert.ok(directSms.includes('문자 보냈어요.'));
});

test('문자 바로 보내기 실패는 이유를 쉬운 말로 알린다', () => {
  assert.strictEqual(directSmsFailureMessage('sms_permission_denied'), '문자 허용이 안 됐어요.');
  assert.ok(directSmsFailureMessage('sms_no_service').includes('전파'));
  assert.ok(directSmsFailureMessage('sms_radio_off').includes('비행기 모드'));
  assert.ok(directSmsFailureMessage('sms_limit_exceeded').includes('잠시 막혔어요'));
  assert.ok(directSmsFailureMessage('무슨 코드든').includes('바로 보내지 못했어요'));
});

test('예약 화면 큰 버튼은 바로 보내기, 사진은 작은 버튼으로 남는다', () => {
  assert.ok(reservations.includes('홈페이지 링크 문자로 보내기'));
  assert.ok(reservations.includes('sendHomepageSmsDirect'));
  assert.ok(reservations.includes('버튼만 누르면 바로 가요'));
  assert.ok(reservations.includes('사진까지 문자 보내기'));
  assert.ok(reservations.includes('sendHomepageSms({'));
  // 바로 보내기가 안 되면 사진 문자 화면으로 폴백한다.
  assert.ok(reservations.includes('result.fallback'));
  assert.ok(reservations.includes('sendPhotoSms(reservation, true)'));
});

test('네이티브 모듈이 SEND_SMS 권한과 SmsManager 발송을 선언한다', () => {
  const config = JSON.parse(read('modules/abi-direct-sms/expo-module.config.json'));
  assert.deepStrictEqual(config.platforms, ['android']);
  assert.deepStrictEqual(config.android.modules, [
    'com.ajak75.abidirectsms.AbiDirectSmsModule',
  ]);
  const manifest = read('modules/abi-direct-sms/android/src/main/AndroidManifest.xml');
  assert.ok(manifest.includes('android.permission.SEND_SMS'));
  const kotlin = read(
    'modules/abi-direct-sms/android/src/main/java/com/ajak75/abidirectsms/AbiDirectSmsModule.kt'
  );
  assert.ok(kotlin.includes('Name("AbiDirectSms")'));
  assert.ok(kotlin.includes('sendMultipartTextMessage'));
  assert.ok(kotlin.includes('divideMessage'));
  assert.ok(kotlin.includes('Manifest.permission.SEND_SMS'));
  assert.ok(kotlin.includes('sms_no_service'));
  assert.ok(kotlin.includes('sms_radio_off'));
  const app = JSON.parse(read('app.json'));
  assert.ok(app.expo.android.permissions.includes('android.permission.SEND_SMS'));
});

test('버전이 5.7.6 / versionCode 25이다', () => {
  const app = JSON.parse(read('app.json'));
  assert.strictEqual(app.expo.version, '5.7.6');
  assert.strictEqual(app.expo.android.versionCode, 25);
  assert.strictEqual(JSON.parse(read('package.json')).version, '5.7.6');
  assert.strictEqual(JSON.parse(read('package-lock.json')).version, '5.7.6');
});

console.log(`v5.7.3 direct-sms/kakao-copy tests: ${passed} passed`);
