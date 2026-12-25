/**
 * 1페이지 매장 광고페이지 렌더러 (v5.9.8 · Editorial Studio Edition).
 *
 * Pure module: no AI, no store, no React — it takes the owner's answers plus the
 * copy and returns one standalone HTML document that a customer can open on a
 * phone, print, or receive as a file. Keeping it pure lets the offline test
 * suite render and inspect the page without a device.
 *
 * v5.9.8 — "AI가 만든 느낌"을 걷어내고, 업종마다 다른 디자이너가 만든 것처럼
 * 네 가지 에디토리얼 톤을 완전히 갈라 놓았다. 모두 1px 헤어라인·황금 여백·
 * 번호 인덱스(01/02/03)·절제된 한두 가지 포인트 색만 쓴다(둥근 카드 나열,
 * 그라디언트, 이모지, 별점 배지 없음).
 *
 *   cream  (store   · 매장·음식점 / 베이커리·카페)
 *          웜 크림 #F5EBDC + 에스프레소 #6D3F27 · Gowun Batang / Noto Serif KR + Cormorant Garamond
 *   rose   (pro     · 전문직·서비스 / 뷰티·살롱)
 *          로즈 베이지 #F3E6E2 + 더스티 로즈 #7B5459 · Hahmlet / Noto Serif KR + Playfair Display
 *   ivory  (teacher · 강사·클래스 / 공방·부티크·라이프)
 *          웜 아이보리 #F6F3EC + 포레스트 #2E4235 · Pretendard / Noto Sans KR + Montserrat
 *   black  (b2b     · 영업·B2B / 시공·자동차·프리미엄)
 *          딥 블랙 #111111 페이지 + 샴페인 골드 #C9A96B · Pretendard / Noto Sans KR 900 + Cinzel
 *
 * 구글 폰트가 막혀도 모양이 무너지지 않도록 모든 스택에 시스템 명조/고딕
 * fallback을 함께 둔다. 사진이 없으면 업종별 타이포 카드가 포스터처럼 서고,
 * 사진을 올리면 풀블리드 사진 히어로가 된다. 하단에는 하단 고정 CTA 바와
 * 절제된 `Powered by A·BI` 푸터 링크(https://ajak-75.github.io/)가 붙는다.
 */

import type { SalesTone } from '../store/types';
import { esc } from './templates';

/** 사업자에게 공개하는 링크 — 푸터 `Powered by A·BI`의 목적지. */
export const ABI_CREDIT_URL = 'https://ajak-75.github.io/';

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
  /** v6.0 — 대표 메뉴(예: 소금빵 3,500원). 있으면 연락처에 한 줄로 보여 준다. */
  menu?: string;
  /** KakaoTalk id or open-chat link. */
  kakao: string;
  /** Naver place/blog link, or a search keyword. */
  naver: string;
  /** Booking page link (네이버 예약, 캘린더, 폼 …). */
  booking: string;
  tone: SalesTone;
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

interface HeroStyle {
  /** 사진이 없을 때의 히어로 카드 바탕 — 매트한 업종별 색. */
  bg: string;
  ink: string;
  muted: string;
  /** 안쪽 프레임·구분선 — 0.5~1px, 낮은 대비의 헤어라인. */
  line: string;
  /** 버튼 바탕과 글자색. */
  buttonBg: string;
  buttonInk: string;
  /** 테두리·고스트 버튼 선. */
  lineStrong: string;
  /** 첫 글자 워터마크 색. */
  wm: string;
  /** 2px = 단정한 직각, 999px = 둥근 필 (미용·뷰티). */
  radius: string;
  /** 전문직·뷰티는 히어로만 가운데 정렬. */
  center: boolean;
}

interface ToneStyle {
  /** 샴페인·브론즈 계열의 포인트 색 — 장식이 아니라 한 줄과 숫자에만. */
  accent: string;
  /** 포인트 색 위에 얹는 에스프레소 잉크. */
  accentInk: string;
  /** Small line above the headline — the industry, not a claim. */
  kicker: string;
  /** Heading of the strengths block. */
  strengthsLabel: string;
  /** Default main-button label. */
  cta: string;
  /** 사진 없이 만든 기본 히어로의 업종별 팔레트. */
  hero: HeroStyle;
  /** 업종마다 다른 글씨체 — 색감과 같은 결의 서체를 쓴다. */
  type: {
    family: string;
    weight: number;
    spacing: string;
  };
  /** 영문·숫자 전용 서체 (Cormorant · Playfair · Montserrat · Cinzel). */
  display: string;
  /** 페이지 바탕·본문 색 — 업종마다 종이의 결이 다르다. */
  paper: string;
  ink: string;
  muted: string;
  faint: string;
  line: string;
  /** 섹션 라벨·번호·화살표에 쓰는 포인트 색. */
  mark: string;
  labelInk: string;
  /** 푸터 `Powered by A·BI` 색. */
  powered: string;
  poweredMark: string;
  /** 하단 고정 바. */
  barBg: string;
  barCtaBg: string;
  barCtaInk: string;
  /** 섹션 영문 캡션. */
  captions: { about: string; strengths: string; contact: string };
  /** 섹션 구분선·강조 테두리. */
  lineStrong: string;
  /* 타이포 세부 — 업종마다 자간·크기·행간이 다르다. */
  kickerWeight: number;
  kickerTracking: string;
  labelTracking: string;
  titleSize: string;
  titleLeading: string;
}

const TONES: Record<SalesTone, ToneStyle> = {
  store: {
    accent: '#B08D57',
    accentInk: '#4A3826',
    kicker: '매장 · 음식점',
    strengthsLabel: '이 가게를 고르는 이유',
    cta: '전화 주문 · 문의',
    // 베이커리·카페·식당 — 웜 크림 + 에스프레소 브라운, 따뜻한 명조(Gowun Batang).
    type: { family: "'Gowun Batang', 'Noto Serif KR', 'Apple SD Gothic Neo', serif", weight: 700, spacing: '-0.02em' },
    display: "'Cormorant Garamond', 'Gowun Batang', serif",
    paper: '#FAF6EE',
    ink: '#211812',
    muted: '#5E5045',
    faint: '#8A7A68',
    line: '#E5DACA',
    mark: '#B08D57',
    labelInk: '#4A3826',
    powered: '#7C6046',
    poweredMark: '#6D3F27',
    barBg: 'rgba(250, 246, 238, 0.94)',
    barCtaBg: '#6D3F27',
    barCtaInk: '#FFF8F0',
    captions: { about: 'ABOUT', strengths: 'SIGNATURE', contact: 'CONTACT' },
    lineStrong: '#D3C3AC',
    kickerWeight: 600,
    kickerTracking: '0.24em',
    labelTracking: '0.2em',
    titleSize: 'clamp(40px, 11.6vw, 64px)',
    titleLeading: '1.12',
    hero: {
      bg: '#F5EBDC',
      ink: '#2A1D14',
      muted: '#6B5546',
      line: 'rgba(109, 63, 39, 0.24)',
      lineStrong: 'rgba(109, 63, 39, 0.5)',
      buttonBg: '#6D3F27',
      buttonInk: '#FFF8F0',
      wm: '#6D3F27',
      radius: '2px',
      center: false,
    },
  },
  teacher: {
    accent: '#9C8F63',
    accentInk: '#413A24',
    kicker: '강사 · 클래스',
    strengthsLabel: '수업에서 얻어 가는 것',
    cta: '수업 문의하기',
    // 공방·부티크·라이프 — 웜 아이보리 + 딥 포레스트, 정제된 미니멀 고딕(Pretendard).
    type: { family: "'Pretendard Variable', Pretendard, 'Noto Sans KR', 'Apple SD Gothic Neo', sans-serif", weight: 400, spacing: '-0.02em' },
    display: "'Montserrat', 'Pretendard Variable', sans-serif",
    paper: '#F8F6F0',
    ink: '#1F2B24',
    muted: '#55615A',
    faint: '#85908A',
    line: '#E3DFD3',
    mark: '#9C8F63',
    labelInk: '#2E4235',
    powered: '#55615A',
    poweredMark: '#2E4235',
    barBg: 'rgba(248, 246, 240, 0.94)',
    barCtaBg: '#2E4235',
    barCtaInk: '#F7F5EF',
    captions: { about: 'ABOUT', strengths: 'PROGRAM', contact: 'CONTACT' },
    lineStrong: '#CFCBBD',
    kickerWeight: 500,
    kickerTracking: '0.3em',
    labelTracking: '0.26em',
    titleSize: 'clamp(34px, 9.6vw, 52px)',
    titleLeading: '1.24',
    hero: {
      bg: '#F6F3EC',
      ink: '#24312A',
      muted: '#59655B',
      line: 'rgba(46, 66, 53, 0.22)',
      lineStrong: 'rgba(46, 66, 53, 0.44)',
      buttonBg: '#2E4235',
      buttonInk: '#F7F5EF',
      wm: '#2E4235',
      radius: '2px',
      center: false,
    },
  },
  b2b: {
    accent: '#8C7B5B',
    accentInk: '#3B3223',
    kicker: '영업 · B2B',
    strengthsLabel: '우리가 하는 일',
    cta: '상담 · 제안 요청',
    // 시공·자동차·프리미엄 B2B — 딥 블랙 페이지 + 샴페인 골드, 묵직한 볼드 고딕 + Cinzel.
    type: { family: "'Pretendard Variable', Pretendard, 'Noto Sans KR', 'Apple SD Gothic Neo', sans-serif", weight: 900, spacing: '-0.05em' },
    display: "'Cinzel', 'Montserrat', serif",
    paper: '#0F0F10',
    ink: '#F4F0E7',
    muted: '#A8A399',
    faint: '#7D786F',
    line: 'rgba(255, 255, 255, 0.14)',
    mark: '#C9A96B',
    labelInk: '#C9A96B',
    powered: '#9A9388',
    poweredMark: '#D2B577',
    barBg: 'rgba(15, 15, 16, 0.94)',
    barCtaBg: '#FFFFFF',
    barCtaInk: '#111111',
    captions: { about: 'ABOUT', strengths: 'WHAT WE DO', contact: 'CONTACT' },
    lineStrong: 'rgba(255, 255, 255, 0.34)',
    kickerWeight: 500,
    kickerTracking: '0.3em',
    labelTracking: '0.28em',
    titleSize: 'clamp(34px, 9.2vw, 54px)',
    titleLeading: '1.16',
    hero: {
      bg: '#111111',
      ink: '#FFFFFF',
      muted: '#BEB8AE',
      line: 'rgba(255, 255, 255, 0.22)',
      lineStrong: 'rgba(255, 255, 255, 0.55)',
      buttonBg: '#FFFFFF',
      buttonInk: '#111111',
      wm: '#FFFFFF',
      radius: '0px',
      center: false,
    },
  },
  pro: {
    accent: '#A07E4E',
    accentInk: '#3F3020',
    kicker: '전문직 · 서비스',
    strengthsLabel: '업무 분야',
    cta: '상담 예약하기',
    // 뷰티·살롱·네일·클리닉 — 로즈 베이지 + 더스티 로즈, 우아한 세리프(Hahmlet) + Playfair.
    type: { family: "'Hahmlet', 'Noto Serif KR', 'Apple SD Gothic Neo', serif", weight: 500, spacing: '-0.01em' },
    display: "'Playfair Display', 'Cormorant Garamond', serif",
    paper: '#FBF5F3',
    ink: '#2E2224',
    muted: '#6E5A5E',
    faint: '#9A8589',
    line: '#EDDCD9',
    mark: '#A07E4E',
    labelInk: '#7B5459',
    powered: '#7C5C60',
    poweredMark: '#7B5459',
    barBg: 'rgba(251, 245, 243, 0.94)',
    barCtaBg: '#7B5459',
    barCtaInk: '#FFFFFF',
    captions: { about: 'ABOUT', strengths: 'SERVICES', contact: 'CONTACT' },
    lineStrong: '#DCC3BF',
    kickerWeight: 500,
    kickerTracking: '0.26em',
    labelTracking: '0.24em',
    titleSize: 'clamp(36px, 10vw, 56px)',
    titleLeading: '1.24',
    hero: {
      bg: '#F3E6E2',
      ink: '#3A2A2C',
      muted: '#71555A',
      line: 'rgba(123, 84, 89, 0.26)',
      lineStrong: 'rgba(123, 84, 89, 0.52)',
      buttonBg: '#7B5459',
      buttonInk: '#FFFFFF',
      wm: '#7B5459',
      radius: '999px',
      center: true,
    },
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
  store: '메뉴·서비스 중심',
  teacher: '수업·프로그램 중심',
  b2b: '일과 실적 중심',
  pro: '분야·상담 중심',
};

/** 화면·카드가 같은 색과 업종 문구를 쓰도록 한 곳에서 내보낸다. */
export function salesToneStyle(tone: SalesTone): { accent: string; accentInk: string; kicker: string } {
  const style = TONES[tone] ?? TONES.store;
  return { accent: style.accent, accentInk: style.accentInk, kicker: style.kicker };
}

/**
 * 홍보 카드·카톡 미리보기 그림이 광고페이지 히어로와 같은 색을 쓰도록 내보낸다.
 * (v5.9.5 — 카톡 1.91:1 카드가 광고페이지와 같은 크림·로즈·아이보리·블랙)
 */
export function salesHeroPalette(tone: SalesTone): {
  bg: string;
  ink: string;
  muted: string;
  line: string;
} {
  const style = TONES[tone] ?? TONES.store;
  return { bg: style.hero.bg, ink: style.hero.ink, muted: style.hero.muted, line: style.hero.line };
}

/** 업종별 카드 서체 — 광고페이지 히어로와 같은 결. */
export function salesToneFont(tone: SalesTone): { family: string; weight: number } {
  const style = TONES[tone] ?? TONES.store;
  return { family: style.type.family, weight: style.type.weight };
}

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

interface HeroButton {
  href: string;
  label: string;
  ghost: boolean;
}

/**
 * 히어로 버튼 두 개 — 예약이 있으면 [예약하기][전화하기], 없으면
 * [전화 주문·문의][카카오톡] 처럼 연락처에 맞춰 나란히 놓는다.
 */
function heroActions(input: SalesSiteInput): HeroButton[] {
  const tone = TONES[input.tone] ?? TONES.store;
  const booking = normalizeLink(input.booking);
  const tel = telHref(input.phone);
  const kakao = normalizeLink(input.kakao);
  const naver = input.naver.trim() ? naverHref(input.businessName, input.naver) : null;

  const buttons: HeroButton[] = [];
  if (booking) buttons.push({ href: booking, label: '예약하기', ghost: false });
  if (tel) buttons.push({ href: tel, label: booking ? '전화하기' : tone.cta, ghost: Boolean(booking) });
  if (buttons.length === 0) {
    if (kakao) buttons.push({ href: kakao, label: '카카오톡 상담', ghost: false });
    else if (naver) buttons.push({ href: naver, label: '네이버에서 보기', ghost: false });
  } else if (kakao) {
    buttons.push({ href: kakao, label: '카카오톡', ghost: true });
  } else if (naver) {
    buttons.push({ href: naver, label: '네이버', ghost: true });
  }
  return buttons.slice(0, 2);
}

function actionHtml(button: HeroButton): string {
  return `<a class="btn${button.ghost ? ' ghost' : ''}" href="${esc(button.href)}"${
    button.href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''
  }>${esc(button.label)}</a>`;
}

interface ContactRow {
  key: string;
  label: string;
  /** What the page prints — a link is shortened to its host when it is long. */
  value: string;
  /** What the owner typed — used in the plain-text version. */
  raw: string;
  href: string | null;
  /** KakaoTalk id that is not a link can still be copied. */
  copy?: string;
}

/** "https://booking.naver.com/booking/13/bizes/123456" → "booking.naver.com". */
function prettyLink(raw: string, link: string): string {
  const stripped = link.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  const typed = raw.trim();
  if (!/^https?:\/\//i.test(typed) && stripped.length <= 34) return stripped;
  return stripped.length > 34 ? stripped.split('/')[0] : stripped;
}

function contactRows(input: SalesSiteInput): ContactRow[] {
  const rows: ContactRow[] = [];
  if (input.phone.trim()) {
    rows.push({
      key: '전화',
      label: '전화',
      value: input.phone.trim(),
      raw: input.phone.trim(),
      href: telHref(input.phone),
    });
  }
  if (input.hours && input.hours.trim()) {
    rows.push({
      key: '영업시간',
      label: '영업시간',
      value: input.hours.trim(),
      raw: input.hours.trim(),
      href: null,
    });
  }
  if (input.menu && input.menu.trim()) {
    rows.push({
      key: '대표 메뉴',
      label: '대표 메뉴',
      value: input.menu.trim(),
      raw: input.menu.trim(),
      href: null,
    });
  }
  if (input.address && input.address.trim()) {
    rows.push({
      key: '주소',
      label: '주소',
      value: input.address.trim(),
      raw: input.address.trim(),
      href: null,
    });
  }
  if (input.kakao.trim()) {
    const link = normalizeLink(input.kakao);
    rows.push({
      key: '카카오톡',
      label: '카카오톡',
      value: link ? prettyLink(input.kakao, link) : input.kakao.trim(),
      raw: input.kakao.trim(),
      href: link,
      copy: link ? undefined : input.kakao.trim(),
    });
  }
  if (input.naver.trim()) {
    const link = naverHref(input.businessName, input.naver);
    rows.push({
      key: '네이버',
      label: '네이버',
      value: link ? prettyLink(input.naver, link) : input.naver.trim(),
      raw: input.naver.trim(),
      href: link,
    });
  }
  if (input.booking.trim()) {
    const link = normalizeLink(input.booking);
    rows.push({
      key: '예약',
      label: '예약',
      value: link ? prettyLink(input.booking, link) : input.booking.trim(),
      raw: input.booking.trim(),
      href: link,
    });
  }
  return rows;
}

function itemHtml(strength: SalesStrength, index: number): string {
  return `<li class="item">
        <span class="n" aria-hidden="true">0${index + 1}</span>
        <div class="item-body">
          <h3>${esc(strength.title)}</h3>
          ${strength.body && strength.body.trim() ? `<p>${esc(strength.body.trim())}</p>` : ''}
        </div>
      </li>`;
}

function contactHtml(row: ContactRow): string {
  const valueClass = row.value.length > 22 ? 'v long' : 'v';
  const inner = `<span class="k">${esc(row.label)}</span><span class="${valueClass}">${esc(row.value)}</span>`;
  if (row.href) {
    return `<a class="crow" href="${esc(row.href)}" target="_blank" rel="noopener">
        ${inner}<span class="arrow" aria-hidden="true">↗</span>
      </a>`;
  }
  if (row.copy) {
    return `<div class="crow">
        ${inner}<button type="button" class="copy" data-copy="${esc(row.copy)}">복사</button>
      </div>`;
  }
  return `<div class="crow">${inner}</div>`;
}

/** 대표 사진은 900KB HTML 한도 안에서만 넣는다 — 넘으면 타이포 히어로로 완성. */
const MAX_INLINE_PHOTO = 620_000;

/** 히어로와 섹션이 함께 쓰는 글꼴 링크 — 업종별 한글 + 영문/숫자 페어링. */
const FONT_LINK =
  'https://fonts.googleapis.com/css2?family=Cinzel:wght@400;500;600;700' +
  '&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500' +
  '&family=Gowun+Batang:wght@400;700' +
  '&family=Hahmlet:wght@300;400;500;600;700' +
  '&family=Montserrat:wght@400;500;600;700' +
  '&family=Noto+Sans+KR:wght@300;400;500;700;900' +
  '&family=Noto+Serif+KR:wght@300;400;500;600;700' +
  '&family=Playfair+Display:ital,wght@0,400;0,500;0,600;1,400;1,500' +
  '&display=swap';
/** Pretendard — 아이보리·블랙 톤의 본문 고딕(없으면 Noto Sans KR로 자동 대체). */
const PRETENDARD_LINK =
  'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css';

/** 업종 하나의 색·글씨 변수만 CSS로 내보낸다 — 다른 업종의 색은 페이지에 남지 않는다. */
function toneCss(tone: SalesTone): string {
  const t = TONES[tone];
  return `.page.${tone} {
    --paper: ${t.paper}; --ink: ${t.ink}; --muted: ${t.muted};
    --faint: ${t.faint}; --line: ${t.line}; --line-strong: ${t.lineStrong};
    --mark: ${t.mark}; --label: ${t.labelInk};
    --powered: ${t.powered}; --powered-mark: ${t.poweredMark};
    --bar-bg: ${t.barBg}; --bar-cta-bg: ${t.barCtaBg}; --bar-cta-ink: ${t.barCtaInk};
    --font-title: ${t.type.family}; --weight-title: ${t.type.weight}; --spacing-title: ${t.type.spacing};
    --font-display: ${t.display};
    --kicker-weight: ${t.kickerWeight}; --kicker-tracking: ${t.kickerTracking}; --label-tracking: ${t.labelTracking};
    --title-size: ${t.titleSize}; --title-leading: ${t.titleLeading};
    --card-radius: ${t.hero.radius};
  }`;
}

/** 사진 없는 히어로 카드의 업종 팔레트 — 고른 업종 것만 내보낸다. */
function heroCardCss(tone: SalesTone): string {
  const h = TONES[tone].hero;
  return `.hero-card.${tone} {
    --card-bg: ${h.bg}; --card-ink: ${h.ink}; --card-muted: ${h.muted};
    --card-line: ${h.line}; --card-line-strong: ${h.lineStrong};
    --card-btn-bg: ${h.buttonBg}; --card-btn-ink: ${h.buttonInk}; --card-radius: ${h.radius};
    --card-wm: ${h.wm};
  }`;
}

export function renderSalesSite(
  input: SalesSiteInput,
  copy: SalesCopy,
  photo?: string | null
): string {
  const tone = TONES[input.tone] ?? TONES.store;
  const hero = tone.hero;
  const name = input.businessName.trim();
  const headline = copy.headline.trim() || name;
  const tagline = copy.tagline.trim();
  const buttons = heroActions(input);
  const primary = buttons[0] ?? null;
  const rows = contactRows(input);
  const strengths = copy.strengths.filter((item) => item.title.trim()).slice(0, 3);
  const photoUrl =
    photo && /^data:image\//.test(photo) && photo.length <= MAX_INLINE_PHOTO ? photo : null;

  const labelHtml = (text: string, caption: string) =>
    `<p class="label"><span class="label-rule" aria-hidden="true"></span><span class="label-txt">${esc(
      text
    )}</span><span class="label-en" aria-hidden="true">${esc(caption)}</span></p>`;

  const introSection = copy.intro.trim()
    ? `<section class="about">
      ${labelHtml('소개', tone.captions.about)}
      <p class="intro">${esc(copy.intro.trim())}</p>
    </section>`
    : '';

  const strengthsSection =
    strengths.length > 0
      ? `<section class="signature">
      ${labelHtml(tone.strengthsLabel, tone.captions.strengths)}
      <ol class="items">${strengths.map(itemHtml).join('')}</ol>
    </section>`
      : '';

  const contactSection =
    rows.length > 0
      ? `<section class="contact">
      ${labelHtml('연락처', tone.captions.contact)}
      <div class="rows">${rows.map(contactHtml).join('')}</div>
    </section>`
      : '';

  const actions =
    buttons.length > 0
      ? `<div class="actions">${buttons.map(actionHtml).join('')}</div>`
      : '';

  const closing = copy.closing.trim()
    ? `<section class="closing-block"><span class="closing-mark" aria-hidden="true"></span><p class="closing">${esc(
        copy.closing.trim()
      )}</p></section>`
    : '';

  const bar = primary
    ? `<div class="bar"><span class="who"><span class="bar-mark" aria-hidden="true">${esc(
        (headline || name).slice(0, 1)
      )}</span><span class="who-name">${esc(name)}</span></span><a class="call" href="${esc(
        primary.href
      )}"${primary.href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${esc(
        primary.href.startsWith('http') ? '예약하기' : '전화하기'
      )}</a></div>`
    : '';

  const heroText = `<div class="hero-inner">
      <p class="kicker"><span class="kicker-rule" aria-hidden="true"></span>${esc(tone.kicker)}</p>
      <h1>${esc(headline)}</h1>
      ${tagline ? `<p class="tagline">${esc(tagline)}</p>` : ''}
      ${actions ? `<div class="hero-rule" aria-hidden="true"></div>${actions}` : ''}
    </div>`;

  const heroBlock = photoUrl
    ? `<div class="hero photo">
    <figure class="hero-photo"><img src="${esc(photoUrl)}" alt="${esc(headline)}" /></figure>
    <div class="hero-body">${heroText}</div>
  </div>`
    : `<div class="hero">
    <div class="hero-card ${input.tone}${hero.center ? ' center' : ''}">
      <span class="hero-frame" aria-hidden="true"></span>
      <span class="wm" aria-hidden="true">${esc((headline || name).slice(0, 1))}</span>
      ${heroText}
    </div>
  </div>`;

  const title = tagline ? `${name} — ${tagline}` : name;
  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="theme-color" content="${tone.paper}" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(tagline || copy.intro.trim() || name)}" />
<title>${esc(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="${PRETENDARD_LINK}" />
<link href="${FONT_LINK}" rel="stylesheet" />
<style>
  * { box-sizing: border-box; -webkit-text-size-adjust: 100%; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: var(--font-ui);
    background: ${EDITORIAL.paper};
    color: ${EDITORIAL.ink};
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
  }
  .page {
    --font-ui: 'Pretendard Variable', Pretendard, 'Noto Sans KR', 'Apple SD Gothic Neo', system-ui, sans-serif;
    max-width: 720px; margin: 0 auto; min-height: 100vh;
  }
  /* ── 이 업종의 종이·글씨·포인트 색 (v5.9.8) ─────────────────── */
  ${toneCss(input.tone)}
  .page { background: var(--paper); color: var(--ink); font-size: 15.5px; line-height: 1.78; font-family: var(--font-ui); }

  /* ── Hero: 사진이 없으면 업종별 타이포 포스터 카드 ─────────────── */
  .hero { padding: 16px 14px 0; }
  .hero.photo { padding: 0; }
  .hero-photo { margin: 0; overflow: hidden; background: var(--line); }
  .hero-photo img { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; }
  .hero-card {
    position: relative; overflow: hidden;
    padding: 58px 26px 30px;
    border-radius: 0;
    border: 1px solid var(--card-line);
    background: var(--card-bg);
    color: var(--card-ink);
    box-shadow: 0 18px 36px -28px rgba(20, 16, 10, 0.35);
  }
  .page.b2b .hero-card { box-shadow: none; border-color: rgba(255, 255, 255, 0.24); }
  .hero-frame {
    position: absolute; inset: 8px; pointer-events: none;
    border: 1px solid var(--card-line); opacity: 0.6;
  }
  .page.b2b .hero-frame { border-color: rgba(201, 169, 107, 0.34); opacity: 1; }
  ${heroCardCss(input.tone)}
  .hero-card.center { text-align: center; }
  .hero-card.center .kicker { justify-content: center; }
  .hero-card.center .kicker-rule { display: none; }
  .hero-card.center .kicker::before,
  .hero-card.center .kicker::after {
    content: ''; display: block; width: 22px; height: 1px;
    background: var(--card-ink); opacity: 0.35;
  }
  .hero-card.center .tagline { margin-left: auto; margin-right: auto; }
  .hero-card.center .actions { justify-content: center; }

  /* 상호 첫 글자 — 실선 대신 얇은 외곽선 워터마크(포스터 마감) */
  .wm {
    position: absolute; top: -34px; right: -12px;
    font-family: var(--font-title);
    font-size: clamp(190px, 54vw, 270px); line-height: 1;
    font-weight: var(--weight-title); color: var(--card-wm); opacity: 0.07;
    pointer-events: none; user-select: none;
  }
  .page.store .wm { opacity: 0.06; }
  .hero-card.center .wm { right: 50%; transform: translateX(50%); top: -30px; }

  .hero-inner { position: relative; }
  .hero-body { padding: 28px 22px 30px; border-bottom: 1px solid var(--line); }
  .hero-body .kicker { color: var(--label); }
  .hero-body .kicker-rule { background: var(--mark); }
  .hero-body h1 { color: var(--ink); font-size: clamp(30px, 8.6vw, 48px); }

  .kicker {
    display: flex; align-items: center; gap: 12px; margin: 0;
    font-family: var(--font-ui); font-size: 10.5px; letter-spacing: var(--kicker-tracking);
    font-weight: var(--kicker-weight); color: var(--card-ink); opacity: 0.72;
    text-transform: none;
  }
  .kicker-rule { width: 28px; height: 1px; background: var(--card-ink); opacity: 0.4; display: block; }

  h1 {
    position: relative;
    font-family: var(--font-title);
    font-size: var(--title-size);
    line-height: var(--title-leading);
    letter-spacing: var(--spacing-title);
    font-weight: var(--weight-title);
    margin: 26px 0 16px; word-break: keep-all; color: var(--card-ink);
  }
  .page.b2b h1 { letter-spacing: -0.05em; }
  .page.teacher h1 { letter-spacing: -0.03em; }
  .page.pro h1 { letter-spacing: -0.01em; }

  .tagline {
    position: relative;
    font-family: var(--font-title);
    font-weight: 400;
    font-size: clamp(15.5px, 3.7vw, 18px); line-height: 1.8;
    color: var(--card-muted); margin: 0; max-width: 25em; word-break: keep-all;
  }
  .page.b2b .tagline { font-family: var(--font-ui); font-weight: 400; letter-spacing: -0.01em; }

  .hero-rule { height: 1px; background: var(--card-line); margin: 30px 0 0; }

  .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 22px; position: relative; }
  .btn {
    display: inline-flex; align-items: center; justify-content: center;
    flex: 1 1 0; min-height: 54px; padding: 0 18px; border-radius: var(--card-radius);
    background: var(--card-btn-bg); color: var(--card-btn-ink);
    border: 1px solid var(--card-btn-bg);
    font-family: var(--font-ui); font-size: 14.5px; font-weight: 600; letter-spacing: 0.01em;
    text-decoration: none; white-space: nowrap;
  }
  .btn.ghost {
    flex: 0 0 auto; min-width: 92px; padding: 0 20px;
    background: transparent; color: var(--card-ink);
    border-color: var(--card-line-strong);
  }
  .page.pro .btn { flex: 0 1 auto; min-width: 132px; padding: 0 26px; }
  .page.pro .btn.ghost { min-width: 112px; }
  .page.b2b .btn { letter-spacing: 0.04em; font-weight: 700; }

  /* ── 섹션: 1px 헤어라인 + 황금 여백 + 영문 캡션 ───────────────── */
  .page section { padding: 46px 26px 50px; border-top: 1px solid var(--line); }
  .page .hero + section,
  .page .hero + .about,
  .page .hero + .signature,
  .page .hero + .contact { border-top: 0; }

  .label {
    display: flex; align-items: center; gap: 12px; margin: 0 0 26px;
    font-family: var(--font-ui); font-size: 10.5px; letter-spacing: var(--label-tracking);
    font-weight: 600; color: var(--label);
  }
  .label-rule { width: 20px; height: 1px; background: var(--mark); display: block; flex: none; }
  .label-txt { flex: none; }
  .label-en {
    margin-left: auto; font-family: var(--font-display); font-size: 9.5px;
    letter-spacing: 0.26em; font-weight: 500; color: var(--faint); opacity: 0.9;
  }
  .page.b2b .label { color: var(--mark); font-weight: 500; }
  .page.b2b .label-en { color: var(--faint); }

  /* 소개 — 리드 문단은 제목 다음으로 큰 에디토리얼 활자 */
  .intro {
    font-family: var(--font-title); font-weight: 400; letter-spacing: -0.005em;
    font-size: clamp(17px, 4.3vw, 20px); line-height: 1.95; color: var(--ink);
    margin: 0; max-width: 30em; word-break: keep-all;
  }
  .page.store .intro { font-weight: 400; color: #2A211A; }
  .page.b2b .intro { font-family: var(--font-ui); font-weight: 400; font-size: 16.5px; line-height: 1.95; color: #E7E2D8; }

  /* 강점 01 / 02 / 03 — 번호 인덱스형 리스트 */
  .items { list-style: none; margin: 0; padding: 0; }
  .item {
    display: grid; grid-template-columns: 54px 1fr; gap: 6px;
    padding: 26px 0; border-top: 1px solid var(--line);
  }
  .item:first-child { border-top: 0; padding-top: 0; }
  .item:last-child { padding-bottom: 0; }
  .item .n {
    font-family: var(--font-display); font-size: 25px; line-height: 1.25;
    letter-spacing: 0.01em; color: var(--mark); padding-top: 1px;
    font-feature-settings: 'lnum' 1;
  }
  .page.b2b .item .n { font-size: 17px; letter-spacing: 0.12em; padding-top: 6px; }
  .page.teacher .item .n {
    font-size: 12px; letter-spacing: 0.16em; font-weight: 500;
    width: 34px; height: 34px; display: grid; place-items: center;
    border: 1px solid var(--line-strong); color: var(--label); margin-top: 2px;
  }
  .page.pro .item .n { font-style: italic; }
  .item-body h3 {
    margin: 0; font-family: var(--font-title);
    font-size: 21px; line-height: 1.5; font-weight: var(--weight-title);
    letter-spacing: var(--spacing-title); word-break: keep-all; color: var(--ink);
  }
  .page.teacher .item-body h3 { font-weight: 500; font-size: 20.5px; letter-spacing: -0.02em; }
  .page.b2b .item-body h3 { font-size: 20px; letter-spacing: -0.04em; }
  .item-body p {
    margin: 9px 0 0; font-family: var(--font-ui); font-size: 14.5px; line-height: 1.85;
    color: var(--muted); word-break: keep-all;
  }

  /* 방문 정보 — 라벨 왼쪽·값 오른쪽의 단정한 리스트 */
  .rows { display: grid; }
  .crow {
    display: flex; align-items: center; gap: 14px; min-height: 62px;
    padding: 15px 0; border-top: 1px solid var(--line);
    text-decoration: none; color: inherit;
  }
  .crow:first-child { border-top: 0; padding-top: 0; }
  .crow:last-child { padding-bottom: 0; }
  .crow .k {
    flex: none; width: 74px; font-family: var(--font-ui); font-size: 11px;
    letter-spacing: 0.16em; color: var(--faint); font-weight: 500;
  }
  .crow .v {
    flex: 1; font-family: var(--font-title); font-size: 17px; font-weight: 500;
    letter-spacing: -0.01em; color: var(--ink); word-break: break-word; overflow-wrap: anywhere;
    font-feature-settings: 'tnum' 1;
  }
  .page.teacher .crow .v { font-weight: 500; }
  .page.b2b .crow .v { font-family: var(--font-ui); font-weight: 600; letter-spacing: -0.01em; }
  .crow .v.long { font-size: 14.5px; letter-spacing: -0.02em; line-height: 1.5; }
  .crow .arrow { flex: none; color: var(--mark); font-size: 13px; }
  .copy {
    flex: none; border: 1px solid var(--line-strong); background: transparent;
    color: var(--ink); font-family: var(--font-ui); font-size: 11.5px; font-weight: 600;
    letter-spacing: 0.1em; padding: 9px 13px; border-radius: 2px; cursor: pointer;
  }
  .copy:active { background: rgba(0, 0, 0, 0.06); }
  .page.b2b .copy:active { background: rgba(255, 255, 255, 0.1); }

  /* 마무리 — 여백 속의 한 문장 */
  .closing-block {
    padding: 54px 26px 62px; border-top: 1px solid var(--line);
    display: flex; flex-direction: column; align-items: flex-start; gap: 22px;
  }
  .closing-mark { width: 1px; height: 34px; background: var(--mark); display: block; opacity: 0.8; }
  .closing {
    margin: 0; font-family: var(--font-title); font-weight: 400; letter-spacing: -0.01em;
    font-size: clamp(19px, 4.8vw, 23px); line-height: 1.72; color: var(--ink);
    word-break: keep-all; max-width: 24em;
  }
  .page.b2b .closing { font-family: var(--font-ui); font-weight: 500; letter-spacing: -0.03em; }

  /* 푸터 — 절제된 Powered by A·BI 링크 */
  .foot { padding: 26px 26px 44px; border-top: 1px solid var(--line); }
  .foot-row {
    display: flex; justify-content: space-between; align-items: baseline; gap: 12px;
    font-family: var(--font-ui); font-size: 11px; letter-spacing: 0.14em; color: var(--faint);
  }
  .foot-name { font-family: var(--font-title); font-weight: 500; letter-spacing: 0.04em; }
  .powered {
    display: block; margin-top: 18px; text-align: center;
    font-family: var(--font-display); font-size: 11.5px; letter-spacing: 0.14em;
    color: var(--powered); text-decoration: none; font-weight: 500;
  }
  .powered .abi { color: var(--powered-mark); font-weight: 600; letter-spacing: 0.1em; }
  .page.b2b .powered { font-family: var(--font-display); }
  .bar { display: none; }

  /* ── 업종별 마감: 크림은 클래식, 아이보리는 정갈한 고딕, 로즈는 우아한 세리프, 블랙은 골드 ── */
  .page.store .wm { font-family: var(--font-title); }
  .page.teacher .kicker-rule { width: 7px; height: 7px; background: var(--mark); opacity: 1; }
  .page.teacher .label-rule { width: 14px; }
  .page.pro .label-rule { width: 14px; background: var(--label); opacity: 0.55; }
  .page.pro .signature .item:first-child { padding-top: 0; }
  .page.b2b .hero-card { border-radius: 0; }

  /* ── 모바일 (390×844 기준) ──────────────────────────────────── */
  @media (max-width: 640px) {
    .hero { padding: 10px 10px 0; }
    .hero.photo { padding: 0; }
    .hero-card { padding: 48px 22px 24px; }
    .hero-frame { inset: 6px; }
    .hero-body { padding: 24px 20px 26px; }
    .page section { padding: 36px 22px 40px; }
    .label { margin-bottom: 22px; }
    .item { grid-template-columns: 46px 1fr; padding: 22px 0; }
    .item .n { font-size: 22px; }
    .item-body h3 { font-size: 19.5px; }
    .closing-block { padding: 44px 22px 50px; }
    .foot { padding: 22px 22px 104px; }
    .actions { flex-direction: row; align-items: stretch; }
    .btn { min-height: 52px; padding: 0 10px; font-size: 14px; }
    .btn.ghost { flex: 0 0 auto; padding: 0 18px; }
    .page.pro .btn { flex: 1 1 0; min-width: 0; padding: 0 10px; }
    .page.pro .btn.ghost { flex: 1 1 0; min-width: 0; }
    .bar {
      display: flex; position: fixed; left: 0; right: 0; bottom: 0; z-index: 20;
      align-items: center; justify-content: space-between; gap: 12px;
      padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
      background: var(--bar-bg); border-top: 1px solid var(--line);
      backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
    }
    .bar .who { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .bar .bar-mark {
      flex: none; width: 30px; height: 30px; display: grid; place-items: center;
      border: 1px solid var(--line-strong); border-radius: var(--card-radius);
      font-family: var(--font-title); font-size: 13.5px; font-weight: var(--weight-title);
      color: var(--ink); letter-spacing: 0;
    }
    .bar .who-name {
      font-family: var(--font-title); font-size: 14.5px; font-weight: 500;
      letter-spacing: -0.01em; color: var(--ink); overflow: hidden;
      text-overflow: ellipsis; white-space: nowrap;
    }
    .bar .call {
      flex: none; display: inline-flex; align-items: center; justify-content: center;
      min-height: 46px; padding: 0 22px; border-radius: var(--card-radius);
      background: var(--bar-cta-bg); color: var(--bar-cta-ink);
      font-family: var(--font-ui); font-size: 14px; font-weight: 600; text-decoration: none;
    }
    .page.b2b .bar .call { letter-spacing: 0.04em; font-weight: 700; }
  }
  @media print {
    body { background: #FFFFFF; }
    .bar { display: none !important; }
    .page { max-width: none; }
    .page section { break-inside: avoid; }
  }
</style></head>
<body><main class="page ${input.tone}">
  ${heroBlock}

  ${introSection}
  ${strengthsSection}
  ${contactSection}
  ${closing}

  <footer class="foot">
    <div class="foot-row"><span class="foot-name">${esc(name)}</span><span class="foot-year">© ${year}</span></div>
    <a class="powered" href="${ABI_CREDIT_URL}" target="_blank" rel="noopener">Powered by <span class="abi">A·BI</span></a>
  </footer>
  ${bar}
</main>
<script>
  (function () {
    function copyText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text);
      }
      return new Promise(function (resolve, reject) {
        try {
          var area = document.createElement('textarea');
          area.value = text;
          area.setAttribute('readonly', 'readonly');
          area.style.position = 'fixed';
          area.style.opacity = '0';
          document.body.appendChild(area);
          area.select();
          var ok = document.execCommand('copy');
          document.body.removeChild(area);
          ok ? resolve() : reject(new Error('copy failed'));
        } catch (error) {
          reject(error);
        }
      });
    }
    document.addEventListener('click', function (event) {
      var button = event.target && event.target.closest ? event.target.closest('.copy') : null;
      if (!button) return;
      var value = button.getAttribute('data-copy') || '';
      copyText(value).then(function () {
        button.textContent = '복사됨';
        setTimeout(function () { button.textContent = '복사'; }, 1500);
      }).catch(function () {
        button.textContent = '길게 눌러 복사';
      });
    });
  })();
</script>
</body></html>`;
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
  const rows = contactRows(input);
  if (rows.length > 0) {
    lines.push('', '■ 연락처');
    rows.forEach((row) => lines.push(`${row.label} ${row.raw}`));
  }
  if (copy.closing.trim()) lines.push('', copy.closing.trim());
  return lines.join('\n');
}
