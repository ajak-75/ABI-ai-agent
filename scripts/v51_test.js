#!/usr/bin/env node
/** v5.1 원스톱 테스트: 홈페이지 꾸러미, 카카오톡 인사말, 예약 표시. */
const assert = require('node:assert');
const path = require('node:path');

const root = path.join(__dirname, '..', '.scratch');
const {
  buildHomepagePayload,
  homepageShareMessage,
  formatReservationWhen,
  reservationStatusLabel,
  reservationEndpointForSlug,
} = require(path.join(root, 'homepage/model.js'));

let passed = 0;
function test(name, run) {
  run();
  passed += 1;
  console.log(`  ok - ${name}`);
}

test('payload keeps owner words and director name', () => {
  const payload = buildHomepagePayload(
    {
      businessName: '행복빵집',
      tagline: '매일 아침 굽습니다',
      strengths: ['직접 굽습니다'],
      phone: '010-1234-5678',
      kakao: '',
      naver: '',
      booking: '',
      tone: 'store',
    },
    {
      headline: '행복빵집',
      tagline: '매일 아침 굽습니다',
      intro: '아침마다 빵을 굽습니다.',
      strengths: [{ title: '직접 굽습니다', body: '갓 구운 빵을 드립니다.' }],
      closing: '편하게 들러주세요.',
    },
    '사장님이 붙인 이름'
  );
  assert.strictEqual(payload.businessName, '행복빵집');
  assert.strictEqual(payload.directorName, '', '손님 화면에 본부장을 내세우지 않는다');
  assert.strictEqual(payload.strengths[0].title, '직접 굽습니다');
});

test('share message is short, plain and carries the link', () => {
  const message = homepageShareMessage({
    businessName: '행복빵집',
    tagline: '매일 아침 굽습니다',
    directorName: '사장님이 붙인 이름',
    url: 'https://example.com/s/shop',
  });
  assert.ok(message.includes('안녕하세요, 행복빵집입니다.'));
  assert.ok(!message.includes('본부장'));
  assert.ok(message.endsWith('https://example.com/s/shop'));
  assert.ok(!message.includes('최고'));
});

test('reservation labels are plain', () => {
  assert.strictEqual(formatReservationWhen('2026-12-24', '14:30:00'), '12월 24일 14:30');
  assert.strictEqual(reservationStatusLabel('new'), '새 예약');
  assert.strictEqual(reservationStatusLabel('confirmed'), '확인했어요');
  assert.ok(reservationEndpointForSlug('abc').endsWith('slug=abc'));
});

console.log(`v5.1 tests: ${passed} passed`);
