#!/usr/bin/env node
/**
 * Offline tests for the v4.1 one-page sales site renderer.
 *
 * Runs on the modules compiled to .scratch by scripts/run-tests.sh — no
 * device, no network, no AI. Checks the things a business page must never get
 * wrong: escaping what the owner typed, real tel/https links, honest copy when
 * the AI is absent, and the white-luxury layout hooks.
 */
const assert = require('assert');
const path = require('path');

const root = path.join(__dirname, '..', '.scratch');
const { renderSalesSite, localSalesCopy, normalizeLink, telHref, salesPlainText } = require(
  path.join(root, 'docs/salesTemplate.js')
);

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

const baseInput = {
  businessName: '모모네 빵집',
  tagline: '매일 아침 굽는 무첨가 빵',
  strengths: ['매일 아침 직접 굽습니다', '주차·포장이 편합니다', '예약 손님은 대기 없이'],
  phone: '010-1234-5678',
  kakao: '@momobakery',
  naver: 'blog.naver.com/momobakery',
  booking: 'https://booking.naver.com/booking/12/bizes/000000',
  tone: 'store',
};

check('link helper: bare domain gets https', () => {
  assert.strictEqual(normalizeLink('blog.naver.com/x'), 'https://blog.naver.com/x');
  assert.strictEqual(normalizeLink('www.momo.kr'), 'https://www.momo.kr');
  assert.strictEqual(normalizeLink('https://a.b/c'), 'https://a.b/c');
  assert.strictEqual(normalizeLink('@momobakery'), null);
  assert.strictEqual(normalizeLink('010 1234 5678'), null);
});

check('tel helper: dialable number only', () => {
  assert.strictEqual(telHref('010-1234-5678'), 'tel:01012345678');
  assert.strictEqual(telHref('02 123 4567'), 'tel:021234567');
  assert.strictEqual(telHref('문의'), null);
});

check('fallback copy keeps the owner’s words and invents nothing', () => {
  const copy = localSalesCopy(baseInput);
  assert.strictEqual(copy.headline, '모모네 빵집');
  assert.ok(copy.strengths.length === 3);
  assert.strictEqual(copy.strengths[0].title, '매일 아침 직접 굽습니다');
  assert.strictEqual(
    copy.strengths.every((item) => item.body === ''),
    true,
    'no invented body text without the AI'
  );
  assert.strictEqual(copy.intro, '', 'tagline must not be repeated as intro');
});

check('page renders the four answers', () => {
  const html = renderSalesSite(baseInput, localSalesCopy(baseInput));
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('모모네 빵집'));
  assert.ok(html.includes('매일 아침 굽는 무첨가 빵'));
  baseInput.strengths.forEach((title) => assert.ok(html.includes(title), title));
  assert.ok(html.includes('010-1234-5678'));
  assert.ok(html.includes('@momobakery'));
  assert.ok(html.includes('blog.naver.com/momobakery'));
});

check('contact rows are real links', () => {
  const html = renderSalesSite(baseInput, localSalesCopy(baseInput));
  assert.ok(html.includes('href="tel:01012345678"'), 'phone dials');
  assert.ok(html.includes('href="https://blog.naver.com/momobakery"'), 'naver opens');
  assert.ok(
    html.includes('href="https://booking.naver.com/booking/12/bizes/000000"'),
    'booking opens'
  );
  assert.ok(html.includes('data-copy="@momobakery"'), 'kakao id is copyable');
});

check('booking link becomes the main call to action', () => {
  const html = renderSalesSite(baseInput, localSalesCopy(baseInput));
  assert.ok(html.includes('예약하기'), 'hero + sticky bar use 예약하기');
  const withoutBooking = renderSalesSite(
    { ...baseInput, booking: '' },
    localSalesCopy({ ...baseInput, booking: '' })
  );
  assert.ok(withoutBooking.includes('전화 주문 · 문의'), 'falls back to the tone CTA');
});

check('editorial shell: ivory paper, warm hairlines, no AI gradient', () => {
  const html = renderSalesSite(baseInput, localSalesCopy(baseInput));
  assert.ok(html.includes('background: #FAF9F6'), 'warm ivory paper');
  assert.ok(html.includes('color: #141414'), 'deep ink');
  assert.ok(html.includes('#E4DED2'), 'warm hairline rules');
  assert.ok(html.includes('Noto Serif KR'), 'serif headline typeface');
  assert.ok(!/linear-gradient/i.test(html), 'no glossy gradient');
  assert.ok(!/#7C3AED|#A78BFA|#22D3EE/i.test(html), 'no violet/neon AI palette');
});

check('no-photo hero is an industry card with a faint watermark', () => {
  const html = renderSalesSite(baseInput, localSalesCopy(baseInput));
  assert.ok(html.includes('class="hero-card store"'), 'store hero card');
  assert.ok(html.includes('class="wm"'), 'watermark');
  assert.ok(html.includes('>모<'), 'first letter of the shop name');
  assert.ok(html.includes('아비 영업본부장'), 'director credit line');
  assert.ok(!html.includes('class="hero-photo"'), 'no empty photo frame');
});

check('photo-less hero buttons sit side by side: 예약하기 + 전화하기', () => {
  const html = renderSalesSite(baseInput, localSalesCopy(baseInput));
  assert.ok(html.includes('>예약하기</a>'), 'booking button');
  assert.ok(html.includes('>전화하기</a>'), 'phone button');
  assert.ok(html.includes('class="btn ghost"'), 'second button is an outline');
  assert.ok(html.includes('flex-direction: row'), 'mobile buttons stay in one row');
});

check('industry heroes: tone-specific card colours', () => {
  const store = renderSalesSite(baseInput, localSalesCopy(baseInput));
  const pro = renderSalesSite({ ...baseInput, tone: 'pro' }, localSalesCopy({ ...baseInput, tone: 'pro' }));
  const teacher = renderSalesSite({ ...baseInput, tone: 'teacher' }, localSalesCopy({ ...baseInput, tone: 'teacher' }));
  const b2b = renderSalesSite({ ...baseInput, tone: 'b2b' }, localSalesCopy({ ...baseInput, tone: 'b2b' }));
  assert.ok(store.includes('--card-bg: #F5EBDC') && store.includes('--card-btn-bg: #6D3F27'), 'store cream + espresso');
  assert.ok(pro.includes('--card-bg: #F3E6E2') && pro.includes('--card-btn-bg: #7B5459'), 'pro rose beige + rose brown');
  assert.ok(pro.includes('hero-card pro center'), 'pro is centre aligned');
  assert.ok(teacher.includes('--card-bg: #F6F3EC') && teacher.includes('--card-btn-bg: #2E4235'), 'teacher ivory + forest');
  assert.ok(b2b.includes('--card-bg: #111111') && b2b.includes('--card-btn-bg: #FFFFFF'), 'b2b black + white button');
  assert.ok(b2b.includes('--card-ink: #FFFFFF'), 'b2b white type');
});

check('owner photo becomes a full-bleed editorial hero', () => {
  const photo = `data:image/jpeg;base64,${'A'.repeat(2000)}`;
  const html = renderSalesSite(baseInput, localSalesCopy(baseInput), photo);
  assert.ok(html.includes('class="hero-photo"'), 'photo figure');
  assert.ok(html.includes(photo), 'photo embedded');
  assert.ok(!html.includes('class="wm"'), 'watermark yields to the photo');
});

check('oversized photo falls back to the typographic hero', () => {
  const huge = `data:image/jpeg;base64,${'A'.repeat(700000)}`;
  const html = renderSalesSite(baseInput, localSalesCopy(baseInput), huge);
  assert.ok(!html.includes('class="hero-photo"'), 'too big to inline');
  assert.ok(html.includes('class="wm"'), 'typographic hero instead');
});

check('each industry writes in its own typeface', () => {
  const store = renderSalesSite(baseInput, localSalesCopy(baseInput));
  const pro = renderSalesSite({ ...baseInput, tone: 'pro' }, localSalesCopy({ ...baseInput, tone: 'pro' }));
  const teacher = renderSalesSite({ ...baseInput, tone: 'teacher' }, localSalesCopy({ ...baseInput, tone: 'teacher' }));
  const b2b = renderSalesSite({ ...baseInput, tone: 'b2b' }, localSalesCopy({ ...baseInput, tone: 'b2b' }));
  assert.ok(store.includes("--font-title: 'Noto Serif KR', serif") && store.includes('--weight-title: 700'), 'store classic serif');
  assert.ok(pro.includes("--font-title: 'Gowun Batang'"), 'pro salon serif');
  assert.ok(teacher.includes("--font-title: 'Gowun Dodum'"), 'teacher calm sans');
  assert.ok(b2b.includes("--font-title: 'Noto Sans KR', sans-serif") && b2b.includes('--weight-title: 900'), 'b2b bold gothic');
  assert.ok(b2b.includes("--spacing-title: -0.05em"), 'b2b tight tracking');
  assert.ok(store.includes('page store') && pro.includes('page pro') && teacher.includes('page teacher') && b2b.includes('page b2b'));
});

check('industry tone is a quiet bronze variation, never candy colour', () => {
  const store = renderSalesSite(baseInput, localSalesCopy(baseInput));
  const b2b = renderSalesSite(
    { ...baseInput, tone: 'b2b' },
    localSalesCopy({ ...baseInput, tone: 'b2b' })
  );
  assert.ok(store.includes('#B08D57'), 'store = champagne bronze');
  assert.ok(b2b.includes('#8C7B5B'), 'b2b = deep taupe bronze');
  assert.ok(!b2b.includes('#B08D57'), 'no leftover store bronze in b2b');
  assert.ok(!/#FADCD9|#D6E8FA|#D5EFE3/i.test(store + b2b), 'pastel candy retired');
});

check('owner input is escaped, never executed', () => {
  const nasty = {
    ...baseInput,
    businessName: '<script>alert(1)</script>빵집',
    tagline: '"><img src=x onerror=alert(1)>',
  };
  const html = renderSalesSite(nasty, localSalesCopy(nasty));
  assert.ok(!html.includes('<script>alert(1)</script>'), 'script tag neutralised');
  assert.ok(!html.includes('<img src=x'), 'img tag neutralised');
  assert.ok(html.includes('&lt;script&gt;'), 'shown as text instead');
});

check('empty page still renders without broken sections', () => {
  const bare = {
    businessName: '이름만 있는 가게',
    tagline: '',
    strengths: [],
    phone: '',
    kakao: '',
    naver: '',
    booking: '',
    tone: 'pro',
  };
  const html = renderSalesSite(bare, localSalesCopy(bare));
  assert.ok(html.includes('이름만 있는 가게'));
  assert.ok(!html.includes('연락처'), 'no empty contact section');
  assert.ok(!html.includes('class="btn"'), 'no dead button');
  assert.ok(!html.includes('class="bar"'), 'no floating bar without a CTA');
});

check('plain text version carries the essentials', () => {
  const text = salesPlainText(baseInput, localSalesCopy(baseInput));
  assert.ok(text.includes('모모네 빵집'));
  assert.ok(text.includes('■ 핵심 강점'));
  assert.ok(text.includes('■ 연락처'));
  assert.ok(text.includes('전화 010-1234-5678'));
});

check('AI copy is merged without inventing extra strengths', () => {
  const copy = localSalesCopy(baseInput);
  const merged = { ...copy, strengths: copy.strengths.map((item, index) => ({ ...item, body: `설명 ${index + 1}` })) };
  const html = renderSalesSite(baseInput, merged);
  assert.ok(html.includes('설명 1'));
  assert.strictEqual((html.match(/class="item"/g) || []).length, 3, 'exactly three items');
});

const failed = results.filter(([, ok]) => !ok);
if (failed.length > 0) {
  console.log(`\n${failed.length} check(s) failed`);
  process.exit(1);
}
console.log(`\nsales site: ${results.length} checks passed`);
