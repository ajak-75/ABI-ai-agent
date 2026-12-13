#!/usr/bin/env node
/**
 * v5.5 홈페이지 디자인 개편 테스트.
 *
 * 업종마다 색만이 아니라 서체·정렬·구성·모서리가 달라지는지,
 * payload에 디자인 토큰이 실리고 구서버용 색도 함께 가는지,
 * 서버 템플릿이 같은 토큰·CSS를 쓰는지, 글씨가 14px 아래로 안 내려가는지,
 * 링크 결과에 큰 복사 버튼과 "복사했어요"가 있는지 확인한다.
 *
 * 컴파일: npx tsc src/homepage/hero.ts src/homepage/model.ts \
 *   src/docs/salesTemplate.ts src/store/types.ts src/docs/templates.ts \
 *   --ignoreConfig --outDir .scratch --module commonjs --target es2020 \
 *   --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0
 */
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '.scratch');
const repo = path.join(__dirname, '..');
const { homepageThemeFor, designTokensOf } = require(path.join(root, 'homepage/hero.js'));
const { buildHomepagePayload } = require(path.join(root, 'homepage/model.js'));
const {
  renderSalesSite,
  renderSalesCardHtml,
  salesCardData,
  localSalesCopy,
} = require(path.join(root, 'docs/salesTemplate.js'));

let passed = 0;
function test(name, run) {
  run();
  passed += 1;
  console.log(`  ok - ${name}`);
}

function inputFor(businessName, tagline = '') {
  return {
    businessName,
    tagline,
    strengths: ['직접 합니다', '예약이 편합니다'],
    phone: '010-1234-5678',
    kakao: '@shop',
    naver: '',
    booking: '',
    tone: 'store',
    reservationEndpoint: 'https://example.com/api/reservations?slug=shop',
    directorName: '아비',
  };
}

const TRADES = [
  ['행복빵집', 'oven', 'serif', 'left', 'editorial'],
  ['모모 카페', 'oven', 'serif', 'left', 'editorial'],
  ['할매 국밥집', 'table', 'serif', 'center', 'signboard'],
  ['반짝 세차장', 'auto', 'sans', 'left', 'poster'],
  ['고운 미용실', 'salon', 'serif', 'center', 'editorial'],
  ['튼튼 영어학원', 'study', 'sans', 'left', 'index'],
  ['오늘의 옷가게', 'boutique', 'sans', 'left', 'poster'],
  ['봄날 꽃집', 'garden', 'serif', 'left', 'editorial'],
  ['튼튼 치과', 'clinic', 'sans', 'left', 'index'],
  ['믿음 세무 상담', 'office', 'sans', 'left', 'index'],
  ['깨끗 청소', 'clean', 'sans', 'left', 'editorial'],
  ['아작상회', 'neighborhood', 'serif', 'left', 'editorial'],
];

test('업종 낱말마다 다른 테마·서체·정렬·구성이 나온다', () => {
  const seen = new Set();
  for (const [name, id, display, align, layout] of TRADES) {
    const theme = homepageThemeFor({ businessName: name, tone: 'store' });
    assert.strictEqual(theme.id, id, name);
    assert.strictEqual(theme.display, display, name);
    assert.strictEqual(theme.align, align, name);
    assert.strictEqual(theme.layout, layout, name);
    seen.add(theme.id);
    const html = renderSalesSite(inputFor(name), localSalesCopy(inputFor(name)));
    assert.ok(html.includes(`data-theme="${id}"`), name);
    assert.ok(html.includes(`layout-${layout}`), name);
    assert.ok(html.includes(`--hero-bg:${theme.heroBg}`), name);
  }
  assert.ok(seen.size >= 10, '테마가 실제로 갈린다');
});

test('흔한 AI 스타일이 없다: 그라데이션·카드 나열·이모지 불릿', () => {
  for (const [name] of TRADES) {
    const html = renderSalesSite(inputFor(name), localSalesCopy(inputFor(name)));
    assert.ok(!/gradient/i.test(html), name);
    assert.ok(!html.includes('class="card"'), name);
    assert.ok(
      !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html),
      `${name} 이모지 없음`
    );
  }
});

test('사진이 없으면 간판형 자동 히어로, 있으면 사진이 먼저 크게', () => {
  const auto = renderSalesSite(inputFor('행복빵집'), localSalesCopy(inputFor('행복빵집')));
  assert.ok(auto.includes('hero hero-auto'));
  assert.ok(auto.includes('class="mark"'), '큰 첫 글자 간판');
  assert.ok(!auto.includes('hero-photo" src='));

  const withPhoto = renderSalesSite(
    { ...inputFor('행복빵집'), photoUrl: 'https://example.com/shop.jpg' },
    localSalesCopy(inputFor('행복빵집'))
  );
  assert.ok(withPhoto.includes('photo photo-full'), '빵집은 사진 전폭');
  assert.ok(withPhoto.indexOf('class="photo photo-full"') < withPhoto.indexOf('<h1>'), '사진이 먼저');

  const poster = renderSalesSite(
    { ...inputFor('반짝 세차장'), photoUrl: 'https://example.com/car.jpg' },
    localSalesCopy(inputFor('반짝 세차장'))
  );
  assert.ok(poster.indexOf('class="hero hero-poster"') < poster.indexOf('class="photo photo-full"'), '세차장은 간판 먼저');
});

test('payload에 디자인 토큰이 실리고 구서버용 색도 테마색이다', () => {
  const input = inputFor('반짝 세차장');
  const payload = buildHomepagePayload(input, localSalesCopy(input), '아비');
  const theme = homepageThemeFor({ businessName: input.businessName, tone: 'store' });
  assert.deepStrictEqual(payload.design, designTokensOf(theme));
  assert.strictEqual(payload.design.theme, 'auto');
  // 구서버는 design을 무시하고 이 세 색으로 그린다 — 깨지지 않고 결이 산다.
  assert.strictEqual(payload.heroAccent, theme.accent);
  assert.strictEqual(payload.heroAccentInk, theme.accentInk);
  assert.strictEqual(payload.heroSoft, theme.heroBg);
});

test('홈페이지 글씨는 14px 아래로 내려가지 않고 본문은 17px 이상', () => {
  const html = renderSalesSite(inputFor('행복빵집'), localSalesCopy(inputFor('행복빵집')));
  const sizes = [...html.matchAll(/font-size:\s*(?:clamp\()?(\d+(?:\.\d+)?)px/g)].map((m) =>
    Number(m[1])
  );
  assert.ok(sizes.length > 10);
  assert.ok(Math.min(...sizes) >= 14, `가장 작은 글씨 ${Math.min(...sizes)}px`);
  assert.ok(html.includes('font-size: 17px'), '본문 17px');
  assert.ok(html.includes('id="reserve-form"'), '예약 폼 포함');
});

test('대표 카드도 홈페이지와 같은 테마로 그린다', () => {
  const input = inputFor('오늘의 옷가게');
  const card = salesCardData(input, localSalesCopy(input));
  assert.strictEqual(card.heroBg, '#111111');
  assert.strictEqual(card.display, 'sans');
  assert.strictEqual(card.mark, '오');
  const html = renderSalesCardHtml(input, localSalesCopy(input));
  assert.ok(html.includes('background: #111111'));
  assert.ok(!/gradient/i.test(html));
});

test('서버 템플릿이 같은 토큰·CSS를 쓰고 design을 검증한다', () => {
  const server = fs.readFileSync(
    path.join(repo, 'supabase/functions/abi-home/index.ts'),
    'utf8'
  );
  for (const marker of [
    'sanitizeDesign',
    'deriveTheme',
    'themeCssVars',
    '--hero-bg',
    'hero-auto',
    'reserve-panel',
    '복사했어요',
  ]) {
    assert.ok(server.includes(marker), marker);
  }
  assert.ok(!/linear-gradient/i.test(server), '서버도 그라데이션 없음');
  for (const id of ['oven', 'table', 'auto', 'salon', 'study', 'boutique']) {
    assert.ok(server.includes(`"theme": "${id}"`), `서버 테마 ${id}`);
  }
  const sizes = [...server.matchAll(/font-size:\s*(?:clamp\()?(\d+(?:\.\d+)?)px/g)].map((m) =>
    Number(m[1])
  );
  assert.ok(Math.min(...sizes) >= 14, '서버 글씨도 14px 이상');
});

test('링크 결과에 큰 복사 버튼과 복사했어요가 있고 앱 글씨가 14 이상', () => {
  const screen = fs.readFileSync(
    path.join(repo, 'src/ui/screens/SalesSiteBuilderScreen.tsx'),
    'utf8'
  );
  assert.ok(screen.includes("from 'expo-clipboard'"));
  assert.ok(screen.includes('Clipboard.setStringAsync(result.url)'));
  assert.ok(screen.includes('accessibilityLabel="복사하기"'));
  assert.ok(screen.includes('복사했어요'));
  assert.ok(screen.includes('copyButton'), '큰 복사 버튼');
  const sizes = [...screen.matchAll(/fontSize: (\d+)/g)].map((m) => Number(m[1]));
  assert.ok(Math.min(...sizes) >= 14, `앱 가장 작은 글씨 ${Math.min(...sizes)}`);
});

console.log(`v5.5 homepage design tests: ${passed} passed`);
