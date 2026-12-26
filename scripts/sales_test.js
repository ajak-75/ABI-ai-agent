#!/usr/bin/env node
/**
 * ABI v6.1.0 — 손님용 1페이지 광고페이지 오프라인 테스트.
 *
 * .scratch에 컴파일된 순수 모듈만으로 돈다(기기·네트워크·AI 없음).
 * 검사하는 것:
 *   - 링크·전화 도우미, 사장님 말 그대로의 기본 문구
 *   - 4종 아키텍처(bakery/beauty/boutique/service)와 업종 라우팅(toneFromKind)
 *   - 대표 사진 모드 custom / stock(기본 사진) / none(글자만) + 레거시 폴백
 *   - LocalBusiness JSON-LD(GEO) 유효성과 </script> 주입 차단
 *   - 사장님 입력 XSS 이스케이프, description·og 메타
 *   - 사진 자동 리사이즈 규칙(photoResize)
 */
const assert = require('assert');
const path = require('path');

const root = path.join(__dirname, '..', '.scratch');
const {
  renderSalesSite,
  localSalesCopy,
  normalizeLink,
  telHref,
  salesPlainText,
  parseMenuItems,
  priceKrw,
  resolveSalesPhoto,
  stockPhotoFor,
  STOCK_PHOTOS,
  STOCK_PHOTO_BASE,
  MAX_INLINE_PHOTO,
  ABI_CREDIT_URL,
  jsonForScript,
  localBusinessJsonLd,
} = require(path.join(root, 'docs/salesTemplate.js'));
const {
  PHOTO_RESIZE_STEPS,
  PHOTO_RETRY_TARGET,
  fitLongestSide,
  jpegDataUrl,
  isPhotoWithinLimit,
  shouldRetryPhoto,
} = require(path.join(root, 'docs/photoResize.js'));
const { toneFromKind } = require(path.join(root, 'ui/screens/salesFlowShared.js'));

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
  phone: '010-0000-0000',
  kakao: '@momobakery',
  naver: 'blog.naver.com/momobakery',
  booking: 'https://booking.naver.com/booking/12/bizes/000000',
  hours: '매일 09:00 – 19:00',
  address: '천안시 동네 골목길 12',
  menu: '소금빵 3,500원 · 바게트 4,800원 · 무화과 깜빠뉴 6,500원',
  kind: '베이커리',
  tone: 'store',
};

function render(input, photo, copyOverrides) {
  const copy = { ...localSalesCopy(input), ...(copyOverrides || {}) };
  return renderSalesSite(input, copy, photo);
}

function jsonLdOf(html) {
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(m, 'JSON-LD script block present');
  return JSON.parse(m[1]);
}

const tinyPhoto = `data:image/jpeg;base64,${'A'.repeat(2000)}`;

/* ── 도우미 ───────────────────────────────────────────────────────────── */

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
  assert.strictEqual(copy.strengths.every((item) => item.body === ''), true);
  assert.strictEqual(copy.intro, '');
});

check('menu parser: name / price / duration / 상담', () => {
  const items = parseMenuItems('소금빵 3,500원 · 에어컨 완전분해 80,000원 (2시간) · 입주 청소 상담 · 정기 케어 문의');
  assert.strictEqual(items.length, 4);
  assert.deepStrictEqual(items[0], { name: '소금빵', price: '3,500원', dur: null });
  assert.deepStrictEqual(items[1], { name: '에어컨 완전분해', price: '80,000원', dur: '2시간' });
  assert.deepStrictEqual(items[2], { name: '입주 청소', price: '상담', dur: null });
  assert.deepStrictEqual(items[3], { name: '정기 케어', price: '문의', dur: null });
  assert.deepStrictEqual(parseMenuItems(''), []);
  assert.doesNotThrow(() => parseMenuItems(undefined));
});

check('priceKrw: numeric KRW only', () => {
  assert.strictEqual(priceKrw('3,500원'), 3500);
  assert.strictEqual(priceKrw('₩55000'), 55000);
  assert.strictEqual(priceKrw('3만원'), 30000);
  assert.strictEqual(priceKrw('1.5만원'), 15000);
  assert.strictEqual(priceKrw('상담'), null);
  assert.strictEqual(priceKrw('문의'), null);
  assert.strictEqual(priceKrw(null), null);
});

/* ── 페이지 기본 ─────────────────────────────────────────────────────── */

check('page renders the owner’s answers', () => {
  const html = render(baseInput);
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('모모네 빵집'));
  assert.ok(html.includes('매일 아침 굽는 무첨가 빵'));
  baseInput.strengths.forEach((title) => assert.ok(html.includes(title), title));
  assert.ok(html.includes('010-0000-0000'));
  assert.ok(html.includes('@momobakery'));
  assert.ok(html.includes('blog.naver.com/momobakery'));
  assert.ok(html.includes('매일 09:00 – 19:00'));
  assert.ok(html.includes('천안시 동네 골목길 12'));
});

check('contact rows are real links', () => {
  const html = render(baseInput);
  assert.ok(html.includes('href="tel:01000000000"'), 'phone dials');
  assert.ok(html.includes('href="https://blog.naver.com/momobakery"'), 'naver opens');
  assert.ok(html.includes('href="https://booking.naver.com/booking/12/bizes/000000"'), 'booking opens');
  assert.ok(html.includes('매일 09:00 – 19:00'));
});

check('four architectures are truly different layouts', () => {
  const store = render(baseInput);
  const pro = render({ ...baseInput, tone: 'pro', kind: '네일 · 헤어 살롱' });
  const teacher = render({ ...baseInput, tone: 'teacher', kind: '공방 · 플라워' });
  const b2b = render({ ...baseInput, tone: 'b2b', kind: '홈케어 · 청소' });

  assert.ok(store.includes('class="page bakery" data-tone="store"'));
  assert.ok(store.includes('FRESH DAILY') && store.includes('오늘의 빵') && store.includes('m-dots'));
  assert.ok(store.includes('>전화 주문</a>'), 'espresso sticky bar CTA');

  assert.ok(pro.includes('class="page beauty" data-tone="pro"'));
  assert.ok(pro.includes('class="rail"') && pro.includes('class="arch"'));
  assert.ok(pro.includes('시술 메뉴') && pro.includes('t-no') && pro.includes('>예약 문의</a>'));

  assert.ok(teacher.includes('class="page boutique" data-tone="teacher"'));
  assert.ok(teacher.includes('Collection 01') && teacher.includes('대표 작품') && teacher.includes('text-cta'));
  assert.ok(teacher.includes('방문 · 주문 문의'));

  assert.ok(b2b.includes('class="page service" data-tone="b2b"'));
  assert.ok(b2b.includes('class="svc"') && b2b.includes('진행 순서') && b2b.includes('전화 상담하기'));
  assert.ok(b2b.includes('예상 비용'));
  assert.ok(b2b.includes('>방문 점검<') && b2b.includes('>완료 확인<'));
});

check('tone palettes come from the approved v2 sheet', () => {
  assert.ok(render(baseInput).includes('--paper:#FAF6EE'), 'bakery paper');
  assert.ok(render({ ...baseInput, tone: 'pro' }).includes('--paper:#FBF8F6'), 'beauty paper');
  assert.ok(render({ ...baseInput, tone: 'teacher' }).includes('--paper:#FFFFFF'), 'boutique white');
  assert.ok(render({ ...baseInput, tone: 'b2b' }).includes('#14212E'), 'service slate');
  assert.ok(!/linear-gradient/i.test(render(baseInput)), 'no glossy gradient');
  assert.ok(!/#7C3AED|#A78BFA|#22D3EE/i.test(render(baseInput)), 'no AI violet/neon');
});

check('service table shows 상담 / 문의 when there is no number', () => {
  const html = render({
    ...baseInput,
    tone: 'b2b',
    menu: '에어컨 완전분해 80,000원 (2시간) · 입주 청소 상담 · 정기 케어 문의',
  });
  assert.ok(html.includes('에어컨 완전분해'));
  assert.ok(html.includes('<span class="dur">2시간</span>'));
  assert.ok(html.includes('<td class="pr">80,000원</td>'));
  assert.ok(html.includes('<td class="pr alt">상담</td>'));
  assert.ok(html.includes('<td class="pr alt">문의</td>'));
});

check('service promise badges appear only when strengths exist', () => {
  const withBadges = render({ ...baseInput, tone: 'b2b' }, null, {
    strengths: [
      { title: '당일 방문', body: '' },
      { title: '정찰제', body: '' },
      { title: 'AS 보증', body: '' },
    ],
  });
  assert.ok(withBadges.includes('class="badges"') && withBadges.includes('>정찰제<'));
  const noBadges = render({ ...baseInput, tone: 'b2b', strengths: [] });
  assert.ok(!noBadges.includes('class="badges"'));
});

check('footer carries a quiet Powered by A·BI link to the studio page', () => {
  const html = render(baseInput);
  assert.ok(html.includes('Powered by <span class="abi">A·BI</span>'), 'credit line');
  assert.ok(html.includes(`href="${ABI_CREDIT_URL}"`), 'credit link');
  assert.ok(html.includes('target="_blank" rel="noopener"'), 'opens in a new window');
  assert.ok(html.includes('class="foot"'), 'footer block');
  assert.ok(html.includes('class="powered"'), 'powered line');
});

check('sticky bar only appears when there is a phone number', () => {
  assert.ok(render(baseInput).includes('class="bar"'));
  const without = render({ ...baseInput, phone: '' });
  assert.ok(!without.includes('class="bar"'), 'no floating bar without a phone');
  assert.ok(!without.includes('class="pill"'), 'no dead booking pill');
  assert.ok(!without.includes('class="cta"'), 'no dead service CTA');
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
  const html = render(bare);
  assert.ok(html.includes('이름만 있는 가게'));
  assert.ok(!html.includes('<section class="info">'), 'no empty info section');
  assert.ok(!html.includes('<table class="svc">'), 'no empty service table');
  assert.ok(html.includes('class="nophoto"') === false, 'stock photo still used by default');
});

/* ── 대표 사진 모드 ──────────────────────────────────────────────────── */

check('default (no photo, no mode) automatically shows the curated stock photo', () => {
  for (const tone of ['store', 'pro', 'teacher', 'b2b']) {
    const html = render({ ...baseInput, tone });
    const stock = STOCK_PHOTOS[tone];
    assert.ok(stock.url.startsWith(`${STOCK_PHOTO_BASE}/`), `${tone} url`);
    assert.ok(html.includes(`src="${stock.url}"`), `${tone} stock img`);
    // v6.1.1 — og:image는 1200×630 JPEG 한 장(stock/*.jpg). 카톡 스크래퍼 호환.
    assert.ok(html.includes(`<meta property="og:image" content="${stock.ogUrl}">`), `${tone} og:image`);
    assert.ok(stock.ogUrl.endsWith('.jpg'), `${tone} og:image jpeg`);
    assert.strictEqual((html.match(/property="og:image"/g) || []).length, 1, `${tone} single og:image`);
    assert.ok(html.includes('<meta property="og:image:width" content="1200">'), `${tone} og:image:width`);
    assert.ok(html.includes('<meta property="og:image:height" content="630">'), `${tone} og:image:height`);
    assert.ok(html.includes('<html lang="ko" translate="no" class="notranslate">'), `${tone} translate lock`);
    assert.ok(html.includes('<meta name="google" content="notranslate">'), `${tone} google notranslate`);
    assert.ok(!/class="[^"]*\bnophoto\b/.test(html), `${tone} not nophoto`);
  }
  assert.strictEqual(STOCK_PHOTOS.store.key, 'bakery');
  assert.strictEqual(STOCK_PHOTOS.pro.key, 'beauty');
  assert.strictEqual(STOCK_PHOTOS.teacher.key, 'boutique');
  assert.strictEqual(STOCK_PHOTOS.b2b.key, 'service');
  assert.strictEqual(stockPhotoFor('store').url, 'https://abi-biz.pages.dev/stock/bakery.webp');
});

check('photoMode none → html.nophoto, zero images, no og:image', () => {
  const html = render({ ...baseInput, photoMode: 'none' }, tinyPhoto);
  assert.ok(html.includes('<html lang="ko" translate="no" class="notranslate nophoto">'));
  assert.ok(!/<img\s/i.test(html), 'no img tag at all');
  assert.ok(!html.includes('abi-biz.pages.dev/stock/'), 'no stock photo url');
  assert.ok(!html.includes('og:image'), 'no og:image');
  assert.ok(html.includes('FRESH DAILY'), 'typographic fallback in place');
});

check('photoMode stock ignores a custom photo and uses the industry photo', () => {
  const html = render({ ...baseInput, photoMode: 'stock' }, tinyPhoto);
  assert.ok(html.includes(`src="${STOCK_PHOTOS.store.url}"`));
  assert.ok(!html.includes(tinyPhoto), 'custom photo not embedded');
  assert.ok(!html.includes('class="nophoto"'));
});

check('photoMode custom embeds the owner’s photo (no stock, no nophoto)', () => {
  const html = render({ ...baseInput, photoMode: 'custom' }, tinyPhoto);
  assert.ok(html.includes(`src="${tinyPhoto}"`), 'custom photo embedded');
  assert.ok(!html.includes(`src="${STOCK_PHOTOS.store.url}"`), 'stock not used');
  assert.ok(!html.includes('class="nophoto"'));
  assert.ok(!html.includes('og:image'), 'no data-URI og:image');
});

check('legacy call with photo (no photoMode) still embeds the photo', () => {
  const html = render(baseInput, tinyPhoto);
  assert.ok(html.includes(`src="${tinyPhoto}"`));
  assert.ok(!html.includes('class="nophoto"'));
});

check('custom photo that is missing/oversized/unreadable falls back to stock', () => {
  const missing = render({ ...baseInput, photoMode: 'custom' }, null);
  assert.ok(missing.includes(`src="${STOCK_PHOTOS.store.url}"`), 'missing → stock');
  const huge = render({ ...baseInput, photoMode: 'custom' }, `data:image/jpeg;base64,${'A'.repeat(700000)}`);
  assert.ok(huge.includes(`src="${STOCK_PHOTOS.store.url}"`), 'oversized → stock');
  assert.ok(!huge.includes('A'.repeat(700000)), 'oversized photo not embedded');
  const bogus = render({ ...baseInput, photoMode: 'custom' }, 'data:text/html;base64,AAAA');
  assert.ok(bogus.includes(`src="${STOCK_PHOTOS.store.url}"`), 'non-image → stock');
  assert.ok(!bogus.includes('data:text/html'), 'bogus data url rejected');
  const legacyHuge = render(baseInput, `data:image/jpeg;base64,${'A'.repeat(700000)}`);
  assert.ok(legacyHuge.includes(`src="${STOCK_PHOTOS.store.url}"`), 'legacy oversized → stock');
});

check('resolveSalesPhoto returns the expected mode/src table', () => {
  assert.deepStrictEqual(
    { mode: resolveSalesPhoto({ tone: 'store' }, null).mode, src: resolveSalesPhoto({ tone: 'store' }, null).src },
    { mode: 'stock', src: STOCK_PHOTOS.store.url }
  );
  assert.strictEqual(resolveSalesPhoto({ tone: 'store', photoMode: 'none' }, tinyPhoto).mode, 'none');
  assert.strictEqual(resolveSalesPhoto({ tone: 'store', photoMode: 'custom' }, tinyPhoto).mode, 'custom');
  assert.strictEqual(resolveSalesPhoto({ tone: 'store', photoMode: 'custom' }, null).mode, 'stock');
  assert.strictEqual(resolveSalesPhoto({ tone: 'pro', photoMode: 'stock' }, tinyPhoto).src, STOCK_PHOTOS.pro.url);
});

/* ── GEO: LocalBusiness JSON-LD + 메타 ──────────────────────────────── */

check('JSON-LD is valid LocalBusiness with industry-mapped type and fields', () => {
  const bakery = jsonLdOf(render(baseInput));
  assert.strictEqual(bakery['@context'], 'https://schema.org');
  assert.strictEqual(bakery['@type'], 'Bakery');
  assert.strictEqual(bakery.name, '모모네 빵집');
  assert.strictEqual(bakery.description, '매일 아침 굽는 무첨가 빵');
  assert.strictEqual(bakery.telephone, '010-0000-0000');
  assert.strictEqual(bakery.openingHours, '매일 09:00 – 19:00');
  assert.strictEqual(bakery.address['@type'], 'PostalAddress');
  assert.strictEqual(bakery.address.addressCountry, 'KR');
  assert.strictEqual(bakery.address.streetAddress, '천안시 동네 골목길 12');
  assert.strictEqual(bakery.image, STOCK_PHOTOS.store.url);

  assert.strictEqual(jsonLdOf(render({ ...baseInput, tone: 'pro' }))['@type'], 'BeautySalon');
  assert.strictEqual(jsonLdOf(render({ ...baseInput, tone: 'teacher' }))['@type'], 'Store');
  assert.strictEqual(jsonLdOf(render({ ...baseInput, tone: 'b2b' }))['@type'], 'LocalBusiness');
});

check('JSON-LD offer catalog carries numeric KRW prices only', () => {
  const ld = jsonLdOf(render({ ...baseInput, menu: '소금빵 3,500원 · 시그니처 케어 55,000원 · 상담 문의' }));
  assert.strictEqual(ld.hasOfferCatalog['@type'], 'OfferCatalog');
  const offers = ld.hasOfferCatalog.itemListElement;
  assert.strictEqual(offers.length, 2, 'only numeric prices become offers');
  assert.strictEqual(offers[0]['@type'], 'Offer');
  assert.strictEqual(offers[0].price, '3500');
  assert.strictEqual(offers[0].priceCurrency, 'KRW');
  assert.strictEqual(offers[0].itemOffered.name, '소금빵');
  assert.strictEqual(offers[1].price, '55000');
  assert.strictEqual(offers[1].itemOffered['@type'], 'MenuItem');
  const svc = jsonLdOf(render({ ...baseInput, tone: 'b2b', menu: '에어컨 80,000원' }));
  assert.strictEqual(svc.hasOfferCatalog.itemListElement[0].itemOffered['@type'], 'Service');
});

check('JSON-LD image only when the stock URL is used (no data URI)', () => {
  const none = jsonLdOf(render({ ...baseInput, photoMode: 'none' }));
  assert.strictEqual(none.image, undefined);
  const custom = jsonLdOf(render({ ...baseInput, photoMode: 'custom' }, tinyPhoto));
  assert.strictEqual(custom.image, undefined);
});

check('JSON-LD escapes </script> injection and stays parseable', () => {
  const nasty = {
    ...baseInput,
    businessName: '</script><script>alert(1)</script>빵집',
    tagline: 'a & b < c > d',
  };
  const html = render(nasty);
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(m, 'json-ld block exists');
  assert.ok(!m[1].includes('</script>'), 'no raw closing script inside json');
  assert.ok(m[1].includes('\\u003c'), 'escaped with \\u003c');
  const parsed = JSON.parse(m[1]);
  assert.strictEqual(parsed.name, nasty.businessName);
  assert.strictEqual(parsed.description, nasty.tagline);
  assert.strictEqual(jsonForScript({ x: '</script>' }).includes('</script>'), false);
  // 페이지 전체에 주입된 script는 JSON-LD 하나와 nophoto 스크립트 뿐이어야 한다.
  assert.strictEqual((html.match(/<script/g) || []).length, 2, 'no injected extra script tag');
});

check('description and Open Graph meta are populated', () => {
  const html = render(baseInput);
  assert.ok(html.includes('<meta name="description" content="매일 아침 굽는 무첨가 빵">'));
  assert.ok(html.includes('<meta property="og:title" content="모모네 빵집 — 매일 아침 굽는 무첨가 빵">'));
  assert.ok(html.includes('<meta property="og:description" content="매일 아침 굽는 무첨가 빵">'));
  assert.ok(html.includes('<meta property="og:type" content="website">'));
  const noTag = render({ ...baseInput, tagline: '' });
  assert.ok(noTag.includes('<meta name="description" content="모모네 빵집">'));
});

/* ── XSS ─────────────────────────────────────────────────────────────── */

check('owner input is escaped in every architecture, never executed', () => {
  const dirty = {
    ...baseInput,
    businessName: '<script>alert(1)</script>빵집',
    tagline: '"><img src=x onerror=alert(1)>',
    intro: '<svg onload=alert(1)>',
    address: '<b onmouseover=alert(1)>주소</b>',
    phone: '010-0000-0000"><script>alert(2)</script>',
    hours: '<i>시간</i>',
    menu: '<b>3,500원</b> · <script>alert(3)</script>',
    kind: '<u>베이커리</u>',
    kakao: '<img src=y onerror=alert(4)>',
    naver: 'https://evil.test/"><script>alert(5)</script>',
    booking: '"><iframe src=javascript:alert(6)>',
    strengths: ['<b>강점</b>'],
  };
  const copy = {
    headline: dirty.businessName,
    tagline: dirty.tagline,
    intro: dirty.intro,
    strengths: [{ title: '<b>강점</b>', body: '' }],
    closing: '</p><script>alert(7)</script>',
  };
  for (const tone of ['store', 'pro', 'teacher', 'b2b']) {
    const html = renderSalesSite({ ...dirty, tone }, copy, null);
    assert.ok(!html.includes('<script>alert('), `${tone}: injected script`);
    assert.ok(!html.includes('<img src=x'), `${tone}: injected img`);
    assert.ok(!html.includes('<svg onload'), `${tone}: injected svg`);
    assert.ok(!html.includes('<iframe'), `${tone}: injected iframe`);
    assert.ok(!html.includes('<b onmouseover'), `${tone}: injected attribute`);
    assert.ok(html.includes('&lt;script&gt;') || html.includes('&lt;b&gt;'), `${tone}: shown as text`);
    assert.ok(html.includes('&quot;&gt;&lt;img'), `${tone}: quotes escaped`);
  }
});

/* ── 사진 자동 리사이즈 규칙 ─────────────────────────────────────────── */

check('photo resize steps: 1200/0.78 → 960/0.68 → 800/0.6', () => {
  assert.deepStrictEqual(PHOTO_RESIZE_STEPS[0], { maxSide: 1200, quality: 0.78 });
  assert.deepStrictEqual(PHOTO_RESIZE_STEPS[1], { maxSide: 960, quality: 0.68 });
  assert.deepStrictEqual(PHOTO_RESIZE_STEPS[2], { maxSide: 800, quality: 0.6 });
  assert.strictEqual(MAX_INLINE_PHOTO, 620000);
  assert.ok(PHOTO_RETRY_TARGET <= MAX_INLINE_PHOTO, 'retry target stays under the inline limit');
});

check('fitLongestSide keeps aspect ratio and only shrinks', () => {
  assert.deepStrictEqual(fitLongestSide(4000, 3000, 1200), { width: 1200, height: 900 });
  assert.deepStrictEqual(fitLongestSide(3000, 4000, 1200), { width: 900, height: 1200 });
  assert.strictEqual(fitLongestSide(1000, 800, 1200), null);
  assert.strictEqual(fitLongestSide(0, 800, 1200), null);
  assert.strictEqual(fitLongestSide(Number.NaN, 800, 1200), null);
  const fit = fitLongestSide(4032, 3024, 1200);
  assert.strictEqual(Math.max(fit.width, fit.height), 1200);
});

check('data URL limit and retry decisions', () => {
  const url = jpegDataUrl('A'.repeat(100));
  assert.ok(url.startsWith('data:image/jpeg;base64,'));
  assert.ok(isPhotoWithinLimit(url));
  assert.ok(!isPhotoWithinLimit(`data:text/html;base64,${'A'.repeat(100)}`));
  assert.ok(!isPhotoWithinLimit(jpegDataUrl('A'.repeat(MAX_INLINE_PHOTO))), 'too long');
  assert.ok(isPhotoWithinLimit(jpegDataUrl('A'.repeat(Math.floor(PHOTO_RETRY_TARGET * 0.5)))));
  // 580KB 이하 → 첫 단계에서 끝
  assert.strictEqual(shouldRetryPhoto(PHOTO_RETRY_TARGET - 1, 0), false);
  // 580KB 초과 → 더 작은 단계가 남아 있으면 재시도
  assert.strictEqual(shouldRetryPhoto(PHOTO_RETRY_TARGET + 1, 0), true);
  assert.strictEqual(shouldRetryPhoto(PHOTO_RETRY_TARGET + 1, 1), true);
  // 마지막 단계면 더 시도하지 않는다
  assert.strictEqual(shouldRetryPhoto(PHOTO_RETRY_TARGET + 1, PHOTO_RESIZE_STEPS.length - 1), false);
});

/* ── 업종 라우팅 (toneFromKind) ──────────────────────────────────────── */

check('toneFromKind routes each industry to the right architecture', () => {
  const cases = [
    ['베이커리', 'store'],
    ['빵집', 'store'],
    ['카페', 'store'],
    ['커피숍', 'store'],
    ['디저트 카페', 'store'],
    ['식당', 'store'],
    ['음식점', 'store'],
    ['맛집', 'store'],
    ['네일', 'pro'],
    ['헤어살롱', 'pro'],
    ['미용실', 'pro'],
    ['피부관리', 'pro'],
    ['에스테틱', 'pro'],
    ['왁싱', 'pro'],
    ['속눈썹', 'pro'],
    ['살롱', 'pro'],
    ['메이크업', 'pro'],
    ['뷰티', 'pro'],
    ['공방', 'teacher'],
    ['플라워', 'teacher'],
    ['꽃집', 'teacher'],
    ['도자기', 'teacher'],
    ['세라믹', 'teacher'],
    ['부티크', 'teacher'],
    ['소품샵', 'teacher'],
    ['의류', 'teacher'],
    ['편집샵', 'teacher'],
    ['클래스', 'teacher'],
    ['스튜디오', 'teacher'],
    ['선생', 'teacher'],
    ['레슨', 'teacher'],
    ['청소', 'b2b'],
    ['수리', 'b2b'],
    ['홈케어', 'b2b'],
    ['에어컨', 'b2b'],
    ['배관', 'b2b'],
    ['방역', 'b2b'],
    ['이사', 'b2b'],
    ['인테리어', 'b2b'],
    ['세무', 'b2b'],
    ['법무', 'b2b'],
    ['노무', 'b2b'],
    ['보험', 'b2b'],
    ['학원', 'b2b'],
    ['케어', 'b2b'],
    ['시공', 'b2b'],
    ['설치', 'b2b'],
    ['업체', 'b2b'],
    ['B2B', 'b2b'],
    ['', 'store'],
  ];
  for (const [kind, expected] of cases) {
    assert.strictEqual(toneFromKind(kind), expected, `${kind} → ${expected}`);
  }
});

/* ── 문구·순수 텍스트 ───────────────────────────────────────────────── */

check('AI copy: intro, closing and strength bodies render', () => {
  const copy = {
    headline: '모모네 빵집',
    tagline: '매일 아침 굽는 무첨가 빵',
    intro: '소금빵과 깜빠뉴를 매일 아침 굽습니다.',
    strengths: [
      { title: '매일 아침 직접 굽습니다', body: '설명 1' },
      { title: '주차·포장이 편합니다', body: '설명 2' },
      { title: '예약 손님은 대기 없이', body: '설명 3' },
    ],
    closing: '매일 아침 7시 반, 첫 빵이 나옵니다.',
  };
  const html = renderSalesSite(baseInput, copy, null);
  assert.ok(html.includes('소금빵과 깜빠뉴를 매일 아침 굽습니다.'));
  assert.ok(html.includes('매일 아침 7시 반, 첫 빵이 나옵니다.'));
  assert.strictEqual((html.match(/class="s-n"/g) || []).length, 3, 'exactly three strengths');
});

check('plain text version carries the essentials', () => {
  const text = salesPlainText(baseInput, localSalesCopy(baseInput));
  assert.ok(text.includes('모모네 빵집'));
  assert.ok(text.includes('■ 핵심 강점'));
  assert.ok(text.includes('■ 연락처'));
  assert.ok(text.includes('전화 010-0000-0000'));
  assert.ok(text.includes('대표 메뉴 소금빵 3,500원'));
});

check('promo-card palette helpers stay compatible', () => {
  const ld = localBusinessJsonLd(
    { ...baseInput, tone: 'store' },
    localSalesCopy(baseInput),
    resolveSalesPhoto({ tone: 'store' }, null)
  );
  assert.strictEqual(ld['@type'], 'Bakery');
});

const failed = results.filter(([, ok]) => !ok);
if (failed.length > 0) {
  console.log(`\n${failed.length} check(s) failed`);
  process.exit(1);
}
console.log(`\nsales site v6.1: ${results.length} checks passed`);
