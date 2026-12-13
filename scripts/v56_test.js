#!/usr/bin/env node
/**
 * v5.6 — 아비 본부장, 홈 4가지 기능, 더 고급스러운 홈페이지.
 *
 * - 본부장 기본 이름은 아비. 손님 홈페이지·카톡에는 본부장이 나오지 않고,
 *   보관 자료에서만 옛 이름이 아비로 바뀐다.
 * - 홈은 홈페이지 만들기 → 홈페이지 링크 카카오톡으로 보내기 → 글 → 답장 순서다.
 * - 홈페이지 만들기는 카톡 공유창을 자동으로 열지 않는다 (보내기는 따로).
 * - 홈페이지 CSS는 앱과 서버가 같고, 여백·자간·얇은 액자선이 들어간다.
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
const { buildAccountBackup, parseAccountBackup } = require(path.join(
  root,
  'account/model.js'
));
const { renderSalesSite, localSalesCopy } = require(path.join(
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

test('본부장 기본 이름은 아비이고 옛 기본 이름은 자동으로 아비가 된다', () => {
  assert.ok(read('src/store/seed.ts').includes("SUGGESTED_DIRECTOR_NAME = '아비'"));
  const store = read('src/store/index.ts');
  assert.ok(store.includes('LEGACY_SUGGESTED_DIRECTOR_NAME'));
  assert.ok(store.includes('normalizeDirectorName'));
  assert.ok(store.includes('staff.director_renamed'));
});

test('홈페이지와 카톡 인사말에는 본부장이 없고, 보관 자료에서 옛 이름이 아비로 바뀐다', () => {
  const input = {
    businessName: '행복빵집',
    tagline: '매일 아침 굽습니다',
    strengths: ['직접 합니다'],
    phone: '010-1234-5678',
    kakao: '',
    naver: '',
    booking: '',
    tone: 'store',
    directorName: '민수',
  };
  const payload = buildHomepagePayload(input, localSalesCopy(input), '민수');
  assert.strictEqual(payload.directorName, '', '손님 화면에 본부장을 내세우지 않는다');
  const message = homepageShareMessage({
    businessName: '행복빵집',
    directorName: '민수',
    url: 'https://example.com/shop',
  });
  assert.ok(message.includes('안녕하세요, 행복빵집입니다.'));
  assert.ok(!message.includes('본부장'));
  assert.ok(!message.includes('민수'));

  const backup = buildAccountBackup({
    profile: {
      companyName: '행복빵집',
      ownerName: '',
      industry: '',
      rules: '',
      tagline: '',
      strengths: [],
      phone: '',
      kakao: '',
      naver: '',
      booking: '',
      tone: 'store',
    },
    directorName: '민수',
    homepage: null,
    now: 1,
  });
  assert.strictEqual(backup.directorName, '아비');
  assert.strictEqual(
    parseAccountBackup({ ...backup, directorName: '민수' }).directorName,
    '아비'
  );
});

test('홈은 네 가지 기능이 정해진 순서로 있다', () => {
  const home = read('src/ui/screens/HomeScreen.tsx');
  const order = [
    "'홈페이지 만들기'",
    "'홈페이지 링크 카카오톡으로 보내기'",
    "'인스타·스레드 글 써주세요'",
    "'고객 답장 써주세요'",
  ].map((label) => home.indexOf(label));
  assert.ok(order.every((index) => index >= 0), '네 버튼이 모두 있다');
  assert.deepStrictEqual([...order].sort((a, b) => a - b), order, '순서가 맞다');
  assert.ok(home.includes('copyHomepageLinkForKakao'), '카톡 버튼은 복사 기능이다');
});

test('홈페이지 만들기는 카톡 공유창을 자동으로 열지 않는다', () => {
  const builder = read('src/ui/screens/SalesSiteBuilderScreen.tsx');
  assert.ok(builder.includes('publishHomepageOnly'));
  assert.ok(!builder.includes('만들고 링크 보내기'));
  const publishBody = builder.slice(
    builder.indexOf('const publishHomepageOnly'),
    builder.indexOf('const build =')
  );
  assert.ok(!publishBody.includes('copyHomepageLinkForKakao'), '만들기 뒤 자동 복사 없음');
  assert.ok(builder.includes('홈페이지 링크 카카오톡으로 보내기'));
});

test('홈페이지가 더 고급스러운 결로 그려지고 앱·서버 CSS가 같다', () => {
  const input = {
    businessName: '행복빵집',
    tagline: '매일 아침 굽습니다',
    strengths: ['직접 합니다'],
    phone: '010-1234-5678',
    kakao: '',
    naver: '',
    booking: '',
    tone: 'store',
    reservationEndpoint: 'https://example.com/api/reservations?slug=shop',
    directorName: '아비',
  };
  const html = renderSalesSite(input, localSalesCopy(input));
  for (const marker of [
    'letter-spacing: 3.4px',
    '.hero-auto:before',
    'outline-offset: 10px',
    'padding: 64px 36px',
  ]) {
    assert.ok(html.includes(marker), marker);
  }
  assert.ok(!/gradient/i.test(html), '그라데이션 없음');
  assert.ok(!html.includes('본부장'), '손님 홈페이지에 본부장 없음');

  const appCss = read('src/docs/salesTemplate.ts').match(
    /export const SALES_PAGE_CSS = `([\s\S]*?)`;/
  )[1];
  const serverCss = read('supabase/functions/abi-home/index.ts').match(
    /const PAGE_CSS = `([\s\S]*?)`;/
  )[1];
  const normalize = (css) =>
    css.replace(
      /\$\{SANS_FONT\}/,
      "'Pretendard', 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', system-ui, sans-serif"
    );
  assert.strictEqual(normalize(appCss), serverCss, '앱과 서버 CSS가 같다');
});

test('본부장 이름은 아비 고정이고 이름 바꾸는 칸이 없다', () => {
  const onboarding = read('src/ui/screens/OnboardingScreen.tsx');
  const settings = read('src/ui/screens/SettingsScreen.tsx');
  assert.ok(onboarding.includes('아비 본부장입니다'));
  assert.ok(!onboarding.includes('본부장 이름을 정해주세요'));
  assert.ok(!settings.includes('사장님이 붙인 이름'));
  assert.ok(settings.includes('아비 본부장이 맡아서'));
});

console.log(`v5.6 abi/kakao/luxury tests: ${passed} passed`);
