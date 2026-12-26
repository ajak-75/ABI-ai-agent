/**
 * ABI 손님용 1페이지 가게 광고페이지 렌더러 (v6.2.0 · 4종 5단락 에디토리얼 랜딩페이지).
 *
 * Pure module: no AI, no store, no React — it takes the owner's answers plus the
 * copy and returns one standalone HTML document that a customer can open on a
 * phone, print, or receive as a file. Keeping it pure lets the offline test
 * suite render and inspect the page without a device.
 *
 * v6.2 — 승인된 `work/abi-landing-v3/bakery.html` 의 5단락 랜딩 뼈대(약 4화면)를
 * 4업종 모두가 나눠 쓴다. 업종마다 다른 디자이너가 만든 것처럼 히어로만 자기
 * 아이덴티티를 유지한다:
 *
 *   store   → 01 베이커리·음식 (bakery)     풀블리드 아침 사진 + 세리프 타이틀 밴드
 *   pro     → 02 뷰티·살롱     (beauty)     비대칭 매거진 커버 + 세로 MENU 레일 + 아치 사진
 *   teacher → 03 부티크·공방   (boutique)   화이트 갤러리 마스트헤드 + 매트 플레이트
 *   b2b     → 04 서비스·전문직 (service)    다크 슬레이트 헤더 + 신뢰 배지 + 16:10 사진 밴드
 *
 * 5단락 (모두 동일):
 *   1. 히어로 — 사진 · 이름 · 한 줄 소개 · 약속 칩 3 · 듀얼 CTA · 영업시간/주소
 *   2. 스토리 · 약속 — 인용 스트립 · 소개 문단 · 01·02·03 헤어라인 약속 3행
 *   3. 갤러리 · BEST 메뉴판 — 2열 4:5 갤러리 + 점선 리더 가격판(첫 항목 BEST)
 *   4. FAQ 아코디언 — 네이티브 <details> 3문 (첫 항목 열림, JS 없음)
 *   5. 오시는 길 · 지도 · 마감 카드 — 사실 표 · 네이버지도/카카오맵(주소 있을 때만) · 다크 초대 카드
 *   + 푸터 `Powered by A·BI` + 슬림 고정 하단 바
 *
 * 사장님이 추가로 입력할 항목은 0개다. 입력이 비어 있는 칸은 업종에 맞는
 * 사실형 운영 문구(당일 생산·예약제·정찰제 등)로 자동으로 채우고,
 * 수상·별점·후기·실적 같은 없는 사실은 절대 지어내지 않는다.
 *
 * 대표 사진 모드(v6.1 승계):
 *   photoMode 'custom' → 사장님이 올린 사진(data URL, ≤ MAX_INLINE_PHOTO)을 히어로에 인라인,
 *                        갤러리는 업종 기본 갤러리 사진 2장으로 채운다
 *   photoMode 'stock'  → 히어로·갤러리 모두 업종별 기본 사진(https://abi-biz.pages.dev/stock/*.webp)
 *   photoMode 'none'   → 사진 없이 글자만 (<html class="nophoto">, <img> 0개)
 *   지정 없음(레거시)  → 올린 사진이 있으면 custom, 없으면 기본 사진(stock)
 *   custom 인데 사진을 읽을 수 없으면 → 깨진 이미지 대신 기본 사진으로 폴백
 *
 * 모든 페이지에는 손님 검색·지도·AI 검색(ChatGPT·Perplexity 등)이 읽는
 * `LocalBusiness`(업종별 하위 타입) + `FAQPage` JSON-LD 구조화 데이터가 함께 들어간다.
 */

import type {
  SalesParkingChoice as StoredParkingChoice,
  SalesPhotoMode as StoredPhotoMode,
  SalesReserveChoice as StoredReserveChoice,
  SalesTone,
} from '../store/types';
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
/** v6.2.1 — 02 화면의 '예약 가능?' · '주차 가능?' 원터치 칩 값. */
export type ReserveChoice = StoredReserveChoice;
export type ParkingChoice = StoredParkingChoice;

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

/** v6.2 갤러리 사진 — 4:5 세로(560×700) WebP, 텍스트·워터마크 없음. */
export interface GalleryPhoto {
  key: string;
  url: string;
  width: number;
  height: number;
  alt: string;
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

/** v6.2 — 업종별 5단락 랜딩 갤러리 2장 (4:5 · 560×700 WebP). */
export const GALLERY_PHOTOS: Record<SalesTone, [GalleryPhoto, GalleryPhoto]> = {
  store: [
    {
      key: 'bakery-gallery-1',
      url: `${STOCK_PHOTO_BASE}/bakery-gallery-1.webp`,
      width: 560,
      height: 700,
      alt: '참나무 접시 위에 담긴 갓 구운 소금빵',
    },
    {
      key: 'bakery-gallery-2',
      url: `${STOCK_PHOTO_BASE}/bakery-gallery-2.webp`,
      width: 560,
      height: 700,
      alt: '햇살 드는 빵집 선반과 작업대 위의 바게트와 깜빠뉴',
    },
  ],
  pro: [
    {
      key: 'beauty-gallery-1',
      url: `${STOCK_PHOTO_BASE}/beauty-gallery-1.webp`,
      width: 560,
      height: 700,
      alt: '자연광이 드는 살롱 거울과 트래버틴 트레이 위 세럼 병들',
    },
    {
      key: 'beauty-gallery-2',
      url: `${STOCK_PHOTO_BASE}/beauty-gallery-2.webp`,
      width: 560,
      height: 700,
      alt: '햇살 드는 대리석 카운터 위 흰 타월과 세라믹 빗',
    },
  ],
  teacher: [
    {
      key: 'boutique-gallery-1',
      url: `${STOCK_PHOTO_BASE}/boutique-gallery-1.webp`,
      width: 560,
      height: 700,
      alt: '흰 벽 선반 위 스톤웨어 도자기와 린넨 주머니',
    },
    {
      key: 'boutique-gallery-2',
      url: `${STOCK_PHOTO_BASE}/boutique-gallery-2.webp`,
      width: 560,
      height: 700,
      alt: '오후 햇살 아래 놓인 크라프트 포장 상자와 자연색 리본',
    },
  ],
  b2b: [
    {
      key: 'service-gallery-1',
      url: `${STOCK_PHOTO_BASE}/service-gallery-1.webp`,
      width: 560,
      height: 700,
      alt: '햇살 드는 거실, 밝은 원목 바닥과 회색 소파',
    },
    {
      key: 'service-gallery-2',
      url: `${STOCK_PHOTO_BASE}/service-gallery-2.webp`,
      width: 560,
      height: 700,
      alt: '햇살 드는 창가 선반 위 흰 타월과 정리된 청소 도구',
    },
  ],
};

/** 업종(톤) 하나의 기본 사진. 알 수 없는 톤은 매장(베이커리) 기본 사진. */
export function stockPhotoFor(tone: SalesTone): StockPhoto {
  return STOCK_PHOTOS[tone] ?? STOCK_PHOTOS.store;
}

/** 업종(톤) 하나의 갤러리 사진 2장. */
export function galleryPhotosFor(tone: SalesTone): [GalleryPhoto, GalleryPhoto] {
  return GALLERY_PHOTOS[tone] ?? GALLERY_PHOTOS.store;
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
  /** v6.2.1 — 예약 가능? 비어 있으면(미선택) 예약 안내를 숨긴다. */
  reserve?: ReserveChoice;
  /** v6.2.1 — 주차 가능? 비어 있으면(미선택) 주차 안내를 숨긴다. */
  parking?: ParkingChoice;
  /** v6.2.1 — 사장님이 직접 적은 한 줄 자주 묻는 안내(업종별 질문의 답이 된다). */
  extraFaq?: string;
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
 * 업종별 5단락 문구 — 사장님이 비워 둔 칸을 사실형 운영 문구로만 채운다.
 * (수상·별점·후기·실적·임의 가격은 절대 만들지 않는다)
 * ──────────────────────────────────────────────────────────────────────────── */

export interface SalesFaq {
  q: string;
  a: string;
}

interface SalesToneText {
  /** 히어로 눈썹 문구 앞부분 (예: Fresh Daily) */
  eyebrowPrefix: string;
  /** 업종 입력이 비었을 때 보여 줄 기본 업종명 */
  defaultKind: string;
  /** 한 줄 소개가 비었을 때 */
  heroSubDefault: string;
  /** 강점 입력이 없을 때 쓰는 약속 칩 3 */
  chipDefaults: [string, string, string];
  /** 마무리 한 줄이 없을 때 인용 스트립 문구 */
  pullDefault: string;
  storyTitle: string;
  storyDefault: (name: string) => string;
  /** 강점 입력이 없을 때 쓰는 01·02·03 약속 */
  promiseDefaults: [SalesStrength, SalesStrength, SalesStrength];
  menuEyebrow: string;
  menuTitle: string;
  menuSub: string;
  menuNote: string;
  boardLabel: string;
  galleryCaptions: [string, string];
  visitTitle: string;
  inviteAria: string;
  inviteSub: string;
  inviteTitle: string;
  inviteCtaLabel: string;
  primaryCta: string;
  secondaryCta: string;
  barCta: string;
  barAria: string;
}

const TONE_TEXT: Record<SalesTone, SalesToneText> = {
  store: {
    eyebrowPrefix: 'Fresh Daily',
    defaultKind: '동네 베이커리',
    heroSubDefault: '매일 아침 굽는 무첨가 천연발효 빵',
    chipDefaults: ['당일 생산', '천연발효', '예약 포장'],
    pullDefault: '매일 아침, 갓 구운 빵으로 하루를 열어요.',
    storyTitle: '이 집을 찾는 이유',
    storyDefault: (name) =>
      `${name} — 동네에서 매일 아침 문을 여는 작은 빵집입니다. 전날 저녁 반죽을 일으켜 다음 날 첫 오븐에 올리고, 가족이 매일 먹어도 부담 없는 빵만 굽습니다.`,
    promiseDefaults: [
      { title: '당일 생산, 당일 판매', body: '남은 빵 없이 그날 반죽해 그날 구워 냅니다.' },
      { title: '무첨가 천연발효', body: '유화제·보존제 없이 밀가루, 물, 소금, 발효종으로만 빚습니다.' },
      { title: '편한 예약 포장', body: '전화 한 통이면 원하시는 시간에 맞춰 미리 챙겨 드립니다.' },
    ],
    menuEyebrow: 'Menu · Signature',
    menuTitle: '오늘의 빵',
    menuSub: '매일 아침 오븐에서 나오는 대표 빵 세 가지.',
    menuNote: '인기 빵은 오후에 조기 품절될 수 있어 전화 예약을 권해 드려요.',
    boardLabel: '메뉴와 가격',
    galleryCaptions: ['소금빵', '바게트 · 깜빠뉴'],
    visitTitle: '오시는 길',
    inviteAria: '전화 예약 안내',
    inviteSub: 'Fresh from the oven',
    inviteTitle: '오늘 저녁 식탁에,<br>따뜻한 빵 한 덩이',
    inviteCtaLabel: '전화 예약하기',
    primaryCta: '전화 주문',
    secondaryCta: '메뉴 보기 ↓',
    barCta: '전화 주문',
    barAria: '빠른 전화 주문',
  },
  pro: {
    eyebrowPrefix: 'Beauty Salon',
    defaultKind: '뷰티 · 살롱',
    heroSubDefault: '오늘의 나를 정돈하는 조용한 시술',
    chipDefaults: ['1:1 상담', '예약제', '프리미엄 제품'],
    pullDefault: '한 사람의 시간을 넉넉히, 서두르지 않고.',
    storyTitle: '이 공간을 찾는 이유',
    storyDefault: (name) =>
      `${name} — 조용히 시간을 내어 나를 돌보는 살롱입니다. 상담부터 마무리까지 한 분씩 차분하게, 지금 상태에 꼭 맞는 것만 제안합니다.`,
    promiseDefaults: [
      { title: '1:1 충분한 상담', body: '시술 전에 원하는 방향과 지금 상태를 충분히 듣고 시작합니다.' },
      { title: '예약제로 조용하게', body: '한 시간에 한 분씩, 기다리지 않고 여유롭게 받으실 수 있습니다.' },
      { title: '프리미엄 제품만', body: '모발과 피부에 부담이 적은 제품만 골라 씁니다.' },
    ],
    menuEyebrow: 'Menu · Signature',
    menuTitle: '시술 메뉴',
    menuSub: '대표적인 시술 세 가지와 소요 시간.',
    menuNote: '예약금이나 소요 시간은 시술마다 달라요. 전화로 편하게 문의해 주세요.',
    boardLabel: '시술 메뉴와 가격',
    galleryCaptions: ['살롱 공간', '정돈된 도구'],
    visitTitle: '방문 안내',
    inviteAria: '전화 예약 안내',
    inviteSub: 'Book your time',
    inviteTitle: '오늘의 나를 위한<br>조용한 한 시간',
    inviteCtaLabel: '전화 예약하기',
    primaryCta: '전화 예약',
    secondaryCta: '메뉴 보기 ↓',
    barCta: '예약 문의',
    barAria: '빠른 예약 문의',
  },
  teacher: {
    eyebrowPrefix: 'Handcrafted',
    defaultKind: '공방 · 부티크',
    heroSubDefault: '직접 만들고, 소량으로만 나누는 물건들',
    chipDefaults: ['직접 제작', '소량 한정', '맞춤 수선'],
    pullDefault: '손이 가는 만큼, 오래 쓰는 물건이 됩니다.',
    storyTitle: '이 공방의 일',
    storyDefault: (name) =>
      `${name} — 조용한 동네에서 하나씩 손으로 빚는 공방입니다. 화려하지 않아도 볼 때마다 기분이 좋아지는, 오래 곁에 두고 싶은 것들을 만듭니다.`,
    promiseDefaults: [
      { title: '하나하나 직접 제작', body: '주문받은 뒤 손으로 빚고 다듬어 보내 드립니다.' },
      { title: '소량 한정 제작', body: '많이 만들지 않아요. 한 번에 소량만, 품질이 고를 때까지 만듭니다.' },
      { title: '맞춤 수선과 포장', body: '크기나 쓰임에 맞춰 수선하고, 선물용 포장도 해 드립니다.' },
    ],
    menuEyebrow: 'Works · Signature',
    menuTitle: '대표 작품',
    menuSub: '손수 만드는 대표 작품 세 가지.',
    menuNote: '작품마다 만드는 시간이 달라요. 정확한 일정은 전화로 알려 드려요.',
    boardLabel: '대표 작품과 가격',
    galleryCaptions: ['도자기 소품', '선물 포장'],
    visitTitle: '오시는 길',
    inviteAria: '방문 · 주문 문의 안내',
    inviteSub: 'Made by hand',
    inviteTitle: '일상에 오래 남는<br>한 점의 손길',
    inviteCtaLabel: '전화 문의하기',
    primaryCta: '전화 문의',
    secondaryCta: '작품 보기 ↓',
    barCta: '방문 · 주문 문의',
    barAria: '빠른 방문 · 주문 문의',
  },
  b2b: {
    eyebrowPrefix: 'Local Service',
    defaultKind: '로컬 서비스',
    heroSubDefault: '필요한 순간, 믿고 맡길 수 있는 동네 서비스',
    chipDefaults: ['투명한 견적', '당일 응대', '작업 후 A/S'],
    pullDefault: '견적부터 마무리까지, 투명하게.',
    storyTitle: '이 업체를 믿는 이유',
    storyDefault: (name) =>
      `${name} — 가까운 동네에서 궁금한 점은 바로 답해 드리는 서비스 업체입니다. 현장 상황을 먼저 확인하고, 필요한 것만 정직하게 안내합니다.`,
    promiseDefaults: [
      { title: '투명한 견적', body: '작업 전에 비용과 범위를 먼저 말씀드리고 동의하신 뒤 시작합니다.' },
      { title: '당일 응대', body: '전화 주시면 일정을 바로 확인하고, 급한 일은 당일에도 움직입니다.' },
      { title: '작업 후 A/S', body: '마무리 뒤에도 불편한 곳이 있으면 책임지고 다시 살펴 드립니다.' },
    ],
    menuEyebrow: 'Services · Pricing',
    menuTitle: '서비스 안내',
    menuSub: '대표 서비스와 예상 비용.',
    menuNote: '현장 상황에 따라 비용이 달라질 수 있어요. 정확한 금액은 전화 상담으로 안내해 드려요.',
    boardLabel: '서비스와 예상 비용',
    galleryCaptions: ['쾌적한 공간', '정돈된 도구'],
    visitTitle: '이용 안내',
    inviteAria: '전화 상담 안내',
    inviteSub: 'Get in touch',
    inviteTitle: '고민되시면,<br>전화 한 통 먼저',
    inviteCtaLabel: '전화 상담하기',
    primaryCta: '전화 상담하기',
    secondaryCta: '서비스 보기 ↓',
    barCta: '전화 상담하기',
    barAria: '빠른 전화 상담',
  },
};

/** v6.2.1 — 사장님이 '예약 불가(현장 방문)'를 고르면 예약을 약속하는 기본 문구를 쓰지 않는다. */
const TONE_TEXT_NO_RESERVE: Partial<Record<SalesTone, Partial<SalesToneText>>> = {
  store: {
    chipDefaults: ['당일 생산', '천연발효', '꼼꼼한 포장'],
    promiseDefaults: [
      { title: '당일 생산, 당일 판매', body: '남은 빵 없이 그날 반죽해 그날 구워 냅니다.' },
      { title: '무첨가 천연발효', body: '유화제·보존제 없이 밀가루, 물, 소금, 발효종으로만 빚습니다.' },
      { title: '꼼꼼한 포장', body: '가져가시기 편하게 한 개씩 정성껏 포장해 드립니다.' },
    ],
    menuNote: '인기 빵은 조기 품절될 수 있어요.',
    inviteCtaLabel: '전화 주문하기',
  },
  pro: {
    chipDefaults: ['1:1 상담', '현장 방문', '프리미엄 제품'],
    promiseDefaults: [
      { title: '1:1 충분한 상담', body: '시술 전에 원하는 방향과 지금 상태를 충분히 듣고 시작합니다.' },
      { title: '차분한 1:1 진행', body: '상담부터 마무리까지 한 분씩 차분하게 진행합니다.' },
      { title: '프리미엄 제품만', body: '모발과 피부에 부담이 적은 제품만 골라 씁니다.' },
    ],
    primaryCta: '전화 문의',
    inviteCtaLabel: '전화 문의하기',
  },
};

/** 업종 기본 문구 — 예약 불가를 고른 업종은 예약을 약속하지 않는 문구로 바꿔 돌려준다. */
function toneTextFor(tone: SalesTone, reserve: ReserveChoice | null): SalesToneText {
  const base = TONE_TEXT[tone] ?? TONE_TEXT.store;
  if (reserve !== 'no') return base;
  const over = TONE_TEXT_NO_RESERVE[tone];
  return over ? { ...base, ...over } : base;
}

/** v6.2.1 — FAQ가 사장님의 예약·주차 선택과 한 줄 안내를 반영하도록 넘기는 값. */
export interface SalesFaqOptions {
  reserve?: ReserveChoice | null;
  parking?: ParkingChoice | null;
  extraFaq?: string | null;
}

interface ToneFaqBase {
  reserveYes: SalesFaq;
  reserveNo: SalesFaq;
  parking: Record<ParkingChoice, SalesFaq>;
  /** 사장님이 적은 '한 줄 자주 묻는 안내'가 들어가는 질문과 기본 답 */
  extraQ: string;
  extraDefaultA: string;
  /** 예약·주차를 고르지 않았을 때 빈자리를 채우는 안전한 기본 문답 (앞의 것부터) */
  safe: SalesFaq[];
}

const PARKING_FAQ: Record<ParkingChoice, SalesFaq> = {
  yes: {
    q: '주차가 가능한가요?',
    a: '네, 매장 앞에 잠시 주차할 수 있는 자리가 있어요. 자리가 좁을 수 있으니 짧게 대고 이용해 주시면 감사합니다.',
  },
  no: {
    q: '주차가 가능한가요?',
    a: '아니요, 매장 전용 주차 공간은 없어요. 방문 전에 주변 교통편을 미리 확인해 주세요.',
  },
  paid: {
    q: '주차가 가능한가요?',
    a: '매장 전용 주차 공간은 없어요. 근처 유료 주차장을 이용해 주시면 돼요.',
  },
};

const FAQ_BASE: Record<SalesTone, ToneFaqBase> = {
  store: {
    reserveYes: {
      q: '미리 전화로 예약할 수 있나요?',
      a: '네, 가능합니다. 원하시는 시간과 빵 이름을 말씀해 주시면 그 시간에 맞춰 미리 포장해 드려요. 인기 빵은 오후에 일찍 품절될 수 있어 예약하시는 걸 권해 드립니다.',
    },
    reserveNo: {
      q: '예약을 받나요?',
      a: '아니요, 예약은 받지 않고 매장에 오신 순서대로 판매해요. 원하시는 빵이 있으면 방문 전에 전화로 있는지 확인해 보셔도 좋아요.',
    },
    parking: PARKING_FAQ,
    extraQ: '남은 빵은 어떻게 보관하면 좋나요?',
    extraDefaultA: '당일 드시는 게 가장 맛있어요. 남으면 빵 겉에 물을 살짝 묻혀 180도 오븐에 3~4분 데워 드시면 갓 구운 맛에 가깝습니다.',
    safe: [
      { q: '포장해 가도 되나요?', a: '네, 고르신 빵은 그 자리에서 포장해 드려요.' },
      {
        q: '빵에 어떤 재료가 들어 있나요?',
        a: '재료가 궁금하시면 전화나 매장에서 편하게 물어봐 주세요. 알레르기가 있는 재료가 있으면 미리 말씀해 주시면 고를 때 안내해 드려요.',
      },
    ],
  },
  pro: {
    reserveYes: {
      q: '예약을 받나요?',
      a: '네, 예약제로 운영하고 있어요. 전화로 미리 시간을 잡아 두시면 기다리지 않으셔도 됩니다. 당일 예약은 빈 시간이 있을 때만 가능해요.',
    },
    reserveNo: {
      q: '예약 없이 방문해도 되나요?',
      a: '네, 예약 없이 방문하셔도 돼요. 시술 시간이 길어 기다리실 수 있으니 전화로 빈 시간을 확인하고 오시면 좋아요.',
    },
    parking: PARKING_FAQ,
    extraQ: '시술은 얼마나 걸리나요?',
    extraDefaultA: '메뉴마다 달라요. 메뉴에 적힌 소요 시간을 참고해 주시고, 첫 방문이시면 상담 시간이 조금 더 걸릴 수 있어요. 여유 있게 10~20분 정도 더 잡아 두시길 권해 드려요.',
    safe: [
      {
        q: '시술 전에 준비할 것이 있나요?',
        a: '특별히 없어요. 모발이나 손톱 상태를 미리 말씀해 주시면 더 잘 맞춰 드릴 수 있어요. 피부가 민감하시거나 알레르기가 있으시면 미리 꼭 알려 주세요.',
      },
      {
        q: '원하는 스타일을 상담할 수 있나요?',
        a: '네, 상담부터 시작해요. 원하시는 사진이나 스타일이 있으면 보여 주시면 지금 상태에 맞춰 안내해 드려요.',
      },
    ],
  },
  teacher: {
    reserveYes: {
      q: '예약을 받나요?',
      a: '네, 전화로 미리 예약하실 수 있어요. 원하시는 날짜와 시간을 말씀해 주시면 가능한 시간을 바로 알려 드려요.',
    },
    reserveNo: {
      q: '예약 없이 방문해도 되나요?',
      a: '네, 예약 없이 방문하셔도 돼요. 다만 자리를 비울 때가 있으니 방문 전에 전화로 한 번 확인해 주세요.',
    },
    parking: PARKING_FAQ,
    extraQ: '배송도 되나요?',
    extraDefaultA: '네, 전국 택배 발송이 가능해요. 깨지기 쉬운 도자기는 완충 포장해서 보내 드려요. 가까우시면 직접 방문하셔서 보고 고르셔도 좋아요.',
    safe: [
      {
        q: '주문하면 얼마나 걸리나요?',
        a: '작품마다 달라요. 바로 드릴 수 있는 작품은 당일에, 주문제작이나 수선은 보통 3~7일 정도 걸려요. 정확한 날짜는 주문하실 때 말씀드릴게요.',
      },
      {
        q: '품절된 작품은 다시 받을 수 있나요?',
        a: '네. 소량씩 직접 만드는 작품이라 품절이 잦아요. 원하시는 작품 이름을 남겨 주시면 다음 제작 일정을 알려 드릴게요.',
      },
    ],
  },
  b2b: {
    reserveYes: {
      q: '방문 예약을 받나요?',
      a: '네, 전화로 방문 일정을 예약하실 수 있어요. 원하시는 날짜와 시간을 말씀해 주시면 가능한 시간을 바로 확인해 드려요.',
    },
    reserveNo: {
      q: '방문 예약 없이 바로 연락해도 되나요?',
      a: '전화로 바로 연락해 주시면 돼요. 일정은 그날 상황에 따라 잡히니 전화로 먼저 확인해 주세요.',
    },
    parking: PARKING_FAQ,
    extraQ: '견적은 어떻게 받나요?',
    extraDefaultA: '전화로 현장 상황을 간단히 말씀해 주시면 예상 비용을 알려 드려요. 현장 확인이 필요하면 방문 후 정확히 안내해 드리고, 동의하신 뒤에만 작업을 시작해요.',
    safe: [
      {
        q: '어디까지 방문이 가능한가요?',
        a: '기본은 가까운 동네와 인근 지역까지 방문해요. 조금 먼 곳도 일정에 따라 방문할 수 있으니 전화로 위치를 말씀해 주시면 가능한지 바로 알려 드려요.',
      },
      {
        q: '작업 일정은 얼마나 걸리나요?',
        a: '작업 종류에 따라 달라요. 간단한 작업은 당일에도 진행할 수 있고, 규모가 있는 작업은 방문 점검 후 날짜를 잡아 드려요. 일정은 전화로 문의해 주시면 바로 확인해 드려요.',
      },
    ],
  },
};

/** 사장님이 02 화면에서 고른 예약·주차·한 줄 안내 → FAQ 옵션. */
export function faqOptionsOf(input: Pick<SalesSiteInput, 'reserve' | 'parking' | 'extraFaq'>): SalesFaqOptions {
  return {
    reserve: input.reserve === 'yes' || input.reserve === 'no' ? input.reserve : null,
    parking: input.parking === 'yes' || input.parking === 'no' || input.parking === 'paid' ? input.parking : null,
    extraFaq: input.extraFaq ?? null,
  };
}

/**
 * v6.2.1 — 자주 묻는 질문 3개. 화면(<details>)과 FAQPage JSON-LD가 같은 결과를 쓴다.
 *   · 예약·주차 칩을 고른 경우에만 그 문답이 들어간다 — '불가'나 '미선택'이면 약속하지 않는다.
 *   · 사장님이 적은 '한 줄 자주 묻는 안내'는 업종별 질문(extraQ)의 답이 된다.
 *   · 남는 자리는 업종의 안전한 기본 문답(safe)으로 채운다.
 */
export function salesFaqFor(tone: SalesTone, opts: SalesFaqOptions = {}): SalesFaq[] {
  const base = FAQ_BASE[tone] ?? FAQ_BASE.store;
  const items: SalesFaq[] = [];
  if (opts.reserve === 'yes') items.push(base.reserveYes);
  else if (opts.reserve === 'no') items.push(base.reserveNo);
  if (opts.parking === 'yes' || opts.parking === 'no' || opts.parking === 'paid') {
    items.push(base.parking[opts.parking]);
  }
  const extra = (opts.extraFaq ?? '').replace(/\s+/g, ' ').trim();
  items.push({ q: base.extraQ, a: extra || base.extraDefaultA });
  for (const item of base.safe) {
    if (items.length >= 3) break;
    items.push(item);
  }
  return items.slice(0, 3);
}

const EXTRA_FAQ_PLACEHOLDER: Record<SalesTone, string> = {
  store: '예: 남은 빵은 겉에 물을 살짝 묻혀 오븐에 3~4분 데워 드시면 좋아요',
  pro: '예: 첫 방문이시면 상담 포함 1시간 30분 정도 걸려요',
  teacher: '예: 주문 후 보통 3~7일 정도 걸려요',
  b2b: '예: 현장 확인 후 정확한 견적을 알려 드려요',
};

/** 02 화면의 접힌 칸이 쓰는 업종 기본값 — 강점 3줄 자리표시 · 자주 묻는 질문 · 한 줄 안내 예시. */
export function salesToneDefaults(tone: SalesTone): {
  strengths: string[];
  faqQuestion: string;
  extraFaqPlaceholder: string;
} {
  const text = TONE_TEXT[tone] ?? TONE_TEXT.store;
  const base = FAQ_BASE[tone] ?? FAQ_BASE.store;
  return {
    strengths: text.promiseDefaults.map((p) => p.title),
    faqQuestion: base.extraQ,
    extraFaqPlaceholder: EXTRA_FAQ_PLACEHOLDER[tone] ?? EXTRA_FAQ_PLACEHOLDER.store,
  };
}

/* ────────────────────────────────────────────────────────────────────────────
 * LocalBusiness + FAQPage JSON-LD (GEO) — 검색·지도·AI 검색이 읽는 구조화 데이터
 * ──────────────────────────────────────────────────────────────────────────── */

const SCHEMA_TYPE: Record<SalesTone, string> = {
  store: 'Bakery',
  pro: 'BeautySalon',
  teacher: 'Store',
  b2b: 'ProfessionalService',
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

/** FAQ 3문 → schema.org FAQPage 객체. 화면에 그린 문답과 글자까지 같다. */
export function faqPageJsonLd(tone: SalesTone, opts: SalesFaqOptions = {}): Record<string, unknown> {
  return {
    '@type': 'FAQPage',
    '@id': '#faq',
    mainEntity: salesFaqFor(tone, opts).map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };
}

export function localBusinessJsonLd(
  input: SalesSiteInput,
  copy: SalesCopy,
  photo: ResolvedSalesPhoto
): Record<string, unknown> | null {
  const name = input.businessName.trim() || copy.headline.trim();
  if (!name) return null;
  const tone: SalesTone = input.tone in SCHEMA_TYPE ? input.tone : 'store';
  const description = (copy.tagline.trim() || copy.intro.trim() || input.tagline.trim() || '').trim();
  const ld: Record<string, unknown> = {
    '@type': SCHEMA_TYPE[tone],
    '@id': '#business',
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
  if (photo.mode === 'stock' && photo.src) {
    const g = galleryPhotosFor(tone);
    ld.image = [photo.src, g[0].url, g[1].url];
  }

  const itemType = OFFER_ITEM_TYPE[tone];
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
    if (tone === 'store') {
      // 승인된 v3 bakery.html 과 같은 모양 — Bakery.hasMenu(Menu · MenuItem · Offer)
      ld.hasMenu = {
        '@type': 'Menu',
        name: '오늘의 빵',
        hasMenuItem: offers.map((offer) => {
          const offered = offer.itemOffered as { name: string };
          return {
            '@type': 'MenuItem',
            name: offered.name,
            offers: { '@type': 'Offer', price: offer.price, priceCurrency: 'KRW' },
          };
        }),
      };
    } else {
      ld.hasOfferCatalog = {
        '@type': 'OfferCatalog',
        name: `${name} 메뉴`,
        itemListElement: offers,
      };
    }
  }
  return {
    '@context': 'https://schema.org',
    '@graph': [ld, faqPageJsonLd(tone, faqOptionsOf(input))],
  };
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
  tone: SalesTone;
  name: string;
  headline: string;
  tagline: string;
  heroSub: string;
  kind: string;
  intro: string;
  closing: string;
  quote: string;
  story: string;
  /** 약속 칩 (강점 입력 또는 업종 기본값) */
  chips: string[];
  /** 01·02·03 약속 (강점 입력 또는 업종 기본값) */
  strengths: SalesStrength[];
  phone: string;
  tel: string | null;
  hours: string;
  address: string;
  menu: string;
  items: MenuItem[];
  kakao: string;
  naver: string;
  booking: string;
  photo: ResolvedSalesPhoto;
  gallery: [GalleryPhoto, GalleryPhoto];
  faq: SalesFaq[];
  /** v6.2.1 — 예약·주차 선택(미선택 null)과 그때 실제로 화면 FAQ에 그려진 예약 답변 */
  reserve: ReserveChoice | null;
  parking: ParkingChoice | null;
  reserveAnswer: string | null;
  initial: string;
  year: number;
  title: string;
  desc: string;
  jsonLd: string;
  noPhoto: boolean;
}

function bitsOf(input: SalesSiteInput, copy: SalesCopy, photo: ResolvedSalesPhoto): RenderBits {
  const tone: SalesTone = input.tone in TONE_TEXT ? input.tone : 'store';
  const faqOpts = faqOptionsOf(input);
  const reserve = faqOpts.reserve ?? null;
  const parking = faqOpts.parking ?? null;
  const text = toneTextFor(tone, reserve);
  const name = input.businessName.trim() || copy.headline.trim();
  const headline = copy.headline.trim() || name;
  const tagline = (copy.tagline.trim() || input.tagline.trim()).trim();
  const intro = copy.intro.trim();
  const closing = copy.closing.trim();
  const year = new Date().getFullYear();
  const title = tagline ? `${name} — ${tagline}` : name;
  const desc = (tagline || intro || name).trim();
  const ld = localBusinessJsonLd({ ...input, tone }, copy, photo);

  const strengthItems: SalesStrength[] = copy.strengths
    .map((item) => ({ title: (item.title ?? '').trim(), body: (item.body ?? '').trim() }))
    .filter((item) => item.title)
    .slice(0, 3);
  // v6.2.1 — 사장님이 적은 강점 줄은 그 자리에, 비워 둔 줄은 업종의 안전한 기본 약속으로 채운다.
  const strengths: SalesStrength[] = [0, 1, 2].map((i) =>
    strengthItems[i] ? { ...strengthItems[i] } : { ...text.promiseDefaults[i] }
  );
  const chips: string[] = [0, 1, 2].map((i) => strengthItems[i]?.title ?? text.chipDefaults[i]);
  const faq = salesFaqFor(tone, faqOpts);
  const reserveAnswer = reserve ? faq[0]?.a ?? null : null;

  const kind = (input.kind ?? '').trim() || text.defaultKind;
  const initial = Array.from(name)[0] ?? '';

  return {
    tone,
    name,
    headline,
    tagline,
    heroSub: tagline || text.heroSubDefault,
    kind,
    intro,
    closing,
    quote: closing || text.pullDefault,
    story: intro || text.storyDefault(name),
    chips,
    strengths,
    phone: input.phone.trim(),
    tel: telHref(input.phone),
    hours: (input.hours ?? '').trim(),
    address: (input.address ?? '').trim(),
    menu: (input.menu ?? '').trim(),
    items: parseMenuItems(input.menu),
    kakao: input.kakao.trim(),
    naver: input.naver.trim(),
    booking: input.booking.trim(),
    photo,
    gallery: galleryPhotosFor(tone),
    faq,
    reserve,
    parking,
    reserveAnswer,
    initial,
    year,
    title,
    desc,
    jsonLd: ld ? jsonForScript(ld) : '',
    noPhoto: photo.mode === 'none',
  };
}

/* ────────────────────────────────────────────────────────────────────────────
 * 공통 5단락 조각
 * ──────────────────────────────────────────────────────────────────────────── */

function heroMetaOf(b: RenderBits): string {
  const parts: string[] = [];
  if (b.hours) parts.push(`<span>${esc(b.hours)}</span>`);
  if (b.address) parts.push(`<span>${esc(b.address)}</span>`);
  if (parts.length === 0) return '';
  return `      <p class="hero-meta">${parts.join('<span class="dot" aria-hidden="true"></span>')}</p>\n`;
}

function chipsOf(b: RenderBits): string {
  if (b.chips.length === 0) return '';
  const lis = b.chips.map((chip) => `<li>${esc(chip)}</li>`).join('');
  return `      <ul class="chips" aria-label="${esc(b.name)} 기본 약속">${lis}</ul>\n`;
}

function heroCtaOf(b: RenderBits, text: SalesToneText): string {
  const solid = b.tel
    ? `<a class="btn btn-solid" href="${esc(b.tel)}" target="_top">${esc(text.primaryCta)}</a>`
    : '';
  const line = `<a class="btn btn-line" href="#menu">${esc(text.secondaryCta)}</a>`;
  const cls = solid ? 'hero-cta' : 'hero-cta single';
  return `      <div class="${cls}">\n        ${solid}\n        ${line}\n      </div>\n`;
}

function promisesOf(b: RenderBits): string {
  const lis = b.strengths
    .map((s, i) => {
      const body = s.body ? `\n          <p>${esc(s.body)}</p>` : '';
      return `        <li>\n          <div class="p-head"><span class="p-no">${String(i + 1).padStart(2, '0')}</span><h3>${esc(s.title)}</h3></div>${body}\n        </li>`;
    })
    .join('\n');
  return `      <ol class="promises">\n${lis}\n      </ol>`;
}

function storySectionOf(b: RenderBits): string {
  const text = toneTextFor(b.tone, b.reserve);
  return `  <!-- ============ 2 · STORY & 3 PROMISES ============ -->
  <section class="story" aria-labelledby="story-title">
    <blockquote class="pull">
      <p class="pull-text">“${esc(b.quote)}”</p>
      <cite class="pull-cite">${esc(b.name)}</cite>
    </blockquote>
    <div class="wrap story-body">
      <p class="eyebrow">About</p>
      <h2 id="story-title">${esc(text.storyTitle)}</h2>
      <p class="story-p">${esc(b.story)}</p>
${promisesOf(b)}
    </div>
  </section>`;
}

function galleryOf(b: RenderBits): string {
  if (b.photo.mode === 'none') return '';
  const text = toneTextFor(b.tone, b.reserve);
  const figs = b.gallery
    .map(
      (g, i) =>
        `      <figure>\n        <picture>\n          <source srcset="${esc(g.url)}" type="image/webp">\n          <img src="${esc(g.url)}" alt="${esc(g.alt)}" width="${g.width}" height="${g.height}" loading="lazy" decoding="async">\n        </picture>\n        <figcaption><span>${String(i + 1).padStart(2, '0')}</span>${esc(text.galleryCaptions[i])}</figcaption>\n      </figure>`
    )
    .join('\n');
  return `    <div class="gallery">\n${figs}\n    </div>\n`;
}

/** 점선 리더 가격판 — 첫 항목에 BEST. 가격이 없는 항목은 가격·점선을 그리지 않는다. */
function boardOf(b: RenderBits): string {
  if (b.items.length === 0) {
    return b.menu ? `\n    <p class="menu-text">${esc(b.menu)}</p>` : '';
  }
  const text = toneTextFor(b.tone, b.reserve);
  const lis = b.items
    .map((it, i) => {
      const badge = i === 0 ? '<span class="badge">BEST</span>' : '';
      const dur = it.dur ? `<span class="m-dur">${esc(it.dur)}</span>` : '';
      let priceHtml = '';
      if (isPrice(it.price)) priceHtml = `<span class="m-dots" aria-hidden="true"></span><span class="m-pr">${esc(it.price)}</span>`;
      else if (it.price) priceHtml = `<span class="m-dots" aria-hidden="true"></span><span class="m-pr alt">${esc(it.price)}</span>`;
      return `      <li>\n        <div class="m-row"><span class="m-nm">${esc(it.name)}</span>${badge}${dur}${priceHtml}</div>\n      </li>`;
    })
    .join('\n');
  return `\n    <ul class="board" aria-label="${esc(text.boardLabel)}">\n${lis}\n    </ul>`;
}

function faqSectionOf(b: RenderBits): string {
  const items = b.faq
    .map((item, i) => {
      const open = i === 0 ? ' open' : '';
      return `        <details${open}>\n          <summary><span class="q">Q.</span> <span class="qt">${esc(item.q)}</span></summary>\n          <div class="faq-a"><p><span class="a">A.</span> ${esc(item.a)}</p></div>\n        </details>`;
    })
    .join('\n');
  return `  <!-- ============ 4 · FAQ ACCORDION ============ -->
  <section class="faq" id="faq" aria-labelledby="faq-title">
    <div class="wrap">
      <p class="eyebrow">FAQ</p>
      <h2 id="faq-title">자주 묻는 질문</h2>
      <div class="faq-list">
${items}
      </div>
    </div>
  </section>`;
}

/** 정보 행 값 — 전화는 tel:, 나머지는 링크/글자. */
function contactValue(b: RenderBits, key: 'phone' | 'kakao' | 'naver' | 'booking'): string {
  if (key === 'phone') {
    return b.tel ? `<a href="${esc(b.tel)}" target="_top">${esc(b.phone)}</a>` : esc(b.phone);
  }
  if (key === 'kakao') return linkValue(b.kakao, normalizeLink(b.kakao));
  if (key === 'naver') return linkValue(b.naver, naverHref(b.name, b.naver));
  return linkValue(b.booking, normalizeLink(b.booking));
}

function factsRows(b: RenderBits): Array<[string, string]> {
  const rows: Array<[string, string]> = [];
  if (b.hours) rows.push(['영업시간', esc(b.hours)]);
  if (b.address) rows.push(['주소', esc(b.address)]);
  if (b.phone) rows.push(['전화', contactValue(b, 'phone')]);
  if (b.kakao) rows.push(['카카오톡', contactValue(b, 'kakao')]);
  if (b.naver) rows.push(['네이버', contactValue(b, 'naver')]);
  if (b.booking) rows.push(['예약', contactValue(b, 'booking')]);
  return rows;
}

/** 주소가 있을 때만 지도 버튼을 그린다 — 가짜 주소로 링크하지 않는다. */
function mapRowOf(address: string): string {
  const a = address.trim();
  if (!a) return '';
  const q = encodeURIComponent(a);
  return `    <div class="map-row">\n      <a class="map-btn" href="https://map.naver.com/p/search/${q}" target="_blank" rel="noopener">네이버지도</a>\n      <a class="map-btn" href="https://map.kakao.com/link/search/${q}" target="_blank" rel="noopener">카카오맵</a>\n    </div>\n`;
}

function inviteCardOf(b: RenderBits): string {
  const text = toneTextFor(b.tone, b.reserve);
  let cta = '';
  if (b.tel) {
    const label = b.phone ? `${text.inviteCtaLabel} ${b.phone}` : text.inviteCtaLabel;
    cta = `      <a class="inv-cta" href="${esc(b.tel)}" target="_top">${esc(label)}</a>\n`;
  } else {
    const book = normalizeLink(b.booking);
    if (book) {
      cta = `      <a class="inv-cta" href="${esc(book)}" target="_blank" rel="noopener">예약 · 문의하기</a>\n`;
    }
  }
  return `    <aside class="invite" aria-label="${esc(text.inviteAria)}">\n      <p class="inv-sub">${esc(text.inviteSub)}</p>\n      <p class="inv-title">${text.inviteTitle}</p>\n${cta}    </aside>\n`;
}

function visitSectionOf(b: RenderBits): string {
  const text = toneTextFor(b.tone, b.reserve);
  const rows = factsRows(b);
  const facts = rows.length
    ? `    <dl class="facts">\n${rows
        .map(([k, v]) => `      <div><dt>${esc(k)}</dt><dd>${v}</dd></div>`)
        .join('\n')}\n    </dl>\n`
    : '';
  return `  <!-- ============ 5 · VISIT, MAP LINKS & CLOSING INVITE ============ -->
  <section class="visit wrap" id="visit" aria-labelledby="visit-title">
    <p class="eyebrow">Visit</p>
    <h2 id="visit-title">${esc(text.visitTitle)}</h2>
${facts}${mapRowOf(b.address)}${inviteCardOf(b)}
  </section>`;
}

function footerOf(b: RenderBits): string {
  return `  <footer class="foot">
    <div class="foot-row"><span class="foot-name">${esc(b.name)}</span><span>© ${b.year}</span></div>
    <a class="powered" href="${ABI_CREDIT_URL}" target="_blank" rel="noopener">Powered by <span class="abi">A·BI</span></a>
  </footer>`;
}

function barOf(b: RenderBits): string {
  if (!b.tel) return '';
  const text = toneTextFor(b.tone, b.reserve);
  return `  <div class="bar" role="navigation" aria-label="${esc(text.barAria)}">
    <span class="bar-name">${esc(b.name)}</span>
    <a class="bar-cta" href="${esc(b.tel)}" target="_top">${esc(text.barCta)}</a>
  </div>`;
}

/* ────────────────────────────────────────────────────────────────────────────
 * v6.2.1 — 버튼형 미니 영업본부장 (손님 페이지 고정 위젯)
 *
 *   · 닫힘: 48px 원형 아바타 + 작은 `문의` 칩 하나 — 본문을 가리지 않는다.
 *   · 열림: 위로 뜨는 종이 팝오버 — 등록된 가게 정보만 즉답한다.
 *       영업시간   ← b.hours            (비면 버튼 자체를 뺌)
 *       대표 메뉴·가격 ← b.items 상위 5개 (비면 뺌)
 *       위치·예약  ← b.address + 실제 화면 FAQ의 예약 답변 (둘 다 없으면 뺌)
 *       전화 바로 걸기 ← b.tel, target="_top" (비면 뺌)
 *   · AI 호출 0 · 네트워크 요청 0. 지어내는 값 0 — 페이지에 이미 그린 데이터만 쓴다.
 *   · 아바타는 CSS 배경(data URI)이라 <img>를 늘리지 않는다(글자만 모드 이미지 0 유지).
 * ──────────────────────────────────────────────────────────────────────────── */

interface MiniDirectorAnswer {
  key: 'hours' | 'menu' | 'place';
  label: string;
  html: string;
}

function miniDirectorAnswersOf(b: RenderBits): MiniDirectorAnswer[] {
  const out: MiniDirectorAnswer[] = [];
  if (b.hours) {
    out.push({
      key: 'hours',
      label: '영업시간',
      html: `<div class="big">${esc(b.hours)}</div>`,
    });
  }
  if (b.items.length > 0) {
    const rows = b.items
      .slice(0, 5)
      .map((it) => {
        const name = it.dur ? `${it.name} · ${it.dur}` : it.name;
        return `<div class="row"><span>${esc(name)}</span><b>${esc(it.price ?? '문의')}</b></div>`;
      })
      .join('');
    out.push({ key: 'menu', label: '대표 메뉴·가격', html: rows });
  } else if (b.menu) {
    out.push({ key: 'menu', label: '대표 메뉴·가격', html: `<div class="big">${esc(b.menu)}</div>` });
  }
  const place: string[] = [];
  if (b.address) place.push(`<div class="row"><span>주소</span><b>${esc(b.address)}</b></div>`);
  if (b.reserveAnswer) place.push(`<div class="gap">${esc(b.reserveAnswer)}</div>`);
  if (place.length > 0) {
    out.push({ key: 'place', label: '위치·예약', html: place.join('') });
  }
  return out;
}

function miniDirectorOf(b: RenderBits): string {
  const answers = miniDirectorAnswersOf(b);
  const hasCall = Boolean(b.tel);
  if (answers.length === 0 && !hasCall) return '';
  const buttons = answers
    .map(
      (a) =>
        `        <button class="abi-q" type="button" data-answer="${a.key}" aria-pressed="false">${esc(a.label)}</button>`
    )
    .join('\n');
  const call = hasCall
    ? `\n        <a class="abi-q abi-call" href="${esc(b.tel as string)}" target="_top">전화 바로 걸기</a>`
    : '';
  return `
  <!-- ============ v6.2.1 · 버튼형 미니 영업본부장 ============ -->
  <div class="abi-dock${hasCall ? '' : ' abi-nobar'}" id="abiDock">
    <section class="abi-panel" id="abiPanel" role="dialog" aria-modal="false" aria-labelledby="abiPanelTitle" inert>
      <div class="abi-head">
        <span class="abi-head-avatar abi-face" aria-hidden="true"></span>
        <h2 class="abi-title" id="abiPanelTitle">${esc(b.name)} 영업본부장</h2>
        <button class="abi-close" id="abiClose" type="button" aria-label="영업본부장 닫기">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M4.5 4.5l9 9M13.5 4.5l-9 9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>
        </button>
      </div>
      <p class="abi-greet">안녕하세요! 궁금한 내용을 눌러 주세요.</p>
      <div class="abi-quick" role="group" aria-label="궁금한 내용">
${buttons}${call}
      </div>
      <div class="abi-bubble" id="abiBubble" aria-live="polite" hidden>
        <p class="abi-ans-label" id="abiAnsLabel"></p>
        <div class="abi-ans-body" id="abiAnsBody"></div>
      </div>
      <p class="abi-foot">가게에 등록된 정보로만 안내해요</p>
    </section>
    <div class="abi-trigger-row" id="abiTriggerRow">
      <span class="abi-chip" id="abiChip" aria-hidden="true">문의</span>
      <button class="abi-trigger" id="abiTrigger" type="button" aria-expanded="false" aria-controls="abiPanel" aria-haspopup="dialog" aria-label="${esc(b.name)} 영업본부장에게 문의하기">
        <span class="abi-face" aria-hidden="true"></span>
      </button>
    </div>
  </div>`;
}

function miniDirectorScriptOf(b: RenderBits): string {
  const answers = miniDirectorAnswersOf(b);
  const hasCall = Boolean(b.tel);
  if (answers.length === 0 && !hasCall) return '';
  const data: Record<string, { label: string; html: string }> = {};
  for (const a of answers) data[a.key] = { label: a.label, html: a.html };
  return `
<script>
/* v6.2.1 · 버튼형 미니 영업본부장 — 바닐라 JS, 의존성 0, 네트워크 0. 답변은 이 페이지에 이미 적힌 사장님 데이터 그대로. */
(function () {
  var dock = document.getElementById('abiDock');
  if (!dock) return;
  var trigger = document.getElementById('abiTrigger');
  var triggerRow = document.getElementById('abiTriggerRow');
  var closeBtn = document.getElementById('abiClose');
  var panel = document.getElementById('abiPanel');
  var bubble = document.getElementById('abiBubble');
  var ansLabel = document.getElementById('abiAnsLabel');
  var ansBody = document.getElementById('abiAnsBody');
  var DATA = ${jsonForScript(data)};
  function isOpen() { return dock.classList.contains('open'); }
  function setOpen(open) {
    dock.classList.toggle('open', open);
    trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) { panel.removeAttribute('inert'); } else { panel.setAttribute('inert', ''); }
  }
  triggerRow.addEventListener('click', function () { setOpen(!isOpen()); });
  closeBtn.addEventListener('click', function () { setOpen(false); trigger.focus(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && isOpen()) { setOpen(false); trigger.focus(); }
  });
  document.addEventListener('pointerdown', function (e) {
    if (isOpen() && !dock.contains(e.target)) setOpen(false);
  });
  panel.querySelectorAll('.abi-q[data-answer]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var d = DATA[btn.getAttribute('data-answer')];
      if (!d) return;
      panel.querySelectorAll('.abi-q[data-answer]').forEach(function (x) {
        x.setAttribute('aria-pressed', x === btn ? 'true' : 'false');
      });
      ansLabel.textContent = d.label;
      ansBody.innerHTML = d.html;
      bubble.hidden = false;
    });
  });
})();
</script>`;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 01 — 베이커리 · 카페 · 음식점  (tone: store → bakery) — 승인된 v3 그대로
 * ──────────────────────────────────────────────────────────────────────────── */

function renderBakery(b: RenderBits): string {
  const text = toneTextFor('store', b.reserve);
  const head = pageHead({
    tone: 'store',
    title: b.title,
    desc: b.desc,
    ogImage: b.photo.mode === 'stock' ? b.photo.stock.ogUrl : null,
    jsonLd: b.jsonLd,
    noPhoto: b.noPhoto,
  });
  const photo = b.photo.mode === 'none'
    ? ''
    : `    <figure class="hero-photo">\n      ${photoPicture(b.photo, `${b.name} 대표 사진`)}\n    </figure>\n`;
  return `${head}<body>
<main class="page bakery" data-tone="store">

  <!-- ============ 1 · HERO ============ -->
  <header class="hero">
${photo}    <div class="hero-copy">
      <p class="eyebrow">Fresh Daily · ${esc(b.kind)}</p>
      <h1>${esc(b.headline)}</h1>
      <p class="hero-sub">${esc(b.heroSub)}</p>
${chipsOf(b)}${heroCtaOf(b, text)}${heroMetaOf(b)}    </div>
  </header>

${storySectionOf(b)}

  <!-- ============ 3 · VISUAL GALLERY + SIGNATURE MENU ============ -->
  <section class="menu-sec wrap" id="menu" aria-labelledby="menu-title">
    <p class="eyebrow">${esc(text.menuEyebrow)}</p>
    <h2 id="menu-title">${esc(text.menuTitle)}</h2>
    <p class="sec-sub">${esc(text.menuSub)}</p>
${galleryOf(b)}${boardOf(b)}
    <p class="menu-note">${esc(text.menuNote)}</p>
  </section>

${faqSectionOf(b)}

${visitSectionOf(b)}

${footerOf(b)}

${barOf(b)}${miniDirectorOf(b)}</main>
${NO_PHOTO_SCRIPT}${miniDirectorScriptOf(b)}
</body></html>`;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 02 — 뷰티 · 네일 · 헤어 살롱  (tone: pro → beauty) — 비대칭 커버 + 아치 사진
 * ──────────────────────────────────────────────────────────────────────────── */

function renderBeauty(b: RenderBits): string {
  const text = toneTextFor('pro', b.reserve);
  const head = pageHead({
    tone: 'pro',
    title: b.title,
    desc: b.desc,
    ogImage: b.photo.mode === 'stock' ? b.photo.stock.ogUrl : null,
    jsonLd: b.jsonLd,
    noPhoto: b.noPhoto,
  });
  const pic = b.photo.mode === 'none' ? '' : `        ${photoPicture(b.photo, `${b.name} 대표 사진`)}\n`;
  return `${head}<body>
<main class="page beauty" data-tone="pro">

  <!-- ============ 1 · HERO — asymmetric magazine cover ============ -->
  <header class="hero cover-end">
    <div class="cover">
      <div class="rail" aria-hidden="true">
        <span class="rail-t">Menu</span>
        <span class="rail-line"></span>
        <span class="rail-t ko">예약제</span>
      </div>
      <div class="arch-col">
        <p class="kicker">${esc(b.kind)}</p>
        <figure class="arch">
${pic}          <span class="arch-mark" aria-hidden="true">${esc(b.initial)}</span>
        </figure>
        <h1>${esc(b.headline)}</h1>
        <p class="hero-sub">${esc(b.heroSub)}</p>
${chipsOf(b)}${heroCtaOf(b, text)}${heroMetaOf(b)}      </div>
    </div>
  </header>

${storySectionOf(b)}

  <!-- ============ 3 · GALLERY + SIGNATURE MENU ============ -->
  <section class="menu-sec wrap" id="menu" aria-labelledby="menu-title">
    <p class="eyebrow">${esc(text.menuEyebrow)}</p>
    <h2 id="menu-title">${esc(text.menuTitle)}</h2>
    <p class="sec-sub">${esc(text.menuSub)}</p>
${galleryOf(b)}${boardOf(b)}
    <p class="menu-note">${esc(text.menuNote)}</p>
  </section>

${faqSectionOf(b)}

${visitSectionOf(b)}

${footerOf(b)}

${barOf(b)}${miniDirectorOf(b)}</main>
${NO_PHOTO_SCRIPT}${miniDirectorScriptOf(b)}
</body></html>`;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 03 — 부티크 · 공방 · 플라워  (tone: teacher → boutique) — 화이트 갤러리
 * ──────────────────────────────────────────────────────────────────────────── */

function renderBoutique(b: RenderBits): string {
  const text = toneTextFor('teacher', b.reserve);
  const head = pageHead({
    tone: 'teacher',
    title: b.title,
    desc: b.desc,
    ogImage: b.photo.mode === 'stock' ? b.photo.stock.ogUrl : null,
    jsonLd: b.jsonLd,
    noPhoto: b.noPhoto,
  });
  const pic = b.photo.mode === 'none' ? '' : `        ${photoPicture(b.photo, `${b.name} 대표 사진`)}\n`;
  return `${head}<body>
<main class="page boutique" data-tone="teacher">

  <!-- ============ 1 · HERO — gallery masthead + museum mat plate ============ -->
  <header class="hero">
    <div class="mast">
      <p class="kind">${esc(b.kind)}</p>
      <h1 class="brand">${esc(b.headline)}</h1>
      <div class="m-rule" aria-hidden="true"><span></span><i></i><span></span></div>
    </div>
    <figure class="plate">
      <div class="mat">
${pic}        <div class="plate-fallback" aria-hidden="true"><span class="pf-initial">${esc(b.initial)}</span></div>
      </div>
      <figcaption><span>Collection 01</span><span>Handcrafted</span></figcaption>
    </figure>
    <div class="hero-copy">
      <p class="hero-sub">${esc(b.heroSub)}</p>
${chipsOf(b)}${heroCtaOf(b, text)}${heroMetaOf(b)}    </div>
  </header>

${storySectionOf(b)}

  <!-- ============ 3 · GALLERY + SIGNATURE WORKS ============ -->
  <section class="menu-sec wrap" id="menu" aria-labelledby="menu-title">
    <p class="eyebrow">${esc(text.menuEyebrow)}</p>
    <h2 id="menu-title">${esc(text.menuTitle)}</h2>
    <p class="sec-sub">${esc(text.menuSub)}</p>
${galleryOf(b)}${boardOf(b)}
    <p class="menu-note">${esc(text.menuNote)}</p>
  </section>

${faqSectionOf(b)}

${visitSectionOf(b)}

${footerOf(b)}

${barOf(b)}${miniDirectorOf(b)}</main>
${NO_PHOTO_SCRIPT}${miniDirectorScriptOf(b)}
</body></html>`;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 04 — 로컬 서비스 · 전문직 · 수리 · 청소  (tone: b2b → service) — 다크 슬레이트 헤더
 * ──────────────────────────────────────────────────────────────────────────── */

function serviceTableOf(b: RenderBits): string {
  const text = TONE_TEXT.b2b;
  if (b.items.length === 0) {
    return b.menu ? `\n    <p class="menu-text">${esc(b.menu)}</p>\n` : '';
  }
  const rows = b.items
    .map((it, i) => {
      const badge = i === 0 ? ' <span class="badge">BEST</span>' : '';
      const dur = it.dur ? `<span class="dur">${esc(it.dur)}</span>` : '';
      let prCell = '';
      if (isPrice(it.price)) prCell = `<td class="pr">${esc(it.price)}</td>`;
      else if (it.price) prCell = `<td class="pr alt">${esc(it.price)}</td>`;
      else prCell = '<td class="pr alt">문의</td>';
      return `      <tr><td class="n">${String(i + 1).padStart(2, '0')}</td><td class="nm">${esc(it.name)}${badge}${dur}</td>${prCell}</tr>`;
    })
    .join('\n');
  return `\n    <table class="svc" aria-label="${esc(text.boardLabel)}">\n      <thead><tr><th scope="col">No.</th><th scope="col">서비스</th><th scope="col">예상 비용</th></tr></thead>\n      <tbody>\n${rows}\n      </tbody>\n    </table>\n`;
}

function renderService(b: RenderBits): string {
  const text = toneTextFor('b2b', b.reserve);
  const head = pageHead({
    tone: 'b2b',
    title: b.title,
    desc: b.desc,
    ogImage: b.photo.mode === 'stock' ? b.photo.stock.ogUrl : null,
    jsonLd: b.jsonLd,
    noPhoto: b.noPhoto,
  });
  const band = b.photo.mode === 'none'
    ? ''
    : `  <figure class="band">\n    ${photoPicture(b.photo, `${b.name} 대표 사진`)}\n  </figure>\n`;
  return `${head}<body>
<main class="page service" data-tone="b2b">

  <!-- ============ 1 · HERO — dark slate header + trust badge chips ============ -->
  <header class="hero head">
    <div class="head-top">
      <p class="head-kind">${esc(b.kind)}</p>
      <p class="head-en">Local Service</p>
    </div>
    <h1>${esc(b.headline)}</h1>
    <p class="hero-sub">${esc(b.heroSub)}</p>
${chipsOf(b)}${heroCtaOf(b, text)}${heroMetaOf(b)}  </header>

${band}
${storySectionOf(b)}

  <!-- ============ 3 · SERVICE TABLE + GALLERY + 3-STEP PROCESS ============ -->
  <section class="menu-sec wrap" id="menu" aria-labelledby="menu-title">
    <div class="sec-head"><span class="sec-idx">01</span><h2 id="menu-title">${esc(text.menuTitle)}</h2><span class="sec-en">Services</span></div>
    <p class="sec-sub">${esc(text.menuSub)}</p>
${serviceTableOf(b)}    <p class="menu-note">${esc(text.menuNote)}</p>
${galleryOf(b)}
    <div class="subsec">
      <div class="sec-head"><span class="sec-idx">02</span><h2>진행 순서</h2><span class="sec-en">How it works</span></div>
      <p class="sec-sub">전화 한 통이면 이렇게 진행돼요.</p>
      <ol class="steps">
        <li><span class="s-n">1</span><span class="s-t">전화</span></li>
        <li><span class="s-n">2</span><span class="s-t">방문 점검</span></li>
        <li><span class="s-n">3</span><span class="s-t">완료 확인</span></li>
      </ol>
    </div>
  </section>

${faqSectionOf(b)}

${visitSectionOf(b)}

${footerOf(b)}

${barOf(b)}${miniDirectorOf(b)}</main>
${NO_PHOTO_SCRIPT}${miniDirectorScriptOf(b)}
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
