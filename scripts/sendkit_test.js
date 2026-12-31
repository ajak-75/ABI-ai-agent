#!/usr/bin/env node
/**
 * v4.2 발송 키트 오프라인 테스트.
 *
 * 홈페이지를 손님께 보내는 세 가지 — 인사말, 홍보 카드, 실제 링크 — 가
 * 기기·네트워크 없이도 올바르게 만들어지는지 검사한다. AI는 부르지 않는다.
 */
const assert = require('assert');
const path = require('path');

const root = path.join(__dirname, '..', '.scratch');
const { localGreeting, composeShareText, tidyGreeting } = require(
  path.join(root, 'docs/greetingCopy.js')
);
const { promoCardHtml, PROMO_CARD_WIDTH, PROMO_CARD_HEIGHT } = require(
  path.join(root, 'docs/promoCard.js')
);
const { SALES_SITE_HOST, prettyUrl, isHostedUrl } = require(path.join(root, 'docs/hosting.js'));
const { salesToneStyle } = require(path.join(root, 'docs/salesTemplate.js'));
const { awkwardPhrases } = require(path.join(root, 'docs/korean.js'));

const results = [];
function check(name, run) {
  try {
    run();
    results.push([name, true]);
    console.log('OK  ', name);
  } catch (error) {
    results.push([name, false]);
    console.log('FAIL', name, '-', error && error.message);
  }
}

const input = {
  businessName: '모모네 빵집',
  tagline: '매일 아침 굽는 무첨가 빵',
  strengths: ['매일 아침 직접 굽습니다', '주차·포장이 편합니다', '예약 손님은 대기 없이'],
  phone: '010-1234-5678',
  kakao: '@momobakery',
  naver: 'blog.naver.com/momobakery',
  booking: '',
  tone: 'store',
};

const copy = {
  headline: '모모네 빵집',
  tagline: '매일 아침 굽는 무첨가 빵',
  intro: '',
  strengths: input.strengths.map((title) => ({ title, body: '' })),
  closing: '',
};

check('greeting: names the shop, keeps the owner’s words', () => {
  const text = localGreeting(input, copy);
  assert.ok(text.startsWith('안녕하세요, 모모네 빵집입니다.'), text);
  // 강점 세 가지가 목록이 아니라 한 문장으로 이어진다.
  assert.ok(text.includes('매일 아침 직접 굽고'), text);
  assert.ok(text.includes('주차·포장이 편하고'), text);
  assert.ok(text.includes('전화 010-1234-5678'), text);
  assert.ok(!text.includes('· '), text);
});

check('greeting: a tagline that repeats a strength is not said twice', () => {
  const text = localGreeting(input, copy);
  const count = (text.match(/매일 아침/g) || []).length;
  assert.ok(count === 1, text);
});

check('greeting: a different tagline still gets its own line', () => {
  const text = localGreeting(
    { ...input, tagline: '아이가 그린 그림을 액자에 담는 가게' },
    { ...copy, tagline: '아이가 그린 그림을 액자에 담는 가게' }
  );
  assert.ok(text.includes('아이가 그린 그림을 액자에 담는 가게'), text);
});

check('greeting: no translation-ese left in the owner’s message', () => {
  const { awkwardPhrases } = require(path.join(root, 'docs/korean.js'));
  assert.deepStrictEqual(awkwardPhrases(localGreeting(input, copy)), []);
});

check('greeting: menu/hours in a stock shop invites to the page, not a forced visit', () => {
  const text = localGreeting({ ...input, menu: '소금빵 3,500원', hours: '매일 09:00 – 19:00' }, copy);
  assert.ok(text.includes('편하실 때 아래에서 메뉴와 영업시간 확인해 보세요.'), text);
  assert.ok(!text.includes('만들어놨어요'), text);
  assert.deepStrictEqual(awkwardPhrases(text), []);
});

check('greeting: never contains a link (the app appends it)', () => {
  const text = localGreeting(input, copy);
  assert.ok(!/https?:\/\//.test(text), text);
  assert.ok(!text.includes('blog.naver.com'), text);
});

check('greeting: teacher tone invites to the class guide', () => {
  const text = localGreeting({ ...input, tone: 'teacher' }, copy);
  assert.ok(text.includes('수업 안내는 아래 링크에서'), text);
});

check('greeting: empty strengths still produce a sendable message', () => {
  const text = localGreeting(
    { ...input, strengths: [], phone: '' },
    { ...copy, strengths: [] }
  );
  assert.ok(text.startsWith('안녕하세요'), text);
  assert.ok(!text.includes('·'), text);
  assert.ok(text.length > 20, text);
});

check('share text: greeting and the real link, separated by a blank line', () => {
  const text = composeShareText('안녕하세요', 'https://abi.test/abc12345');
  assert.strictEqual(text, '안녕하세요\n\nhttps://abi.test/abc12345');
  assert.strictEqual(composeShareText('안녕하세요', null), '안녕하세요');
});

check('tidy: model output loses emoji, links and markdown', () => {
  const text = tidyGreeting(
    '**안녕하세요, 모모네 빵집입니다.** 🥐\n매일 아침 굽습니다! https://abi.test/x\n\n# 빵'
  );
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(text), text);
  assert.ok(!text.includes('https://'), text);
  assert.ok(!text.includes('**'), text);
  assert.ok(text.startsWith('안녕하세요, 모모네 빵집입니다.'), text);
});

check('promo card: 1200×630 canvas (Kakao link ratio), no external resource', () => {
  const html = promoCardHtml(
    {
      businessName: '모모네 빵집',
      tagline: '매일 아침 굽는 무첨가 빵',
      kicker: '매장 · 음식점',
      strengths: input.strengths,
      phone: '010-1234-5678',
      link: 'abi-sites.example/abc12345',
      accent: '#B08D57',
      accentInk: '#4A3826',
      tone: 'store',
      photo: null,
    },
    'card-1'
  );
  assert.strictEqual(PROMO_CARD_WIDTH, 1200);
  assert.strictEqual(PROMO_CARD_HEIGHT, 630);
  assert.ok(html.includes('<canvas id="card" width="1200" height="630">'), 'canvas size');
  assert.ok(html.includes('"card-1"'), 'request id echoed');
  assert.ok(html.includes('promo-card'), 'message contract');
  assert.ok(html.includes('toDataURL'), 'image is really produced');
  assert.ok(!/src=["']https?:/.test(html), 'no remote asset');
  assert.ok(!/https?:\/\/(?!abi-sites)/.test(html.replace(/abi-sites\.example/g, '')),
    'no other external url');
});

check('promo card: same tone colours as the shop homepage, centred text', () => {
  const make = (tone) =>
    promoCardHtml(
      {
        businessName: '모모네 빵집',
        tagline: '매일 아침 굽는 무첨가 빵',
        kicker: '매장 · 음식점',
        strengths: [],
        phone: '',
        link: '',
        accent: '#B08D57',
        accentInk: '#4A3826',
        tone,
        photo: null,
      },
      `tone-${tone}`
    );
  assert.ok(make('store').includes('#F5EBDC'), 'store cream');
  assert.ok(make('pro').includes('#F3E6E2'), 'pro rose');
  assert.ok(make('b2b').includes('#111111'), 'b2b ink');
  assert.ok(make('teacher').includes('#F6F3EC'), 'teacher ivory');
  // 가운데 정렬 — 카톡 1.91:1 크롭의 한가운데에 상호가 온다.
  const html = make('store');
  assert.ok(html.includes("ctx.textAlign = 'center'"), 'centred text');
  // v7.1 — 모서리 첫 글자 워터마크 제거 → 01 히어로와 같은 은은한 인주빛 배경 타이포(가운데 뒤).
  assert.ok(html.includes('drawBgWordmark'), 'hero-style bg wordmark');
  assert.ok(!html.includes('drawWatermark'), 'old corner letter watermark removed');
  assert.ok(html.includes('"bgWordmark":"모모"'), 'wordmark extracted like 01 hero (모모네 빵집 → 모모)');
  assert.ok(/rgba\(158, 43, 32, 0\.0[89]\)/.test(html), 'faint ink-red rgba(158,43,32,0.08~0.10)');
});

check('promo card: owner text is JSON-escaped, never raw markup', () => {
  const html = promoCardHtml(
    {
      businessName: '"><script>alert(1)</script>',
      tagline: 'a & b',
      kicker: '매장',
      strengths: ['<b>x</b>'],
      phone: '',
      link: '',
      accent: '#000',
      accentInk: '#000',
      photo: null,
    },
    'card-2'
  );
  assert.ok(!html.includes('<script>alert(1)</script>'), 'script injected');
  assert.ok(html.includes('\\u003c') || html.includes('\\"'), 'escaped payload');
});

check('hosting: one https origin, display form drops the scheme', () => {
  assert.ok(/^https:\/\/[a-z0-9.-]+$/.test(SALES_SITE_HOST), SALES_SITE_HOST);
  assert.strictEqual(prettyUrl('https://abi.test/abc12345'), 'abi.test/abc12345');
  assert.ok(isHostedUrl('https://abi.test/abc12345'));
  assert.ok(!isHostedUrl(''));
  assert.ok(!isHostedUrl(undefined));
});

check('tone: each industry keeps its own bronze accent', () => {
  const store = salesToneStyle('store');
  const teacher = salesToneStyle('teacher');
  assert.strictEqual(store.accent, '#B08D57');
  assert.strictEqual(teacher.accent, '#9C8F63');
  assert.notStrictEqual(store.accent, teacher.accent);
  assert.ok(store.kicker.length > 0);
  [store, teacher].forEach((style) => assert.ok(/^#[0-9A-F]{6}$/i.test(style.accent)));
});

const failed = results.filter(([, ok]) => !ok);
console.log(`\nsend kit: ${results.length - failed.length} checks passed`);
if (failed.length > 0) process.exit(1);
