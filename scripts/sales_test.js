#!/usr/bin/env node
/**
 * ABI v6.2.1 — 손님용 1페이지 광고페이지 오프라인 테스트.
 *
 * .scratch에 컴파일된 순수 모듈만으로 돈다(기기·네트워크·AI 없음).
 * 검사하는 것:
 *   - 링크·전화 도우미, 사장님 말 그대로의 기본 문구
 *   - 4종 5단락 랜딩 구조(히어로 → 스토리·약속 → 갤러리·BEST 메뉴판 → FAQ → 방문·마감)
 *     와 업종 라우팅(toneFromKind)
 *   - v6.2.2 대표 사진 모드: 본인 사진(custom) + 글자형(none, 기본값). 업종 기본 사진(stock) 0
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
  salesFaqFor,
  salesToneDefaults,
  storeSubtypeOf,
  parseOpenHours,
  STORE_SUBTYPE_LABELS,
  MAX_INLINE_PHOTO,
  ABI_CREDIT_URL,
  jsonForScript,
  localBusinessJsonLd,
  extractBgWordmark,
  cleanFaqItems,
} = require(path.join(root, 'docs/salesTemplate.js'));
const {
  PHOTO_RESIZE_STEPS,
  PHOTO_RETRY_TARGET,
  fitLongestSide,
  jpegDataUrl,
  isPhotoWithinLimit,
  shouldRetryPhoto,
} = require(path.join(root, 'docs/photoResize.js'));
const {
  toneFromKind,
  salesInputFromForm,
  menuFromProducts,
  productsFromMenu,
  faqsFromForm,
  EMPTY_FORM,
} = require(path.join(root, 'ui/screens/salesFlowShared.js'));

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

/** v7.0 — 디자인별 FAQ 마크업(장식 Q/A 표시 제외)에 질문·답 글자가 그대로 있는지. */
function escHtml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function faqQuestionInDom(html, q) {
  const t = escHtml(q);
  return html.includes(`<span>${t}</span></span></summary>`) || html.includes(`<span class="q">${t}</span></summary>`);
}
function faqAnswerInDom(html, a) {
  const t = escHtml(a);
  return html.includes(`</span>${t}</p></div>`) || html.includes(`<div class="faq-a"><p>${t}</p></div>`);
}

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

check('menu parser: name / price / duration / time / 상담', () => {
  const items = parseMenuItems('소금빵 3,500원 · 에어컨 완전분해 80,000원 (2시간) · 입주 청소 상담 · 정기 케어 문의');
  assert.strictEqual(items.length, 4);
  assert.deepStrictEqual(items[0], { name: '소금빵', price: '3,500원', dur: null, time: null });
  assert.deepStrictEqual(items[1], { name: '에어컨 완전분해', price: '80,000원', dur: '2시간', time: null });
  assert.deepStrictEqual(items[2], { name: '입주 청소', price: '상담', dur: null, time: null });
  assert.deepStrictEqual(items[3], { name: '정기 케어', price: '문의', dur: null, time: null });
  // v7.0 — 맨 앞 시각(HH:MM)은 02 베이커리 굽는 시간표에 쓴다
  const timed = parseMenuItems('08:30 소금빵 3,500원 · (10:00) 바게트 4,800원');
  assert.deepStrictEqual(timed[0], { name: '소금빵', price: '3,500원', dur: null, time: '08:30' });
  assert.deepStrictEqual(timed[1], { name: '바게트', price: '4,800원', dur: null, time: '10:00' });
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

check('four designs share the 5-section landing spine with distinct hero identities', () => {
  const store = render(baseInput);
  const pro = render({ ...baseInput, tone: 'pro', kind: '네일 · 헤어 살롱' });
  const teacher = render({ ...baseInput, tone: 'teacher', kind: '공방 · 플라워' });
  const b2b = render({ ...baseInput, tone: 'b2b', kind: '홈케어 · 청소' });

  // v7.0 — 디자인 계열(01 soup · 02 bakery · 03 beauty · 04 service)과 톤
  assert.ok(store.includes('data-design="bakery" data-tone="store" data-subtype="bakery"'), 'store(베이커리) → 02 bakery');
  assert.ok(pro.includes('data-design="beauty" data-tone="pro"'), 'pro → 03 beauty');
  assert.ok(teacher.includes('data-design="soup" data-tone="teacher"'), 'teacher → 01 soup');
  assert.ok(b2b.includes('data-design="service" data-tone="b2b"'), 'b2b → 04 service');

  for (const [name, html] of [['store', store], ['pro', pro], ['teacher', teacher], ['b2b', b2b]]) {
    // 5단락: 히어로·인용·약속 3·가격표·FAQ 3문·사실 표·지도·마감 카드
    assert.ok(html.includes('class="hero"') && html.includes('id="story"') && html.includes('id="menu"') && html.includes('id="faq"') && html.includes('id="visit"'), `${name}: five sections with anchors`);
    assert.ok(html.includes('class="pull'), `${name}: quote strip`);
    const promiseBlock = (html.match(/class="promises reveal"[\s\S]*?<\/ol>/) || [''])[0];
    assert.strictEqual((promiseBlock.match(/<h3>/g) || []).length, 3, `${name}: three promises`);
    assert.ok(!html.includes('class="gallery"'), `${name}: no stock gallery`);
    assert.ok(/<span class="(c-|p-)?badge">대표<\/span>/.test(html), `${name}: 대표 mark on first item`);
    assert.ok(
      html.includes('class="b-dots"') || html.includes('class="cards') || html.includes('class="price-list') || html.includes('<table class="svc'),
      `${name}: design price board`
    );
    assert.strictEqual((html.match(/<details/g) || []).length, 3, `${name}: three FAQ items`);
    assert.ok(/<details open>/.test(html), `${name}: first FAQ open`);
    assert.ok(html.includes('class="facts'), `${name}: visit facts`);
    assert.ok(html.includes('class="map-row'), `${name}: map buttons`);
    assert.ok(html.includes('class="invite'), `${name}: closing invite card`);
    assert.ok(html.includes('class="powered"'), `${name}: credit`);
    assert.ok(html.includes('class="bar"'), `${name}: sticky phone bar`);
    assert.ok(html.includes('class="dock'), `${name}: mini director dock`);
  }

  // 업종 고유 히어로 아이덴티티
  assert.ok(store.includes('class="mast"') && store.includes('오늘의 빵'), 'bakery masthead + 오늘의 빵');
  assert.ok(!store.includes('class="hero-photo"'), 'text-only hero when no owner photo');
  assert.ok(store.includes('>전화 주문</a>'), 'bakery sticky bar CTA');

  assert.ok(pro.includes('class="wordmark"') && pro.includes('class="wm-ko"') && pro.includes('class="price-list'));
  assert.ok(pro.includes('시술 메뉴') && pro.includes('>예약 문의</a>'));

  // v7.1 — 빨간 네모 낙관([지]) 제거 → 히어로 상단 은은한 인주빛 배경 타이포(.hero-bgword)
  assert.ok(teacher.includes('class="hero-bgword"') && !teacher.includes('class="seal"'));
  assert.ok(teacher.includes('class="board') && teacher.includes('대표 작품'));
  assert.ok(teacher.includes('>방문 · 주문 문의</a>'));

  assert.ok(b2b.includes('<table class="svc reveal"') && b2b.includes('진행 순서') && b2b.includes('전화 상담하기'));
  assert.ok(b2b.includes('class="hero-band') && b2b.includes('<th scope="col">금액</th>'));
  assert.ok(b2b.includes('>방문 점검<') && b2b.includes('>완료 확인<'));
});

check('tone palettes come from the approved v7.0 design sheet', () => {
  assert.ok(render(baseInput).includes('--paper:#FBF2E0'), 'bakery butter cream');
  assert.ok(render({ ...baseInput, tone: 'pro' }).includes('--paper:#FDFCFA'), 'beauty white');
  assert.ok(render({ ...baseInput, tone: 'teacher' }).includes('--paper:#F5EFE3'), 'soup hanji');
  assert.ok(render({ ...baseInput, tone: 'b2b' }).includes('#12293A'), 'service slate ink');
  assert.ok(render({ ...baseInput, businessName: '엄가네 시골집 뼈해장국', kind: '일반음식점', menu: '뼈다귀 해장국 10,000원' }).includes('--seal:#9E2B20'), 'soup ink seal');
  assert.ok(!/linear-gradient\([^)]*#[0-9a-f]{3,6}/i.test(render(baseInput)), 'no glossy color gradient');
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

check('footer carries a quiet ABI credit line to the studio page', () => {
  const html = render(baseInput);
  assert.ok(html.includes('<span class="abi">ABI</span>로 만든 광고페이지 · <span class="go">우리 가게도 10초 만에 만들기 →</span>'), 'credit line');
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
    assert.ok(!without.includes('class="btn-inv"'), `${tone}: no dead invite CTA`);
    assert.ok(without.includes('hero-cta single'), `${tone}: single secondary CTA in hero`);
    // 예약 링크가 있으면 전화 대신 예약으로 안내한다.
    const viaBooking = render({ ...baseInput, tone, phone: '' });
    assert.ok(viaBooking.includes('class="btn-inv" href="https://booking.naver.com/booking/12/bizes/000000"'), `${tone}: booking invite`);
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
  assert.ok(/class="[^"]*\bnophoto\b/.test(html), 'text-only page by default');
  assert.ok(html.includes('class="invite reveal"'), 'closing invite card still renders');
  assert.ok(html.includes('class="chipDefaults"') === false);
  assert.ok(html.includes('>1:1 상담<'), 'industry chip defaults fill empty strengths');
});

/* ── 대표 사진 모드 (v6.2.2 — 본인 사진 + 텍스트만) ───────────────────── */

check('default (no photo, no mode) is a text-only page: nophoto, zero images, no og:image, zero stock URLs', () => {
  for (const tone of ['store', 'pro', 'teacher', 'b2b']) {
    const html = render({ ...baseInput, tone });
    assert.ok(/<html[^>]*class="[^"]*\bnophoto\b/.test(html), `${tone}: html.nophoto`);
    assert.ok(!/<img\s/i.test(html), `${tone}: zero <img>`);
    assert.ok(!html.includes('abi-biz.pages.dev/stock/'), `${tone}: no stock URL`);
    assert.ok(!html.includes('og:image'), `${tone}: no og:image`);
    assert.ok(!html.includes('class="gallery"'), `${tone}: no gallery`);
    assert.ok(html.includes('<html lang="ko" translate="no" class="notranslate nophoto">'), `${tone}: translate lock`);
    assert.ok(html.includes('<meta name="google" content="notranslate">'), `${tone}: google notranslate`);
  }
});

check('photoMode none → html.nophoto, zero images, no og:image', () => {
  const html = render({ ...baseInput, photoMode: 'none' }, tinyPhoto);
  assert.ok(html.includes('<html lang="ko" translate="no" class="notranslate nophoto">'));
  assert.ok(!/<img\s/i.test(html), 'no img tag at all');
  assert.ok(!html.includes('abi-biz.pages.dev/stock/'), 'no stock photo url');
  assert.ok(!html.includes('og:image'), 'no og:image');
  assert.ok(html.includes('<div class="mast-en">모모네 빵집</div>') && html.includes('<p class="status">'), 'typographic hero in place');
  assert.ok(!html.includes('class="gallery"'), 'gallery omitted in text-only mode');
  assert.ok(html.includes('class="cards') && html.includes('class="pull') && html.includes('class="invite'), 'story + menu + faq + visit remain');
});

check('legacy photoMode stock is treated as text-only (no industry photos ever)', () => {
  for (const tone of ['store', 'pro', 'teacher', 'b2b']) {
    const html = render({ ...baseInput, tone, photoMode: 'stock' }, tinyPhoto);
    assert.ok(/<html[^>]*class="[^"]*\bnophoto\b/.test(html), `${tone}: legacy stock → nophoto`);
    assert.ok(!/<img\s/i.test(html), `${tone}: zero <img>`);
    assert.ok(!html.includes('abi-biz.pages.dev/stock/'), `${tone}: no stock URL`);
    assert.ok(!html.includes(tinyPhoto), `${tone}: custom photo ignored under legacy stock`);
    assert.ok(!html.includes('og:image'), `${tone}: no og:image`);
  }
});

check('photoMode upload embeds only the owner’s photo (hero) — no gallery, no stock photos', () => {
  const html = render({ ...baseInput, photoMode: 'upload' }, tinyPhoto);
  assert.ok(html.includes(`<img class="hero-img" src="${tinyPhoto}"`), 'owner photo embedded as hero');
  assert.strictEqual((html.match(/<img /g) || []).length, 1, 'exactly one image: the owner hero');
  assert.ok(!html.includes('abi-biz.pages.dev/stock/'), 'no stock photo');
  assert.ok(!html.includes('class="gallery"'), 'no gallery');
  assert.ok(!/class="[^"]*\bnophoto\b/.test(html), 'not nophoto');
  assert.ok(!html.includes('og:image'), 'no data-URI og:image');
});

check('legacy call with photo (no photoMode) still embeds the photo', () => {
  const html = render(baseInput, tinyPhoto);
  assert.ok(html.includes(`src="${tinyPhoto}"`));
  assert.ok(!/class="[^"]*\bnophoto\b/.test(html));
});

check('custom photo that is missing/oversized/unreadable falls back to a text-only page', () => {
  const missing = render({ ...baseInput, photoMode: 'custom' }, null);
  assert.ok(/class="[^"]*\bnophoto\b/.test(missing) && !/<img\s/i.test(missing), 'missing → text-only');
  const huge = render({ ...baseInput, photoMode: 'custom' }, `data:image/jpeg;base64,${'A'.repeat(700000)}`);
  assert.ok(/class="[^"]*\bnophoto\b/.test(huge) && !/<img\s/i.test(huge), 'oversized → text-only');
  assert.ok(!huge.includes('A'.repeat(700000)), 'oversized photo not embedded');
  const bogus = render({ ...baseInput, photoMode: 'custom' }, 'data:text/html;base64,AAAA');
  assert.ok(/class="[^"]*\bnophoto\b/.test(bogus) && !/<img\s/i.test(bogus), 'non-image → text-only');
  assert.ok(!bogus.includes('data:text/html'), 'bogus data url rejected');
  const legacyHuge = render(baseInput, `data:image/jpeg;base64,${'A'.repeat(700000)}`);
  assert.ok(/class="[^"]*\bnophoto\b/.test(legacyHuge) && !/<img\s/i.test(legacyHuge), 'legacy oversized → text-only');
});

check('resolveSalesPhoto returns the expected mode/src table (two modes: none · upload)', () => {
  assert.deepStrictEqual(resolveSalesPhoto({ tone: 'store' }, null), { mode: 'none', src: null });
  assert.deepStrictEqual(resolveSalesPhoto({ tone: 'store' }, tinyPhoto), { mode: 'upload', src: tinyPhoto });
  assert.deepStrictEqual(resolveSalesPhoto({ tone: 'store', photoMode: 'none' }, tinyPhoto), { mode: 'none', src: null });
  assert.deepStrictEqual(resolveSalesPhoto({ tone: 'store', photoMode: 'stock' }, tinyPhoto), { mode: 'none', src: null });
  assert.deepStrictEqual(resolveSalesPhoto({ tone: 'store', photoMode: 'upload' }, tinyPhoto), { mode: 'upload', src: tinyPhoto });
  assert.deepStrictEqual(resolveSalesPhoto({ tone: 'store', photoMode: 'upload' }, null), { mode: 'none', src: null });
  // 예전 'custom' 값은 'upload' 로 읽는다(기존 저장 문서 호환)
  assert.deepStrictEqual(resolveSalesPhoto({ tone: 'store', photoMode: 'custom' }, tinyPhoto), { mode: 'upload', src: tinyPhoto });
  assert.deepStrictEqual(resolveSalesPhoto({ tone: 'pro', photoMode: 'stock' }, tinyPhoto), { mode: 'none', src: null });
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
  assert.strictEqual(bakery.image, undefined, 'no stock image in JSON-LD');
  assert.ok(graph.some((node) => node['@type'] === 'FAQPage'), 'FAQPage node in graph');

  assert.strictEqual(jsonLdOf(render({ ...baseInput, tone: 'pro' }))[0]['@type'], 'HealthAndBeautyBusiness');
  assert.strictEqual(jsonLdOf(render({ ...baseInput, tone: 'teacher' }))[0]['@type'], 'Store');
  assert.strictEqual(jsonLdOf(render({ ...baseInput, tone: 'b2b' }))[0]['@type'], 'HomeAndConstructionBusiness');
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

check('JSON-LD never carries a stock image (owner data URI photo is not put in JSON-LD)', () => {
  for (const photoMode of ['none', 'upload', 'custom', 'stock']) {
    const node = jsonLdOf(render({ ...baseInput, photoMode }, tinyPhoto))[0];
    assert.strictEqual(node.image, undefined, photoMode);
  }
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
  // 페이지 전체에 주입된 script는 JSON-LD · 페이지 스크립트(모션·영업상태·영업본부장) 둘뿐이어야 한다.
  assert.strictEqual((html.match(/<script/g) || []).length, 2, 'no injected extra script tag');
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
      assert.ok(faqQuestionInDom(html, item.q), `${tone} Q${i} rendered`);
      assert.ok(faqAnswerInDom(html, item.a), `${tone} A${i} rendered`);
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
    assert.ok(html.includes('class="pull'), `${tone}: pull quote auto-filled`);
    const promiseBlock = (html.match(/class="promises reveal"[\s\S]*?<\/ol>/) || [''])[0];
    assert.strictEqual((promiseBlock.match(/<h3>/g) || []).length, 3, `${tone}: 3 promises auto-filled`);
    assert.strictEqual((html.match(/<details/g) || []).length, 3, `${tone}: FAQ auto-filled`);
    assert.strictEqual((html.match(/class="b-dots"/g) || []).length + (html.match(/class="c-pr"/g) || []).length + (html.match(/class="p-cost"/g) || []).length + (html.match(/class="pr"/g) || []).length, 0, `${tone}: no invented prices`);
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
  assert.strictEqual(((html.match(/class="promises reveal"[\s\S]*?<\/ol>/) || [''])[0].match(/<h3>/g) || []).length, 3, 'exactly three promises');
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
        assert.ok(faqQuestionInDom(html, item.q), `${tone}: question in DOM`);
        assert.ok(faqAnswerInDom(html, item.a), `${tone}: answer in DOM`);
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
  assert.ok(faqQuestionInDom(pro, '시술은 얼마나 걸리나요?'));
  assert.ok(faqAnswerInDom(pro, custom));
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
  assert.strictEqual(((html.match(/class="promises reveal"[\s\S]*?<\/ol>/) || [''])[0].match(/<h3>/g) || []).length, 3);
  assert.ok(html.includes('<h3>매일 아침 직접 굽습니다</h3>'));
  assert.ok(html.includes('<h3>무첨가 천연발효</h3>'), 'blank slot 2 falls back to default');
  assert.ok(html.includes('<h3>편한 예약 포장</h3>'), 'blank slot 3 falls back to default');
  assert.deepStrictEqual(localSalesCopy(input).strengths.map((s) => s.title), ['매일 아침 직접 굽습니다']);
  const no = renderSalesSite({ ...input, strengths: [], reserve: 'no' }, localSalesCopy({ ...input, strengths: [] }), null);
  assert.ok(!no.includes('예약 포장') && no.includes('꼼꼼한 포장'));
});

check('v7.0: mini 영업본부장 widget — real data only, zero network, answers match the page', () => {
  for (const tone of ['store', 'pro', 'teacher', 'b2b']) {
    const html = render({ ...baseInput, tone, reserve: 'yes', parking: 'no' });
    assert.ok(html.includes('id="abiDock"'), `${tone}: dock`);
    assert.ok(html.includes('모모네 빵집의 안내 도우미입니다'), `${tone}: greet`);
    assert.ok(html.includes('ABI · 가게 정보로 바로 답합니다'), `${tone}: honest note`);
    assert.ok(html.includes('data-key="hours"') && html.includes('data-key="menu"') && html.includes('data-key="place"'), `${tone}: three answer buttons`);
    assert.ok(/<a class="dock-q call" href="tel:01000000000" target="_top">전화 걸기<\/a>/.test(html), `${tone}: call button`);
    const dataMatch = html.match(/var ANSWERS = (\{.*?\});\n/);
    assert.ok(dataMatch, `${tone}: ANSWERS object`);
    const data = JSON.parse(dataMatch[1]);
    assert.ok(data.hours.includes('매일 09:00 – 19:00'));
    assert.ok(data.menu.includes('소금빵') && data.menu.includes('3,500원'));
    assert.ok(data.place.includes('천안시 동네 골목길 12'));
    assert.ok(data.place.includes(salesFaqFor(tone, { reserve: 'yes' })[0].a.slice(0, 20)));
    assert.ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket/.test(html), `${tone}: no network in widget`);
    assert.ok(!/(API_KEY|apiKey)/.test(html), `${tone}: no keys`);
    assert.strictEqual((html.match(/<img /g) || []).length, 0, `${tone}: text-only default has zero images`);
    assert.strictEqual((render({ ...baseInput, tone, photoMode: 'upload' }, tinyPhoto).match(/<img /g) || []).length, 1, `${tone}: owner photo adds exactly one hero image`);
    assert.ok(html.includes('class="dock-btn" id="abiTrigger"') && html.includes('<svg viewBox="0 0 24 24"'), `${tone}: 48px chat button, no avatar image`);
  }
  const bare = render({ ...baseInput, hours: '', menu: '', address: '', phone: '' });
  assert.ok(!bare.includes('id="abiDock"'), 'no data and no phone → no widget');
  const noHours = render({ ...baseInput, hours: '' });
  assert.ok(!noHours.includes('data-key="hours"'));
  assert.ok(noHours.includes('data-key="menu"'));
  const noPhone = render({ ...baseInput, phone: '' });
  assert.ok(!noPhone.includes('class="dock-q call"'));
  assert.ok(noPhone.includes('dock nobar'), 'floats at the bottom corner without a bottom bar');
  const noReserve = render({ ...baseInput, reserve: 'no' });
  const d2 = JSON.parse(noReserve.match(/var ANSWERS = (\{.*?\});\n/)[1]);
  assert.ok(d2.place.includes('예약은 받지 않고'));
  const unset = render({ ...baseInput });
  const d3 = JSON.parse(unset.match(/var ANSWERS = (\{.*?\});\n/)[1]);
  assert.ok(d3.place.includes('천안시 동네 골목길 12'));
  assert.ok(!d3.place.includes('예약'), 'unselected → no reservation promise in the director answer');
});

check('v7.0: 영업 상태 JS — 사장님이 적은 영업시간에서만 읽는다 (24시간 · 요일 범위 · 평일)', () => {
  assert.deepStrictEqual(parseOpenHours('24시간 · 연중무휴'), { all24: true, rules: [] });
  const daily = parseOpenHours('매일 09:00 – 19:00');
  assert.deepStrictEqual(daily, { all24: false, rules: [{ days: [0, 1, 2, 3, 4, 5, 6], open: 540, close: 1140 }] });
  const range = parseOpenHours('화–토 10:00 – 20:00');
  assert.deepStrictEqual(range.rules[0].days, [2, 3, 4, 5, 6]);
  const weekday = parseOpenHours('평일 08:00 – 19:00');
  assert.deepStrictEqual(weekday.rules[0].days, [1, 2, 3, 4, 5]);
  const withOff = parseOpenHours('수–일 08:30 – 19:00 (월·화 휴무)');
  assert.deepStrictEqual(withOff.rules[0].days, [3, 4, 5, 6, 0]);
  const overnight = parseOpenHours('매일 18:00 – 02:00');
  assert.strictEqual(overnight.rules[0].close, 26 * 60);
  assert.strictEqual(parseOpenHours('예약제'), null);
  assert.strictEqual(parseOpenHours(''), null);
  // 읽을 수 없는 글은 그대로 보여 준다(상태를 지어내지 않는다)
  const raw = render({ ...baseInput, hours: '예약제 운영' });
  assert.ok(raw.includes('<span id="openStatus">예약제 운영</span>'));
  assert.ok(raw.includes('var HOURS = null;'));
  // 읽을 수 있으면 페이지 스크립트에 규칙이 들어간다
  const known = render({ ...baseInput, hours: '매일 09:00 – 19:00' });
  assert.ok(known.includes('var HOURS = {"all24":false,"rules":[{"days":[0,1,2,3,4,5,6],"open":540,"close":1140}]};'));
});

check('v6.2.1: dialer tap fix — touch-callout:none removed, emil motion + reduced motion kept in all 4 CSS', () => {
  const css = require(path.join(root, 'docs/salesStyles.js'));
  for (const key of ['BAKERY_CSS', 'BEAUTY_CSS', 'BOUTIQUE_CSS', 'SERVICE_CSS']) {
    assert.ok(!css[key].includes('-webkit-touch-callout'), `${key}: touch-callout removed`);
    assert.ok(css[key].includes('.dock-panel') && css[key].includes('.dock-btn'), `${key}: mini-director css`);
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

/* ── v6.2.2: 매장 세부 업종(해장국·한식·카페·베이커리·일반) — 사진·문구 완전 분리 ── */

const soupInput = {
  businessName: '엄가네 시골집 뼈해장국',
  tagline: '',
  strengths: [],
  phone: '010-0000-0000',
  hours: '24시간',
  address: '직산 산동로',
  menu: '뼈다귀 해장국 10,000원',
  kind: '일반음식점',
  tone: 'store',
  kakao: '',
  naver: '',
  booking: '',
};
const koreanInput = {
  businessName: '한솥밥상',
  tagline: '',
  strengths: [],
  phone: '010-0000-0000',
  hours: '매일 11:00 – 21:00',
  address: '천안시 동네 길 5',
  menu: '삼겹살 15,000원 · 비빔밥 9,000원 · 제육볶음 10,000원',
  kind: '한식당',
  tone: 'store',
  kakao: '',
  naver: '',
  booking: '',
};
const cafeInput = {
  businessName: '동네 카페',
  tagline: '',
  strengths: [],
  phone: '010-0000-0000',
  hours: '매일 10:00 – 22:00',
  address: '천안시 카페 골목 3',
  menu: '아메리카노 4,000원 · 카페라떼 4,500원',
  kind: '카페',
  tone: 'store',
  kakao: '',
  naver: '',
  booking: '',
};
const generalInput = {
  businessName: '엄가네 세탁소',
  tagline: '',
  strengths: [],
  phone: '010-0000-0000',
  hours: '평일 09:00 – 19:00',
  address: '천안시 세탁 길 7',
  menu: '와이셔츠 3,000원 · 정장 한 벌 8,000원',
  kind: '세탁소',
  tone: 'store',
  kakao: '',
  naver: '',
  booking: '',
};

check('v6.2.2: storeSubtypeOf reads name/menu before a generic 일반음식점 kind', () => {
  const cases = [
    [{ kind: '일반음식점', businessName: '엄가네 시골집 뼈해장국', menu: '뼈다귀 해장국 10,000원' }, 'korean-soup'],
    [{ kind: '', businessName: '엄가네 시골집', menu: '뼈다귀 해장국 10,000원' }, 'korean-soup'],
    [{ kind: '', businessName: '엄가네 뼈해장국' }, 'korean-soup'],
    [{ kind: '해장국' }, 'korean-soup'],
    [{ kind: '국밥' }, 'korean-soup'],
    [{ menu: '감자탕 11,000원 · 순대국 9,000원' }, 'korean-soup'],
    // 한 메뉴판에 국물 메뉴와 삼겹살·비빔밥 같은 한식 메뉴가 섞여 있으면 한식당
    [{ kind: '일반음식점', businessName: '우리 밥상', menu: '김치찌개 9,000원 · 삼겹살 15,000원 · 비빔밥 9,000원' }, 'korean'],
    // 국물 메뉴만 있으면 칼국수·갈비탕도 국물집(‘갈비’·‘국수’ 부분 문자열에 속지 않는다)
    [{ businessName: '손칼국수', menu: '칼국수 8,000원 · 왕만두 7,000원' }, 'korean-soup'],
    [{ businessName: '명가설렁탕', menu: '설렁탕 12,000원 · 갈비탕 14,000원' }, 'korean-soup'],
    [{ businessName: '그리고 국밥', kind: '국밥' }, 'korean-soup'],
    [{ kind: '한식', businessName: '한솥밥상' }, 'korean'],
    [{ kind: '일반음식점', businessName: '한솥밥상', menu: '삼겹살 15,000원 · 비빔밥 9,000원' }, 'korean'],
    [{ kind: '분식', businessName: '김밥천국' }, 'korean'],
    [{ kind: '일반음식점', businessName: '엄가네 식당' }, 'korean'],
    [{ businessName: '만리장성', menu: '탕수육 25,000원 · 짜장면 7,000원' }, 'korean'],
    [{ kind: '카페', businessName: '동네 카페' }, 'cafe'],
    [{ kind: '카페', businessName: '모모네 커피', menu: '아메리카노 4,000원' }, 'cafe'],
    [{ kind: '베이커리', businessName: '모모네 빵집', menu: '소금빵 3,500원' }, 'bakery'],
    [{ kind: '제과점', businessName: '단짠 제과', menu: '케이크 30,000원' }, 'bakery'],
    [{ kind: '세탁소', businessName: '엄가네 세탁소' }, 'general'],
    [{ kind: '철물점', businessName: '만물 철물점' }, 'general'],
    [{ kind: '문구점', businessName: '동네 문구점' }, 'general'],
    [{ kind: '부동산', businessName: '우리 부동산' }, 'general'],
    [{ kind: '편의점', businessName: '24시 편의점' }, 'general'],
    [{}, 'bakery'],
  ];
  for (const [input, expected] of cases) {
    assert.strictEqual(storeSubtypeOf(input), expected, JSON.stringify(input));
  }
  assert.strictEqual(STORE_SUBTYPE_LABELS['korean-soup'], '해장국·국밥');
  assert.strictEqual(STORE_SUBTYPE_LABELS.general, '일반 가게');
});

check('v6.2.2: 뼈해장국 — korean-soup text-only page, Korean-only eyebrow and copy, zero stock URLs', () => {
  const html = render(soupInput);
  assert.ok(html.includes('data-design="soup"') && html.includes('data-subtype="korean-soup"'));
  assert.ok(html.includes('<div class="brand">엄가네 시골집 뼈해장국<small>일반음식점</small></div>'), 'Korean-only hero brand + kind');
  assert.ok(html.includes('<span id="openStatus">24시간</span>'));
  assert.ok(/<html[^>]*class="[^"]*\bnophoto\b/.test(html), 'text-only by default');
  assert.ok(!/<img\s/i.test(html), 'zero images');
  assert.ok(!html.includes('abi-biz.pages.dev/stock/'), 'zero stock URLs');
  assert.ok(!html.includes('og:image'), 'no og:image without owner photo');
  assert.ok(html.includes('대표 메뉴') && html.includes('뼈다귀 해장국') && html.includes('10,000<small>원</small>'));
  assert.ok(html.includes('정성껏 우려내 따뜻하게 내어 드립니다.'));
  assert.ok(html.includes('단체 주문·포장은 미리 전화 주시면 빠르게 준비해 드려요.'));
  assert.ok(html.includes('남은 음식은 어떻게 보관하나요?'));
  assert.ok(html.includes('포장·식사 모두 가능한가요?'));
  assert.ok(!html.includes('class="gallery"'), 'no gallery captions / figures');
  const graph = jsonLdOf(html);
  assert.strictEqual(graph[0]['@type'], 'Restaurant');
  assert.strictEqual(graph[0].hasMenu.name, '대표 메뉴');
  assert.strictEqual(graph[0].image, undefined);
});

check('v6.2.2: non-bakery subtypes never borrow bakery words or bakery photos', () => {
  const BAKERY_WORDS = /빵|오븐|소금빵|바게트|깜빠뉴|FRESH DAILY/i;
  const BAKERY_FILES = /bakery(-[a-z0-9]+)?\.(webp|jpg)/i;
  const cases = [
    ['korean-soup', soupInput],
    ['korean', koreanInput],
    ['cafe', cafeInput],
    ['general', generalInput],
  ];
  for (const [sub, input] of cases) {
    const html = render(input);
    assert.ok(html.includes(`data-subtype="${sub}"`), sub);
    assert.ok(!BAKERY_WORDS.test(html), `${sub}: bakery word leaked`);
    assert.ok(!BAKERY_FILES.test(html), `${sub}: bakery stock photo leaked`);
  }
  // 예약 불가를 골라도 빵 말이 돌아오지 않는다
  for (const [sub, input] of cases) {
    const html = render({ ...input, reserve: 'no', parking: 'no' });
    assert.ok(!BAKERY_WORDS.test(html), `${sub} reserve=no: bakery word leaked`);
  }
});

check('v6.2.2: bakery keeps its bread copy — without a fake bread photo', () => {
  const html = render(baseInput);
  assert.ok(html.includes('data-design="bakery"') && html.includes('data-subtype="bakery"'));
  assert.ok(html.includes('<div class="mast-en">모모네 빵집</div>') && html.includes('<div class="mast-ko">동네 베이커리</div>'));
  assert.ok(html.includes('오늘의 빵'));
  assert.ok(html.includes('소금빵') && html.includes('바게트') && html.includes('깜빠뉴'));
  assert.ok(html.includes('오늘의 빵') && html.includes('남은 빵은 어떻게 보관하면 좋나요?'));
  assert.ok(!html.includes('abi-biz.pages.dev/stock/'), 'no bakery stock photo');
  assert.ok(!/<img\s/i.test(html), 'text-only without owner photo');
  const graph = jsonLdOf(html);
  assert.strictEqual(graph[0]['@type'], 'Bakery');
  assert.strictEqual(graph[0].hasMenu.name, '오늘의 빵');
});

check('v6.2.2: korean and cafe subtype copy and FAQ follow the subtype (text-only, zero stock)', () => {
  const k = render(koreanInput);
  assert.ok(k.includes('data-design="soup"') && k.includes('<div class="brand">한솥밥상<small>한식당</small></div>'));
  assert.ok(k.includes('매일 정갈하게 준비해 대접합니다.'));
  assert.ok(k.includes('단체 방문·포장은 미리 연락 주시면 편하게 준비해 드려요.'));
  assert.ok(!k.includes('abi-biz.pages.dev/stock/') && !/<img\s/i.test(k));
  assert.strictEqual(jsonLdOf(k)[0]['@type'], 'Restaurant');

  const c = render(cafeInput);
  assert.ok(c.includes('data-design="bakery"') && c.includes('<div class="mast-en">동네 카페</div>'));
  assert.ok(c.includes('시그니처 메뉴') && c.includes('신선한 원두와 정성으로 준비합니다.'));
  assert.ok(c.includes('음료 포장·단체 주문은 전화로 문의해 주세요.'));
  assert.ok(c.includes('원두·음료 포장이 되나요?'));
  assert.ok(!c.includes('abi-biz.pages.dev/stock/') && !/<img\s/i.test(c));
  assert.strictEqual(jsonLdOf(c)[0]['@type'], 'CafeOrCoffeeShop');
  assert.strictEqual(jsonLdOf(c)[0].hasMenu.name, '시그니처 메뉴');
});

check('v6.2.2: general store renders a clean text-only page; owner photo shows hero only', () => {
  const html = render(generalInput);
  assert.ok(/<html[^>]*class="[^"]*nophoto/.test(html), 'html.nophoto');
  assert.ok(!/<img /.test(html), 'zero <img> tags');
  assert.ok(!html.includes('abi-biz.pages.dev/stock/'), 'no stock photo URL');
  assert.ok(html.includes('data-design="soup"') && html.includes('<div class="brand">엄가네 세탁소<small>세탁소</small></div>'));
  assert.ok(html.includes('대표 상품') && html.includes('필요하신 상품과 가격을 안내해 드립니다.'));
  assert.ok(html.includes('재고·가격은 변동될 수 있어 방문 전 전화 문의가 가장 정확해요.'));
  assert.ok(!html.includes('class="gallery"'), 'no gallery');
  assert.ok(!html.includes('og:image'), 'no og:image');
  const graph = jsonLdOf(html);
  assert.strictEqual(graph[0]['@type'], 'LocalBusiness');
  assert.strictEqual(graph[0].image, undefined);
  assert.strictEqual(faqLdOf(html).mainEntity.length, 3);
  assert.ok(html.includes('id="abiDock"'), 'mini director still answers with real data');

  // 내 사진이 있으면 사진 히어로만 보여 주고 갤러리는 없다
  const custom = render(generalInput, tinyPhoto);
  assert.ok(custom.includes('<img class="hero-img" src="data:image/jpeg;base64,'));
  assert.strictEqual((custom.match(/<img /g) || []).length, 1, 'hero only, no gallery');
  assert.ok(!custom.includes('stock/'), 'still no stock photo');
});

check('v6.2.2: FAQ details and FAQPage JSON-LD match verbatim in every store subtype', () => {
  const cases = [
    ['korean-soup', soupInput],
    ['korean', koreanInput],
    ['cafe', cafeInput],
    ['general', generalInput],
    ['bakery', baseInput],
  ];
  const combos = [
    { reserve: 'yes', parking: 'no' },
    { reserve: 'no', parking: 'paid' },
    { reserve: 'yes', parking: 'yes', extraFaq: '직접 적은 안내 문장입니다.' },
  ];
  for (const [sub, input] of cases) {
    for (const combo of combos) {
      const html = render({ ...input, ...combo });
      const ld = faqLdOf(html);
      assert.strictEqual(ld.mainEntity.length, 3, `${sub}: 3 questions`);
      ld.mainEntity.forEach((q) => {
        assert.ok(faqQuestionInDom(html, q.name), `${sub}: question in DOM → ${q.name}`);
        assert.ok(faqAnswerInDom(html, q.acceptedAnswer.text), `${sub}: answer in DOM`);
      });
    }
  }
});

check('v6.2.2: tel target=_top and mini director answers stay intact in every store subtype', () => {
  for (const input of [soupInput, koreanInput, cafeInput, generalInput, baseInput]) {
    const html = render({ ...input, reserve: 'yes', parking: 'no' });
    const sub = html.match(/data-subtype="([a-z-]+)"/)[1];
    const telLinks = html.match(/<a\b[^>]*href="tel:[^"]*"[^>]*>/g) || [];
    assert.ok(telLinks.length >= 5, `${sub}: tel links`);
    for (const link of telLinks) assert.ok(/target="_top"/.test(link), `${sub}: ${link}`);
    assert.ok(html.includes('data-key="hours"') && html.includes('data-key="menu"') && html.includes('data-key="place"'));
    const data = JSON.parse(html.match(/var ANSWERS = (\{.*?\});\n/)[1]);
    assert.ok(data.hours.includes(input.hours), `${sub}: hours answer`);
    assert.ok(data.place.includes(input.address), `${sub}: address answer`);
    const firstItem = parseMenuItems(input.menu)[0];
    assert.ok(data.menu.includes(firstItem.name) && data.menu.includes(firstItem.price), `${sub}: menu answer`);
    const faq = salesFaqFor('store', { reserve: 'yes', parking: 'no' }, sub);
    assert.ok(data.place.includes(faq[0].a.slice(0, 20)), `${sub}: reservation answer matches FAQ`);
  }
});

check('v6.2.2: 02 screen defaults follow the store subtype (strength placeholders · FAQ hint)', () => {
  const soup = salesToneDefaults('store', 'korean-soup');
  assert.strictEqual(soup.faqQuestion, '남은 음식은 어떻게 보관하나요?');
  assert.ok(soup.strengths.every((s) => !/빵|오븐/.test(s)), soup.strengths.join(' / '));
  assert.ok(!/빵|오븐/.test(soup.extraFaqPlaceholder));
  const korean = salesToneDefaults('store', 'korean');
  assert.strictEqual(korean.faqQuestion, '남은 음식은 어떻게 보관하면 좋나요?');
  assert.ok(korean.strengths.every((s) => !/빵|오븐/.test(s)));
  const cafe = salesToneDefaults('store', 'cafe');
  assert.strictEqual(cafe.faqQuestion, '원두·음료 포장이 되나요?');
  assert.ok(cafe.strengths.every((s) => !/빵|오븐/.test(s)));
  const general = salesToneDefaults('store', 'general');
  assert.ok(!/빵|오븐/.test(general.extraFaqPlaceholder));
  const bakery = salesToneDefaults('store', 'bakery');
  assert.deepStrictEqual(bakery.strengths, ['당일 생산, 당일 판매', '무첨가 천연발효', '편한 예약 포장']);
  assert.deepStrictEqual(salesToneDefaults('store'), bakery, 'unset subtype behaves like bakery (v6.2.1 compat)');
});

check('v6.2.2: toneFromKind routes 일반음식점·한식·해장국·카페·국밥 into store (never service)', () => {
  for (const kind of ['일반음식점', '한식', '한식당', '해장국', '국밥', '감자탕', '뼈해장국', '카페', '커피숍', '김치찌개', '삼겹살', '분식', '치킨', '호프']) {
    assert.strictEqual(toneFromKind(kind), 'store', kind);
  }
  for (const [kind, tone] of [['네일', 'pro'], ['공방', 'teacher'], ['에어컨 청소', 'b2b'], ['세탁소', 'store']]) {
    assert.strictEqual(toneFromKind(kind), tone, kind);
  }
});

check('v7.0: floating dock stays hidden at scroll 0 and slides in after scrolling (no hero CTA overlap)', () => {
  const html = render(soupInput);
  assert.ok(html.includes('.dock.shown{opacity:1;visibility:visible;transform:none'), 'css shown state');
  assert.ok(html.includes('opacity:0;visibility:hidden;transform:translateY(10px)'), 'css hidden default');
  assert.ok(html.includes("(window.pageYOffset || document.documentElement.scrollTop || 0) > 90"), 'scroll threshold');
  assert.ok(html.includes("window.addEventListener('scroll', onScroll, { passive: true })"), 'scroll listener');
  assert.ok(html.includes('onScroll();'), 'initial state applied on load');
});

check('v6.2.2: zero abi-biz.pages.dev/stock/ URLs in every rendered page without an owner photo', () => {
  const inputs = [
    baseInput,
    { ...baseInput, tone: 'pro', kind: '네일' },
    { ...baseInput, tone: 'teacher', kind: '공방' },
    { ...baseInput, tone: 'b2b', kind: '홈케어 · 청소' },
    soupInput,
    koreanInput,
    cafeInput,
    generalInput,
  ];
  for (const input of inputs) {
    for (const photoMode of [undefined, 'none', 'stock']) {
      const html = render({ ...input, ...(photoMode ? { photoMode } : {}) });
      assert.ok(!html.includes('abi-biz.pages.dev/stock/'), 'stock URL leaked');
      assert.ok(!/<img\s/i.test(html), 'img tag without owner photo');
      assert.ok(!html.includes('og:image'), 'og:image without owner photo');
    }
    // 톤·세부 업종 어느 쪽이든 본인 사진을 넣으면 그 사진 1장만 들어간다
    const custom = render({ ...input, photoMode: 'upload' }, tinyPhoto);
    assert.ok(custom.includes(`src="${tinyPhoto}"`));
    assert.strictEqual((custom.match(/<img /g) || []).length, 1, 'exactly one owner photo');
    assert.ok(!custom.includes('abi-biz.pages.dev/stock/'), 'still zero stock');
  }
});

/* ── v7.1: 은은한 인주빛 배경 타이포 · 5문답 생략/비환각 ───────────────── */

check('v7.1: extractBgWordmark — 상호에서 배경 타이포 핵심어를 뽑는다', () => {
  assert.strictEqual(extractBgWordmark('지니네 뼈해장국'), '지니');
  assert.strictEqual(extractBgWordmark('종로 뼈해장국'), '종로');
  assert.strictEqual(extractBgWordmark('엄가네'), '엄가네');
  assert.strictEqual(extractBgWordmark('김밥천국'), '김밥');
  assert.strictEqual(extractBgWordmark('지니'), '지니');
  assert.strictEqual(extractBgWordmark('모모네 천연발효 수제 베이커리 본점'), '모모');
  assert.strictEqual(extractBgWordmark('아틀리에 온'), '아틀');
  assert.strictEqual(extractBgWordmark('결 스킨랩'), '결');
  assert.strictEqual(extractBgWordmark('   '), '');
  assert.strictEqual(Array.from(extractBgWordmark('지니네 뼈해장국')).length, 2);
});

check('v7.1: 01 한식·일반형 — 빨간 네모 낙관 제거, 히어로 상단 인주빛 배경 타이포(글자형만)', () => {
  const input = { ...baseInput, businessName: '지니네 뼈해장국', kind: '한식당', menu: '뼈 해장국 10,000원' };
  const html = render(input);
  assert.ok(html.includes('class="hero-bgword" aria-hidden="true"') && html.includes('>지니<'));
  assert.ok(!html.includes('class="seal"'), 'red square seal removed');
  assert.ok(/\.hero-bgword\{[^}]*color:rgba\(158,43,32,0\.11\)/.test(html), 'faint ink-red 0.11');
  assert.ok(/\.hero-bgword\{[^}]*pointer-events:none/.test(html), 'never steals taps');
  // 사진 올리기형: 사진과 겹치지 않게 배경 타이포를 그리지 않는다
  const uploaded = render({ ...input, photoMode: 'upload' }, tinyPhoto);
  assert.ok(!uploaded.includes('class="hero-bgword"'), 'no bg wordmark over owner photo');
  // 02·03·04 는 그대로 (배경 타이포 없음)
  assert.ok(!render({ ...baseInput, tone: 'pro', kind: '네일' }).includes('hero-bgword'));
  assert.ok(!render({ ...baseInput, tone: 'b2b', kind: '홈케어 · 청소' }).includes('hero-bgword'));
});

check('v7.1: 5문답 답이 그대로 페이지에 — 상품·한 줄 특징·FAQ·영업시간·휴무', () => {
  const form = {
    ...EMPTY_FORM,
    name: '지니네 뼈해장국',
    kind: '해장국·국밥',
    addr: '천안시 서북구 동네길 12',
    phone: '010-0000-0000',
    products: [
      { name: '뼈 해장국', price: '10,000원', note: '매일 아침 우려낸 국물' },
      { name: '우거지 해장국', price: '10,000원', note: '' },
      { name: '', price: '', note: '' },
    ],
    strengths: ['매일 아침 직접 우려낸 국물', '국내산 뼈다귀만', ''],
    hours: '매일 09:00 – 21:00',
    closed: '연중무휴',
    reserve: 'yes',
    parking: 'yes',
    faqItems: [
      { q: '예약 되나요?', a: '네, 전화로 미리 말씀해 주시면 준비해 드려요.' },
      { q: '', a: '' },
      { q: '주차는요?', a: '가게 앞에 잠시 댈 수 있어요.' },
    ],
  };
  const input = salesInputFromForm(form);
  assert.strictEqual(input.menu, '뼈 해장국 10,000원 (매일 아침 우려낸 국물) · 우거지 해장국 10,000원');
  assert.deepStrictEqual(input.strengths, ['매일 아침 직접 우려낸 국물', '국내산 뼈다귀만']);
  assert.strictEqual(input.hours, '매일 09:00 – 21:00 · 연중무휴');
  assert.strictEqual(input.skipMenu, false);
  assert.strictEqual(input.skipStrengths, false);
  assert.strictEqual(input.skipFaq, false);
  assert.strictEqual(input.faqItems.length, 2, '빈 FAQ 칸은 버린다');

  const html = render(input);
  assert.ok(html.includes('뼈 해장국') && html.includes('10,000원'));
  assert.ok(html.includes('class="b-desc">매일 아침 우려낸 국물<'), '한 줄 특징이 설명 줄로 들어간다');
  assert.ok(html.includes('국내산 뼈다귀만') && html.includes('매일 아침 직접 우려낸 국물'));
  assert.ok(html.includes('연중무휴'), '휴무가 영업시간에 붙는다');
  // 사장님이 적은 FAQ만 그대로 — 모자란 자리를 기본 문답으로 채우지 않는다
  assert.strictEqual((html.match(/<details/g) || []).length, 2, 'only the answered FAQs');
  assert.ok(html.includes('예약 되나요?') && html.includes('주차는요?'));
  assert.ok(html.includes('네, 전화로 미리 말씀해 주시면 준비해 드려요.'));
  // FAQPage JSON-LD == 화면 문답 (글자까지)
  const ld = JSON.parse((html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1]);
  const faqLd = ld['@graph'].find((n) => n['@type'] === 'FAQPage');
  assert.strictEqual(faqLd.mainEntity.length, 2);
  assert.strictEqual(faqLd.mainEntity[0].name, '예약 되나요?');
  assert.strictEqual(faqLd.mainEntity[0].acceptedAnswer.text, '네, 전화로 미리 말씀해 주시면 준비해 드려요.');
});

check('v7.1: 건너뛴 항목은 지어내지 않는다 (가격표→문의 · 약속 숨김 · FAQ 숨김)', () => {
  const form = {
    ...EMPTY_FORM,
    name: '지니네 뼈해장국',
    kind: '해장국·국밥',
    phone: '010-0000-0000',
    skip: { products: true, strengths: true, faq: true },
  };
  const input = salesInputFromForm(form);
  assert.strictEqual(input.menu, undefined);
  assert.strictEqual(input.skipMenu, true);
  assert.strictEqual(input.skipStrengths, true);
  assert.strictEqual(input.skipFaq, true);
  assert.deepStrictEqual(input.strengths, []);
  assert.strictEqual(input.faqItems, undefined);

  const html = render(input);
  assert.ok(html.includes('class="menu-ask reveal"') && html.includes('대표 상품과 가격은 전화나 매장에서 문의해 주세요.'));
  assert.ok(!html.includes('class="board'), 'no fabricated menu board');
  assert.ok(!html.includes('class="promises reveal"'), 'promises hidden when skipped');
  assert.ok(!html.includes('class="chips"'), 'chips hidden when skipped');
  assert.ok(!html.includes('id="faq"'), 'FAQ section hidden when skipped');
  assert.ok(!html.includes('"FAQPage"'), 'no FAQPage JSON-LD when skipped');
  // 지어낸 가격·메뉴·후기 0
  assert.ok(!/원<\/small>/.test(html) && !/별점|후기 [0-9]|수상|1위/.test(html));
  // 미니 본부장도 메뉴 자리에는 '문의'만
  assert.ok(html.includes('대표 상품과 가격은 전화로 문의해 주세요.'));
});

check('v7.1: 건너뛴 뒤 다시 적으면 그 답이 살아난다 · 저장된 가게 다시 열기 호환', () => {
  const form = {
    ...EMPTY_FORM,
    name: '종로 뼈해장국',
    kind: '해장국·국밥',
    products: [{ name: '뼈 해장국', price: '10,000원', note: '진한 국물' }, { name: '', price: '', note: '' }, { name: '', price: '', note: '' }],
    skip: { products: false, strengths: true, faq: true },
  };
  const input = salesInputFromForm(form);
  assert.strictEqual(input.skipMenu, false);
  assert.strictEqual(input.menu, '뼈 해장국 10,000원 (진한 국물)');
  assert.strictEqual(menuFromProducts([{ name: '', price: '9,000원', note: '' }]), '', '이름 없는 줄은 버린다');
  assert.deepStrictEqual(faqsFromForm([{ q: ' q ', a: ' a ' }, { q: 'q2', a: '' }]), [{ q: 'q', a: 'a' }]);
  assert.deepStrictEqual(cleanFaqItems([{ q: 'a', a: 'b' }, { q: '', a: 'x' }]), [{ q: 'a', a: 'b' }]);

  // 저장된 문서(meta)에서 5문답 칸 되살리기 — 기존 저장 가게 호환
  const parsed = productsFromMenu('뼈 해장국 10,000원 (진한 국물) · 우거지 해장국 10,000원 (매일 우려낸 국물)');
  assert.strictEqual(parsed.length, 3);
  assert.deepStrictEqual(parsed[0], { name: '뼈 해장국', price: '10,000원', note: '진한 국물' });
  assert.strictEqual(parsed[1].name, '우거지 해장국');
  assert.strictEqual(parsed[2].name, '');
});

const failed = results.filter(([, ok]) => !ok);
if (failed.length > 0) {
  console.log(`\n${failed.length} check(s) failed`);
  process.exit(1);
}
console.log(`\nsales site v7.0: ${results.length} checks passed`);
