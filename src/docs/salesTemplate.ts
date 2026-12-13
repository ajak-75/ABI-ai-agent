/**
 * 1페이지 매장 홈페이지 렌더러 (v5.9.2 · Editorial).
 *
 * Pure module: no AI, no store, no React — it takes the owner's answers plus the
 * copy and returns one standalone HTML document that a customer can open on a
 * phone, print, or receive as a file. Keeping it pure lets the offline test
 * suite render and inspect the page without a device.
 *
 * Design: a quiet editorial page — warm ivory paper (#FAF9F6), one deep ink
 * (#141414), warm hairlines, and a champagne/bronze accent. Serif headlines
 * (Noto Serif KR · Cormorant Garamond) with a sans body (Pretendard · Noto Sans
 * KR). No gradients, no neon, no rounded card grid, no badge soup: the photo (or
 * a hairline monogram when there is none) carries the top, and the sections are
 * separated by rules and whitespace like a printed lookbook.
 */

import type { SalesTone } from '../store/types';
import { PAPER_FONT, esc } from './templates';

export interface SalesSiteInput {
  businessName: string;
  tagline: string;
  /** Up to three short strengths; empty strings are dropped. */
  strengths: string[];
  phone: string;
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
  /** 2px = 단정한 직각, 999px = 둥근 필 (미용·뷰티). */
  radius: string;
  /** 전문직·뷰티는 가운데 정렬. */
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
}

const TONES: Record<SalesTone, ToneStyle> = {
  store: {
    accent: '#B08D57',
    accentInk: '#4A3826',
    kicker: '매장 · 음식점',
    strengthsLabel: '이 가게를 고르는 이유',
    cta: '전화 주문 · 문의',
    // 베이커리·카페·식당 — 웜 크림 + 에스프레소 브라운, 명조.
    // 베이커리·카페·식당 — 따뜻하고 클래식한 명조.
    type: { family: "'Noto Serif KR', serif", weight: 700, spacing: '-0.03em' },
    hero: {
      bg: '#F5EBDC',
      ink: '#2A1D14',
      muted: '#6B5546',
      line: 'rgba(109, 63, 39, 0.24)',
      buttonBg: '#6D3F27',
      buttonInk: '#FFF8F0',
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
    // 웜 아이보리 + 딥 올리브/포레스트.
    // 차분하고 지적인 모던 산스.
    type: { family: "'Gowun Dodum', 'Noto Sans KR', sans-serif", weight: 400, spacing: '-0.01em' },
    hero: {
      bg: '#F6F3EC',
      ink: '#24312A',
      muted: '#59655B',
      line: 'rgba(46, 66, 53, 0.22)',
      buttonBg: '#2E4235',
      buttonInk: '#F7F5EF',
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
    // 부티크·패션·기업 — 시크한 딥 블랙 + 순백, 직각 버튼.
    // 강렬하고 현대적인 굵은 고딕 — 타이트한 자간.
    type: { family: "'Noto Sans KR', sans-serif", weight: 900, spacing: '-0.05em' },
    hero: {
      bg: '#111111',
      ink: '#FFFFFF',
      muted: '#BEB8AE',
      line: 'rgba(255, 255, 255, 0.22)',
      buttonBg: '#FFFFFF',
      buttonInk: '#111111',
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
    // 미용·뷰티·클리닉 — 로즈 베이지 + 더스티 로즈 필 버튼, 가운데 정렬.
    // 우아하고 섬세한 살롱 세리프.
    type: { family: "'Gowun Batang', 'Noto Serif KR', serif", weight: 400, spacing: '-0.01em' },
    hero: {
      bg: '#F3E6E2',
      ink: '#3A2A2C',
      muted: '#71555A',
      line: 'rgba(123, 84, 89, 0.26)',
      buttonBg: '#7B5459',
      buttonInk: '#FFFFFF',
      radius: '999px',
      center: true,
    },
  },
};

/** Paper and ink — 홈페이지·카드가 같은 값을 쓴다. */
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
 * 홍보 카드·카톡 미리보기 그림이 홈페이지 히어로와 같은 색을 쓰도록 내보낸다.
 * (v5.9.5 — 카톡 1.91:1 카드가 홈페이지와 같은 크림·로즈·아이보리·블랙)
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

/** 업종별 카드 서체 — 홈페이지 히어로와 같은 결. */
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
        <span class="n">0${index + 1}</span>
        <div class="item-body">
          <h3>${esc(strength.title)}</h3>
          ${strength.body && strength.body.trim() ? `<p>${esc(strength.body.trim())}</p>` : ''}
        </div>
      </li>`;
}

function contactHtml(row: ContactRow): string {
  const inner = `<span class="k">${esc(row.label)}</span><span class="v">${esc(
    row.value
  )}</span>`;
  if (row.href) {
    return `<a class="crow" href="${esc(row.href)}" target="_blank" rel="noopener">
        ${inner}<span class="arrow">↗</span>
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

  const introSection = copy.intro.trim()
    ? `<section class="about">
      <p class="label">소개</p>
      <p class="intro">${esc(copy.intro.trim())}</p>
    </section>`
    : '';

  const strengthsSection =
    strengths.length > 0
      ? `<section class="signature">
      <p class="label">${esc(tone.strengthsLabel)}</p>
      <ol class="items">${strengths.map(itemHtml).join('')}</ol>
    </section>`
      : '';

  const contactSection =
    rows.length > 0
      ? `<section class="contact">
      <p class="label">연락처</p>
      <div class="rows">${rows.map(contactHtml).join('')}</div>
    </section>`
      : '';

  const actions =
    buttons.length > 0
      ? `<div class="actions">${buttons.map(actionHtml).join('')}</div>`
      : '';

  const closing = copy.closing.trim()
    ? `<section class="closing-block"><p class="closing">${esc(copy.closing.trim())}</p></section>`
    : '';

  const bar = primary
    ? `<div class="bar"><span class="who">${esc(name)}</span><a class="call" href="${esc(
        primary.href
      )}"${primary.href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${esc(
        primary.href.startsWith('http') ? '예약하기' : '전화하기'
      )}</a></div>`
    : '';

  const heroText = `<p class="kicker">${esc(tone.kicker)}</p>
      <h1>${esc(headline)}</h1>
      ${tagline ? `<p class="tagline">${esc(tagline)}</p>` : ''}
      <p class="credit">아비 영업본부장</p>
      ${actions ? `<div class="rule"></div>${actions}` : ''}`;

  const heroBlock = photoUrl
    ? `<div class="hero photo">
    <figure class="hero-photo"><img src="${esc(photoUrl)}" alt="${esc(headline)}" /></figure>
    <div class="hero-body">${heroText}</div>
  </div>`
    : `<div class="hero">
    <div class="hero-card ${input.tone}${hero.center ? ' center' : ''}">
      <span class="wm" aria-hidden="true">${esc((headline || name).slice(0, 1))}</span>
      ${heroText}
    </div>
  </div>`;

  const title = tagline ? `${name} — ${tagline}` : name;
  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="theme-color" content="${EDITORIAL.paper}" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(tagline || copy.intro.trim() || name)}" />
<title>${esc(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=Gowun+Batang:wght@400;700&family=Gowun+Dodum&family=Noto+Sans+KR:wght@400;500;700;900&family=Noto+Serif+KR:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
<style>
  * { box-sizing: border-box; -webkit-text-size-adjust: 100%; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: ${PAPER_FONT};
    background: ${EDITORIAL.paper};
    color: ${EDITORIAL.ink};
    font-size: 15.5px;
    line-height: 1.75;
    -webkit-font-smoothing: antialiased;
  }
  .page { max-width: 720px; margin: 0 auto; background: ${EDITORIAL.paper}; min-height: 100vh; }
  /* 업종별 서체 — 색감과 같은 결로 제목·소제목·인용을 그린다. */
  .page.store { --font-title: 'Noto Serif KR', serif; --weight-title: 700; --spacing-title: -0.03em; }
  .page.teacher { --font-title: 'Gowun Dodum', 'Noto Sans KR', sans-serif; --weight-title: 400; --spacing-title: -0.01em; }
  .page.b2b { --font-title: 'Noto Sans KR', sans-serif; --weight-title: 900; --spacing-title: -0.05em; }
  .page.pro { --font-title: 'Gowun Batang', 'Noto Serif KR', serif; --weight-title: 400; --spacing-title: -0.01em; }
  .serif { font-family: 'Noto Serif KR', 'Cormorant Garamond', 'Apple SD Gothic Neo', serif; }

  /* ── Hero — 사진이 없으면 업종별 에디토리얼 카드 ────────── */
  .hero { padding: 14px 14px 0; }
  .hero.photo { padding: 0; }
  .hero-card {
    position: relative; overflow: hidden;
    padding: 50px 28px 34px;
    border: 1px solid var(--card-line);
    background: var(--card-bg);
    color: var(--card-ink);
  }
  .hero-card.store {
    --card-bg: #F5EBDC; --card-ink: #2A1D14; --card-muted: #6B5546;
    --card-line: rgba(109, 63, 39, 0.24); --card-line-strong: rgba(109, 63, 39, 0.45);
    --card-btn-bg: #6D3F27; --card-btn-ink: #FFF8F0; --card-radius: 2px;
    --card-wm: #6D3F27;
  }
  .hero-card.teacher {
    --card-bg: #F6F3EC; --card-ink: #24312A; --card-muted: #59655B;
    --card-line: rgba(46, 66, 53, 0.22); --card-line-strong: rgba(46, 66, 53, 0.42);
    --card-btn-bg: #2E4235; --card-btn-ink: #F7F5EF; --card-radius: 2px;
    --card-wm: #2E4235;
  }
  .hero-card.b2b {
    --card-bg: #111111; --card-ink: #FFFFFF; --card-muted: #BEB8AE;
    --card-line: rgba(255, 255, 255, 0.24); --card-line-strong: rgba(255, 255, 255, 0.55);
    --card-btn-bg: #FFFFFF; --card-btn-ink: #111111; --card-radius: 0px;
    --card-wm: #FFFFFF;
  }
  .hero-card.pro {
    --card-bg: #F3E6E2; --card-ink: #3A2A2C; --card-muted: #71555A;
    --card-line: rgba(123, 84, 89, 0.26); --card-line-strong: rgba(123, 84, 89, 0.48);
    --card-btn-bg: #7B5459; --card-btn-ink: #FFFFFF; --card-radius: 999px;
    --card-wm: #7B5459;
  }
  .hero-card.center { text-align: center; }
  .hero-card.center .kicker,
  .hero-card.center .actions { justify-content: center; }
  .hero-card.center .tagline { margin-left: auto; margin-right: auto; }

  /* 상호 첫 글자 — 아주 은은한 워터마크 */
  .wm {
    position: absolute; top: -40px; right: -16px;
    font-family: var(--font-title);
    font-size: clamp(150px, 46vw, 230px); line-height: 1;
    font-weight: 400; color: var(--card-wm); opacity: 0.06;
    pointer-events: none; user-select: none;
  }
  .hero-card.center .wm { right: 50%; transform: translateX(50%); top: -30px; }

  .kicker {
    position: relative;
    display: flex; align-items: center; gap: 12px; margin: 0;
    font-size: 10px; letter-spacing: 0.18em; font-weight: 500;
    color: ${tone.accentInk};
  }
  .kicker:before { content: ''; width: 26px; height: 1px; background: ${tone.accent}; display: block; }
  .hero-card .kicker { color: var(--card-ink); opacity: 0.72; }
  .hero-card .kicker:before { background: var(--card-ink); opacity: 0.35; }
  h1 {
    position: relative;
    font-family: var(--font-title);
    font-size: clamp(34px, 8.8vw, 56px);
    line-height: 1.22; letter-spacing: var(--spacing-title);
    font-weight: var(--weight-title);
    margin: 22px 0 14px; word-break: keep-all;
  }
  .hero-card h1 { font-size: clamp(36px, 9.8vw, 64px); color: var(--card-ink); }
  .tagline {
    position: relative;
    font-family: var(--font-title);
    font-weight: 400;
    font-size: clamp(15.5px, 3.6vw, 17.5px); line-height: 1.8;
    color: ${EDITORIAL.muted}; margin: 0; max-width: 26em; word-break: keep-all; font-weight: 400;
  }
  .hero-card .tagline { color: var(--card-muted); }
  .credit {
    position: relative;
    margin: 22px 0 0; font-size: 9.5px; letter-spacing: 0.22em;
    color: var(--card-ink); opacity: 0.38; font-weight: 500;
  }
  .hero-body .credit { color: ${EDITORIAL.faint}; opacity: 1; }
  .rule { height: 1px; background: ${EDITORIAL.line}; margin: 34px 0 0; }
  .hero-card .rule { background: var(--card-line); margin-top: 26px; }
  .hero-body { padding: 30px 26px 0; }

  .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 26px; position: relative; }
  .btn {
    display: inline-flex; align-items: center; justify-content: center;
    flex: 1 1 0; min-height: 54px; padding: 0 20px; border-radius: 2px;
    background: ${tone.hero.buttonBg}; color: ${tone.hero.buttonInk};
    border: 1px solid ${tone.hero.buttonBg};
    font-size: 14.5px; font-weight: 600; letter-spacing: 0.02em; text-decoration: none;
  }
  .hero-card .btn {
    background: var(--card-btn-bg); color: var(--card-btn-ink);
    border-color: var(--card-btn-bg); border-radius: var(--card-radius);
  }
  .btn.ghost {
    background: transparent; color: ${EDITORIAL.ink};
    border: 1px solid ${EDITORIAL.ink};
  }
  .hero-card .btn.ghost {
    background: transparent; color: var(--card-ink);
    border-color: var(--card-line-strong);
  }

  /* ── Sections ───────────────────────────────────────── */
  section { padding: 40px 26px 42px; border-top: 1px solid ${EDITORIAL.line}; }
  .label {
    display: flex; align-items: center; gap: 12px; margin: 0 0 22px;
    font-size: 10px; letter-spacing: 0.32em; font-weight: 600;
    color: ${tone.accentInk};
  }
  .label:before { content: ''; width: 18px; height: 1px; background: ${tone.accent}; display: block; }
  .intro {
    font-family: var(--font-title); font-weight: 400; letter-spacing: 0;
    font-size: 16.5px; line-height: 1.95; color: #2A2622;
    margin: 0; max-width: 30em; word-break: keep-all;
  }
  .items { list-style: none; margin: 0; padding: 0; }
  .item {
    display: grid; grid-template-columns: 44px 1fr; gap: 8px;
    padding: 22px 0; border-top: 1px solid ${EDITORIAL.line};
  }
  .item:first-child { border-top: 0; padding-top: 0; }
  .item:last-child { padding-bottom: 0; }
  .item .n {
    font-family: 'Cormorant Garamond', serif; font-size: 15px; line-height: 1.5;
    letter-spacing: 0.08em; color: ${tone.accentInk}; padding-top: 3px;
  }
  .item-body h3 {
    margin: 0; font-family: var(--font-title);
    font-size: 19px; line-height: 1.55; font-weight: var(--weight-title);
    letter-spacing: var(--spacing-title);
    word-break: keep-all; color: ${EDITORIAL.ink};
  }
  .item-body p { margin: 8px 0 0; font-size: 14.5px; line-height: 1.85; color: ${EDITORIAL.muted}; word-break: keep-all; }

  .rows { display: grid; }
  .crow {
    display: flex; align-items: center; gap: 14px; padding: 17px 0;
    border-top: 1px solid ${EDITORIAL.line}; text-decoration: none; color: inherit;
  }
  .crow:first-child { border-top: 0; padding-top: 0; }
  .crow .k { flex: none; width: 76px; font-size: 11px; letter-spacing: 0.2em; color: ${EDITORIAL.faint}; }
  .crow .v {
    flex: 1; text-align: right; font-family: 'Noto Serif KR', serif;
    font-size: 16px; font-weight: 500; letter-spacing: -0.01em; word-break: break-all;
  }
  .crow .arrow { flex: none; color: ${tone.accent}; font-size: 13px; }
  .copy {
    flex: none; border: 1px solid ${EDITORIAL.line}; background: transparent;
    color: ${EDITORIAL.ink}; font-family: inherit; font-size: 11px; font-weight: 600;
    letter-spacing: 0.08em; padding: 7px 12px; border-radius: 2px;
  }
  .copy:active { background: #F2EEE6; }
  .closing-block { padding-top: 38px; padding-bottom: 54px; }
  .closing {
    margin: 0; font-family: var(--font-title); font-weight: 400; letter-spacing: 0;
    font-size: 17px; line-height: 1.9; color: #2A2622; word-break: keep-all;
  }
  .foot {
    padding: 26px 26px 46px; border-top: 1px solid ${EDITORIAL.line};
    display: flex; justify-content: space-between; gap: 12px;
    font-size: 10.5px; letter-spacing: 0.18em; color: ${EDITORIAL.faint};
  }
  .bar { display: none; }

  @media (min-width: 700px) {
    .hero-photo img { aspect-ratio: 16 / 9; }
  }
  @media (max-width: 640px) {
    .hero { padding: 10px 10px 0; }
    .hero.photo { padding: 0; }
    .hero-card { padding: 42px 22px 28px; }
    .hero-photo { margin: 0 0 26px; }
    .hero-body { padding: 6px 22px 0; }
    section { padding: 32px 22px 34px; }
    .foot { padding: 22px 22px 96px; }
    .actions { flex-direction: row; align-items: stretch; }
    .actions .btn { flex: 1 1 0; width: auto; min-height: 52px; padding: 0 8px; font-size: 14px; }
    .bar {
      display: flex; position: fixed; left: 0; right: 0; bottom: 0;
      align-items: center; justify-content: space-between; gap: 14px;
      padding: 11px 18px calc(11px + env(safe-area-inset-bottom));
      background: rgba(250, 249, 246, 0.96); border-top: 1px solid ${EDITORIAL.line};
      backdrop-filter: blur(10px);
    }
    .bar .who {
      font-family: 'Noto Serif KR', serif; font-size: 13.5px; font-weight: 500;
      letter-spacing: -0.01em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .bar .call {
      flex: none; display: inline-flex; align-items: center; min-height: 44px;
      padding: 0 20px; border-radius: 2px; background: ${EDITORIAL.ink};
      color: #FFFFFF; font-size: 13.5px; font-weight: 600; text-decoration: none;
    }
  }
  @media print {
    body { background: #FFFFFF; }
    .bar { display: none !important; }
    .page { max-width: none; box-shadow: none; }
    section { break-inside: avoid; }
  }
</style></head>
<body><main class="page ${input.tone}">
  ${heroBlock}

  ${introSection}
  ${strengthsSection}
  ${contactSection}
  ${closing}

  <div class="foot"><span>${esc(name)}</span><span>© ${year}</span></div>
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
