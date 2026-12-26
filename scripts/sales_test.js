#!/usr/bin/env node
/**
 * ABI v6.2.1 — 손님용 1페이지 광고페이지 오프라인 테스트.
 *
 * .scratch에 컴파일된 순수 모듈만으로 돈다(기기·네트워크·AI 없음).
 * 검사하는 것:
 *   - 링크·전화 도우미, 사장님 말 그대로의 기본 문구
 *   - 4종 5단락 랜딩 구조(히어로 → 스토리·약속 → 갤러리·BEST 메뉴판 → FAQ → 방문·마감)
 *     와 업종 라우팅(toneFromKind)
 *   - 대표 사진 모드 custom / stock(기본 사진) / none(글자만) + 갤러리 2장 + 레거시 폴백
 *   - LocalBusiness + FAQPage JSON-LD(GEO) — 화면 FAQ 문답과 글자까지 일치, </script> 주입 차단
 *   - 지도 버튼은 주소가 있을 때만(가짜 주소 링크 0)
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
  galleryPhotosFor,
  STOCK_PHOTOS,
  GALLERY_PHOTOS,
  salesFaqFor,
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

function jsonLdRoot(html) {
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(m, 'JSON-LD script block present');
  return JSON.parse(m[1]);
}

/** v6.2 — @graph: [LocalBusiness, FAQPage] */
function jsonLdOf(html) {
  const root = jsonLdRoot(html);
  assert.strictEqual(root['@context'], 'https://schema.org');
  assert.ok(Array.isArray(root['@graph']), 'graph array');
  return root['@graph'];
}

function faqLdOf(html) {
  const graph = jsonLdOf(html);
  const faq = graph.find((node) => node['@type'] === 'FAQPage');
  assert.ok(faq, 'FAQPage node present');
  return faq;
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

check('four architectures share the 5-section landing spine with distinct hero identities', () => {
  const store = render(baseInput);
  const pro = render({ ...baseInput, tone: 'pro', kind: '네일 · 헤어 살롱' });
  const teacher = render({ ...baseInput, tone: 'teacher', kind: '공방 · 플라워' });
  const b2b = render({ ...baseInput, tone: 'b2b', kind: '홈케어 · 청소' });

  // 01 — 페이지 클래스(호스팅 decorate() 가 읽는 이름)
  assert.ok(store.includes('class="page bakery" data-tone="store"'));
  assert.ok(pro.includes('class="page beauty" data-tone="pro"'));
  assert.ok(teacher.includes('class="page boutique" data-tone="teacher"'));
  assert.ok(b2b.includes('class="page service" data-tone="b2b"'));

  for (const [name, html] of [['store', store], ['pro', pro], ['teacher', teacher], ['b2b', b2b]]) {
    // 5단락: 히어로·인용 스트립·약속 3·갤러리·BEST 메뉴판·FAQ 3문·사실 표·지도·마감 카드
    assert.ok(html.includes('class="pull"') && html.includes('class="pull-text"'), `${name}: quote strip`);
    assert.strictEqual((html.match(/class="p-no"/g) || []).length, 3, `${name}: three promises`);
    assert.ok(html.includes('class="gallery"'), `${name}: 2-col gallery`);
    assert.ok(html.includes('class="badge">BEST<'), `${name}: BEST mark on first item`);
    assert.ok(
      html.includes('class="m-dots"') || html.includes('<table class="svc"'),
      `${name}: price leaders (dotted board or service table)`
    );
    assert.strictEqual((html.match(/<details/g) || []).length, 3, `${name}: three FAQ items`);
    assert.ok(/<details open>/.test(html), `${name}: first FAQ open`);
    assert.ok(html.includes('class="facts"'), `${name}: visit facts`);
    assert.ok(html.includes('class="map-row"'), `${name}: map buttons`);
    assert.ok(html.includes('class="invite"'), `${name}: closing invite card`);
    assert.ok(html.includes('class="powered"'), `${name}: credit`);
    assert.ok(html.includes('class="bar"'), `${name}: sticky phone bar`);
  }

  // 업종 고유 히어로 아이덴티티
  assert.ok(store.includes('Fresh Daily') && store.includes('오늘의 빵') && store.includes('class="hero-photo"'));
  assert.ok(store.includes('>전화 주문</a>'), 'espresso sticky bar CTA');

  assert.ok(pro.includes('class="rail"') && pro.includes('class="arch"') && pro.includes('class="arch-mark"'));
  assert.ok(pro.includes('시술 메뉴') && pro.includes('>예약 문의</a>'));

  assert.ok(teacher.includes('Collection 01') && teacher.includes('대표 작품') && teacher.includes('class="mat"'));
  assert.ok(teacher.includes('방문 · 주문 문의'));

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

check('promise chips use the owner’s strengths, or honest industry defaults when empty', () => {
  const withChips = render({ ...baseInput, tone: 'b2b' }, null, {
    strengths: [
      { title: '당일 방문', body: '' },
      { title: '정찰제', body: '' },
      { title: 'AS 보증', body: '' },
    ],
  });
  assert.ok(withChips.includes('class="chips"') && withChips.includes('>정찰제<'));
  // 강점이 없으면 업종 기본 약속(수상·별점·후기 아님)으로 채운다.
  const noChips = render({ ...baseInput, tone: 'b2b', strengths: [] });
  assert.ok(noChips.includes('class="chips"') && noChips.includes('>투명한 견적<'));
  assert.ok(!/별점|리뷰|후기 [0-9]|수상|1위/.test(noChips), 'no fabricated awards/ratings/reviews');
});

check('footer carries a quiet Powered by A·BI link to the studio page', () => {
  const html = render(baseInput);
  assert.ok(html.includes('Powered by <span class="abi">A·BI</span>'), 'credit line');
  assert.ok(html.includes(`href="${ABI_CREDIT_URL}"`), 'credit link');
  assert.ok(html.includes('target="_blank" rel="noopener"'), 'opens in a new window');
  assert.ok(html.includes('class="foot"'), 'footer block');
  assert.ok(html.includes('class="powered"'), 'powered line');
});

check('sticky bar and phone CTA disappear cleanly when there is no phone number', () => {
  for (const tone of ['store', 'pro', 'teacher', 'b2b']) {
    assert.ok(render({ ...baseInput, tone }).includes('class="bar"'), `${tone} bar with phone`);
    const without = render({ ...baseInput, tone, phone: '', booking: '' });
    assert.ok(!without.includes('class="bar"'), `${tone}: no floating bar without a phone`);
    assert.ok(!without.includes('tel:'), `${tone}: no dead tel link`);
    assert.ok(!without.includes('class="inv-cta"'), `${tone}: no dead invite CTA`);
    assert.ok(without.includes('hero-cta single'), `${tone}: single secondary CTA in hero`);
    // 예약 링크가 있으면 전화 대신 예약으로 안내한다.
    const viaBooking = render({ ...baseInput, tone, phone: '' });
    assert.ok(viaBooking.includes('class="inv-cta" href="https://booking.naver.com/booking/12/bizes/000000"'), `${tone}: booking invite`);
  }
});

check('empty page still renders without broken sections and never links a dummy address', () => {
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
  assert.ok(!html.includes('<dl class="facts">'), 'no empty facts table');
  assert.ok(!html.includes('<table class="svc">'), 'no empty service table');
  assert.ok(!html.includes('class="map-row"'), 'no map buttons without an address');
  assert.ok(!html.includes('map.naver.com'), 'no naver map link without an address');
  assert.ok(!html.includes('map.kakao.com'), 'no kakao map link without an address');
  assert.ok(html.includes('class="nophoto"') === false, 'stock photo still used by default');
  assert.ok(html.includes('class="invite"'), 'closing invite card still renders');
  assert.ok(html.includes('class="chipDefaults"') === false);
  assert.ok(html.includes('>1:1 상담<'), 'industry chip defaults fill empty strengths');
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
  assert.ok(html.includes('<p class="eyebrow">Fresh Daily · 베이커리</p>'), 'typographic hero in place');
  assert.ok(!html.includes('class="gallery"'), 'gallery omitted in text-only mode');
  assert.ok(html.includes('class="board"') && html.includes('class="pull"') && html.includes('class="invite"'), 'story + menu + faq + visit remain');
});

check('photoMode stock ignores a custom photo and uses the industry photo', () => {
  const html = render({ ...baseInput, photoMode: 'stock' }, tinyPhoto);
  assert.ok(html.includes(`src="${STOCK_PHOTOS.store.url}"`));
  assert.ok(!html.includes(tinyPhoto), 'custom photo not embedded');
  assert.ok(!html.includes('class="nophoto"'));
});

check('photoMode custom embeds the owner’s photo as hero and keeps the stock gallery cohesive', () => {
  const html = render({ ...baseInput, photoMode: 'custom' }, tinyPhoto);
  assert.ok(html.includes(`src="${tinyPhoto}"`), 'custom photo embedded');
  assert.ok(!html.includes(`src="${STOCK_PHOTOS.store.url}"`), 'stock hero not used');
  assert.ok(html.includes(`src="${GALLERY_PHOTOS.store[0].url}"`), 'gallery 1 stays full');
  assert.ok(html.includes(`src="${GALLERY_PHOTOS.store[1].url}"`), 'gallery 2 stays full');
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

check('JSON-LD @graph carries the industry-subtype business + FAQPage and the real fields', () => {
  const graph = jsonLdOf(render(baseInput));
  const bakery = graph[0];
  assert.strictEqual(bakery['@type'], 'Bakery');
  assert.strictEqual(bakery.name, '모모네 빵집');
  assert.strictEqual(bakery.description, '매일 아침 굽는 무첨가 빵');
  assert.strictEqual(bakery.telephone, '010-0000-0000');
  assert.strictEqual(bakery.openingHours, '매일 09:00 – 19:00');
  assert.strictEqual(bakery.address['@type'], 'PostalAddress');
  assert.strictEqual(bakery.address.addressCountry, 'KR');
  assert.strictEqual(bakery.address.streetAddress, '천안시 동네 골목길 12');
  assert.deepStrictEqual(bakery.image, [
    STOCK_PHOTOS.store.url,
    GALLERY_PHOTOS.store[0].url,
    GALLERY_PHOTOS.store[1].url,
  ]);
  assert.ok(graph.some((node) => node['@type'] === 'FAQPage'), 'FAQPage node in graph');

  assert.strictEqual(jsonLdOf(render({ ...baseInput, tone: 'pro' }))[0]['@type'], 'BeautySalon');
  assert.strictEqual(jsonLdOf(render({ ...baseInput, tone: 'teacher' }))[0]['@type'], 'Store');
  assert.strictEqual(jsonLdOf(render({ ...baseInput, tone: 'b2b' }))[0]['@type'], 'ProfessionalService');
});

check('JSON-LD menu data carries numeric KRW prices only (Bakery.hasMenu · others OfferCatalog)', () => {
  const bakery = jsonLdOf(render(baseInput))[0];
  const menu = bakery.hasMenu;
  assert.strictEqual(menu['@type'], 'Menu');
  assert.strictEqual(menu.hasMenuItem.length, 3);
  assert.strictEqual(menu.hasMenuItem[0]['@type'], 'MenuItem');
  assert.strictEqual(menu.hasMenuItem[0].name, '소금빵');
  assert.strictEqual(menu.hasMenuItem[0].offers.price, '3500');
  assert.strictEqual(menu.hasMenuItem[0].offers.priceCurrency, 'KRW');
  assert.strictEqual(menu.hasMenuItem[1].offers.price, '4800');

  const numericOnly = jsonLdOf(render({ ...baseInput, menu: '소금빵 3,500원 · 상담 문의' }))[0];
  assert.strictEqual(numericOnly.hasMenu.hasMenuItem.length, 1, 'only numeric prices become offers');

  const pro = jsonLdOf(render({ ...baseInput, tone: 'pro', menu: '시그니처 케어 55,000원' }))[0];
  assert.strictEqual(pro.hasOfferCatalog['@type'], 'OfferCatalog');
  assert.strictEqual(pro.hasOfferCatalog.itemListElement[0]['@type'], 'Offer');
  assert.strictEqual(pro.hasOfferCatalog.itemListElement[0].price, '55000');
  assert.strictEqual(pro.hasOfferCatalog.itemListElement[0].itemOffered['@type'], 'Service');
  const teacher = jsonLdOf(render({ ...baseInput, tone: 'teacher', menu: '세라믹 컵 32,000원' }))[0];
  assert.strictEqual(teacher.hasOfferCatalog.itemListElement[0].itemOffered['@type'], 'Product');
  const svc = jsonLdOf(render({ ...baseInput, tone: 'b2b', menu: '에어컨 80,000원' }))[0];
  assert.strictEqual(svc.hasOfferCatalog.itemListElement[0].itemOffered['@type'], 'Service');
});

check('JSON-LD image only when the stock URLs are used (no data URI)', () => {
  const none = jsonLdOf(render({ ...baseInput, photoMode: 'none' }))[0];
  assert.strictEqual(none.image, undefined);
  const custom = jsonLdOf(render({ ...baseInput, photoMode: 'custom' }, tinyPhoto))[0];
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
  const biz = parsed['@graph'][0];
  assert.strictEqual(biz.name, nasty.businessName);
  assert.strictEqual(biz.description, nasty.tagline);
  assert.ok(parsed['@graph'].some((node) => node['@type'] === 'FAQPage'));
  assert.strictEqual(jsonForScript({ x: '</script>' }).includes('</script>'), false);
  // 페이지 전체에 주입된 script는 JSON-LD · nophoto 스크립트 · 미니 영업본부장 스크립트 셋뿐이어야 한다.
  assert.strictEqual((html.match(/<script/g) || []).length, 3, 'no injected extra script tag');
});

check('FAQPage JSON-LD matches the rendered FAQ text verbatim in all 4 industries', () => {
  for (const tone of ['store', 'pro', 'teacher', 'b2b']) {
    const html = render({ ...baseInput, tone });
    const ld = faqLdOf(html);
    const items = salesFaqFor(tone);
    assert.strictEqual(items.length, 3);
    assert.strictEqual(ld.mainEntity.length, 3);
    items.forEach((item, i) => {
      assert.strictEqual(ld.mainEntity[i]['@type'], 'Question');
      assert.strictEqual(ld.mainEntity[i].name, item.q, `${tone} Q${i}`);
      assert.strictEqual(ld.mainEntity[i].acceptedAnswer['@type'], 'Answer');
      assert.strictEqual(ld.mainEntity[i].acceptedAnswer.text, item.a, `${tone} A${i}`);
      assert.ok(html.includes(`<span class="qt">${item.q}</span>`), `${tone} Q${i} rendered`);
      assert.ok(html.includes(`<span class="a">A.</span> ${item.a}</p>`), `${tone} A${i} rendered`);
    });
  }
});

check('map buttons render only with a real address, URL-encoded, opening in a new window', () => {
  const enc = encodeURIComponent('천안시 동네 골목길 12');
  for (const tone of ['store', 'pro', 'teacher', 'b2b']) {
    const withAddr = render({ ...baseInput, tone });
    assert.ok(
      withAddr.includes(`href="https://map.naver.com/p/search/${enc}" target="_blank" rel="noopener"`),
      `${tone} naver map`
    );
    assert.ok(
      withAddr.includes(`href="https://map.kakao.com/link/search/${enc}" target="_blank" rel="noopener"`),
      `${tone} kakao map`
    );
    assert.strictEqual((withAddr.match(/class="map-btn"/g) || []).length, 2, `${tone}: two map buttons`);
    const blank = render({ ...baseInput, tone, address: '' });
    assert.ok(!blank.includes('class="map-row"'), `${tone}: hidden without address`);
    assert.ok(!blank.includes('map.naver.com') && !blank.includes('map.kakao.com'), `${tone}: no dummy map links`);
  }
});

check('auto-filled default copy stays honest (no awards, ratings or reviews) in all 4 industries', () => {
  for (const tone of ['store', 'pro', 'teacher', 'b2b']) {
    const html = renderSalesSite(
      { ...baseInput, tone, strengths: [], menu: '', address: '', hours: '', phone: '', kakao: '', naver: '', booking: '' },
      { headline: '이름만 있는 가게', tagline: '', intro: '', strengths: [], closing: '' },
      null
    );
    assert.ok(!/별점|리뷰|후기|수상|1위|베스트셀러/.test(html), `${tone}: no fabricated claims`);
    assert.ok(html.includes('class="pull"'), `${tone}: pull quote auto-filled`);
    assert.strictEqual((html.match(/class="p-no"/g) || []).length, 3, `${tone}: 3 promises auto-filled`);
    assert.strictEqual((html.match(/<details/g) || []).length, 3, `${tone}: FAQ auto-filled`);
    assert.strictEqual((html.match(/class="m-dots"/g) || []).length, 0, `${tone}: no invented prices`);
  }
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
  assert.strictEqual((html.match(/class="p-no"/g) || []).length, 3, 'exactly three promises');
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
  assert.strictEqual(ld['@graph'][0]['@type'], 'Bakery');
});

/* ── v6.2.1: 고유 주소 복사 · tel target=_top · 미니 영업본부장 · 강점/예약/주차/FAQ ── */

check('v6.2.1: every tel: link opens the dialer at top level (target="_top")', () => {
  for (const tone of ['store', 'pro', 'teacher', 'b2b']) {
    const html = render({ ...baseInput, tone, reserve: 'yes', parking: 'yes' });
    const telLinks = html.match(/<a\b[^>]*href="tel:[^"]*"[^>]*>/g) || [];
    assert.ok(telLinks.length >= 5, `${tone}: hero CTA · facts · invite · bar · director (got ${telLinks.length})`);
    for (const link of telLinks) {
      assert.ok(/target="_top"/.test(link), `${tone}: target=_top missing → ${link}`);
    }
    const noPhone = render({ ...baseInput, tone, phone: '' });
    assert.ok(!/href="tel:/.test(noPhone), `${tone}: no tel links without phone`);
    assert.ok(!/class="abi-q abi-call"/.test(noPhone), `${tone}: no call button without phone`);
  }
});

check('v6.2.1: FAQ hides reservation/parking guidance when unselected (no promise without confirmation)', () => {
  for (const tone of ['store', 'pro', 'teacher', 'b2b']) {
    const html = render({ ...baseInput, tone });
    const items = salesFaqFor(tone);
    assert.strictEqual(items.length, 3);
    for (const item of items) {
      assert.ok(!/예약/.test(item.q), `${tone}: unselected reserve question leaked: ${item.q}`);
      assert.ok(!/주차/.test(item.q), `${tone}: unselected parking question leaked: ${item.q}`);
      assert.ok(!/예약|주차/.test(item.a), `${tone}: unselected promise leaked: ${item.a}`);
    }
    const ld = faqLdOf(html);
    assert.strictEqual(ld.mainEntity.length, 3);
    items.forEach((item, i) => {
      assert.strictEqual(ld.mainEntity[i].name, item.q);
      assert.strictEqual(ld.mainEntity[i].acceptedAnswer.text, item.a);
    });
  }
});

check('v6.2.1: reserve/parking chips drive the FAQ answers and FAQPage JSON-LD verbatim', () => {
  const combos = [
    { reserve: 'yes', parking: 'yes' },
    { reserve: 'no', parking: 'no' },
    { reserve: 'no', parking: 'paid', extraFaq: '남은 빵은 겉에 물을 살짝 묻혀 180도 오븐에 3~4분 데워 드세요.' },
    { reserve: 'yes', parking: 'paid' },
  ];
  for (const tone of ['store', 'pro', 'teacher', 'b2b']) {
    for (const combo of combos) {
      const html = render({ ...baseInput, tone, ...combo });
      const items = salesFaqFor(tone, combo);
      assert.strictEqual(items.length, 3, `${tone} ${JSON.stringify(combo)}: three questions`);
      const ld = faqLdOf(html);
      items.forEach((item, i) => {
        assert.strictEqual(ld.mainEntity[i].name, item.q);
        assert.strictEqual(ld.mainEntity[i].acceptedAnswer.text, item.a);
        assert.ok(html.includes(`<span class="qt">${item.q}</span>`));
        assert.ok(html.includes(`<span class="a">A.</span> ${item.a}</p>`));
      });
    }
  }
  const no = render({ ...baseInput, tone: 'store', reserve: 'no', parking: 'no' });
  assert.ok(no.includes('예약은 받지 않고'));
  assert.ok(!no.includes('예약하시는 걸 권해'));
  assert.ok(no.includes('주차 공간은 없어요'));
  assert.ok(!no.includes('주차할 수 있는 자리'));
  assert.ok(!no.includes('예약 포장'), 'default promise chip stops promising reservations when 불가');
  const paid = render({ ...baseInput, tone: 'store', parking: 'paid' });
  assert.ok(paid.includes('근처 유료 주차장을 이용해 주시면 돼요.'));
  const yes = render({ ...baseInput, tone: 'store', reserve: 'yes' });
  assert.ok(yes.includes('미리 전화로 예약할 수 있나요?'));
  const custom = '첫 방문이시면 상담 포함 1시간 30분 정도 걸려요.';
  const pro = render({ ...baseInput, tone: 'pro', extraFaq: custom });
  assert.ok(pro.includes('<span class="qt">시술은 얼마나 걸리나요?</span>'));
  assert.ok(pro.includes(`<span class="a">A.</span> ${custom}</p>`));
});

check('v6.2.1: auto-filled copy no longer hardcodes an opening time (7시 반)', () => {
  for (const tone of ['store', 'pro', 'teacher', 'b2b']) {
    const html = renderSalesSite(
      { ...baseInput, tone, strengths: [], menu: '', address: '', hours: '', phone: '', kakao: '', naver: '', booking: '' },
      { headline: '이름만 있는 가게', tagline: '', intro: '', strengths: [], closing: '' },
      null
    );
    assert.ok(!html.includes('7시 반'), `${tone}: no hardcoded 7:30 claim`);
    assert.strictEqual(html.includes('매일 아침, 갓 구운 빵으로 하루를 열어요.'), tone === 'store', `${tone}: warm timeless pull quote`);
  }
});

check('v6.2.1: owner strengths fill their own slots, blank lines fall back to industry defaults', () => {
  const input = { ...baseInput, tone: 'store', strengths: ['매일 아침 직접 굽습니다'] };
  const html = renderSalesSite(input, localSalesCopy(input), null);
  assert.strictEqual((html.match(/class="p-no"/g) || []).length, 3);
  assert.ok(html.includes('<h3>매일 아침 직접 굽습니다</h3>'));
  assert.ok(html.includes('<h3>무첨가 천연발효</h3>'), 'blank slot 2 falls back to default');
  assert.ok(html.includes('<h3>편한 예약 포장</h3>'), 'blank slot 3 falls back to default');
  assert.deepStrictEqual(localSalesCopy(input).strengths.map((s) => s.title), ['매일 아침 직접 굽습니다']);
  const no = renderSalesSite({ ...input, strengths: [], reserve: 'no' }, localSalesCopy({ ...input, strengths: [] }), null);
  assert.ok(!no.includes('예약 포장') && no.includes('꼼꼼한 포장'));
});

check('v6.2.1: mini 영업본부장 widget — real data only, zero network, answers match the page', () => {
  for (const tone of ['store', 'pro', 'teacher', 'b2b']) {
    const html = render({ ...baseInput, tone, reserve: 'yes', parking: 'no' });
    assert.ok(html.includes('id="abiDock"'), `${tone}: dock`);
    assert.ok(html.includes('모모네 빵집 영업본부장'), `${tone}: title`);
    assert.ok(html.includes('가게에 등록된 정보로만 안내해요'), `${tone}: honest note`);
    assert.ok(html.includes('data-answer="hours"') && html.includes('data-answer="menu"') && html.includes('data-answer="place"'));
    assert.ok(/<a class="abi-q abi-call" href="tel:01000000000" target="_top">전화 바로 걸기<\/a>/.test(html));
    const dataMatch = html.match(/var DATA = (\{.*?\});\n/);
    assert.ok(dataMatch, `${tone}: DATA object`);
    const data = JSON.parse(dataMatch[1]);
    assert.ok(data.hours.html.includes('매일 09:00 – 19:00'));
    assert.ok(data.menu.html.includes('소금빵') && data.menu.html.includes('3,500원'));
    assert.ok(data.place.html.includes('천안시 동네 골목길 12'));
    assert.ok(data.place.html.includes(salesFaqFor(tone, { reserve: 'yes' })[0].a.slice(0, 20)));
    assert.ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket/.test(html), `${tone}: no network in widget`);
    assert.ok(!/(API_KEY|apiKey)/.test(html), `${tone}: no keys`);
    assert.strictEqual((html.match(/<img /g) || []).length, 3, `${tone}: still 3 content images`);
    assert.ok(html.includes('background-image:url("data:image/webp;base64,'));
  }
  const bare = render({ ...baseInput, hours: '', menu: '', address: '', phone: '' });
  assert.ok(!bare.includes('id="abiDock"'), 'no data and no phone → no widget');
  const noHours = render({ ...baseInput, hours: '' });
  assert.ok(!noHours.includes('data-answer="hours"'));
  assert.ok(noHours.includes('data-answer="menu"'));
  const noPhone = render({ ...baseInput, phone: '' });
  assert.ok(!noPhone.includes('class="abi-q abi-call"'));
  assert.ok(noPhone.includes('abi-nobar'), 'floats at the bottom corner without a bottom bar');
  const noReserve = render({ ...baseInput, reserve: 'no' });
  const d2 = JSON.parse(noReserve.match(/var DATA = (\{.*?\});\n/)[1]);
  assert.ok(d2.place.html.includes('예약은 받지 않고'));
  const unset = render({ ...baseInput });
  const d3 = JSON.parse(unset.match(/var DATA = (\{.*?\});\n/)[1]);
  assert.ok(d3.place.html.includes('천안시 동네 골목길 12'));
  assert.ok(!d3.place.html.includes('예약'), 'unselected → no reservation promise in the director answer');
});

check('v6.2.1: dialer tap fix — touch-callout:none removed, emil motion + reduced motion kept in all 4 CSS', () => {
  const css = require(path.join(root, 'docs/salesStyles.js'));
  for (const key of ['BAKERY_CSS', 'BEAUTY_CSS', 'BOUTIQUE_CSS', 'SERVICE_CSS']) {
    assert.ok(!css[key].includes('-webkit-touch-callout'), `${key}: touch-callout removed`);
    assert.ok(css[key].includes('.abi-dock'), `${key}: mini-director css`);
    assert.ok(css[key].includes('prefers-reduced-motion'), `${key}: reduced motion`);
    assert.ok(css[key].includes('cubic-bezier(.23,1,.32,1)'), `${key}: emil easing`);
  }
});

check('v6.2.1: no real personal data in the template source', () => {
  const fs = require('fs');
  const files = [
    'src/docs/salesTemplate.ts',
    'src/docs/salesStyles.ts',
    'src/docs/salesSite.ts',
    'src/ui/screens/salesFlowShared.ts',
    'src/ui/screens/SalesFlowStepTwo.tsx',
    'src/ui/screens/SalesFlowStepThree.tsx',
  ];
  const banned = ['010-4024-5785', '4024-5785', 'songa5785', '송진아', 'k.culture75', 'songja75'];
  for (const f of files) {
    const text = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    for (const b of banned) assert.ok(!text.includes(b), `${f}: PII ${b}`);
  }
  const tpl = fs.readFileSync(path.join(__dirname, '..', 'src/docs/salesTemplate.ts'), 'utf8');
  const phones = (tpl.match(/01[0-9][-. ]?\d{3,4}[-. ]?\d{4}/g) || []).filter((p) => p.replace(/\D/g, '') !== '01000000000');
  assert.deepStrictEqual(phones, []);
});

const failed = results.filter(([, ok]) => !ok);
if (failed.length > 0) {
  console.log(`\n${failed.length} check(s) failed`);
  process.exit(1);
}
console.log(`\nsales site v6.2.1: ${results.length} checks passed`);
