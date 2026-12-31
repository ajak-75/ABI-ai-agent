/**
 * ABI 손님용 1페이지 가게 광고페이지 렌더러 (v7.0 · 업종별 디자인 4종 · 5단락).
 *
 * Pure module: no AI, no store, no React — it takes the owner's answers plus the
 * copy and returns one standalone HTML document that a customer can open on a
 * phone, print, or receive as a file. Keeping it pure lets the offline test
 * suite render and inspect the page without a device.
 *
 * v7.0 — Phase 1 프리뷰(`work/abi-v7-preview/01~04`)를 그대로 이식한 업종별 디자인 4종:
 *
 *   soup    → 01 한지·먹빛·인주 낙관, 장부형 메뉴판      (한식·국밥·한식당·일반 가게·부티크·공방)
 *   bakery  → 02 버터 크림·에스프레소, 유럽 베이커리 매거진 (베이커리·카페)
 *   beauty  → 03 화이트·딥 세이지, 1px 헤어라인 럭셔리 룩북 (뷰티·살롱)
 *   service → 04 클린 오프화이트·딥 슬레이트, 신뢰형 출장 서비스 (서비스·전문직)
 *
 * 5단락 (모두 동일):
 *   1. 히어로 — 가게명 · 한 줄 약속 · 영업 상태 · 전화하기 CTA · 짧은 사실
 *   2. 스토리 · 세 가지 약속 — 인용 · 소개 문단 · 약속 3행(사장님 강점 또는 업종 기본)
 *   3. 가격표 — 장부형(01) · 2열 카드(02) · 헤어라인 리스트(03) · 표(04)
 *   4. FAQ 아코디언 — 네이티브 <details> 3문 (첫 항목 열림, JS 없음)
 *   5. 오시는 길 · 마감 CTA — 사실 표 · 약속 칩 · 지도 버튼(주소 있을 때만) · 초대 카드
 *   + 푸터 `ABI로 만든 광고페이지 · 우리 가게도 10초 만에 만들기 →` · 슬림 하단 바 · 48px 미니 영업본부장
 *
 * 사장님이 추가로 입력할 항목은 0개다. 입력이 비어 있는 칸은 업종에 맞는
 * 사실형 운영 문구(당일 생산·예약제·정찰제 등)로 자동으로 채우고,
 * 수상·별점·후기·실적 같은 없는 사실은 절대 지어내지 않는다.
 *
 * 대표 사진 모드 (v7.0 — 딱 두 가지):
 *   photoMode 'none'   → 글자형(기본값). 사진 없이 타이포그래피만 (<html class="nophoto">, <img> 0개)
 *   photoMode 'upload' → 사장님 본인 사진(data URL, ≤ MAX_INLINE_PHOTO)을 히어로에 인라인
 *   예전 값            → 'custom' 은 'upload' 로, 'stock' 은 'none' 으로 읽는다(업종 기본 사진은 없다)
 *   upload 인데 사진을 읽을 수 없으면 → 깨진 이미지 대신 글자형으로 폴백
 *
 * v6.2.2 — 업종 기본 사진(abi-biz.pages.dev/stock/*)은 페이지에 넣지 않는다.
 * 천 가지 만 가지 가게를 사진 세트로 덮을 수 없어서, 사장님 본인 사진과 글로만 짓는다.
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
import { SALES_DESIGN_CSS } from './salesStyles';
import type { SalesDesign } from './salesStyles';
import { MAX_INLINE_PHOTO, isPhotoWithinLimit } from './photoResize';

export { MAX_INLINE_PHOTO };

/** 사업자에게 공개하는 링크 — 푸터 `Powered by A·BI`의 목적지. */
export const ABI_CREDIT_URL = 'https://ajak-75.github.io/';

export type SalesPhotoMode = StoredPhotoMode;
export type { SalesPhotoMode as PhotoMode };
/** v6.2.1 — 02 화면의 '예약 가능?' · '주차 가능?' 원터치 칩 값. */
export type ReserveChoice = StoredReserveChoice;
export type ParkingChoice = StoredParkingChoice;

/* ────────────────────────────────────────────────────────────────────────────
 * v6.2.2 — 매장(store) 톤 안의 세부 업종 (해장국·한식·카페·베이커리·일반)
 *
 * 사장님이 적은 업종(kind)은 "일반음식점"처럼 두루뭉술할 때가 많다. 그래서
 * 가게 이름 · 대표 메뉴 · 한 줄 소개 · 강점에서 **구체적인 단서를 먼저** 읽고,
 * 두루뭉술한 업종 글은 마지막에 본다.
 *   이름 → 메뉴 → (두루뭉술하지 않은) 업종 → 소개·강점 → (두루뭉술한) 업종
 * "엄가네 시골집 뼈해장국"(이름) + "뼈다귀 해장국 10,000원"(메뉴) + "일반음식점"(업종)
 *   → korean-soup (뚝배기 해장국 사진·문구)
 * 업종·이름·메뉴 어디에도 음식 단서가 없는 가게(세탁소·철물점·문구점 …) → general
 *   (사진 없이 깔끔한 글자형 — 빵·국 사진을 절대 넣지 않는다)
 * ──────────────────────────────────────────────────────────────────────────── */

export type StoreSubtype = 'korean-soup' | 'korean' | 'cafe' | 'bakery' | 'general';

/** 세부 업종별 단서 — 국물집(해장국·국밥·찌개)이 가장 구체적이고, 한식당이 가장 넓다. */
const RE_KOREAN_SOUP =
  /해장국|뼈해장국|뼈다귀|감자탕|순대국|국밥|설렁탕|곰탕|갈비탕|삼계탕|육개장|김치찌개|된장찌개|부대찌개|순두부|찌개|탕(?!수육)|전골|칼국수|수제비|만둣국|떡국|추어탕|내장탕|콩나물국밥/;
const RE_CAFE = /카페|커피|원두|로스터리|라떼|아메리카노|찻집|티하우스|브런치|주스|스무디|음료|빙수/;
const RE_BAKERY = /빵|베이커리|제과|케이크|디저트|도넛|크루아상|마카롱|타르트|베이글|호두과자|식빵|쿠키|파티세리|과자/;
const RE_KOREAN =
  /한식|백반|식당|일반음식점|음식점|밥집|정식|한정식|삼겹살|갈비|불고기|제육|비빔밥|냉면|국수|고기|구이|보쌈|족발|덮밥|돈가스|돈까스|분식|김밥|떡볶이|치킨|호프|포차|중식|중국집|중화요리|짜장|짬뽕|탕수육|일식|초밥|라멘|우동|횟집|생선|식육|떡집/;

/** "일반음식점" · "식당" · "한식당" 처럼 업종만으로는 뭘 파는 집인지 알 수 없는 말. */
const GENERIC_STORE_KIND = /^(일반\s*)?음식점$|^식당$|^한식(당|집|요리)?$|^음식$|^맛집$|^식당·음식점$|^음식점·식당$|^음식점\(일반\)$/;

function matchStoreSubtype(text: string): Exclude<StoreSubtype, 'general'> | null {
  const value = text.trim();
  if (!value) return null;
  if (RE_KOREAN_SOUP.test(value)) {
    // 한 메뉴판에 국물 메뉴(찌개·탕…)와 삼겹살·비빔밥 같은 한식 메뉴가 함께 있으면
    // 국물집이 아니라 일반 한식당이다 — 국물 단서를 걷어 내고 한식 단서가 남는지 본다.
    const rest = value.replace(new RegExp(RE_KOREAN_SOUP.source, 'g'), ' ');
    if (RE_KOREAN.test(rest)) return 'korean';
    return 'korean-soup';
  }
  if (RE_CAFE.test(value)) return 'cafe';
  if (RE_BAKERY.test(value)) return 'bakery';
  if (RE_KOREAN.test(value)) return 'korean';
  return null;
}

/**
 * 매장(store) 톤의 세부 업종을 정한다 — 이름 → 메뉴 → 구체적인 업종 → 소개·강점 → 두루뭉술한 업종 순.
 * 아무 단서도 없는 빈 입력은 기존 기본(베이커리) 그대로, 음식과 무관한 업종이면 general.
 */
export function storeSubtypeOf(input: {
  kind?: string;
  businessName?: string;
  tagline?: string;
  menu?: string;
  strengths?: string[];
}): StoreSubtype {
  const kind = (input.kind ?? '').replace(/\s+/g, ' ').trim();
  const name = (input.businessName ?? '').trim();
  const menu = (input.menu ?? '').trim();
  const tagline = (input.tagline ?? '').trim();
  const strengths = (input.strengths ?? []).join(' ').trim();
  const kindIsGeneric = GENERIC_STORE_KIND.test(kind);

  const fromName = matchStoreSubtype(name);
  if (fromName) return fromName;
  const fromMenu = matchStoreSubtype(menu);
  if (fromMenu) return fromMenu;
  if (kind && !kindIsGeneric) {
    const fromKind = matchStoreSubtype(kind);
    if (fromKind) return fromKind;
  }
  const fromCopy = matchStoreSubtype(tagline) ?? matchStoreSubtype(strengths);
  if (fromCopy) return fromCopy;
  if (kind && kindIsGeneric) {
    const generic = matchStoreSubtype(kind);
    if (generic) return generic;
  }
  if (!kind && !name && !menu && !tagline && !strengths) return 'bakery';
  return 'general';
}

/** 세부 업종 한국어 이름 — 02 화면 미리보기 등에 쓴다. */
export const STORE_SUBTYPE_LABELS: Record<StoreSubtype, string> = {
  'korean-soup': '해장국·국밥',
  korean: '한식당',
  cafe: '카페',
  bakery: '베이커리',
  general: '일반 가게',
};

/**
 * v7.1 — `01` 한지 히어로의 은은한 인주빛 배경 타이포에 쓸 가게 이름 핵심어.
 *
 * 대표님 확정 규칙(2026-12-31):
 *   · `지니네 뼈해장국` → `지니`  (여러 어절이면 첫 어절의 `~네`를 떼고 앞 2~3자)
 *   · `종로 뼈해장국`   → `종로`  (여러 어절이면 첫 어절 2~3자)
 *   · `엄가네`         → `엄가네` (한 단어 3자 이하면 그대로 — `~네` 3자 브랜드도 그대로)
 *   · `김밥천국`       → `김밥`  (한 단어 4자 이상은 앞 2자)
 * 장식용(aria-hidden)이라 뜻이 없으면 빈 문자열을 돌려준다.
 */
export function extractBgWordmark(name: string): string {
  const cleaned = (name ?? '').replace(/[（(\[\{].*?[)）\]\}]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const tokens = cleaned.split(' ').filter(Boolean);
  const first = Array.from(tokens[0].replace(/[^\p{L}\p{N}]/gu, ''));
  if (first.length === 0) return '';
  const hasMore = tokens.length >= 2;
  const firstText = first.join('');
  if (hasMore) {
    // 여러 어절: `~네`로 끝나는 상호는 `~네`를 뗀다(지니네 → 지니). 3자 이하는 그대로(종로 → 종로).
    if (first.length >= 3 && first[first.length - 1] === '네') return first.slice(0, -1).join('');
    if (first.length <= 3) return firstText;
    return first.slice(0, 2).join('');
  }
  // 한 단어: 3자 이하는 그대로(엄가네), 4자 이상은 앞 2자(김밥천국 → 김밥).
  if (first.length <= 3) return firstText;
  return first.slice(0, 2).join('');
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
  /** v7.0 — 대표 사진 모드: 'upload'(사장님 사진) · 'none'(글자형, 기본값). 예전 'custom'·'stock' 도 읽는다. */
  photoMode?: SalesPhotoMode;
  /** v6.2.1 — 예약 가능? 비어 있으면(미선택) 예약 안내를 숨긴다. */
  reserve?: ReserveChoice;
  /** v6.2.1 — 주차 가능? 비어 있으면(미선택) 주차 안내를 숨긴다. */
  parking?: ParkingChoice;
  /** v6.2.1 — 사장님이 직접 적은 한 줄 자주 묻는 안내(업종별 질문의 답이 된다). */
  extraFaq?: string;
  /** v7.1 — 사장님이 5문답에서 직접 적은 FAQ(최대 3). 있으면 업종 기본 문답 대신 그대로 쓴다. */
  faqItems?: SalesFaq[];
  /** v7.1 — 5문답에서 건너뛴 항목은 지어내지 않는다 — 가격표 자리에 '문의 주세요'만 둔다. */
  skipMenu?: boolean;
  /** v7.1 — 건너뛴 '진짜 강점 & 약속' — 약속 목록·칩을 그리지 않는다. */
  skipStrengths?: boolean;
  /** v7.1 — 건너뛴 FAQ — FAQ 섹션과 FAQPage JSON-LD 를 함께 뺀다. */
  skipFaq?: boolean;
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

/**
 * v7.1 — 홍보 카드의 작은 업종 줄. store 톤은 세부 업종을 따라간다
 * (뼈해장국집 홍보 카드에 '베이커리 · 음식'이 뜨지 않도록).
 */
export function salesKickerFor(tone: SalesTone, subtype?: StoreSubtype | null): string {
  if (tone === 'store' && subtype && subtype !== 'bakery') return STORE_SUBTYPE_TEXT[subtype].defaultKind;
  return (TONES[tone] ?? TONES.store).kicker;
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
  /** "08:30" 같은 시각 표기(메뉴 맨 앞에 적었을 때만 — 02 베이커리 시간표에 쓴다). */
  time: string | null;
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
    let time: string | null = null;
    // 맨 앞 시각: "08:30 소금빵 3,500원" · "(08:30) 소금빵 3,500원"
    const tm = part.match(/^[\(（]?\s*(\d{1,2}:\d{2})\s*[\)）]?\s+/);
    if (tm) {
      time = tm[1];
      part = part.slice(tm[0].length).trim();
    }
    // 소요 시간 "(2시간)" 또는 v7.1 의 한 줄 특징 "(매일 아침 뼈를 우려낸 국물)" — 맨 끝 괄호이고
    // 그 앞에 가격이 있거나(설명 줄) 시간 표기일 때만 설명으로 뺀다. "수육 (소) 22,000원" 처럼
    // 이름 안의 괄호는 이름 그대로 둔다.
    const dm = part.match(/[\(（]\s*([^()（）]{1,24}?)\s*[\)）]\s*$/);
    if (dm && dm.index !== undefined && dm.index > 0) {
      const before = part.slice(0, dm.index).trim();
      const content = dm[1].trim();
      const isDur = /^\d+\s*(?:시간|분)$/.test(content);
      const hasPrice = /\d[\d,]*\s*(?:만\s*원|원)\s*$/.test(before) || /(?:₩|KRW\s*)\d[\d,]*\s*$/.test(before);
      if (isDur || hasPrice) {
        dur = content;
        part = before;
      }
    }
    let price: string | null = null;
    let name: string;
    const pm = part.match(/((?:₩|KRW\s*)?\d[\d,]*\s*(?:만\s*원|원)?)\s*$/);
    if (pm && /\d/.test(pm[1])) {
      price = pm[1].trim();
      name = part.slice(0, pm.index ?? 0).replace(/[\s\-–—:]+$/g, '').trim();
    } else {
      const alt = part.match(/^(.*?)\s+(상담|문의)$/);
      if (alt) {
        name = alt[1].trim();
        price = alt[2];
      } else {
        name = part;
      }
    }
    items.push({ name: name || part, price, dur, time });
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
 * 대표 사진 모드 — v7.0: 딱 두 가지 — 'none'(글자형, 기본값) · 'upload'(사장님 사진)
 *   · 업종 기본 사진(stock)은 없다 — 예전 'stock' 값은 'none' 으로 안전하게 처리한다.
 *   · 예전 'custom' 값은 'upload' 로 읽는다(기존 저장 문서 호환).
 * ──────────────────────────────────────────────────────────────────────────── */

export interface ResolvedSalesPhoto {
  mode: 'upload' | 'none';
  /** 페이지에 실제로 들어갈 사진 주소 — upload 이면 data URL, 글자형이면 null. */
  src: string | null;
}

/** 인라인할 수 있는 사장님 사진인가 — data:image/… 이고 620KB 이하. */
export function isInlinePhoto(photo: string | null | undefined): photo is string {
  return typeof photo === 'string' && isPhotoWithinLimit(photo, MAX_INLINE_PHOTO);
}

/** 저장된 사진 모드 글을 두 값으로 정리한다 — 'upload'/'custom' → upload, 그 외 전부 none. */
export function photoModeOf(raw: string | null | undefined): 'upload' | 'none' {
  return raw === 'upload' || raw === 'custom' ? 'upload' : 'none';
}

/**
 * 실제로 페이지에 들어갈 사진을 정한다.
 *   'upload'(예전 'custom') → 올린 사진(인라인 가능할 때)만 히어로 사진. 못 읽으면 글자형
 *   'none' · 'stock'(예전 값) · 없음 → 글자형(nophoto) — 단, 모드 지정이 없는 레거시 호출에
 *     올린 사진이 인라인 가능하면 upload 로 본다.
 */
export function resolveSalesPhoto(
  input: Pick<SalesSiteInput, 'tone' | 'photoMode'> & { storeSubtype?: StoreSubtype | null },
  photo?: string | null
): ResolvedSalesPhoto {
  const custom = isInlinePhoto(photo) ? photo : null;
  const raw: string = (input.photoMode as string | undefined) ?? '';
  if (raw === 'upload' || raw === 'custom') {
    return custom ? { mode: 'upload', src: custom } : { mode: 'none', src: null };
  }
  if (raw === 'none' || raw === 'stock') {
    // 'stock' 은 v6.2.1 예전 값 — 업종 사진을 넣지 않고 글자형으로.
    return { mode: 'none', src: null };
  }
  // 지정 없음(레거시): 올린 사진이 있으면 upload, 없으면 글자만.
  return custom ? { mode: 'upload', src: custom } : { mode: 'none', src: null };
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

/** v6.2.2 — 베이커리 말고 다른 매장 세부 업종의 문구. 빵·오븐·소금빵 같은 베이커리 말은 0. */
const STORE_SUBTYPE_TEXT: Record<Exclude<StoreSubtype, 'bakery'>, SalesToneText> = {
  'korean-soup': {
    eyebrowPrefix: '매일 끓여내는 한 그릇',
    defaultKind: '한식 · 해장국',
    heroSubDefault: '정성껏 우려낸 뜨끈한 국물 한 그릇',
    chipDefaults: ['매일 끓인 국물', '듬뿍 담은 건더기', '뜨끈한 한 그릇'],
    pullDefault: '정성껏 우려낸 뜨끈한 한 그릇, 오늘도 든든하게.',
    storyTitle: '이 집을 찾는 이유',
    storyDefault: (name) =>
      `${name} — 정성껏 국물을 우려내 뜨끈하게 내어 드리는 한식집입니다. 푸짐한 건더기와 정갈한 곁들임으로 매일 든든한 한 끼를 차려 드립니다.`,
    promiseDefaults: [
      { title: '매일 끓여낸 국물', body: '국물은 그날그날 정성껏 우려내 뜨끈하게 내어 드립니다.' },
      { title: '푸짐한 건더기', body: '국물보다 건더기가 먼저 보이도록 넉넉하게 담아 드립니다.' },
      { title: '정갈한 상차림', body: '깍두기와 김치, 공기밥까지 한 상에 정갈하게 차려 드립니다.' },
    ],
    menuEyebrow: 'Menu · Signature',
    menuTitle: '대표 메뉴',
    menuSub: '정성껏 우려내 따뜻하게 내어 드립니다.',
    menuNote: '단체 주문·포장은 미리 전화 주시면 빠르게 준비해 드려요.',
    boardLabel: '메뉴와 가격',
    visitTitle: '오시는 길',
    inviteAria: '전화 주문 안내',
    inviteSub: 'Fresh from the pot',
    inviteTitle: '오늘 한 끼는,<br>뜨끈한 국물 한 그릇',
    inviteCtaLabel: '전화 주문하기',
    primaryCta: '전화 주문',
    secondaryCta: '메뉴 보기 ↓',
    barCta: '전화 주문',
    barAria: '빠른 전화 주문',
  },
  korean: {
    eyebrowPrefix: '정성 가득한 한 끼',
    defaultKind: '한식 · 일반음식점',
    heroSubDefault: '매일 정갈하게 차려내는 집밥 한 상',
    chipDefaults: ['정갈한 한 상', '집밥 같은 맛', '편안한 자리'],
    pullDefault: '정성 가득한 한 끼, 매일 정갈하게 차려 냅니다.',
    storyTitle: '이 집을 찾는 이유',
    storyDefault: (name) =>
      `${name} — 매일 정갈하게 한 상을 차려 내는 한식집입니다. 집밥처럼 편안한 메뉴를 넉넉하게 내어 드립니다.`,
    promiseDefaults: [
      { title: '매일 정갈한 한 상', body: '밥과 국, 반찬까지 한 상에 정갈하게 차려 드립니다.' },
      { title: '집밥 같은 편안한 맛', body: '낯익고 편안한 한식 메뉴로 부담 없이 드실 수 있습니다.' },
      { title: '넉넉한 한 끼', body: '양이 적지 않게, 배부르게 드실 수 있도록 담아 드립니다.' },
    ],
    menuEyebrow: 'Menu · Signature',
    menuTitle: '대표 메뉴',
    menuSub: '매일 정갈하게 준비해 대접합니다.',
    menuNote: '단체 방문·포장은 미리 연락 주시면 편하게 준비해 드려요.',
    boardLabel: '메뉴와 가격',
    visitTitle: '오시는 길',
    inviteAria: '전화 주문 안내',
    inviteSub: 'Served with care',
    inviteTitle: '오늘 한 끼는,<br>정성 가득한 한 상',
    inviteCtaLabel: '전화 주문하기',
    primaryCta: '전화 주문',
    secondaryCta: '메뉴 보기 ↓',
    barCta: '전화 주문',
    barAria: '빠른 전화 주문',
  },
  cafe: {
    eyebrowPrefix: '매일 내리는 한 잔',
    defaultKind: '카페',
    heroSubDefault: '신선한 원두와 정성으로 내리는 한 잔',
    chipDefaults: ['신선한 원두', '매일 내리는 커피', '편안한 자리'],
    pullDefault: '매일 내리는 한 잔, 잠깐의 여유를.',
    storyTitle: '이 공간을 찾는 이유',
    storyDefault: (name) =>
      `${name} — 매일 신선한 원두로 한 잔씩 정성껏 내리는 동네 카페입니다. 잠깐 쉬어 갈 수 있는 편안한 자리를 준비해 두었습니다.`,
    promiseDefaults: [
      { title: '신선한 원두', body: '좋은 원두를 신선하게 관리해 한 잔씩 내립니다.' },
      { title: '정성껏 내리는 커피', body: '주문하신 뒤에 한 잔씩 정성껏 내려 드립니다.' },
      { title: '편안한 자리', body: '잠깐 쉬어 갈 수 있는 편안한 공간입니다.' },
    ],
    menuEyebrow: 'Menu · Signature',
    menuTitle: '시그니처 메뉴',
    menuSub: '신선한 원두와 정성으로 준비합니다.',
    menuNote: '음료 포장·단체 주문은 전화로 문의해 주세요.',
    boardLabel: '메뉴와 가격',
    visitTitle: '오시는 길',
    inviteAria: '전화 주문 안내',
    inviteSub: 'Freshly brewed',
    inviteTitle: '오늘의 한 잔,<br>잠깐의 여유와 함께',
    inviteCtaLabel: '전화 주문하기',
    primaryCta: '전화 주문',
    secondaryCta: '메뉴 보기 ↓',
    barCta: '전화 주문',
    barAria: '빠른 전화 주문',
  },
  general: {
    eyebrowPrefix: '매장 안내',
    defaultKind: '동네 가게',
    heroSubDefault: '필요하신 상품과 가격을 안내해 드립니다.',
    chipDefaults: ['정직한 안내', '편안한 방문', '전화 문의'],
    pullDefault: '가까운 동네에서, 필요한 것을 정직하게 안내합니다.',
    storyTitle: '가게 소개',
    storyDefault: (name) =>
      `${name} — 동네에서 찾아오시기 편한 가게입니다. 궁금한 점은 전화나 방문으로 편하게 물어봐 주시면 성심껏 안내해 드립니다.`,
    promiseDefaults: [
      { title: '정직한 안내', body: '필요하신 것과 가격을 솔직하게 먼저 말씀드립니다.' },
      { title: '편안한 방문', body: '모르는 것이 있으면 부담 없이 물어보실 수 있습니다.' },
      { title: '전화 상담', body: '방문 전에 전화로 재고와 가격을 바로 확인하실 수 있어요.' },
    ],
    menuEyebrow: 'Products · Price',
    menuTitle: '대표 상품',
    menuSub: '필요하신 상품과 가격을 안내해 드립니다.',
    menuNote: '재고·가격은 변동될 수 있어 방문 전 전화 문의가 가장 정확해요.',
    boardLabel: '상품과 가격',
    visitTitle: '오시는 길',
    inviteAria: '전화 문의 안내',
    inviteSub: 'Visit us',
    inviteTitle: '궁금하시면,<br>전화 한 통 먼저',
    inviteCtaLabel: '전화 문의하기',
    primaryCta: '전화 문의',
    secondaryCta: '상품 보기 ↓',
    barCta: '전화 문의',
    barAria: '빠른 전화 문의',
  },
};

/** v6.2.2 — 세부 업종에서 '예약 불가(현장 방문)'를 고르면 예약을 약속하지 않는 문구로 바꿔 쓴다. */
const STORE_SUBTYPE_NO_RESERVE: Record<Exclude<StoreSubtype, 'bakery'>, Partial<SalesToneText>> = {
  'korean-soup': {
    chipDefaults: ['매일 끓인 국물', '듬뿍 담은 건더기', '정갈한 상차림'],
    promiseDefaults: [
      { title: '매일 끓여낸 국물', body: '국물은 그날그날 정성껏 우려내 뜨끈하게 내어 드립니다.' },
      { title: '푸짐한 건더기', body: '국물보다 건더기가 먼저 보이도록 넉넉하게 담아 드립니다.' },
      { title: '꼼꼼한 포장', body: '들고 가시기 편하게 꼼꼼히 포장해 드립니다.' },
    ],
    menuNote: '대표 메뉴는 재료가 소진되면 일찍 마감될 수 있어요.',
  },
  korean: {
    menuNote: '대표 메뉴는 재료가 소진되면 일찍 마감될 수 있어요.',
  },
  cafe: {
    menuNote: '인기 음료는 재료가 소진되면 일찍 마감될 수 있어요.',
  },
  general: {},
};

/** 업종 기본 문구 — 세부 업종(store)과 예약 불가 선택을 반영해 돌려준다. */
function toneTextFor(tone: SalesTone, reserve: ReserveChoice | null, subtype?: StoreSubtype | null): SalesToneText {
  if (tone === 'store' && subtype && subtype !== 'bakery') {
    const base = STORE_SUBTYPE_TEXT[subtype];
    if (reserve !== 'no') return base;
    const over = STORE_SUBTYPE_NO_RESERVE[subtype];
    return over ? { ...base, ...over } : base;
  }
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
  /** v7.1 — 사장님이 직접 적은 FAQ(최대 3). 있으면 기본 문답 대신 그것만 쓴다. */
  items?: SalesFaq[] | null;
  /** v7.1 — FAQ 자체를 건너뛰었을 때 — 지어내지 않고 FAQ 섹션·JSON-LD 를 뺀다. */
  skip?: boolean;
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

/** v6.2.2 — 베이커리 말고 다른 매장 세부 업종의 FAQ. 빵·오븐 이야기 0. */
const STORE_SUBTYPE_FAQ: Record<Exclude<StoreSubtype, 'bakery'>, ToneFaqBase> = {
  'korean-soup': {
    reserveYes: {
      q: '미리 전화로 예약할 수 있나요?',
      a: '네, 가능합니다. 원하시는 시간과 메뉴를 말씀해 주시면 그 시간에 맞춰 미리 준비해 드려요. 단체 주문은 미리 연락 주시면 더 편해요.',
    },
    reserveNo: {
      q: '예약을 받나요?',
      a: '아니요, 예약 없이 오신 순서대로 주문과 자리 안내를 도와드려요. 방문 전에 전화로 영업 여부를 확인해 보셔도 좋아요.',
    },
    parking: PARKING_FAQ,
    extraQ: '남은 음식은 어떻게 보관하나요?',
    extraDefaultA: '국물과 건더기를 따로 담아 바로 식혀 냉장 보관하시고, 드실 때 충분히 끓여 데워 드시면 좋아요. 가급적 당일 안에 드시는 게 가장 맛있습니다.',
    safe: [
      {
        q: '포장·식사 모두 가능한가요?',
        a: '네, 매장에서 드시거나 포장해 가실 수 있어요. 포장을 원하시면 주문하실 때 말씀해 주세요.',
      },
      {
        q: '국물에 어떤 재료가 들어가나요?',
        a: '궁금하신 재료가 있으면 전화나 매장에서 편하게 물어봐 주세요. 알레르기가 있는 재료가 있으면 미리 말씀해 주시면 주문할 때 안내해 드려요.',
      },
    ],
  },
  korean: {
    reserveYes: {
      q: '미리 전화로 예약할 수 있나요?',
      a: '네, 가능합니다. 원하시는 시간과 인원을 말씀해 주시면 자리를 미리 준비해 드려요.',
    },
    reserveNo: {
      q: '예약을 받나요?',
      a: '아니요, 예약 없이 오신 순서대로 안내해 드려요. 단체 방문은 미리 전화로 확인해 보시면 좋아요.',
    },
    parking: PARKING_FAQ,
    extraQ: '남은 음식은 어떻게 보관하면 좋나요?',
    extraDefaultA: '반찬과 국은 따로 담아 바로 식혀 냉장 보관하시면 다음 날도 드실 수 있어요. 가급적 당일 안에 드시는 게 가장 맛있습니다.',
    safe: [
      {
        q: '포장이 되나요?',
        a: '네, 드시고 남은 음식은 포장해 가실 수 있어요. 포장 용기가 필요하시면 주문하실 때 말씀해 주세요.',
      },
      {
        q: '매운 음식은 못 먹는데 괜찮을까요?',
        a: '메뉴마다 맛이 달라요. 매운 것을 못 드시면 주문하실 때 말씀해 주세요. 드실 수 있는 메뉴를 안내해 드려요.',
      },
    ],
  },
  cafe: {
    reserveYes: {
      q: '자리 예약이 되나요?',
      a: '네, 전화로 미리 자리를 잡아 두실 수 있어요. 원하시는 날짜와 시간, 인원을 말씀해 주시면 가능한 시간을 알려 드려요.',
    },
    reserveNo: {
      q: '예약 없이 방문해도 되나요?',
      a: '네, 예약 없이 편하게 오시면 돼요. 자리가 붐빌 때는 잠시 기다리실 수 있어요.',
    },
    parking: PARKING_FAQ,
    extraQ: '원두·음료 포장이 되나요?',
    extraDefaultA: '네, 모든 음료는 포장해 가실 수 있어요. 미리 전화로 주문하시면 기다리지 않고 바로 받아 가실 수 있습니다.',
    safe: [
      {
        q: '디카페인이나 다른 옵션도 되나요?',
        a: '디카페인·시럽·얼음 양 같은 옵션은 주문하실 때 말씀해 주세요. 가능한 범위에서 맞춰 드립니다.',
      },
      {
        q: '테이크아웃·단체 주문도 되나요?',
        a: '네, 테이크아웃은 기본이고 단체 주문은 전화로 미리 문의해 주시면 수량과 시간을 맞춰 드려요.',
      },
    ],
  },
  general: {
    reserveYes: {
      q: '방문 예약을 받나요?',
      a: '네, 전화로 방문 시간을 미리 잡아 두실 수 있어요. 원하시는 날짜와 시간을 말씀해 주시면 가능한 시간을 알려 드려요.',
    },
    reserveNo: {
      q: '예약 없이 방문해도 되나요?',
      a: '네, 예약 없이 편하게 방문해 주세요. 방문 전에 전화로 한 번 확인하시면 더 정확해요.',
    },
    parking: PARKING_FAQ,
    extraQ: '재고나 가격은 어떻게 확인하나요?',
    extraDefaultA: '재고와 가격은 변동될 수 있어 방문 전에 전화로 확인하시는 것이 가장 정확합니다. 전화로 상품 이름이나 용건을 말씀해 주시면 바로 안내해 드려요.',
    safe: [
      {
        q: '어떤 상품을 취급하나요?',
        a: '취급 상품은 가게마다 달라요. 궁금하신 상품이 있으면 전화로 문의해 주시면 있는지 바로 알려 드려요.',
      },
      {
        q: '배달이나 택배도 되나요?',
        a: '배달·택배 가능 여부는 가게마다 달라요. 전화로 문의해 주시면 가능한 방법을 바로 안내해 드려요.',
      },
    ],
  },
};

/** 톤(세부 업종)에 맞는 FAQ 기본 문답 고르기. */
function faqBaseFor(tone: SalesTone, subtype?: StoreSubtype | null): ToneFaqBase {
  if (tone === 'store' && subtype && subtype !== 'bakery') return STORE_SUBTYPE_FAQ[subtype];
  return FAQ_BASE[tone] ?? FAQ_BASE.store;
}

/** 사장님이 02 화면에서 고른 예약·주차·한 줄 안내 → FAQ 옵션. */
export function faqOptionsOf(
  input: Pick<SalesSiteInput, 'reserve' | 'parking' | 'extraFaq' | 'faqItems' | 'skipFaq'>
): SalesFaqOptions {
  return {
    reserve: input.reserve === 'yes' || input.reserve === 'no' ? input.reserve : null,
    parking: input.parking === 'yes' || input.parking === 'no' || input.parking === 'paid' ? input.parking : null,
    extraFaq: input.extraFaq ?? null,
    items: Array.isArray(input.faqItems) ? input.faqItems : null,
    skip: input.skipFaq === true,
  };
}

/** v7.1 — 사장님이 직접 적은 FAQ 정리: 질문·답이 다 있는 것만, 3개까지, 공백 정리. */
export function cleanFaqItems(items: SalesFaq[] | null | undefined): SalesFaq[] {
  if (!Array.isArray(items)) return [];
  const out: SalesFaq[] = [];
  for (const item of items) {
    const q = String(item?.q ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
    const a = String(item?.a ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
    if (q && a) out.push({ q, a });
    if (out.length === 3) break;
  }
  return out;
}

/**
 * v6.2.1 — 자주 묻는 질문 3개. 화면(<details>)과 FAQPage JSON-LD가 같은 결과를 쓴다.
 *   · 예약·주차 칩을 고른 경우에만 그 문답이 들어간다 — '불가'나 '미선택'이면 약속하지 않는다.
 *   · 사장님이 적은 '한 줄 자주 묻는 안내'는 업종별 질문(extraQ)의 답이 된다.
 *   · 남는 자리는 업종의 안전한 기본 문답(safe)으로 채운다.
 */
export function salesFaqFor(tone: SalesTone, opts: SalesFaqOptions = {}, subtype?: StoreSubtype | null): SalesFaq[] {
  // v7.1 — 사장님이 FAQ를 건너뛰었으면 지어내지 않는다.
  if (opts.skip) return [];
  // v7.1 — 사장님이 직접 적은 FAQ가 있으면 그 답만 그대로 쓴다(모자란 자리를 기본 문답으로 채우지 않는다).
  const custom = cleanFaqItems(opts.items);
  if (custom.length > 0) return custom;
  const base = faqBaseFor(tone, subtype);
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

/** v6.2.2 — 매장 세부 업종별 '자주 묻는 질문 한 줄' 예시 (베이커리 말 0). */
const STORE_SUBTYPE_FAQ_PLACEHOLDER: Record<Exclude<StoreSubtype, 'bakery'>, string> = {
  'korean-soup': '예: 남은 국물은 바로 식혀 냉장 보관하시고 드실 때 충분히 끓여 드세요',
  korean: '예: 남은 반찬은 바로 식혀 냉장 보관하시면 다음 날도 드실 수 있어요',
  cafe: '예: 모든 음료 포장 가능하고 디카페인으로 바꾸실 수 있어요',
  general: '예: 재고는 수시로 바뀌니 방문 전 전화로 확인해 주세요',
};

/** 02 화면의 접힌 칸이 쓰는 업종 기본값 — 강점 3줄 자리표시 · 자주 묻는 질문 · 한 줄 안내 예시. */
export function salesToneDefaults(tone: SalesTone, subtype?: StoreSubtype | null): {
  strengths: string[];
  faqQuestion: string;
  extraFaqPlaceholder: string;
} {
  const text = toneTextFor(tone, null, subtype);
  const base = faqBaseFor(tone, subtype);
  const storeSub = tone === 'store' ? subtype ?? 'bakery' : null;
  const extraFaqPlaceholder =
    storeSub && storeSub !== 'bakery'
      ? STORE_SUBTYPE_FAQ_PLACEHOLDER[storeSub]
      : EXTRA_FAQ_PLACEHOLDER[tone] ?? EXTRA_FAQ_PLACEHOLDER.store;
  return {
    strengths: text.promiseDefaults.map((p) => p.title),
    faqQuestion: base.extraQ,
    extraFaqPlaceholder,
  };
}

/* ────────────────────────────────────────────────────────────────────────────
 * LocalBusiness + FAQPage JSON-LD (GEO) — 검색·지도·AI 검색이 읽는 구조화 데이터
 * ──────────────────────────────────────────────────────────────────────────── */

const SCHEMA_TYPE: Record<SalesTone, string> = {
  store: 'Bakery',
  pro: 'HealthAndBeautyBusiness',
  teacher: 'Store',
  b2b: 'HomeAndConstructionBusiness',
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

/** v6.2.2 — 매장 세부 업종별 schema.org 타입 · 메뉴 이름. */
const STORE_SUBTYPE_SCHEMA: Record<StoreSubtype, string> = {
  'korean-soup': 'Restaurant',
  korean: 'Restaurant',
  cafe: 'CafeOrCoffeeShop',
  bakery: 'Bakery',
  general: 'LocalBusiness',
};

const STORE_SUBTYPE_MENU_NAME: Record<StoreSubtype, string> = {
  'korean-soup': '대표 메뉴',
  korean: '대표 메뉴',
  cafe: '시그니처 메뉴',
  bakery: '오늘의 빵',
  general: '대표 상품',
};

/** FAQ 3문 → schema.org FAQPage 객체. 화면에 그린 문답과 글자까지 같다. */
export function faqPageJsonLd(
  tone: SalesTone,
  opts: SalesFaqOptions = {},
  subtype?: StoreSubtype | null
): Record<string, unknown> {
  return {
    '@type': 'FAQPage',
    '@id': '#faq',
    mainEntity: salesFaqFor(tone, opts, subtype).map((item) => ({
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
  const subtype: StoreSubtype | null = tone === 'store' ? storeSubtypeOf(input) : null;
  const description = (copy.tagline.trim() || copy.intro.trim() || input.tagline.trim() || '').trim();
  const ld: Record<string, unknown> = {
    '@type': tone === 'store' ? STORE_SUBTYPE_SCHEMA[subtype ?? 'bakery'] : SCHEMA_TYPE[tone],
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

  const itemType = tone === 'store' ? (subtype === 'general' ? 'Product' : 'MenuItem') : OFFER_ITEM_TYPE[tone];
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
    if (tone === 'store' && subtype !== 'general') {
      // 승인된 v3 bakery.html 과 같은 모양 — Bakery/Restaurant/Cafe.hasMenu(Menu · MenuItem · Offer)
      ld.hasMenu = {
        '@type': 'Menu',
        name: STORE_SUBTYPE_MENU_NAME[subtype ?? 'bakery'],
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
  const faqLd = faqPageJsonLd(tone, faqOptionsOf(input), subtype);
  const graph: Array<Record<string, unknown>> = [ld];
  // v7.1 — FAQ를 건너뛴 페이지에는 FAQPage 구조화 데이터도 넣지 않는다(없는 문답을 지어내지 않는다).
  if (Array.isArray(faqLd.mainEntity) && (faqLd.mainEntity as unknown[]).length > 0) graph.push(faqLd);
  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

/* ────────────────────────────────────────────────────────────────────────────
 * 렌더 도우미 — v7.0 업종별 디자인 4종 (01 soup · 02 bakery · 03 beauty · 04 service)
 * ──────────────────────────────────────────────────────────────────────────── */

/** 업종·세부 업종 → 디자인 계열. 01 한식·국밥/일반·공방(soup) · 02 베이커리·카페(bakery) · 03 뷰티(beauty) · 04 서비스(service) */
export function salesDesignOf(tone: SalesTone, subtype?: StoreSubtype | null): SalesDesign {
  if (tone === 'pro') return 'beauty';
  if (tone === 'b2b') return 'service';
  if (tone === 'teacher') return 'soup';
  // store: 베이커리·카페만 버터 크림(02), 나머지(해장국·한식·일반)는 한지·먹빛(01)
  if (subtype === 'bakery' || subtype === 'cafe') return 'bakery';
  return 'soup';
}

const FONTS: Record<SalesDesign, string> = {
  soup:
    'https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@500;700;900' +
    '&amp;family=Noto+Sans+KR:wght@400;500;700&amp;display=swap',
  bakery:
    'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;0,700;1,500' +
    '&amp;family=Noto+Serif+KR:wght@600;700' +
    '&amp;family=Noto+Sans+KR:wght@400;500;700&amp;display=swap',
  beauty:
    'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500' +
    '&amp;family=Noto+Serif+KR:wght@300;500;600' +
    '&amp;family=Noto+Sans+KR:wght@400;500;700&amp;display=swap',
  service:
    'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500;600' +
    '&amp;family=Noto+Sans+KR:wght@400;500;700;900&amp;display=swap',
};

const THEME_COLOR: Record<SalesDesign, string> = {
  soup: '#F5EFE3',
  bakery: '#FBF2E0',
  beauty: '#FDFCFA',
  service: '#F6F8F8',
};

/* ────────────────────────────────────────────────────────────────────────────
 * 영업시간 글 → 지금 영업 상태 (JS). 사장님이 적은 글자에서만 읽는다 — 지어내지 않는다.
 *   "매일 09:00 – 19:00"  "평일 08:00-19:00"  "화–토 10:00 – 20:00 (일·월 휴무)"  "24시간"
 * 읽을 수 없는 글이면 null → 화면에는 사장님이 적은 글자 그대로 남는다.
 * ──────────────────────────────────────────────────────────────────────────── */

export interface OpeningRule {
  /** 0=일 … 6=토 */
  days: number[];
  /** 자정 기준 분 */
  open: number;
  /** 자정 기준 분(자정을 넘기면 1440보다 크다) */
  close: number;
}

export interface OpeningHours {
  all24: boolean;
  rules: OpeningRule[];
}

const DAY_INDEX: Record<string, number> = { 일: 0, 월: 1, 화: 2, 수: 3, 목: 4, 금: 5, 토: 6 };

export function parseOpenHours(hours: string | undefined | null): OpeningHours | null {
  const raw = (hours ?? '').replace(/\s+/g, ' ').trim();
  if (!raw) return null;
  if (/24\s*시간/.test(raw)) return { all24: true, rules: [] };
  const m = raw.match(/(\d{1,2}):(\d{2})\s*(?:–|-|~|—|부터)\s*(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const open = Number(m[1]) * 60 + Number(m[2]);
  let close = Number(m[3]) * 60 + Number(m[4]);
  if (!Number.isFinite(open) || !Number.isFinite(close)) return null;
  if (close <= open) close += 1440;

  const prefix = raw.slice(0, m.index ?? 0);
  let days: number[] = [];
  if (/매일|연중|매주|상시/.test(prefix)) days = [0, 1, 2, 3, 4, 5, 6];
  else if (/평일|주중/.test(prefix)) days = [1, 2, 3, 4, 5];
  else if (/주말/.test(prefix)) days = [0, 6];
  else {
    const range = prefix.match(/([일월화수목금토])\s*(?:–|-|~|—)\s*([일월화수목금토])/);
    if (range) {
      let d = DAY_INDEX[range[1]];
      const end = DAY_INDEX[range[2]];
      days.push(d);
      while (d !== end && days.length < 7) {
        d = (d + 1) % 7;
        days.push(d);
      }
    } else {
      const found = prefix.match(/[일월화수목금토]/g);
      if (found) days = Array.from(new Set(found.map((c) => DAY_INDEX[c])));
    }
  }
  if (days.length === 0) days = [0, 1, 2, 3, 4, 5, 6];

  // "(일·월 휴무)" 같은 꼬리말은 쉬는 날로 뺀다.
  const suffix = raw.slice((m.index ?? 0) + m[0].length);
  const off = suffix.match(/(?:[일월화수목금토][·,\s]*)+[일월화수토금목]?\s*(?:요일)?\s*(?:휴무|쉬|휴점)/) ?? suffix.match(/(?:[일월화수목금토][·,\s]*)+(?:요일)?\s*(?:휴무|쉬)/);
  if (off) {
    const offText = off[0].replace(/휴무|쉬|휴점|요일/g, '');
    const offDays = (offText.match(/[일월화수목금토]/g) ?? []).map((c) => DAY_INDEX[c]);
    if (offDays.length > 0) days = days.filter((d) => !offDays.includes(d));
  }
  if (days.length === 0) return null;
  return { all24: false, rules: [{ days, open, close }] };
}

/* ────────────────────────────────────────────────────────────────────────────
 * 페이지 머리
 * ──────────────────────────────────────────────────────────────────────────── */

interface PageHead {
  design: SalesDesign;
  title: string;
  desc: string;
  ogImage: string | null;
  jsonLd: string;
  noPhoto: boolean;
}

/** 카톡·페이스북 링크 미리보기 표준 비율 — 사장님 사진 og:image(JPEG) 크기. */
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

function pageHead(o: PageHead): string {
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
<meta name="theme-color" content="${THEME_COLOR[o.design]}">
<meta name="description" content="${esc(o.desc)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.desc)}">
${ogImage}<title>${esc(o.title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS[o.design]}">
<script type="application/ld+json">${o.jsonLd}</script>
<style>${SALES_DESIGN_CSS[o.design]}</style>
</head>
`;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 렌더 값 묶음
 * ──────────────────────────────────────────────────────────────────────────── */

interface RenderBits {
  tone: SalesTone;
  design: SalesDesign;
  /** v6.2.2 — store 톤의 세부 업종(다른 톤은 null). */
  subtype: StoreSubtype | null;
  /** v6.2.2 — 세부 업종·예약 선택까지 반영한 업종 문구 묶음. */
  text: SalesToneText;
  name: string;
  headline: string;
  tagline: string;
  heroSub: string;
  /** 히어로 큰 제목 — 사장님 한 줄 소개, 없으면 업종 기본 한 줄. */
  heroH1: string;
  /** 히어로 제목 아래 한 줄(기본 소개) — 한 줄 소개를 제목으로 쓸 때만 붙는다. */
  heroPromise: string;
  kind: string;
  intro: string;
  closing: string;
  quote: string;
  story: string;
  /** 약속 칩 (강점 입력 또는 업종 기본값) */
  chips: string[];
  /** 一·二·三 약속 (강점 입력 또는 업종 기본값) */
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
  /** v7.1 — `01` 히어로 상단 은은한 인주빛 배경 타이포(상호 핵심어). 글자형에서만 그린다. */
  bgWordmark: string;
  /** v7.1 — 가격표를 건너뛰었을 때(가짜 상품·가격 0, '문의 주세요'만). */
  skipMenu: boolean;
}

function bitsOf(
  input: SalesSiteInput,
  copy: SalesCopy,
  photo: ResolvedSalesPhoto,
  subtypeOverride?: StoreSubtype | null
): RenderBits {
  const tone: SalesTone = input.tone in TONE_TEXT ? input.tone : 'store';
  const subtype: StoreSubtype | null =
    tone === 'store' ? subtypeOverride ?? storeSubtypeOf(input) : null;
  const design = salesDesignOf(tone, subtype);
  const faqOpts = faqOptionsOf(input);
  const reserve = faqOpts.reserve ?? null;
  const parking = faqOpts.parking ?? null;
  const text = toneTextFor(tone, reserve, subtype);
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
  // v7.1 — '진짜 강점 & 약속'을 건너뛰었으면 지어내지 않는다(약속·칩을 그리지 않는다).
  const skipStrengths = input.skipStrengths === true;
  // v6.2.1 — 사장님이 적은 강점 줄은 그 자리에, 비워 둔 줄은 업종의 안전한 기본 약속으로 채운다.
  const strengths: SalesStrength[] = skipStrengths
    ? []
    : [0, 1, 2].map((i) =>
        strengthItems[i] ? { ...strengthItems[i] } : { ...text.promiseDefaults[i] }
      );
  const chips: string[] = skipStrengths
    ? []
    : [0, 1, 2].map((i) => strengthItems[i]?.title ?? text.chipDefaults[i]);
  const faq = salesFaqFor(tone, faqOpts, subtype);
  const menuText = (input.menu ?? '').trim();
  // v7.1 — 가격표를 건너뛰었으면(상품도 없음) 가짜 상품·가격 대신 '문의 주세요' 한 줄만.
  const skipMenu = input.skipMenu === true && !menuText;
  const reserveAnswer = reserve ? faq[0]?.a ?? null : null;

  const kind = (input.kind ?? '').trim() || text.defaultKind;
  const initial = Array.from(name)[0] ?? '';

  return {
    tone,
    design,
    subtype,
    text,
    name,
    headline,
    tagline,
    heroSub: tagline || text.heroSubDefault,
    heroH1: tagline || text.heroSubDefault,
    heroPromise: tagline ? text.heroSubDefault : '',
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
    bgWordmark: extractBgWordmark(name),
    skipMenu,
  };
}

/* ────────────────────────────────────────────────────────────────────────────
 * 공통 조각 — 사진 · 버튼 · 사실표 · 지도 · 초대 카드 · 푸터 · 하단 바
 * ──────────────────────────────────────────────────────────────────────────── */

const PARKING_LABEL: Record<ParkingChoice, string> = {
  yes: '주차 가능',
  no: '주차 불가',
  paid: '인근 유료 주차',
};
const RESERVE_LABEL: Record<ReserveChoice, string> = {
  yes: '전화 예약 가능',
  no: '예약 없이 방문',
};

/** v7.0 — 사장님이 올린 사진(photoMode 'upload')만 히어로에 인라인. 글자형이면 아무것도 그리지 않는다. */
function photoFigureOf(b: RenderBits): string {
  if (b.photo.mode !== 'upload' || !b.photo.src) return '';
  return `    <figure class="hero-photo"><img class="hero-img" src="${esc(b.photo.src)}" alt="${esc(
    `${b.name} 대표 사진`
  )}" decoding="async" fetchpriority="high"></figure>\n`;
}

/** v7.1 — 가격표를 건너뛴 자리: 가짜 상품·가격 대신 문의 한 줄만. */
function menuAskOf(): string {
  return `\n    <p class="menu-ask reveal">대표 상품과 가격은 전화나 매장에서 문의해 주세요.</p>`;
}

/** v7.1 — `01` 히어로 상단 빈 한지 공간의 은은한 인주빛 배경 타이포(글자형에서만 — 사진과 겹치지 않는다). */
function bgWordOf(b: RenderBits): string {
  if (!b.noPhoto || !b.bgWordmark) return '';
  const n = Math.max(1, Array.from(b.bgWordmark).length);
  const size = `min(${(88 / n).toFixed(2)}vw,${Math.floor(600 / n)}px)`;
  return `    <div class="hero-bgword" aria-hidden="true" style="font-size:${size}">${esc(b.bgWordmark)}</div>\n`;
}

/** 히어로 제목 — 길면 더 작은 글씨(.long). */
function heroTitleOf(b: RenderBits): string {
  const cls = b.heroH1.length > 16 ? ' class="long"' : '';
  return `<h1${cls}>${esc(b.heroH1)}</h1>`;
}

function statusOf(b: RenderBits): string {
  if (!b.hours) return '';
  return `      <p class="status"><i aria-hidden="true"></i><span id="openStatus">${esc(b.hours)}</span></p>\n`;
}

function heroCtaOf(b: RenderBits, text: SalesToneText): string {
  const solid = b.tel
    ? `<a class="btn btn-solid" href="${esc(b.tel)}" target="_top">${esc(text.primaryCta)}</a>`
    : '';
  const line = `<a class="btn btn-line" href="#menu">${esc(text.secondaryCta)}</a>`;
  return `      <div class="hero-cta${solid ? '' : ' single'}">\n        ${solid}\n        ${line}\n      </div>\n`;
}

/** 히어로 아래 짧은 사실 — 영업시간·주소·주차·예약 (사장님이 넣은 것만). */
function heroFootItems(b: RenderBits): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  if (b.hours) out.push(['영업시간', b.hours]);
  if (b.address) out.push(['주소', b.address]);
  if (b.parking) out.push(['주차', PARKING_LABEL[b.parking]]);
  if (b.reserve) out.push(['예약', RESERVE_LABEL[b.reserve]]);
  return out;
}

function heroFootOf(b: RenderBits): string {
  const items = heroFootItems(b);
  if (items.length === 0) return '';
  const spans = items.map(([k, v]) => `<span><b>${esc(k)}</b>${esc(v)}</span>`).join('\n      ');
  return `    <div class="hero-foot">\n      ${spans}\n    </div>\n`;
}

/** v7.0 — 04 밴드: 영업시간·주차·예약 3칸(주소는 오른쪽 위에 이미 있다). */
function heroBandOf(b: RenderBits): string {
  const items: Array<[string, string]> = [];
  if (b.hours) items.push(['영업시간', b.hours]);
  if (b.parking) items.push(['주차', PARKING_LABEL[b.parking]]);
  if (b.reserve) items.push(['예약', RESERVE_LABEL[b.reserve]]);
  if (items.length === 0) return '';
  const size = items.length === 1 ? ' one' : items.length === 2 ? ' two' : '';
  const cells = items
    .map(([k, v]) => `<div><b>${esc(k)}</b><span>${esc(v)}</span></div>`)
    .join('\n      ');
  return `    <div class="hero-band${size}">\n      ${cells}\n    </div>\n`;
}

function chipsOf(b: RenderBits): string {
  if (b.chips.length === 0) return '';
  const lis = b.chips.map((chip) => `<li>${esc(chip)}</li>`).join('');
  return `    <ul class="chips" aria-label="${esc(b.name)} 기본 약속">${lis}</ul>\n`;
}

function promisesOf(b: RenderBits, design: SalesDesign): string {
  if (b.strengths.length === 0) return '';
  const lis = b.strengths
    .map((s, i) => {
      const body = s.body ? `\n          <p>${esc(s.body)}</p>` : '';
      if (design === 'soup') {
        const han = ['一', '二', '三'][i] ?? String(i + 1);
        return `      <li>\n        <span class="han" aria-hidden="true">${han}</span>\n        <div>\n          <h3>${esc(
          s.title
        )}</h3>${body}\n        </div>\n      </li>`;
      }
      if (design === 'bakery') {
        return `      <li>\n        <h3>${esc(s.title)}</h3>${body}\n      </li>`;
      }
      if (design === 'beauty') {
        const rn = ['I.', 'II.', 'III.'][i] ?? `${i + 1}.`;
        return `      <li>\n        <span class="rn" aria-hidden="true">${rn}</span>\n        <div>\n          <h3>${esc(
          s.title
        )}</h3>${body}\n        </div>\n      </li>`;
      }
      return `      <li>\n        <span class="tick" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l3.2 3.2L13 4.5"/></svg></span>\n        <div>\n          <h3>${esc(
        s.title
      )}</h3>${body}\n        </div>\n      </li>`;
    })
    .join('\n');
  return `    <ol class="promises reveal" style="--d:.14s">\n${lis}\n    </ol>`;
}

/* ── 가격 표기 — "10,000원" → 숫자 + 작은 "원" ── */
interface PriceParts {
  num: string;
  unit: string;
  numeric: boolean;
}

function pricePartsOf(price: string | null | undefined): PriceParts | null {
  if (!price) return null;
  const value = price.trim();
  if (!value) return null;
  if (!isPrice(value)) return { num: value, unit: '', numeric: false };
  const m = value.match(/^([\d,]+)\s*원$/);
  if (m) return { num: m[1], unit: '원', numeric: true };
  return { num: value, unit: '', numeric: true };
}

function boardOfSoup(b: RenderBits): string {
  if (b.skipMenu) return menuAskOf();
  if (b.items.length === 0) {
    return b.menu ? `\n    <p class="menu-text reveal">${esc(b.menu)}</p>` : '';
  }
  const lis = b.items
    .map((it, i) => {
      const badge = i === 0 ? '<span class="badge">대표</span>' : '';
      const pp = pricePartsOf(it.price);
      let priceHtml = '';
      if (pp) {
        priceHtml = pp.numeric
          ? `<span class="b-dots" aria-hidden="true"></span><span class="b-pr">${esc(pp.num)}${
              pp.unit ? `<small>${esc(pp.unit)}</small>` : ''
            }</span>`
          : `<span class="b-dots" aria-hidden="true"></span><span class="b-pr alt">${esc(pp.num)}</span>`;
      }
      const desc = it.dur ? `\n        <p class="b-desc">${esc(it.dur)}</p>` : '';
      return `      <li>\n        <div class="b-row"><h3 class="b-nm">${esc(it.name)}</h3>${badge}${priceHtml}</div>${desc}\n      </li>`;
    })
    .join('\n');
  return `\n    <ul class="board reveal" style="--d:.06s" aria-label="${esc(b.text.boardLabel)}">\n${lis}\n    </ul>`;
}

function timetableOf(b: RenderBits): string {
  if (b.skipMenu) return '';
  const timed = b.items.filter((it) => it.time);
  if (timed.length === 0) return '';
  const lis = timed
    .map((it) => {
      const pp = pricePartsOf(it.price);
      const extra = [pp ? `${pp.num}${pp.unit}` : '', it.dur ?? ''].filter(Boolean).join(' · ');
      return `      <li><span class="tt-time">${esc(it.time as string)}</span><span class="tt-what"><b>${esc(
        it.name
      )}</b>${extra ? ` ${esc(extra)}` : ''}</span></li>`;
    })
    .join('\n');
  return `\n    <ul class="timetable reveal" style="--d:.06s" aria-label="${esc(b.text.boardLabel)}">\n${lis}\n    </ul>`;
}

function cardsOfBakery(b: RenderBits): string {
  if (b.skipMenu) return menuAskOf();
  if (b.items.length === 0) {
    return b.menu ? `\n    <p class="menu-text reveal">${esc(b.menu)}</p>` : '';
  }
  const lis = b.items
    .map((it, i) => {
      const badge = i === 0 ? '<span class="c-badge">대표</span>' : '';
      const pp = pricePartsOf(it.price);
      const desc = it.dur ? `\n        <p class="c-desc">${esc(it.dur)}</p>` : '';
      const pr = pp
        ? `\n        <p class="c-pr${pp.numeric ? '' : ' alt'}">${esc(pp.num)}${
            pp.unit ? `<small>${esc(pp.unit)}</small>` : ''
          }</p>`
        : '';
      return `      <li>\n        <div class="c-top"><h3>${esc(it.name)}</h3>${badge}</div>${desc}${pr}\n      </li>`;
    })
    .join('\n');
  return `\n    <ul class="cards reveal" style="--d:.1s" aria-label="${esc(b.text.boardLabel)}">\n${lis}\n    </ul>`;
}

function priceListOfBeauty(b: RenderBits): string {
  if (b.skipMenu) return menuAskOf();
  if (b.items.length === 0) {
    return b.menu ? `\n    <p class="menu-text reveal">${esc(b.menu)}</p>` : '';
  }
  const lis = b.items
    .map((it, i) => {
      const badge = i === 0 ? ' <span class="p-badge">대표</span>' : '';
      const pp = pricePartsOf(it.price);
      const cost = pp
        ? `<span class="p-cost${pp.numeric ? '' : ' alt'}">${esc(pp.num)}${
            pp.unit ? `<small>${esc(pp.unit)}</small>` : ''
          }</span>`
        : '';
      const meta = it.dur ? `\n        <p class="p-meta">${esc(it.dur)}</p>` : '';
      return `      <li>\n        <div class="p-row"><span class="p-name">${esc(it.name)}${badge}</span>${cost}</div>${meta}\n      </li>`;
    })
    .join('\n');
  return `\n    <ul class="price-list reveal" style="--d:.06s" aria-label="${esc(b.text.boardLabel)}">\n${lis}\n    </ul>`;
}

function serviceTableOf(b: RenderBits): string {
  if (b.skipMenu) return menuAskOf();
  if (b.items.length === 0) {
    return b.menu ? `\n    <p class="menu-text reveal">${esc(b.menu)}</p>` : '';
  }
  const rows = b.items
    .map((it, i) => {
      const badge = i === 0 ? ' <span class="badge">대표</span>' : '';
      const dur = it.dur ? `<span class="dur">${esc(it.dur)}</span>` : '';
      const pp = pricePartsOf(it.price);
      let prCell: string;
      if (pp && pp.numeric) prCell = `<td class="pr">${esc(pp.num)}${esc(pp.unit)}</td>`;
      else if (pp) prCell = `<td class="pr alt">${esc(pp.num)}</td>`;
      else prCell = '<td class="pr alt">문의</td>';
      return `        <tr><td class="nm">${esc(it.name)}${badge}${dur}</td>${prCell}</tr>`;
    })
    .join('\n');
  return `\n    <table class="svc reveal" style="--d:.06s" aria-label="${esc(b.text.boardLabel)}">\n      <thead>\n        <tr><th scope="col">서비스</th><th scope="col">금액</th></tr>\n      </thead>\n      <tbody>\n${rows}\n      </tbody>\n    </table>`;
}

function faqListOf(b: RenderBits, design: SalesDesign): string {
  return b.faq
    .map((item, i) => {
      const open = i === 0 ? ' open' : '';
      if (design === 'soup') {
        return `        <details${open}>\n          <summary><span class="q"><span class="qm" aria-hidden="true">Q</span><span>${esc(
          item.q
        )}</span></span></summary>\n          <div class="faq-a"><p><span class="am" aria-hidden="true">A</span>${esc(
          item.a
        )}</p></div>\n        </details>`;
      }
      if (design === 'bakery') {
        return `        <details${open}>\n          <summary><span class="q"><span class="qm" aria-hidden="true">Q.</span><span>${esc(
          item.q
        )}</span></span></summary>\n          <div class="faq-a"><p><span class="am" aria-hidden="true">A.</span>${esc(
          item.a
        )}</p></div>\n        </details>`;
      }
      if (design === 'beauty') {
        return `        <details${open}>\n          <summary><span class="q">${esc(
          item.q
        )}</span></summary>\n          <div class="faq-a"><p>${esc(item.a)}</p></div>\n        </details>`;
      }
      return `        <details${open}>\n          <summary><span class="q"><span class="qm" aria-hidden="true">Q${
        i + 1
      }</span><span>${esc(item.q)}</span></span></summary>\n          <div class="faq-a"><p>${esc(
        item.a
      )}</p></div>\n        </details>`;
    })
    .join('\n');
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
  if (b.address) rows.push(['주소', esc(b.address)]);
  if (b.phone) rows.push(['전화', contactValue(b, 'phone')]);
  if (b.hours) rows.push(['영업시간', esc(b.hours)]);
  if (b.parking) rows.push(['주차', esc(PARKING_LABEL[b.parking])]);
  if (b.reserve) rows.push(['예약', esc(RESERVE_LABEL[b.reserve])]);
  if (b.kakao) rows.push(['카카오톡', contactValue(b, 'kakao')]);
  if (b.naver) rows.push(['네이버', contactValue(b, 'naver')]);
  if (b.booking) rows.push(['예약 링크', contactValue(b, 'booking')]);
  return rows;
}

function factsOf(b: RenderBits): string {
  const rows = factsRows(b);
  if (rows.length === 0) return '';
  const lis = rows.map(([k, v]) => `      <div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('\n');
  return `    <dl class="facts reveal" style="--d:.06s">\n${lis}\n    </dl>\n`;
}

/** 주소가 있을 때만 지도 버튼을 그린다 — 가짜 주소로 링크하지 않는다. */
function mapRowOf(address: string): string {
  const a = address.trim();
  if (!a) return '';
  const q = encodeURIComponent(a);
  return `    <div class="map-row reveal" style="--d:.12s">\n      <a class="map-btn" href="https://map.naver.com/p/search/${q}" target="_blank" rel="noopener">네이버지도</a>\n      <a class="map-btn" href="https://map.kakao.com/link/search/${q}" target="_blank" rel="noopener">카카오맵</a>\n    </div>\n`;
}

function inviteCardOf(b: RenderBits): string {
  const text = b.text;
  const sub = b.heroSub ? `      <p class="inv-s">${esc(b.heroSub)}</p>\n` : '';
  let cta = '';
  if (b.tel) {
    const num = b.phone ? `      <a class="inv-n" href="${esc(b.tel)}" target="_top">${esc(b.phone)}</a>\n` : '';
    cta =
      num +
      `      <a class="btn-inv" href="${esc(b.tel)}" target="_top">${esc(text.inviteCtaLabel)}</a>\n`;
  } else {
    const book = normalizeLink(b.booking);
    if (book) {
      cta = `      <a class="btn-inv" href="${esc(book)}" target="_blank" rel="noopener">예약 · 문의하기</a>\n`;
    }
  }
  const foot = b.hours ? `      <p class="inv-foot">${esc(b.hours)}</p>\n` : '';
  return `    <div class="invite reveal" style="--d:.14s" aria-label="${esc(text.inviteAria)}">\n      <p class="inv-t">${text.inviteTitle}</p>\n${sub}${cta}${foot}    </div>\n`;
}

function footerOf(b: RenderBits): string {
  const right = b.address ? esc(b.address) : `© ${b.year}`;
  return `  <footer class="foot">
    <div class="foot-row">
      <span class="foot-name">${esc(b.name)}</span>
      <span>${right}</span>
    </div>
    <a class="powered" href="${ABI_CREDIT_URL}" target="_blank" rel="noopener"><span class="abi">ABI</span>로 만든 광고페이지 · <span class="go">우리 가게도 10초 만에 만들기 →</span></a>
  </footer>`;
}

function barOf(b: RenderBits): string {
  if (!b.tel) return '';
  const text = b.text;
  return `\n<div class="bar" role="region" aria-label="전화 연결">
  <span class="bar-name">${esc(b.name)}</span>
  <a class="bar-cta" href="${esc(b.tel)}" target="_top">${esc(text.barCta)}</a>
</div>`;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 버튼형 미니 영업본부장 (v7.0 — 4종 공통, 0초 로컬 답 · 네트워크 0)
 *
 *   · 스크롤 0 에서는 숨겨 히어로 CTA를 가리지 않고, 스크롤하면(.shown) 올라온다.
 *   · 답변은 이 페이지에 이미 그린 사장님 데이터만 쓴다 — AI 호출 0 · 요청 0.
 * ──────────────────────────────────────────────────────────────────────────── */

interface MiniDirectorAnswer {
  key: 'menu' | 'hours' | 'place';
  label: string;
  html: string;
}

function miniDirectorAnswersOf(b: RenderBits): MiniDirectorAnswer[] {
  const out: MiniDirectorAnswer[] = [];
  if (b.items.length > 0) {
    const rows = b.items
      .slice(0, 5)
      .map((it) => {
        const name = it.dur ? `${it.name} · ${it.dur}` : it.name;
        return `<div class="row"><span>${esc(name)}</span><b>${esc(it.price ?? '문의')}</b></div>`;
      })
      .join('');
    const more =
      b.items.length > 5
        ? `<p class="sub">전체 메뉴는 「${esc(b.text.menuTitle)}」에서 볼 수 있습니다.</p>`
        : '';
    out.push({
      key: 'menu',
      label: b.text.menuTitle,
      html: `<p class="lead">${esc(b.text.menuTitle)}</p>${rows}${more}`,
    });
  } else if (b.menu && !b.skipMenu) {
    out.push({
      key: 'menu',
      label: b.text.menuTitle,
      html: `<p class="lead">${esc(b.text.menuTitle)}</p><p class="big">${esc(b.menu)}</p>`,
    });
  } else if (b.skipMenu) {
    out.push({
      key: 'menu',
      label: b.text.menuTitle,
      html: `<p class="lead">${esc(b.text.menuTitle)}</p><p class="sub">대표 상품과 가격은 전화로 문의해 주세요.</p>`,
    });
  }
  if (b.hours) {
    out.push({
      key: 'hours',
      label: '영업시간',
      html: `<p class="lead">영업시간</p><p class="big">${esc(b.hours)}</p>`,
    });
  }
  const place: string[] = [];
  if (b.address) place.push(`<p class="lead">위치</p><p class="big">${esc(b.address)}</p>`);
  if (b.reserveAnswer) {
    place.push(
      `${b.address ? '' : '<p class="lead">예약 안내</p>'}<p class="sub">${esc(b.reserveAnswer)}</p>`
    );
  }
  if (place.length > 0) out.push({ key: 'place', label: '위치·예약', html: place.join('') });
  return out;
}

function miniDirectorOf(b: RenderBits): string {
  const answers = miniDirectorAnswersOf(b);
  const hasCall = Boolean(b.tel);
  if (answers.length === 0 && !hasCall) return '';
  const tag = b.design === 'beauty' ? '문의' : '물어보기';
  const buttons = answers
    .map(
      (a) =>
        `        <button class="dock-q" type="button" data-key="${a.key}" aria-pressed="false">${esc(a.label)}</button>`
    )
    .join('\n');
  const call = hasCall
    ? `\n        <a class="dock-q call" href="${esc(b.tel as string)}" target="_top">전화 걸기</a>`
    : '';
  return `
<div class="dock${hasCall ? '' : ' nobar'}" id="abiDock">
  <div class="dock-panel" id="abiPanel" role="dialog" aria-label="가게 안내" aria-modal="false">
    <div class="dock-h">
      <p id="abiPanelTitle">무엇을 도와드릴까요?</p>
      <button class="dock-close" id="abiClose" type="button" aria-label="닫기">×</button>
    </div>
    <p class="dock-greet">${esc(b.name)}의 안내 도우미입니다. 궁금한 것을 눌러 보세요.</p>
    <div class="dock-quick">
${buttons}${call}
    </div>
    <div class="dock-bubble" id="abiBubble" hidden><div id="abiAns" aria-live="polite"></div></div>
    <p class="dock-foot">ABI · 가게 정보로 바로 답합니다</p>
  </div>
  <div class="dock-row">
    <span class="dock-tag" aria-hidden="true">${tag}</span>
    <button class="dock-btn" id="abiTrigger" type="button" aria-expanded="false" aria-controls="abiPanel" aria-label="가게 안내 열기">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5h16v10.5H10.5L6 19.5V16H4z"/><path d="M8 10.5h8"/></svg>
    </button>
  </div>
</div>`;
}

/** 페이지 맨 끝 스크립트 — 등장 모션 · 영업 상태 · 미니 영업본부장 · 깨진 사진 폴백. */
function pageScriptOf(b: RenderBits): string {
  const answers = miniDirectorAnswersOf(b);
  if (answers.length === 0 && !b.tel) return '';
  const data: Record<string, string> = {};
  for (const a of answers) data[a.key] = a.html;
  const hours = parseOpenHours(b.hours);
  const hoursJson = hours ? jsonForScript(hours) : 'null';
  return `
<script>
(function () {
  var root = document.documentElement;
  root.classList.add('js');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var reveals = [].slice.call(document.querySelectorAll('.reveal'));
  function showAll() { reveals.forEach(function (el) { el.classList.add('in'); }); }
  if (reduce || !('IntersectionObserver' in window)) { showAll(); }
  else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -4% 0px', threshold: 0.06 });
    reveals.forEach(function (el) { io.observe(el); });
    window.setTimeout(showAll, 2800);
  }

  /* 깨진 사진은 글자형으로 폴백 */
  var imgs = document.querySelectorAll('img.hero-img');
  for (var i = 0; i < imgs.length; i++) {
    if (imgs[i].complete && imgs[i].naturalWidth === 0) root.classList.add('nophoto');
    imgs[i].addEventListener('error', function () { root.classList.add('nophoto'); });
  }

  /* 영업 상태 — 사장님이 적은 영업시간 글에서만 읽는다 */
  var HOURS = ${hoursJson};
  var st = document.getElementById('openStatus');
  if (st && HOURS) {
    try {
      if (HOURS.all24) { st.textContent = '영업 중 · 24시간'; }
      else if (HOURS.rules && HOURS.rules.length) {
        var now = new Date(), d = now.getDay(), cur = now.getHours() * 60 + now.getMinutes();
        var names = ['일', '월', '화', '수', '목', '금', '토'];
        function fmt(m) { m = ((m % 1440) + 1440) % 1440; var h = Math.floor(m / 60), mm = m % 60; return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm; }
        var openRule = null, soon = null, k, r;
        for (k = 0; k < HOURS.rules.length; k++) {
          r = HOURS.rules[k];
          if (r.days.indexOf(d) < 0) continue;
          if (cur >= r.open && cur < Math.min(r.close, 1440)) { openRule = r; break; }
          if (cur < r.open && !soon) soon = r;
        }
        if (!openRule) {
          for (k = 0; k < HOURS.rules.length; k++) {
            r = HOURS.rules[k];
            if (r.close > 1440 && r.days.indexOf((d + 6) % 7) >= 0 && cur < r.close - 1440) { openRule = r; break; }
          }
        }
        if (openRule) { st.textContent = '영업 중 · 오늘 ' + fmt(openRule.close) + '까지'; }
        else if (soon) { st.textContent = '영업 준비 중 · ' + fmt(soon.open) + ' 오픈'; }
        else {
          for (var step = 1; step <= 7; step++) {
            var nd = (d + step) % 7;
            for (k = 0; k < HOURS.rules.length; k++) {
              r = HOURS.rules[k];
              if (r.days.indexOf(nd) >= 0) {
                st.textContent = '영업 종료 · ' + (step === 1 ? '내일' : names[nd] + '요일') + ' ' + fmt(r.open) + ' 오픈';
                step = 8; break;
              }
            }
          }
        }
      }
    } catch (e) {}
  }

  var dock = document.getElementById('abiDock');
  if (!dock) return;
  var trig = document.getElementById('abiTrigger');
  var panel = document.getElementById('abiPanel');
  var closeBtn = document.getElementById('abiClose');
  var bubble = document.getElementById('abiBubble');
  var ans = document.getElementById('abiAns');
  var ANSWERS = ${jsonForScript(data)};
  function setOpen(open) {
    dock.classList.toggle('open', open);
    trig.setAttribute('aria-expanded', open ? 'true' : 'false');
    trig.setAttribute('aria-label', open ? '가게 안내 닫기' : '가게 안내 열기');
    onScroll();
  }
  function onScroll() { dock.classList.toggle('shown', (window.pageYOffset || document.documentElement.scrollTop || 0) > 90 || dock.classList.contains('open')); }
  trig.addEventListener('click', function () { setOpen(!dock.classList.contains('open')); });
  closeBtn.addEventListener('click', function () { setOpen(false); trig.focus(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && dock.classList.contains('open')) { setOpen(false); trig.focus(); } });
  document.addEventListener('click', function (e) { if (dock.classList.contains('open') && !dock.contains(e.target)) setOpen(false); });
  [].forEach.call(panel.querySelectorAll('.dock-q[data-key]'), function (btn) {
    btn.addEventListener('click', function () {
      [].forEach.call(panel.querySelectorAll('.dock-q[data-key]'), function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
      ans.innerHTML = ANSWERS[btn.getAttribute('data-key')] || '';
      bubble.hidden = false;
    });
  });
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();
</script>`;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 01 · 한식·국밥 — 한지·먹빛·인주 낙관, 장부형 메뉴판
 * ──────────────────────────────────────────────────────────────────────────── */

function renderSoup(b: RenderBits): string {
  const text = b.text;
  const design: SalesDesign = 'soup';
  const head = pageHead({
    design,
    title: b.title,
    desc: b.desc,
    ogImage: null,
    jsonLd: b.jsonLd,
    noPhoto: b.noPhoto,
  });
  const h1Cls = b.heroH1.length > 16 ? ' class="long"' : '';
  const promise = b.heroPromise ? `      <p class="hero-promise">${esc(b.heroPromise)}</p>\n` : '';
  return `${head}<body class="notranslate">
<a class="skip" href="#menu">${esc(text.menuTitle)}로 건너뛰기</a>
<div class="wrap" data-design="${design}" data-tone="${b.tone}"${b.subtype ? ` data-subtype="${b.subtype}"` : ''}>

  <header class="hero" id="top">
    <div class="hero-top">
      <div class="brand">${esc(b.name)}<small>${esc(b.kind)}</small></div>
${b.address ? `      <div class="loc">${esc(b.address)}</div>\n` : ''}    </div>
${photoFigureOf(b)}${bgWordOf(b)}    <div class="hero-mid">
${statusOf(b)}      <h1${h1Cls}>${esc(b.heroH1)}</h1>
${promise}${heroCtaOf(b, text)}    </div>
${heroFootOf(b)}  </header>

  <!-- ② 브랜드 스토리 & 세 가지 약속 -->
  <section class="sec" id="story" aria-labelledby="story-h">
    <div class="sec-head reveal">
      <h2 id="story-h">${esc(text.storyTitle)}</h2>
    </div>
    <blockquote class="pull reveal" style="--d:.06s">
      <p>“${esc(b.quote)}”</p>
      <cite>${esc(b.name)}</cite>
    </blockquote>
    <p class="story-body reveal" style="--d:.1s">${esc(b.story)}</p>
${promisesOf(b, design)}
  </section>

  <!-- ③ 대표 메뉴 -->
  <section class="sec" id="menu" aria-labelledby="menu-h">
    <div class="sec-head reveal">
      <h2 id="menu-h">${esc(text.menuTitle)}</h2>
${b.skipMenu ? '' : `      <p class="sec-sub">${esc(text.menuSub)}</p>\n`}    </div>
${boardOfSoup(b)}
${b.skipMenu ? '' : `    <p class="menu-note reveal">${esc(text.menuNote)}</p>\n`}  </section>

${b.faq.length > 0 ? `  <!-- ④ 자주 묻는 질문 -->
  <section class="sec" id="faq" aria-labelledby="faq-h">
    <div class="sec-head reveal">
      <h2 id="faq-h">자주 묻는 질문</h2>
    </div>
    <div class="faq-list reveal" style="--d:.06s">
${faqListOf(b, design)}
    </div>
  </section>
` : ''}
  <!-- ⑤ 오시는 길 · 마감 CTA -->
  <section class="sec" id="visit" aria-labelledby="visit-h">
    <div class="sec-head reveal">
      <h2 id="visit-h">${esc(text.visitTitle)}</h2>
    </div>
${factsOf(b)}${chipsOf(b)}${mapRowOf(b.address)}${inviteCardOf(b)}  </section>

${footerOf(b)}
</div>
${barOf(b)}${miniDirectorOf(b)}
${pageScriptOf(b)}
</body></html>`;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 02 · 베이커리·카페 — 버터 크림·에스프레소, 유럽 소형 베이커리 매거진
 * ──────────────────────────────────────────────────────────────────────────── */

function renderBakery(b: RenderBits): string {
  const text = b.text;
  const design: SalesDesign = 'bakery';
  const head = pageHead({
    design,
    title: b.title,
    desc: b.desc,
    ogImage: null,
    jsonLd: b.jsonLd,
    noPhoto: b.noPhoto,
  });
  const h1Cls = b.heroH1.length > 16 ? ' class="long"' : '';
  const promise = b.heroPromise ? `      <p class="hero-promise">${esc(b.heroPromise)}</p>\n` : '';
  return `${head}<body class="notranslate">
<a class="skip" href="#menu">${esc(text.menuTitle)}로 건너뛰기</a>
<div class="wrap" data-design="${design}" data-tone="${b.tone}"${b.subtype ? ` data-subtype="${b.subtype}"` : ''}>

  <header class="hero" id="top">
    <div class="mast">
      <div class="mast-top"><span>${esc(b.kind)}</span><span>${esc(b.address || text.defaultKind)}</span></div>
      <div class="mast-en">${esc(b.name)}</div>
      <div class="mast-ko">${esc(text.defaultKind)}</div>
      <div class="mast-rule" aria-hidden="true"></div>
    </div>
${photoFigureOf(b)}    <div class="hero-body">
${statusOf(b)}      <h1${h1Cls}>${esc(b.heroH1)}</h1>
${promise}${heroCtaOf(b, text)}    </div>

${heroFootOf(b).replace('class="hero-foot"', 'class="hero-band"')}  </header>

  <!-- ② 브랜드 스토리 & 세 가지 약속 -->
  <section class="sec" id="story" aria-labelledby="story-h">
    <div class="sec-head reveal">
      <h2 id="story-h">${esc(text.storyTitle)}</h2>
      <div class="orn"><i aria-hidden="true"></i><span>About</span></div>
    </div>
    <div class="story-sheet reveal" style="--d:.06s">
      <blockquote class="pull">“${esc(b.quote)}”<cite class="pull-cite">${esc(b.name)}</cite></blockquote>
    </div>
    <p class="story-body reveal" style="--d:.1s">${esc(b.story)}</p>
${promisesOf(b, design)}
  </section>

  <!-- ③ 메뉴 · 가격 -->
  <section class="sec" id="menu" aria-labelledby="menu-h">
    <div class="sec-head reveal">
      <h2 id="menu-h">${esc(text.menuTitle)}</h2>
      <div class="orn"><i aria-hidden="true"></i><span>Menu</span></div>
${b.skipMenu ? '' : `      <p class="sec-sub">${esc(text.menuSub)}</p>\n`}    </div>
${timetableOf(b)}${cardsOfBakery(b)}
${b.skipMenu ? '' : `    <p class="menu-note reveal">${esc(text.menuNote)}</p>\n`}  </section>

${b.faq.length > 0 ? `  <!-- ④ 자주 묻는 질문 -->
  <section class="sec" id="faq" aria-labelledby="faq-h">
    <div class="sec-head reveal">
      <h2 id="faq-h">자주 묻는 질문</h2>
      <div class="orn"><i aria-hidden="true"></i><span>FAQ</span></div>
    </div>
    <div class="faq-list reveal" style="--d:.06s">
${faqListOf(b, design)}
    </div>
  </section>
` : ''}
  <!-- ⑤ 오시는 길 · 마감 CTA -->
  <section class="sec" id="visit" aria-labelledby="visit-h">
    <div class="sec-head reveal">
      <h2 id="visit-h">${esc(text.visitTitle)}</h2>
      <div class="orn"><i aria-hidden="true"></i><span>Visit</span></div>
    </div>
${factsOf(b)}${chipsOf(b)}${mapRowOf(b.address)}${inviteCardOf(b)}  </section>

${footerOf(b)}
</div>
${barOf(b)}${miniDirectorOf(b)}
${pageScriptOf(b)}
</body></html>`;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 03 · 뷰티·살롱 — 화이트·딥 세이지, 1px 헤어라인 럭셔리 룩북
 * ──────────────────────────────────────────────────────────────────────────── */

function renderBeauty(b: RenderBits): string {
  const text = b.text;
  const design: SalesDesign = 'beauty';
  const head = pageHead({
    design,
    title: b.title,
    desc: b.desc,
    ogImage: null,
    jsonLd: b.jsonLd,
    noPhoto: b.noPhoto,
  });
  const h1Cls = b.heroH1.length > 18 ? ' class="long"' : '';
  const promise = b.heroPromise ? `      <p class="hero-promise">${esc(b.heroPromise)}</p>\n` : '';
  const wmCls = b.name.length > 6 ? ' long' : '';
  return `${head}<body class="notranslate">
<a class="skip" href="#menu">${esc(text.menuTitle)}로 건너뛰기</a>
<div class="wrap" data-design="${design}" data-tone="${b.tone}"${b.subtype ? ` data-subtype="${b.subtype}"` : ''}>

  <header class="hero" id="top">
    <div class="hero-top">
      <span>${esc(b.kind)}</span>
      <span>${esc(b.address || text.defaultKind)}</span>
    </div>
${photoFigureOf(b)}    <div class="hero-body">
      <div class="wordmark">
        <span class="wm-ko${wmCls}">${esc(b.name)}</span>
        <span class="wm-en">${esc(text.defaultKind)}</span>
      </div>
      <div class="wordmark-rule" aria-hidden="true"></div>
${statusOf(b)}      <h1${h1Cls}>${esc(b.heroH1)}</h1>
${promise}${heroCtaOf(b, text)}    </div>

${heroFootOf(b)}  </header>

  <!-- ② 브랜드 스토리 & 세 가지 약속 -->
  <section class="sec" id="story" aria-labelledby="story-h">
    <div class="sec-head reveal">
      <h2 id="story-h">${esc(text.storyTitle)}</h2>
      <span class="sec-en">About</span>
    </div>
    <blockquote class="pull reveal" style="--d:.06s">
      <p>“${esc(b.quote)}”</p>
      <cite>${esc(b.name)}</cite>
    </blockquote>
    <p class="story-body reveal" style="--d:.1s">${esc(b.story)}</p>
${promisesOf(b, design)}
  </section>

  <!-- ③ 시술 가격표 -->
  <section class="sec" id="menu" aria-labelledby="menu-h">
    <div class="sec-head reveal">
      <h2 id="menu-h">${esc(text.menuTitle)}</h2>
      <span class="sec-en">Menu</span>
${b.skipMenu ? '' : `      <p class="sec-sub">${esc(text.menuSub)}</p>\n`}    </div>
${priceListOfBeauty(b)}
${b.skipMenu ? '' : `    <p class="menu-note reveal">${esc(text.menuNote)}</p>\n`}  </section>

${b.faq.length > 0 ? `  <!-- ④ 자주 묻는 질문 -->
  <section class="sec" id="faq" aria-labelledby="faq-h">
    <div class="sec-head reveal">
      <h2 id="faq-h">자주 묻는 질문</h2>
      <span class="sec-en">FAQ</span>
    </div>
    <div class="faq-list reveal" style="--d:.06s">
${faqListOf(b, design)}
    </div>
  </section>
` : ''}
  <!-- ⑤ 오시는 길 · 마감 CTA -->
  <section class="sec" id="visit" aria-labelledby="visit-h">
    <div class="sec-head reveal">
      <h2 id="visit-h">${esc(text.visitTitle)}</h2>
      <span class="sec-en">Visit</span>
    </div>
${factsOf(b)}${chipsOf(b)}${mapRowOf(b.address)}${inviteCardOf(b)}  </section>

${footerOf(b)}
</div>
${barOf(b)}${miniDirectorOf(b)}
${pageScriptOf(b)}
</body></html>`;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 04 · 로컬 서비스 — 클린 오프화이트·딥 슬레이트, 신뢰형 출장 서비스
 * ──────────────────────────────────────────────────────────────────────────── */

function renderService(b: RenderBits): string {
  const text = b.text;
  const design: SalesDesign = 'service';
  const head = pageHead({
    design,
    title: b.title,
    desc: b.desc,
    ogImage: null,
    jsonLd: b.jsonLd,
    noPhoto: b.noPhoto,
  });
  const h1Cls = b.heroH1.length > 18 ? ' class="long"' : '';
  const promise = b.heroPromise ? `      <p class="hero-promise">${esc(b.heroPromise)}</p>\n` : '';
  return `${head}<body class="notranslate">
<a class="skip" href="#menu">${esc(text.menuTitle)}로 건너뛰기</a>
<div class="wrap" data-design="${design}" data-tone="${b.tone}"${b.subtype ? ` data-subtype="${b.subtype}"` : ''}>

  <header class="hero" id="top">
    <div class="hero-top">
      <div class="brand">
        <span class="brand-mark" aria-hidden="true">${esc(b.initial)}</span>
        <span class="brand-name">${esc(b.name)}</span>
      </div>
${b.address ? `      <span class="loc">${esc(b.address)}</span>\n` : ''}    </div>
${photoFigureOf(b)}    <div class="hero-body">
${statusOf(b)}      <h1${h1Cls}>${esc(b.heroH1)}</h1>
${promise}${heroCtaOf(b, text)}    </div>

${heroBandOf(b)}  </header>

  <!-- ② 브랜드 스토리 & 세 가지 약속 -->
  <section class="sec" id="story" aria-labelledby="story-h">
    <div class="sec-head reveal">
      <h2 id="story-h">${esc(text.storyTitle)}</h2>
      <span class="sec-idx">About</span>
    </div>
    <div class="pull reveal" style="--d:.06s">
      <p>“${esc(b.quote)}”</p>
    </div>
    <p class="story-body reveal" style="--d:.1s">${esc(b.story)}</p>
${promisesOf(b, design)}
  </section>

  <!-- ③ 서비스 가격표 · 진행 순서 -->
  <section class="sec" id="menu" aria-labelledby="menu-h">
    <div class="sec-head reveal">
      <h2 id="menu-h">${esc(text.menuTitle)}</h2>
      <span class="sec-idx">Services</span>
${b.skipMenu ? '' : `      <p class="sec-sub">${esc(text.menuSub)}</p>\n`}    </div>
${serviceTableOf(b)}
${b.skipMenu ? '' : `    <p class="menu-note reveal">${esc(text.menuNote)}</p>\n`}

    <div class="subhead reveal"><h3>진행 순서</h3><span>3 STEPS</span></div>
    <ol class="steps reveal">
      <li><span class="s-n">STEP 1</span><span class="s-t">전화</span></li>
      <li><span class="s-n">STEP 2</span><span class="s-t">방문 점검</span></li>
      <li><span class="s-n">STEP 3</span><span class="s-t">완료 확인</span></li>
    </ol>
  </section>

${b.faq.length > 0 ? `  <!-- ④ 자주 묻는 질문 -->
  <section class="sec" id="faq" aria-labelledby="faq-h">
    <div class="sec-head reveal">
      <h2 id="faq-h">자주 묻는 질문</h2>
      <span class="sec-idx">FAQ</span>
    </div>
    <div class="faq-list reveal" style="--d:.06s">
${faqListOf(b, design)}
    </div>
  </section>
` : ''}
  <!-- ⑤ 오시는 길 · 마감 CTA -->
  <section class="sec" id="visit" aria-labelledby="visit-h">
    <div class="sec-head reveal">
      <h2 id="visit-h">${esc(text.visitTitle)}</h2>
      <span class="sec-idx">Contact</span>
    </div>
${factsOf(b)}${chipsOf(b)}${mapRowOf(b.address)}${inviteCardOf(b)}  </section>

${footerOf(b)}
</div>
${barOf(b)}${miniDirectorOf(b)}
${pageScriptOf(b)}
</body></html>`;
}

const RENDERERS: Record<SalesDesign, (b: RenderBits) => string> = {
  soup: renderSoup,
  bakery: renderBakery,
  beauty: renderBeauty,
  service: renderService,
};

/**
 * 한 장짜리 손님용 가게 광고페이지 HTML (v7.0 — 업종별 디자인 4종).
 *
 * @param input 사장님이 적은 가게 정보 (photoMode: 'none' 글자형 · 'upload' 사장님 사진)
 * @param copy  사장님 말 또는 AI가 다듬은 문구
 * @param photo 사장님이 올린 대표 사진(data URL) — 'upload' 이고 읽을 수 있을 때만 히어로에 들어간다
 */
export function renderSalesSite(
  input: SalesSiteInput,
  copy: SalesCopy,
  photo?: string | null
): string {
  const tone: SalesTone = input.tone in TONE_TEXT ? input.tone : 'store';
  const subtype = tone === 'store' ? storeSubtypeOf(input) : null;
  const resolved = resolveSalesPhoto(
    { tone, photoMode: input.photoMode, storeSubtype: subtype },
    photo ?? null
  );
  const bits = bitsOf({ ...input, tone }, copy, resolved, subtype);
  return RENDERERS[bits.design](bits);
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
