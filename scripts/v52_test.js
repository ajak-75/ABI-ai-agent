#!/usr/bin/env node
/** v5.2 자동 히어로 테스트: 색 자동 선택, payload 반영, 렌더링, 카드 색. */
const assert = require('node:assert');
const path = require('node:path');

const root = path.join(__dirname, '..', '.scratch');
const { heroPaletteFor, isHeroColor } = require(path.join(root, 'homepage/hero.js'));
const { buildHomepagePayload } = require(path.join(root, 'homepage/model.js'));
const {
  renderSalesSite,
  salesCardData,
  localSalesCopy,
} = require(path.join(root, 'docs/salesTemplate.js'));

let passed = 0;
function test(name, run) {
  run();
  passed += 1;
  console.log(`  ok - ${name}`);
}

const baseInput = {
  businessName: '행복빵집',
  tagline: '매일 아침 굽습니다',
  strengths: ['직접 굽습니다'],
  phone: '010-1234-5678',
  kakao: '',
  naver: '',
  booking: '',
  tone: 'store',
};

test('palette follows the trade words in the shop name', () => {
  const bakery = heroPaletteFor({ businessName: '행복빵집', tone: 'store' });
  const carwash = heroPaletteFor({ businessName: '반짝 세차장', tone: 'store' });
  const academy = heroPaletteFor({ businessName: '튼튼 영어학원', tone: 'store' });
  assert.notStrictEqual(bakery.soft, carwash.soft);
  assert.notStrictEqual(carwash.soft, academy.soft);
  for (const palette of [bakery, carwash, academy]) {
    assert.ok(isHeroColor(palette.accent));
    assert.ok(isHeroColor(palette.accentInk));
    assert.ok(isHeroColor(palette.soft));
  }
});

test('palette falls back to tone when no trade word matches', () => {
  const a = heroPaletteFor({ businessName: '아작상회', tone: 'teacher' });
  const b = heroPaletteFor({ businessName: '아작상회', tone: 'teacher' });
  assert.deepStrictEqual(a, b);
});

test('payload carries the auto hero colors', () => {
  const copy = localSalesCopy(baseInput);
  const payload = buildHomepagePayload(baseInput, copy, '사장님이 붙인 이름');
  const palette = heroPaletteFor({
    businessName: baseInput.businessName,
    tagline: baseInput.tagline,
    strengths: baseInput.strengths,
    tone: baseInput.tone,
  });
  assert.strictEqual(payload.heroAccent, palette.accent);
  assert.strictEqual(payload.heroAccentInk, palette.accentInk);
  assert.strictEqual(payload.heroSoft, palette.soft);
});

test('no photo renders the auto hero card, photo replaces it', () => {
  const copy = localSalesCopy(baseInput);
  const auto = renderSalesSite(baseInput, copy);
  assert.ok(auto.includes('hero hero-auto'));
  assert.ok(!auto.includes('hero-photo" src='));

  const withPhoto = renderSalesSite(
    { ...baseInput, photoUrl: 'https://example.com/shop.jpg' },
    copy
  );
  assert.ok(withPhoto.includes('hero-photo'));
  assert.ok(!withPhoto.includes('hero hero-auto'));
});

test('og card uses the same hero colors', () => {
  const copy = localSalesCopy(baseInput);
  const palette = heroPaletteFor({
    businessName: baseInput.businessName,
    tagline: baseInput.tagline,
    strengths: baseInput.strengths,
    tone: baseInput.tone,
  });
  const card = salesCardData(baseInput, copy, palette);
  assert.strictEqual(card.accent, palette.accent);
  assert.strictEqual(card.accentInk, palette.accentInk);
  assert.strictEqual(card.soft, palette.soft);
});

console.log(`v5.2 hero tests: ${passed} passed`);
