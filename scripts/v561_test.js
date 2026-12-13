#!/usr/bin/env node
/**
 * v5.6.1 — 손님 홈페이지에 본부장 없음.
 *
 * 손님을 챙기는 건 아비 본부장이 아니라 가게다. 히어로 이름표, 마무리 문구,
 * 꼬리말, 카톡 인사말 어디에도 본부장 이름이 나오지 않는다.
 * 사장님이 보는 앱 화면의 아비 본부장은 그대로다.
 */
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '.scratch');
const repo = path.join(__dirname, '..');
const { buildHomepagePayload, homepageShareMessage } = require(path.join(
  root,
  'homepage/model.js'
));
const { renderSalesSite, salesPlainText, customerText } = require(path.join(
  root,
  'docs/salesTemplate.js'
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

const input = {
  businessName: '행복빵집',
  tagline: '매일 아침 굽습니다',
  strengths: ['직접 굽습니다'],
  phone: '010-1234-5678',
  kakao: '',
  naver: '',
  booking: '',
  tone: 'store',
  reservationEndpoint: 'https://example.com/api/reservations?slug=shop',
  directorName: '아비',
};
const copy = {
  headline: '행복빵집',
  tagline: '매일 아침 굽습니다',
  intro: '아침마다 빵을 굽습니다. 아비 본부장이 챙기겠습니다.',
  strengths: [{ title: '직접 굽습니다', body: '갓 구운 빵을 드립니다.' }],
  closing: '편하게 들러주세요. 아비 본부장이 챙기겠습니다.',
};

test('마무리 문구에서 본부장 문장만 빠진다', () => {
  assert.strictEqual(
    customerText('편하게 들러주세요. 아비 본부장이 챙기겠습니다.'),
    '편하게 들러주세요.'
  );
  assert.strictEqual(customerText('아비 본부장이 챙기겠습니다.'), '');
  assert.strictEqual(customerText('편하게 들러주세요.'), '편하게 들러주세요.');
});

test('손님 홈페이지 어디에도 본부장이 없다 (히어로 이름표·마무리·꼬리말)', () => {
  const html = renderSalesSite(input, copy);
  assert.ok(!html.includes('본부장'), '본부장 언급 없음');
  assert.ok(!html.includes('class="director"'), '히어로 이름표 없음');
  assert.ok(html.includes('편하게 들러주세요.'), '가게 마무리 문구는 남는다');
  assert.ok(html.includes('행복빵집'), '가게 이름은 그대로');
  const text = salesPlainText(input, copy);
  assert.ok(!text.includes('본부장'), '글자만 보내는 버전에도 없음');
});

test('서버로 보내는 꾸러미와 카톡 인사말에도 본부장이 없다', () => {
  const payload = buildHomepagePayload(input, copy, '아비');
  assert.strictEqual(payload.directorName, '');
  assert.strictEqual(payload.closing, '편하게 들러주세요.');
  assert.ok(!JSON.stringify(payload).includes('본부장'));
  const message = homepageShareMessage({
    businessName: '행복빵집',
    tagline: '매일 아침 굽습니다',
    directorName: '아비',
    url: 'https://example.com/s/shop',
  });
  assert.ok(message.startsWith('안녕하세요, 행복빵집입니다.'));
  assert.ok(!message.includes('본부장'));
});

test('서버 템플릿과 앱 미리보기에도 이름표가 없다', () => {
  const server = read('supabase/functions/abi-home/index.ts');
  assert.ok(!server.includes('class="director"'), '서버 히어로 이름표 없음');
  assert.ok(!server.includes('본부장이 만들'), '서버 꼬리말에 본부장 없음');
  const builder = read('src/ui/screens/SalesSiteBuilderScreen.tsx');
  assert.ok(!builder.includes('heroDirector'), '앱 미리보기 이름표 없음');
  const salesSite = read('src/docs/salesSite.ts');
  assert.ok(salesSite.includes('손님을 맞는 건 가게다'), '문구 규칙에 명시');
});

test('사장님 화면의 아비 본부장은 그대로다', () => {
  assert.ok(read('src/ui/screens/OnboardingScreen.tsx').includes('아비 본부장입니다'));
  assert.ok(read('src/ui/screens/SettingsScreen.tsx').includes('아비 본부장이 맡아서'));
});

test('버전이 5.7.2 / versionCode 21이다', () => {
  const app = JSON.parse(read('app.json'));
  assert.strictEqual(app.expo.version, '5.7.2');
  assert.strictEqual(app.expo.android.versionCode, 21);
  assert.strictEqual(JSON.parse(read('package.json')).version, '5.7.2');
});

console.log(`v5.6.1 customer-page tests: ${passed} passed`);
