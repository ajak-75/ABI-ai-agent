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
  photoUrl: 'https://example.com/shop.jpg',
  publicUrl: 'https://example.com/s/shop',
  reservationEndpoint: 'https://example.com/api/reservations?slug=shop',
  directorName: '본부장',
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
  const html = renderSalesSite(
    { ...baseInput, reservationEndpoint: undefined },
    localSalesCopy(baseInput)
  );
  assert.ok(html.includes('href="tel:01012345678"'), 'phone dials');
  assert.ok(html.includes('href="https://blog.naver.com/momobakery"'), 'naver opens');
  assert.ok(
    html.includes('href="https://booking.naver.com/booking/12/bizes/000000"'),
    'booking opens'
  );
  assert.ok(html.includes('data-copy="@momobakery"'), 'kakao id is copyable');
});

check('photo, OG card and reservation form are on the one page', () => {
  const html = renderSalesSite(baseInput, localSalesCopy(baseInput));
  assert.ok(html.includes('class="hero-photo"'), 'hero photo');
  assert.ok(html.includes('property="og:image"'), 'kakao preview image');
  assert.ok(html.includes('property="og:url"'), 'kakao preview url');
  assert.ok(html.includes('id="reserve-form"'), 'reservation form');
  assert.ok(html.includes('name="customerName"'), 'customer name field');
  assert.ok(html.includes('name="phone"'), 'phone field');
  assert.ok(html.includes('name="date"'), 'date field');
  assert.ok(html.includes('name="time"'), 'time field');
  assert.ok(!html.includes('font-size: 13px'), 'no small text');
});

check('booking link becomes the main call to action', () => {
  const html = renderSalesSite(baseInput, localSalesCopy(baseInput));
  assert.ok(html.includes('예약하기'), 'hero + sticky bar use 예약하기');
  const withoutBooking = renderSalesSite(
    { ...baseInput, booking: '', reservationEndpoint: undefined },
    localSalesCopy({ ...baseInput, booking: '' })
  );
  assert.ok(withoutBooking.includes('전화 주문 · 문의'), 'falls back to the tone CTA');
});

check('white luxury shell: paper white, one hairline system', () => {
  const html = renderSalesSite(baseInput, localSalesCopy(baseInput));
  assert.ok(html.includes('background: #FFFFFF'));
  assert.ok(html.includes('#EFEFEB'), 'hairline rules');
  assert.ok(!/linear-gradient/i.test(html), 'no glossy gradient');
});

check('industry tone changes the accent colour only', () => {
  const store = renderSalesSite(baseInput, localSalesCopy(baseInput));
  const b2b = renderSalesSite(
    { ...baseInput, tone: 'b2b' },
    localSalesCopy({ ...baseInput, tone: 'b2b' })
  );
  assert.ok(store.includes('#FADCD9'), 'store = peach');
  assert.ok(b2b.includes('#D5EFE3'), 'b2b = mint');
  assert.ok(!b2b.includes('#FADCD9'), 'no leftover peach in b2b');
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
