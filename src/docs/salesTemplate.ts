/**
 * ABI 손님용 1페이지 가게 광고페이지 렌더러 (v6.1.0 · 4종 에디토리얼 아키텍처).
 *
 * Pure module: no AI, no store, no React — it takes the owner's answers plus the
 * copy and returns one standalone HTML document that a customer can open on a
 * phone, print, or receive as a file. Keeping it pure lets the offline test
 * suite render and inspect the page without a device.
 *
 * v6.1.0 — 업종마다 다른 디자이너가 만든 것처럼 4가지 골격 자체를 갈라 둔다
 * (`work/abi-customer-pages-v2` 승인본을 그대로 옮김):
 *
 *   store   → 01 베이커리·음식 (bakery)     풀블리드 아침 사진 + 점선 가격판
 *   pro     → 02 뷰티·살롱     (beauty)     비대칭 매거진 커버 + 아치 사진 + 01·02·03 리스트
 *   teacher → 03 부티크·공방   (boutique)   갤러리 마스트헤드 + 매트 플레이트 + 2단 그리드
 *   b2b     → 04 서비스·전문직 (service)    다크 슬레이트 헤더 + 서비스 표 + 3단계 + 전화 상담
 *
 * 대표 사진 모드(v6.1):
 *   photoMode 'custom' → 사장님이 올린 사진(data URL, ≤ MAX_INLINE_PHOTO)을 인라인
 *   photoMode 'stock'  → 업종별 기본 사진(https://abi-biz.pages.dev/stock/*.webp)
 *   photoMode 'none'   → 사진 없이 글자만 (<html class="nophoto">)
 *   지정 없음(레거시)  → 올린 사진이 있으면 custom, 없으면 기본 사진(stock)
 *   custom 인데 사진을 읽을 수 없으면 → 깨진 이미지 대신 기본 사진으로 폴백
 *
 * 모든 페이지에는 손님 검색·지도·AI 검색(ChatGPT·Perplexity 등)이 읽는
 * `LocalBusiness` JSON-LD 구조화 데이터와 description·og 메타가 함께 들어간다.
 */

import type { SalesPhotoMode as StoredPhotoMode, SalesTone } from '../store/types';
import { esc } from './templates';
import { BAKERY_CSS, BEAUTY_CSS, BOUTIQUE_CSS, SERVICE_CSS } from './salesStyles';
import { MAX_INLINE_PHOTO, isPhotoWithinLimit } from './photoResize';

export { MAX_INLINE_PHOTO };

/** 사업자에게 공개하는 링크 — 푸터 `Powered by A·BI`의 목적지. */
export const ABI_CREDIT_URL = 'https://ajak-75.github.io/';

/** 승인된 업종별 기본 사진이 놓이는 정적 호스팅 경로 (Cloudflare Pages). */
export const STOCK_PHOTO_BASE = 'https://abi-biz.pages.dev/stock';

export type SalesPhotoMode = StoredPhotoMode;
export type { SalesPhotoMode as PhotoMode };

export interface StockPhoto {
  /** 파일 이름(확장자 없음) — stock/{key}.webp */
  key: string;
  url: string;
  width: number;
  height: number;
  alt: string;
  /** 카톡 링크 미리보기(og:image)용 JPEG — stock/{key}.jpg, 1200×630 (v6.1.1). */
  ogUrl: string;
}

/** 업종별 기본 사진 — 4-up 승인 시트(abi-cpv2-4up-sheet)와 같은 사진. */
export const STOCK_PHOTOS: Record<SalesTone, StockPhoto> = {
  store: {
    key: 'bakery',
    url: `${STOCK_PHOTO_BASE}/bakery.webp`,
    ogUrl: `${STOCK_PHOTO_BASE}/bakery.jpg`,
    width: 780,
    height: 840,
    alt: '햇살 드는 나무 작업대 위 갓 구운 소금빵과 깜빠뉴',
  },
  pro: {
    key: 'beauty',
    url: `${STOCK_PHOTO_BASE}/beauty.webp`,
    ogUrl: `${STOCK_PHOTO_BASE}/beauty.jpg`,
    width: 720,
    height: 960,
    alt: '자연광이 드는 살롱 데스크 위 세라믹 화병과 뉴트럴 톤 용기들',
  },
  teacher: {
    key: 'boutique',
    url: `${STOCK_PHOTO_BASE}/boutique.webp`,
    ogUrl: `${STOCK_PHOTO_BASE}/boutique.jpg`,
    width: 780,
    height: 585,
    alt: '오후 햇살이 드는 선반 위 스톤웨어 머그와 마른 가지',
  },
  b2b: {
    key: 'service',
    url: `${STOCK_PHOTO_BASE}/service.webp`,
    ogUrl: `${STOCK_PHOTO_BASE}/service.jpg`,
    width: 960,
    height: 600,
    alt: '햇살 드는 밝은 거실, 흰 커튼과 원목 바닥',
  },
};

/** 업종(톤) 하나의 기본 사진. 알 수 없는 톤은 매장(베이커리) 기본 사진. */
export function stockPhotoFor(tone: SalesTone): StockPhoto {
  return STOCK_PHOTOS[tone] ?? STOCK_PHOTOS.store;
}

export interface SalesSiteInput {
  businessName: string;
  tagline: string;
  /** Up to three short strengths; empty strings are dropped. */
  strengths: string[];
  phone: string;
  /** 영업시간 — 있으면 연락처 아래 한 줄로 보여 준다(예: 매일 08:00–20:00). */
  hours?: string;
  /** v6.0 — 업종(예: 베이커리). 톤 선택과 AI 문구에 쓰인다. */
  kind?: string;
  /** v6.0 — 주소(예: 동네 골목길 12). 있으면 연락처에 한 줄로 보여 준다. */
  address?: string;
  /** v6.0 — 대표 메뉴(예: 소금빵 3,500원 · 바게트 4,800원). */
  menu?: string;
  /** KakaoTalk id or open-chat link. */
  kakao: string;
  /** Naver place/blog link, or a search keyword. */
  naver: string;
  /** Booking page link (네이버 예약, 캘린더, 폼 …). */
  booking: string;
  tone: SalesTone;
  /** v6.1 — 대표 사진 모드. 없으면 사진 유무로 자동 판정(사진 없으면 기본 사진). */
  photoMode?: SalesPhotoMode;
}

export interface SalesStrength {
  title: string;
  body: string;
}

export interface SalesCopy {
  /** The name as shown in the big hero line. */
  headline: string;
  tagline: string;
  /** One or two sentences under the hero; empty when we have nothing true to say. */
  intro: string;
  strengths: SalesStrength[];
  /** Closing line above the footer. */
  closing: string;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 홍보 카드(promoCard.ts)가 쓰는 업종별 색·서체·문구 — v5.9.8 기준 유지
 * ──────────────────────────────────────────────────────────────────────────── */

interface ToneStyle {
  /** 샴페인·브론즈 계열의 포인트 색 — 장식이 아니라 한 줄과 숫자에만. */
  accent: string;
  /** 포인트 색 위에 얹는 잉크. */
  accentInk: string;
  /** Small line above the headline — the industry, not a claim. */
  kicker: string;
  /** 업종마다 다른 글씨체 — 색감과 같은 결의 서체를 쓴다. */
  type: {
    family: string;
    weight: number;
  };
  /** 영문·숫자 전용 서체. */
  display: string;
  /** 사진 없는 카드의 업종별 팔레트. */
  hero: {
    bg: string;
    ink: string;
    muted: string;
    line: string;
  };
}

const TONES: Record<SalesTone, ToneStyle> = {
  store: {
    accent: '#B08D57',
    accentInk: '#4A3826',
    kicker: '베이커리 · 음식',
    type: { family: "'Gowun Batang', 'Noto Serif KR', 'Apple SD Gothic Neo', serif", weight: 700 },
    display: "'Cormorant Garamond', 'Gowun Batang', serif",
    hero: { bg: '#F5EBDC', ink: '#2A1D14', muted: '#6B5546', line: 'rgba(109, 63, 39, 0.24)' },
  },
  pro: {
    accent: '#A07E4E',
    accentInk: '#3F3020',
    kicker: '뷰티 · 살롱',
    type: { family: "'Hahmlet', 'Noto Serif KR', 'Apple SD Gothic Neo', serif", weight: 500 },
    display: "'Playfair Display', 'Cormorant Garamond', serif",
    hero: { bg: '#F3E6E2', ink: '#3A2A2C', muted: '#71555A', line: 'rgba(123, 84, 89, 0.26)' },
  },
  teacher: {
    accent: '#9C8F63',
    accentInk: '#413A24',
    kicker: '부티크 · 공방',
    type: { family: "'Pretendard Variable', Pretendard, 'Noto Sans KR', 'Apple SD Gothic Neo', sans-serif", weight: 400 },
    display: "'Montserrat', 'Pretendard Variable', sans-serif",
    hero: { bg: '#F6F3EC', ink: '#24312A', muted: '#59655B', line: 'rgba(46, 66, 53, 0.22)' },
  },
  b2b: {
    accent: '#8C7B5B',
    accentInk: '#3B3223',
    kicker: '서비스 · 전문직',
    type: { family: "'Pretendard Variable', Pretendard, 'Noto Sans KR', 'Apple SD Gothic Neo', sans-serif", weight: 900 },
    display: "'Cinzel', 'Montserrat', serif",
    hero: { bg: '#111111', ink: '#FFFFFF', muted: '#BEB8AE', line: 'rgba(255, 255, 255, 0.22)' },
  },
};

/** Paper and ink — 홍보 카드 등 다른 모듈이 같은 기준을 쓸 때 참고한다. */
export const EDITORIAL = {
  paper: '#FAF9F6',
  ink: '#141414',
  muted: '#5A544C',
  line: '#E4DED2',
  faint: '#8C857A',
} as const;

export const SALES_TONE_STORY: Record<SalesTone, string> = {
  store: '메뉴·가격판 중심',
  teacher: '작품·소개 중심',
  b2b: '서비스 표·진행 순서 중심',
  pro: '시술 메뉴·예약 중심',
};

/** 화면·카드가 같은 색과 업종 문구를 쓰도록 한 곳에서 내보낸다. */
export function salesToneStyle(tone: SalesTone): { accent: string; accentInk: string; kicker: string } {
  const style = TONES[tone] ?? TONES.store;
  return { accent: style.accent, accentInk: style.accentInk, kicker: style.kicker };
}

/** 홍보 카드·카톡 미리보기 그림이 광고페이지와 같은 색을 쓰도록 내보낸다. */
export function salesHeroPalette(tone: SalesTone): {
  bg: string;
  ink: string;
  muted: string;
  line: string;
} {
  const style = TONES[tone] ?? TONES.store;
  return { bg: style.hero.bg, ink: style.hero.ink, muted: style.hero.muted, line: style.hero.line };
}

/** 업종별 카드 서체. */
export function salesToneFont(tone: SalesTone): { family: string; weight: number } {
  const style = TONES[tone] ?? TONES.store;
  return { family: style.type.family, weight: style.type.weight };
}

/* ────────────────────────────────────────────────────────────────────────────
 * 링크 · 연락처 도우미
 * ──────────────────────────────────────────────────────────────────────────── */

/** "www.xxx.com", "blog.naver.com/abc" → a real https link; plain text → null. */
export function normalizeLink(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  if (/\s/.test(value)) return null;
  if (/^www\.[a-z0-9-]+(\.[a-z0-9-]+)+/i.test(value)) return `https://${value}`;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(value)) return `https://${value}`;
  return null;
}

/** Korean phone number → tel: link, or null when it is not dialable. */
export function telHref(raw: string): string | null {
  const digits = raw.replace(/[^0-9+]/g, '');
  return digits.replace(/\+/g, '').length >= 7 ? `tel:${digits}` : null;
}

function naverHref(name: string, raw: string): string | null {
  const link = normalizeLink(raw);
  if (link) return link;
  const keyword = raw.trim() || name.trim();
  if (!keyword) return null;
  return `https://search.naver.com/search.naver?query=${encodeURIComponent(keyword)}`;
}

/** "https://booking.naver.com/booking/13/bizes/123456" → "booking.naver.com". */
function prettyLink(raw: string, link: string): string {
  const stripped = link.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  const typed = raw.trim();
  if (!/^https?:\/\//i.test(typed) && stripped.length <= 34) return stripped;
  return stripped.length > 34 ? stripped.split('/')[0] : stripped;
}

/** 링크가 있으면 링크로, 없으면 글자 그대로 — 표·정보 행 공통 표기. */
function linkValue(raw: string, href: string | null): string {
  if (!href) return esc(raw);
  const isHttp = /^https?:/i.test(href);
  const label = isHttp ? prettyLink(raw, href) : raw;
  return `<a href="${esc(href)}"${isHttp ? ' target="_blank" rel="noopener"' : ''}>${esc(label)}</a>`;
}

/** What we can honestly write without the AI: the owner's own words. */
export function localSalesCopy(input: SalesSiteInput): SalesCopy {
  const name = input.businessName.trim();
  const tagline = input.tagline.trim();
  const strengths = input.strengths
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((title) => ({ title, body: '' }));
  return {
    headline: name,
    tagline,
    // The tagline already sits under the headline; repeating it would read twice.
    intro: '',
    strengths,
    closing: '',
  };
}

/* ────────────────────────────────────────────────────────────────────────────
 * 대표 메뉴 파서 — "소금빵 3,500원 · 바게트 4,800원 (2시간)"
 * ──────────────────────────────────────────────────────────────────────────── */

export interface MenuItem {
  name: string;
  /** 입력에 적힌 가격 글자 그대로(예: "3,500원", "상담"), 없으면 null. */
  price: string | null;
  /** "2시간" 같은 소요 시간 표기(있을 때만). */
  dur: string | null;
}

/** '소금빵 3,500원 · 바게트 4,800원' → [{name, price, dur}, …] (없는 건 지어내지 않는다). */
export function parseMenuItems(menu: string | undefined | null): MenuItem[] {
  if (!menu) return [];
  const parts = menu.trim().split(/\s*[·•|]\s*|\n+|\s+\/\s+/);
  const items: MenuItem[] = [];
  for (const raw of parts) {
    let part = raw.trim();
    if (!part) continue;
    let dur: string | null = null;
    const dm = part.match(/[\(（]?\s*(\d+\s*(?:시간|분))\s*[\)）]?/);
    if (dm) {
      dur = dm[1].trim();
      part = (part.slice(0, dm.index ?? 0) + part.slice((dm.index ?? 0) + dm[0].length)).trim();
    }
    let price: string | null = null;
    let name: string;
    const pm = part.match(/((?:₩|KRW\s*)?\d[\d,]*\s*(?:만\s*원|원)?)\s*$/);
    if (pm && /\d/.test(pm[1])) {
      price = pm[1].trim();
      name = part.slice(0, pm.index ?? 0).replace(/[ -–—:]+$/g, '').trim();
    } else {
      const alt = part.match(/^(.*?)\s+(상담|문의)$/);
      if (alt) {
        name = alt[1].trim();
        price = alt[2];
      } else {
        name = part;
      }
    }
    items.push({ name: name || part, price, dur });
  }
  return items;
}

/** 가격 글자에 숫자가 들어 있는가 — "3,500원"은 가격, "상담"은 상태 표시. */
export function isPrice(price: string | null | undefined): boolean {
  return Boolean(price) && /\d/.test(String(price));
}

/** "3,500원" → 3500 · "3만원" → 30000 · "상담" → null (JSON-LD용 숫자 가격). */
export function priceKrw(price: string | null | undefined): number | null {
  if (!price || !/\d/.test(price)) return null;
  if (!/원|₩|KRW/i.test(price)) return null;
  const man = price.match(/(\d+(?:\.\d+)?)\s*만/);
  if (man) {
    const value = Math.round(parseFloat(man[1]) * 10000);
    return Number.isFinite(value) && value > 0 ? value : null;
  }
  const num = price.replace(/,/g, '').match(/\d+(?:\.\d+)?/);
  if (!num) return null;
  const value = Math.round(parseFloat(num[0]));
  return Number.isFinite(value) && value > 0 ? value : null;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 대표 사진 모드 — custom / stock / none
 * ──────────────────────────────────────────────────────────────────────────── */

export interface ResolvedSalesPhoto {
  mode: SalesPhotoMode;
  /** 페이지에 실제로 들어갈 사진 주소 — custom이면 data URL, stock이면 정적 URL. */
  src: string | null;
  stock: StockPhoto;
}

/** 인라인할 수 있는 사장님 사진인가 — data:image/… 이고 620KB 이하. */
export function isInlinePhoto(photo: string | null | undefined): photo is string {
  return typeof photo === 'string' && isPhotoWithinLimit(photo, MAX_INLINE_PHOTO);
}

/**
 * 실제로 페이지에 들어갈 사진을 정한다.
 *   'none'   → 글자만(nophoto)
 *   'custom' → 올린 사진(인라인 가능할 때) · 못 읽으면 기본 사진으로 폴백
 *   'stock'  → 업종 기본 사진
 *   없음     → 올린 사진이 있으면 custom, 없으면 기본 사진
 */
export function resolveSalesPhoto(
  input: Pick<SalesSiteInput, 'tone' | 'photoMode'>,
  photo?: string | null
): ResolvedSalesPhoto {
  const stock = stockPhotoFor(input.tone);
  const mode = input.photoMode;
  if (mode === 'none') return { mode: 'none', src: null, stock };
  if (mode === 'stock') return { mode: 'stock', src: stock.url, stock };
  const custom = isInlinePhoto(photo) ? photo : null;
  if (custom) return { mode: 'custom', src: custom, stock };
  // 'custom'인데 사진이 없거나 못 읽거나 너무 크면 깨진 이미지 대신 기본 사진.
  return { mode: 'stock', src: stock.url, stock };
}

/* ────────────────────────────────────────────────────────────────────────────
 * LocalBusiness JSON-LD (GEO) — 검색·지도·AI 검색이 읽는 구조화 데이터
 * ──────────────────────────────────────────────────────────────────────────── */

const SCHEMA_TYPE: Record<SalesTone, string> = {
  store: 'Bakery',
  pro: 'BeautySalon',
  teacher: 'Store',
  b2b: 'LocalBusiness',
};

const OFFER_ITEM_TYPE: Record<SalesTone, string> = {
  store: 'MenuItem',
  pro: 'Service',
  teacher: 'Product',
  b2b: 'Service',
};

/** JSON을 <script> 안에 넣을 때 `</script>` 주입을 막는다 — < > & 를 유니코드 이스케이프. */
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function localBusinessJsonLd(
  input: SalesSiteInput,
  copy: SalesCopy,
  photo: ResolvedSalesPhoto
): Record<string, unknown> | null {
  const name = input.businessName.trim() || copy.headline.trim();
  if (!name) return null;
  const tone = input.tone;
  const description = (copy.tagline.trim() || copy.intro.trim() || input.tagline.trim() || '').trim();
  const ld: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': SCHEMA_TYPE[tone] ?? 'LocalBusiness',
    name,
  };
  if (description) ld.description = description;
  const phone = input.phone.trim();
  if (phone) ld.telephone = phone;
  const street = (input.address ?? '').trim();
  const postal: Record<string, string> = { '@type': 'PostalAddress', addressCountry: 'KR' };
  if (street) postal.streetAddress = street;
  ld.address = postal;
  const hours = (input.hours ?? '').trim();
  if (hours) ld.openingHours = hours;
  // data URL 사진은 JSON-LD에 넣지 않는다(검색엔진이 못 읽고 페이지만 무거워진다).
  if (photo.mode === 'stock' && photo.src) ld.image = photo.src;

  const itemType = OFFER_ITEM_TYPE[tone] ?? 'Service';
  const offers: Array<Record<string, unknown>> = [];
  for (const item of parseMenuItems(input.menu)) {
    const price = priceKrw(item.price);
    if (price === null) continue;
    offers.push({
      '@type': 'Offer',
      itemOffered: { '@type': itemType, name: item.name },
      price: String(price),
      priceCurrency: 'KRW',
    });
  }
  if (offers.length > 0) {
    ld.hasOfferCatalog = {
      '@type': 'OfferCatalog',
      name: `${name} 메뉴`,
      itemListElement: offers,
    };
  }
  return ld;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 렌더 도우미
 * ──────────────────────────────────────────────────────────────────────────── */

const FONTS: Record<SalesTone, string> = {
  store:
    'https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700' +
    '&amp;family=Noto+Sans+KR:wght@300;400;500;700&amp;display=swap',
  pro:
    'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500' +
    '&amp;family=Gowun+Batang:wght@400;700' +
    '&amp;family=Noto+Sans+KR:wght@300;400;500;700&amp;display=swap',
  teacher:
    'https://fonts.googleapis.com/css2?family=Libre+Baskerville:ital,wght@0,400;0,700;1,400' +
    '&amp;family=Noto+Sans+KR:wght@300;400;500;700' +
    '&amp;family=Noto+Serif+KR:wght@400;500;600;700&amp;display=swap',
  b2b: 'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;900&amp;display=swap',
};

const THEME_COLOR: Record<SalesTone, string> = {
  store: '#FAF6EE',
  pro: '#FBF8F6',
  teacher: '#FFFFFF',
  b2b: '#14212E',
};

const CSS_BY_TONE: Record<SalesTone, string> = {
  store: BAKERY_CSS,
  pro: BEAUTY_CSS,
  teacher: BOUTIQUE_CSS,
  b2b: SERVICE_CSS,
};

/** 사진이 없거나(?photo=off) 사진이 깨지면 html.nophoto 로 글자 히어로에 기댄다. */
const NO_PHOTO_SCRIPT =
  '<script>(function(){var d=document.documentElement;try{if(/[?&]photo=off\\b/.test(location.search))d.classList.add("nophoto");}catch(e){}var imgs=document.querySelectorAll("img.hero-img");for(var i=0;i<imgs.length;i++){if(imgs[i].complete&&imgs[i].naturalWidth===0)d.classList.add("nophoto");imgs[i].addEventListener("error",function(){d.classList.add("nophoto");});}})();</script>';

function photoPicture(photo: ResolvedSalesPhoto, customAlt: string): string {
  if (photo.mode === 'none' || !photo.src) return '';
  if (photo.mode === 'custom') {
    return `<picture><img class="hero-img" src="${esc(photo.src)}" alt="${esc(customAlt)}" decoding="async" fetchpriority="high"></picture>`;
  }
  const s = photo.stock;
  return (
    `<picture><source srcset="${esc(s.url)}" type="image/webp">` +
    `<img class="hero-img" src="${esc(s.url)}" alt="${esc(s.alt)}" width="${s.width}" height="${s.height}" decoding="async" fetchpriority="high"></picture>`
  );
}

interface PageHead {
  tone: SalesTone;
  title: string;
  desc: string;
  ogImage: string | null;
  jsonLd: string;
  noPhoto: boolean;
}

/** 카톡·페이스북 링크 미리보기 표준 비율 — 기본 사진 og:image(JPEG) 크기. */
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

function pageHead(o: PageHead): string {
  // og:image는 한 장만 내보낸다 — 기본 사진은 1200×630 JPEG(stock/*.jpg).
  const ogImage = o.ogImage
    ? `<meta property="og:image" content="${esc(o.ogImage)}">\n` +
      `<meta property="og:image:width" content="${OG_IMAGE_WIDTH}">\n` +
      `<meta property="og:image:height" content="${OG_IMAGE_HEIGHT}">\n` +
      `<meta property="og:image:type" content="image/jpeg">\n` +
      `<meta property="og:image:alt" content="${esc(o.title)}">\n` +
      `<meta name="twitter:card" content="summary_large_image">\n` +
      `<meta name="twitter:image" content="${esc(o.ogImage)}">\n`
    : '';
  return `<!DOCTYPE html>
<html lang="ko" translate="no" class="notranslate${o.noPhoto ? ' nophoto' : ''}">
<head>
<meta charset="utf-8">
<meta name="google" content="notranslate">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="${THEME_COLOR[o.tone]}">
<meta name="description" content="${esc(o.desc)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.desc)}">
${ogImage}<title>${esc(o.title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS[o.tone]}">
<script type="application/ld+json">${o.jsonLd}</script>
<style>${CSS_BY_TONE[o.tone]}</style>
</head>
`;
}

interface RenderBits {
  name: string;
  headline: string;
  tagline: string;
  kind: string;
  intro: string;
  closing: string;
  strengths: string[];
  phone: string;
  tel: string | null;
  hours: string;
  address: string;
  menu: string;
  kakao: string;
  naver: string;
  booking: string;
  photo: ResolvedSalesPhoto;
  year: number;
  title: string;
  desc: string;
  jsonLd: string;
  noPhoto: boolean;
}

function bitsOf(input: SalesSiteInput, copy: SalesCopy, photo: ResolvedSalesPhoto): RenderBits {
  const name = input.businessName.trim() || copy.headline.trim();
  const headline = copy.headline.trim() || name;
  const tagline = (copy.tagline.trim() || input.tagline.trim()).trim();
  const year = new Date().getFullYear();
  const title = tagline ? `${name} — ${tagline}` : name;
  const desc = (tagline || copy.intro.trim() || name).trim();
  const ld = localBusinessJsonLd(input, copy, photo);
  return {
    name,
    headline,
    tagline,
    kind: (input.kind ?? '').trim(),
    intro: copy.intro.trim(),
    closing: copy.closing.trim(),
    strengths: copy.strengths.map((item) => item.title.trim()).filter(Boolean).slice(0, 3),
    phone: input.phone.trim(),
    tel: telHref(input.phone),
    hours: (input.hours ?? '').trim(),
    address: (input.address ?? '').trim(),
    menu: (input.menu ?? '').trim(),
    kakao: input.kakao.trim(),
    naver: input.naver.trim(),
    booking: input.booking.trim(),
    photo,
    year,
    title,
    desc,
    jsonLd: ld ? jsonForScript(ld) : '',
    noPhoto: photo.mode === 'none',
  };
}

function footerOf(b: RenderBits): string {
  return `  <footer class="foot">
    <div class="foot-row"><span class="foot-name">${esc(b.name)}</span><span>© ${b.year}</span></div>
    <a class="powered" href="${ABI_CREDIT_URL}" target="_blank" rel="noopener">Powered by <span class="abi">A·BI</span></a>
  </footer>`;
}

/** 정보 행 값 — 전화는 tel:, 나머지는 링크/글자. */
function contactValue(b: RenderBits, key: 'phone' | 'kakao' | 'naver' | 'booking'): string {
  if (key === 'phone') {
    return b.tel ? `<a href="${esc(b.tel)}">${esc(b.phone)}</a>` : esc(b.phone);
  }
  if (key === 'kakao') return linkValue(b.kakao, normalizeLink(b.kakao));
  if (key === 'naver') return linkValue(b.naver, naverHref(b.name, b.naver));
  return linkValue(b.booking, normalizeLink(b.booking));
}

/* ────────────────────────────────────────────────────────────────────────────
 * 01 — 베이커리 · 카페 · 음식점  (tone: store → bakery)
 * ──────────────────────────────────────────────────────────────────────────── */

function renderBakery(b: RenderBits): string {
  const kind = b.kind || '베이커리';
  const items = parseMenuItems(b.menu);
  const rows: Array<[string, string]> = [];
  if (b.hours) rows.push(['영업시간', esc(b.hours)]);
  if (b.address) rows.push(['주소', esc(b.address)]);
  if (b.phone) rows.push(['전화', contactValue(b, 'phone')]);
  if (b.kakao) rows.push(['카카오톡', contactValue(b, 'kakao')]);
  if (b.naver) rows.push(['네이버', contactValue(b, 'naver')]);
  if (b.booking) rows.push(['예약', contactValue(b, 'booking')]);
  const infoHtml = rows
    .map(([k, v]) => `      <div><dt>${esc(k)}</dt><dd>${v}</dd></div>`)
    .join('\n');

  let menuBlock = '';
  if (items.length > 0) {
    const lis = items.map((it) => {
      const pr = it.price;
      let prHtml = '';
      if (isPrice(pr)) prHtml = `<span class="m-pr">${esc(pr)}</span>`;
      else if (pr) prHtml = `<span class="m-pr alt">${esc(pr)}</span>`;
      const dur = it.dur ? `<span class="m-dur">${esc(it.dur)}</span>` : '';
      return `      <li><span class="m-nm">${esc(it.name)}</span>${dur}<span class="m-dots" aria-hidden="true"></span>${prHtml}</li>`;
    });
    menuBlock =
      '  <section class="menu">\n' +
      `    <div class="menu-head"><h2>오늘의 빵</h2><span class="micro">Menu · ${String(items.length).padStart(2, '0')}</span></div>\n` +
      '    <ul class="board">\n' +
      lis.join('\n') +
      '\n    </ul>\n  </section>';
  } else if (b.menu) {
    menuBlock =
      '  <section class="menu">\n' +
      '    <div class="menu-head"><h2>오늘의 빵</h2><span class="micro">Menu</span></div>\n' +
      `    <p class="about">${esc(b.menu)}</p>\n  </section>`;
  }

  let sigBlock = '';
  if (b.strengths.length > 0) {
    const sl = b.strengths
      .map((s, i) => `      <li><span class="s-n">${String(i + 1).padStart(2, '0')}</span><span class="s-t">${esc(s)}</span></li>`)
      .join('\n');
    sigBlock = `  <section class="sig">
    <p class="micro">Signature</p>
    <ol class="sig-list">
${sl}
    </ol>
  </section>`;
  }

  const quote = b.closing
    ? `  <section class="quote"><p><span class="qm">“</span>${esc(b.closing)}<span class="qm">”</span></p></section>`
    : '';

  const infoSection = rows.length
    ? `  <section class="info">
    <dl>
${infoHtml}
    </dl>
  </section>`
    : '';
  const about = b.intro ? `      <p class="about">${esc(b.intro)}</p>` : '';
  const bar = b.tel
    ? `<div class="bar"><span class="bar-name">${esc(b.name)}</span><a class="bar-cta" href="${esc(b.tel)}">전화 주문</a></div>`
    : '';

  const head = pageHead({
    tone: 'store',
    title: b.title,
    desc: b.desc,
    ogImage: b.photo.mode === 'stock' ? b.photo.stock.ogUrl : null,
    jsonLd: b.jsonLd,
    noPhoto: b.noPhoto,
  });

  return `${head}<body>
<main class="page bakery" data-tone="store">
  <figure class="lede">
    ${photoPicture(b.photo, `${b.name} 대표 사진`)}
  </figure>
  <div class="lede-fallback" aria-hidden="true">
    <span class="lf-top">FRESH DAILY</span>
    <span class="lf-line"></span>
    <span class="lf-bot">${esc(kind)}</span>
  </div>

  <header class="plate">
    <p class="micro">Fresh Daily · ${esc(kind)}</p>
    <h1>${esc(b.headline)}</h1>
    ${b.tagline ? `<p class="tagline">${esc(b.tagline)}</p>` : ''}
${about}
  </header>

${menuBlock}
${sigBlock}
${quote}

${infoSection}

${footerOf(b)}
  ${bar}
</main>
${NO_PHOTO_SCRIPT}
</body></html>`;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 02 — 뷰티 · 네일 · 헤어 살롱  (tone: pro → beauty)
 * ──────────────────────────────────────────────────────────────────────────── */

function renderBeauty(b: RenderBits): string {
  const kind = b.kind || '뷰티 · 살롱';
  const items = parseMenuItems(b.menu);
  const initial = Array.from(b.name)[0] ?? '';
  const rows: Array<[string, string]> = [];
  if (b.hours) rows.push(['시간', esc(b.hours)]);
  if (b.address) rows.push(['주소', esc(b.address)]);
  if (b.phone) rows.push(['전화', contactValue(b, 'phone')]);
  if (b.kakao) rows.push(['카카오', contactValue(b, 'kakao')]);
  if (b.naver) rows.push(['네이버', contactValue(b, 'naver')]);
  if (b.booking) rows.push(['예약', contactValue(b, 'booking')]);
  const infoHtml = rows
    .map(([k, v]) => `      <div><dt>${esc(k)}</dt><dd>${v}</dd></div>`)
    .join('\n');

  let treatBlock = '';
  if (items.length > 0) {
    const lis = items.map((it, i) => {
      const pr = it.price;
      let prHtml = '';
      if (isPrice(pr)) prHtml = `<span class="t-pr">${esc(pr)}</span>`;
      else if (pr) prHtml = `<span class="t-pr alt">${esc(pr)}</span>`;
      const dur = it.dur ? `<span class="t-dur">${esc(it.dur)}</span>` : '';
      return (
        `      <li><span class="t-no" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>` +
        `<span class="t-nm">${esc(it.name)}${dur}</span>${prHtml}</li>`
      );
    });
    treatBlock =
      '  <section class="treat">\n' +
      `    <div class="treat-head"><h2>시술 메뉴</h2><span class="en">Menu · ${String(items.length).padStart(2, '0')}</span></div>\n` +
      '    <ol class="treat-list">\n' +
      lis.join('\n') +
      '\n    </ol>\n  </section>';
  } else if (b.menu) {
    treatBlock =
      '  <section class="treat">\n' +
      '    <div class="treat-head"><h2>시술 메뉴</h2><span class="en">Menu</span></div>\n' +
      `    <p class="intro">${esc(b.menu)}</p>\n  </section>`;
  }

  let sigBlock = '';
  if (b.strengths.length > 0) {
    const sl = b.strengths
      .map(
        (s, i) =>
          `      <li><span class="s-n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><span class="s-t">${esc(s)}</span></li>`
      )
      .join('\n');
    sigBlock = `  <section class="sig">
    <p class="en">Signature</p>
    <ol class="sig-list">
${sl}
    </ol>
  </section>`;
  }

  const ruleBlock = b.closing ? `  <p class="rule">${esc(b.closing)}</p>` : '';
  const pill = b.tel ? `    <a class="pill" href="${esc(b.tel)}">예약 문의</a>\n` : '';
  const infoSection =
    rows.length || pill
      ? `  <section class="info">\n    <dl>\n${infoHtml}\n    </dl>\n${pill}  </section>`
      : '';

  const bar = b.tel
    ? `<div class="bar"><span class="bar-name">${esc(b.name)}</span><a class="bar-cta" href="${esc(b.tel)}">예약 문의</a></div>`
    : '';

  const head = pageHead({
    tone: 'pro',
    title: b.title,
    desc: b.desc,
    ogImage: b.photo.mode === 'stock' ? b.photo.stock.ogUrl : null,
    jsonLd: b.jsonLd,
    noPhoto: b.noPhoto,
  });

  return `${head}<body>
<main class="page beauty" data-tone="pro">
  <header class="cover">
    <div class="rail" aria-hidden="true">
      <span class="rail-t">Menu</span>
      <span class="rail-line"></span>
      <span class="rail-t ko">예약제</span>
    </div>
    <div class="arch-col">
      <p class="kicker">${esc(kind)}</p>
      <figure class="arch">
        ${photoPicture(b.photo, `${b.name} 대표 사진`)}
        <span class="arch-mark" aria-hidden="true">${esc(initial)}</span>
      </figure>
      <h1>${esc(b.headline)}</h1>
      ${b.tagline ? `<p class="tagline">${esc(b.tagline)}</p>` : ''}
      ${b.intro ? `<p class="intro">${esc(b.intro)}</p>` : ''}
    </div>
  </header>

${treatBlock}
${sigBlock}
${ruleBlock}

${infoSection}

${footerOf(b)}
  ${bar}
</main>
${NO_PHOTO_SCRIPT}
</body></html>`;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 03 — 부티크 · 공방 · 플라워  (tone: teacher → boutique)
 * ──────────────────────────────────────────────────────────────────────────── */

function renderBoutique(b: RenderBits): string {
  const kind = b.kind || '공방 · 부티크';
  const items = parseMenuItems(b.menu);
  const initial = Array.from(b.name)[0] ?? '';
  const aboutText = b.intro || b.tagline;

  let worksBlock = '';
  if (items.length > 0) {
    const works = items.map((it) => {
      const pr = it.price;
      let prHtml = '';
      if (isPrice(pr)) prHtml = `<span class="w-pr">${esc(pr)}</span>`;
      else if (pr) prHtml = `<span class="w-pr alt">${esc(pr)}</span>`;
      const dur = it.dur ? `<span class="w-dur">${esc(it.dur)}</span>` : '';
      return `        <li><span class="w-nm">${esc(it.name)}${dur}</span>${prHtml}</li>`;
    });
    worksBlock = '      <ul class="works">\n' + works.join('\n') + '\n      </ul>';
  } else if (b.menu) {
    worksBlock = `      <p class="about">${esc(b.menu)}</p>`;
  }

  const notes = b.strengths.length
    ? '\n      <ul class="notes">' + b.strengths.map((s) => `<li>${esc(s)}</li>`).join('') + '</ul>'
    : '';

  const visit: Array<[string, string, string]> = [];
  if (b.address) visit.push(['wide', 'LOCATION', esc(b.address)]);
  if (b.hours) visit.push(['', 'HOURS', esc(b.hours)]);
  if (b.phone) visit.push(['', 'TEL', contactValue(b, 'phone')]);
  if (b.kakao) visit.push(['', 'KAKAO', contactValue(b, 'kakao')]);
  if (b.naver) visit.push(['', 'NAVER', contactValue(b, 'naver')]);
  if (b.booking) visit.push(['', 'BOOKING', contactValue(b, 'booking')]);
  const visitHtml = visit
    .map(([w, k, v]) => `    <div class="v${w ? ' wide' : ''}"><span class="k">${k}</span><p>${v}</p></div>`)
    .join('\n');
  const visitSection = visit.length ? `  <section class="visit">\n${visitHtml}\n  </section>\n` : '';

  const closing = b.closing ? `  <p class="closing">${esc(b.closing)}</p>\n` : '';
  const cta = b.tel
    ? `    <a class="text-cta" href="${esc(b.tel)}">방문 · 주문 문의<span class="arr" aria-hidden="true">→</span></a>\n`
    : '';

  const bar = b.tel
    ? `<div class="bar"><span class="bar-name">${esc(b.name)}</span><a class="bar-cta" href="${esc(b.tel)}">방문 · 주문 문의</a></div>`
    : '';

  const head = pageHead({
    tone: 'teacher',
    title: b.title,
    desc: b.desc,
    ogImage: b.photo.mode === 'stock' ? b.photo.stock.ogUrl : null,
    jsonLd: b.jsonLd,
    noPhoto: b.noPhoto,
  });

  return `${head}<body>
<main class="page boutique" data-tone="teacher">
  <header class="mast">
    <p class="kind">${esc(kind)}</p>
    <h1 class="brand">${esc(b.headline)}</h1>
    <div class="m-rule" aria-hidden="true"><span></span><i></i><span></span></div>
  </header>

  <figure class="plate">
    <div class="mat">
      ${photoPicture(b.photo, `${b.name} 대표 사진`)}
      <div class="plate-fallback" aria-hidden="true"><span class="pf-initial">${esc(initial)}</span></div>
    </div>
    <figcaption><span>Collection 01</span><span>Handcrafted</span></figcaption>
  </figure>

  <section class="cols">
    <div class="col">
      <h2><span class="ko">소개</span><span class="en">About</span></h2>
      <p class="about">${esc(aboutText)}</p>${notes}
    </div>
    <div class="col">
      <h2><span class="ko">대표 작품</span><span class="en">Works</span></h2>
${worksBlock}
    </div>
  </section>

${visitSection}${closing}  <div class="cta-wrap">
${cta}  </div>

${footerOf(b)}
  ${bar}
</main>
${NO_PHOTO_SCRIPT}
</body></html>`;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 04 — 로컬 서비스 · 전문직 · 수리 · 청소  (tone: b2b → service)
 * ──────────────────────────────────────────────────────────────────────────── */

function renderService(b: RenderBits): string {
  const kind = b.kind || '로컬 서비스';
  const items = parseMenuItems(b.menu);

  const badges = b.strengths.length
    ? '<ul class="badges">' + b.strengths.map((s) => `<li>${esc(s)}</li>`).join('') + '</ul>'
    : '';

  let svcBlock = '';
  if (items.length > 0) {
    const rows = items.map((it, i) => {
      const pr = it.price;
      let prCell = '';
      if (isPrice(pr)) prCell = `<td class="pr">${esc(pr)}</td>`;
      else if (pr) prCell = `<td class="pr alt">${esc(pr)}</td>`;
      else prCell = '<td class="pr alt">문의</td>';
      const dur = it.dur ? `<span class="dur">${esc(it.dur)}</span>` : '';
      return `      <tr><td class="n">${String(i + 1).padStart(2, '0')}</td><td class="nm">${esc(it.name)}${dur}</td>${prCell}</tr>`;
    });
    svcBlock =
      '  <section class="sec">\n' +
      '    <div class="sec-head"><span class="sec-idx">01</span><h2>서비스 안내</h2><span class="sec-en">Services</span></div>\n' +
      '    <table class="svc">\n' +
      '      <thead><tr><th scope="col">No.</th><th scope="col">서비스</th><th scope="col">예상 비용</th></tr></thead>\n' +
      '      <tbody>\n' +
      rows.join('\n') +
      '\n      </tbody>\n    </table>\n  </section>';
  } else if (b.menu) {
    svcBlock =
      '  <section class="sec">\n' +
      '    <div class="sec-head"><span class="sec-idx">01</span><h2>서비스 안내</h2><span class="sec-en">Services</span></div>\n' +
      `    <p class="closing" style="border-left:0;padding-left:0;margin:16px 0 0;color:var(--ink)">${esc(b.menu)}</p>\n  </section>`;
  }

  const stepsBlock =
    '  <section class="sec">\n' +
    '    <div class="sec-head"><span class="sec-idx">02</span><h2>진행 순서</h2><span class="sec-en">How it works</span></div>\n' +
    '    <ol class="steps">\n' +
    '      <li><span class="s-n">1</span><span class="s-t">전화</span></li>\n' +
    '      <li><span class="s-n">2</span><span class="s-t">방문 점검</span></li>\n' +
    '      <li><span class="s-n">3</span><span class="s-t">완료 확인</span></li>\n' +
    '    </ol>\n  </section>';

  const facts: Array<[string, string]> = [];
  if (b.hours) facts.push(['HOURS', esc(b.hours)]);
  if (b.address) facts.push(['ADDRESS', esc(b.address)]);
  if (b.phone) facts.push(['TEL', contactValue(b, 'phone')]);
  if (b.kakao) facts.push(['KAKAO', contactValue(b, 'kakao')]);
  if (b.naver) facts.push(['NAVER', contactValue(b, 'naver')]);
  if (b.booking) facts.push(['BOOKING', contactValue(b, 'booking')]);
  const factsHtml = facts.map(([k, v]) => `      <div><dt>${k}</dt><dd>${v}</dd></div>`).join('\n');
  const factsSection = facts.length
    ? `  <section class="facts">\n    <dl>\n${factsHtml}\n    </dl>\n  </section>\n`
    : '';

  const closing = b.closing ? `  <p class="closing">${esc(b.closing)}</p>\n` : '';
  const cta = b.tel
    ? `    <a class="cta" href="${esc(b.tel)}"><span class="cta-label">전화 상담하기</span><span class="cta-sub">${esc(b.phone)}</span></a>\n`
    : '';

  const bar = b.tel
    ? `<div class="bar"><a class="bar-tel" href="${esc(b.tel)}">${esc(b.phone)}</a><a class="bar-cta" href="${esc(b.tel)}">전화 상담하기</a></div>`
    : '';

  const head = pageHead({
    tone: 'b2b',
    title: b.title,
    desc: b.desc,
    ogImage: b.photo.mode === 'stock' ? b.photo.stock.ogUrl : null,
    jsonLd: b.jsonLd,
    noPhoto: b.noPhoto,
  });

  return `${head}<body>
<main class="page service" data-tone="b2b">
  <header class="head">
    <div class="head-top"><p class="head-kind">${esc(kind)}</p><p class="head-en">Local Service</p></div>
    <h1>${esc(b.headline)}</h1>
    ${b.tagline ? `<p class="tagline">${esc(b.tagline)}</p>` : ''}
    ${b.intro ? `<p class="intro">${esc(b.intro)}</p>` : ''}
    ${badges}
  </header>

  <figure class="band">
    ${photoPicture(b.photo, `${b.name} 대표 사진`)}
  </figure>

${svcBlock}

${stepsBlock}

${factsSection}${closing}  <div class="cta-wrap">
${cta}  </div>

${footerOf(b)}
  ${bar}
</main>
${NO_PHOTO_SCRIPT}
</body></html>`;
}

const RENDERERS: Record<SalesTone, (b: RenderBits) => string> = {
  store: renderBakery,
  pro: renderBeauty,
  teacher: renderBoutique,
  b2b: renderService,
};

/**
 * 한 장짜리 손님용 가게 홈페이지 HTML.
 *
 * @param input 사장님이 적은 가게 정보 (photoMode 포함 가능)
 * @param copy  사장님 말 또는 AI가 다듬은 문구
 * @param photo 사장님이 올린 대표 사진(data URL) — 없으면 업종 기본 사진이 들어간다
 */
export function renderSalesSite(
  input: SalesSiteInput,
  copy: SalesCopy,
  photo?: string | null
): string {
  const tone: SalesTone = input.tone in RENDERERS ? input.tone : 'store';
  const resolved = resolveSalesPhoto({ tone, photoMode: input.photoMode }, photo ?? null);
  const bits = bitsOf({ ...input, tone }, copy, resolved);
  return RENDERERS[tone](bits);
}

/* ────────────────────────────────────────────────────────────────────────────
 * 문자·메모용 순수 텍스트
 * ──────────────────────────────────────────────────────────────────────────── */

interface PlainRow {
  label: string;
  raw: string;
}

function plainRows(input: SalesSiteInput): PlainRow[] {
  const rows: PlainRow[] = [];
  if (input.phone.trim()) rows.push({ label: '전화', raw: input.phone.trim() });
  if (input.hours && input.hours.trim()) rows.push({ label: '영업시간', raw: input.hours.trim() });
  if (input.menu && input.menu.trim()) rows.push({ label: '대표 메뉴', raw: input.menu.trim() });
  if (input.address && input.address.trim()) rows.push({ label: '주소', raw: input.address.trim() });
  if (input.kakao.trim()) rows.push({ label: '카카오톡', raw: input.kakao.trim() });
  if (input.naver.trim()) rows.push({ label: '네이버', raw: input.naver.trim() });
  if (input.booking.trim()) rows.push({ label: '예약', raw: input.booking.trim() });
  return rows;
}

/** Plain-text version — what a text-only channel (SMS, 메모) can carry. */
export function salesPlainText(input: SalesSiteInput, copy: SalesCopy): string {
  const lines: string[] = [];
  const name = input.businessName.trim();
  lines.push(copy.headline.trim() || name);
  if (copy.tagline.trim()) lines.push(copy.tagline.trim());
  if (copy.intro.trim()) lines.push('', copy.intro.trim());
  const strengths = copy.strengths.filter((item) => item.title.trim());
  if (strengths.length > 0) {
    lines.push('', '■ 핵심 강점');
    strengths.forEach((item, index) => {
      lines.push(
        `0${index + 1} ${item.title.trim()}${item.body.trim() ? ` — ${item.body.trim()}` : ''}`
      );
    });
  }
  const rows = plainRows(input);
  if (rows.length > 0) {
    lines.push('', '■ 연락처');
    rows.forEach((row) => lines.push(`${row.label} ${row.raw}`));
  }
  if (copy.closing.trim()) lines.push('', copy.closing.trim());
  return lines.join('\n');
}
