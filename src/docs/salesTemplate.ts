/**
 * 한장 홈페이지 렌더러 (v5.5 디자인 개편).
 *
 * Pure module: no AI, no store, no React — it takes the owner's answers
 * plus the copy and returns one standalone HTML document that a customer can
 * open on a phone, print, or receive as a file.
 *
 * 디자인은 업종 테마(homepage/hero.ts)가 정한다. 종이색·잉크·강조색,
 * 제목 서체(명조/고딕), 정렬, 모서리, 히어로 구성이 업종마다 함께 달라진다.
 * 사진이 있으면 사진이 먼저 크게 보이고, 없으면 가게 첫 글자를 크게 쓴
 * 간판형 히어로가 선다 (가짜 사진 흉내는 내지 않는다).
 * 보라 그라데이션·카드 세 장 나열·이모지 불릿은 쓰지 않는다.
 * 서버 템플릿(supabase/functions/abi-home)도 같은 토큰으로 같은 페이지를 그린다.
 */

import type { SalesTone } from '../store/types';
import { homepageThemeFor, isHomepageTheme } from '../homepage/hero';
import type { HomepageTheme } from '../homepage/hero';
import { esc } from './templates';

export type { HeroPalette, HomepageTheme } from '../homepage/hero';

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
  /** 대표 사진 주소. 기기 미리보기에서는 data URL도 된다. */
  photoUrl?: string;
  /** 게시된 링크. 카카오톡 미리보기의 og:url에 쓴다. */
  publicUrl?: string;
  /** 예약 접수 주소. 있으면 홈페이지 안에 예약 칸이 열린다. */
  reservationEndpoint?: string;
  /**
   * 옛 입력 호환용. 손님 화면에는 본부장을 내세우지 않는다 —
   * 손님을 맞는 건 아비 본부장이 아니라 가게다.
   */
  directorName?: string;
  /** 업종 테마. 없으면 가게 정보로 자동 선택한다. */
  heroPalette?: HomepageTheme;
}

export interface SalesStrength {
  title: string;
  body: string;
}

export interface SalesCopy {
  headline: string;
  tagline: string;
  intro: string;
  strengths: SalesStrength[];
  closing: string;
}

const TONE_CTA: Record<SalesTone, string> = {
  store: '전화 주문 · 문의',
  teacher: '수업 문의하기',
  b2b: '상담 · 제안 요청',
  pro: '상담 예약하기',
};

export const SALES_TONE_STORY: Record<SalesTone, string> = {
  store: '메뉴·서비스 중심',
  teacher: '수업·프로그램 중심',
  b2b: '일과 실적 중심',
  pro: '분야·상담 중심',
};

const SERIF_FONT =
  "'Noto Serif KR', 'Nanum Myeongjo', 'AppleMyungjo', Batang, Georgia, serif";
const SANS_FONT =
  "'Pretendard', 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', system-ui, sans-serif";

/** 입력에 테마가 실려 있으면 그대로, 없으면 업종 낱말로 고른다. */
export function salesThemeOf(
  input: SalesSiteInput,
  copy?: SalesCopy
): HomepageTheme {
  if (isHomepageTheme(input.heroPalette)) return input.heroPalette;
  return homepageThemeFor({
    businessName: input.businessName,
    tagline: copy?.tagline || input.tagline,
    strengths: input.strengths,
    tone: input.tone,
  });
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

/**
 * 손님에게 나가는 문구에서 본부장 언급을 걷어낸다.
 * "편하게 들러주세요. 아비 본부장이 챙기겠습니다." → "편하게 들러주세요."
 * 본부장이 들어간 문장만 빼고, 가게가 손님을 맞는 문장은 그대로 둔다.
 */
export function customerText(value: string): string {
  const text = value.trim();
  if (!text.includes('본부장')) return text;
  return text
    .split(/(?<=[.!?…])\s+/)
    .filter((sentence) => !sentence.includes('본부장'))
    .join(' ')
    .trim();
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
    intro: '',
    strengths,
    closing: '',
  };
}

function heroAction(input: SalesSiteInput): { href: string; label: string } | null {
  if (input.reservationEndpoint) return { href: '#reserve', label: '예약하기' };
  const booking = normalizeLink(input.booking);
  if (booking) return { href: booking, label: '예약하기' };
  const tel = telHref(input.phone);
  if (tel) return { href: tel, label: TONE_CTA[input.tone] };
  return null;
}

function secondaryAction(
  input: SalesSiteInput
): { href: string; label: string } | null {
  const kakao = normalizeLink(input.kakao);
  if (kakao) return { href: kakao, label: '카카오톡 상담' };
  const naver = naverHref(input.businessName, input.naver);
  if (naver && input.naver.trim()) return { href: naver, label: '네이버에서 보기' };
  const tel = telHref(input.phone);
  if (tel && input.reservationEndpoint) return { href: tel, label: '전화하기' };
  return null;
}

interface ContactRow {
  label: string;
  value: string;
  raw: string;
  href: string | null;
  copy?: string;
}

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
      label: '전화',
      value: input.phone.trim(),
      raw: input.phone.trim(),
      href: telHref(input.phone),
    });
  }
  if (input.kakao.trim()) {
    const link = normalizeLink(input.kakao);
    rows.push({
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
      label: '네이버',
      value: link ? prettyLink(input.naver, link) : input.naver.trim(),
      raw: input.naver.trim(),
      href: link,
    });
  }
  if (input.booking.trim() && !input.reservationEndpoint) {
    const link = normalizeLink(input.booking);
    rows.push({
      label: '예약',
      value: link ? prettyLink(input.booking, link) : input.booking.trim(),
      raw: input.booking.trim(),
      href: link,
    });
  }
  return rows;
}

function itemHtml(strength: SalesStrength, index: number): string {
  return `<div class="item">
        <div class="n">0${index + 1}</div>
        <div>
          <h3>${esc(strength.title)}</h3>
          ${strength.body ? `<p>${esc(strength.body)}</p>` : ''}
        </div>
      </div>`;
}

function contactHtml(row: ContactRow): string {
  const inner = `<span class="k">${esc(row.label)}</span><span class="v">${esc(
    row.value
  )}</span>`;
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

function reservationHtml(input: SalesSiteInput): string {
  if (!input.reservationEndpoint) return '';
  return `<section id="reserve" class="reserve-wrap">
    <div class="reserve-panel">
      <div class="label">예약하기</div>
      <p class="reserve-lede">이름과 연락처, 오실 날짜와 시간만 적어주세요. 가게에서 확인 후 연락드릴게요.</p>
      <form id="reserve-form" data-endpoint="${esc(input.reservationEndpoint)}">
        <label>이름<input name="customerName" autocomplete="name" required maxlength="40" placeholder="이름을 적어주세요" /></label>
        <label>연락처<input name="phone" autocomplete="tel" inputmode="tel" required maxlength="30" placeholder="010-0000-0000" /></label>
        <div class="reserve-row">
          <label>날짜<input name="date" type="date" required /></label>
          <label>시간<input name="time" type="time" required /></label>
        </div>
        <label>요청사항 (선택)<textarea name="note" rows="3" maxlength="500" placeholder="미리 알려주실 내용이 있으면 적어주세요"></textarea></label>
        <input class="hp" name="company" tabindex="-1" autocomplete="off" aria-hidden="true" />
        <button class="reserve-button" type="submit">예약 보내기</button>
        <p class="reserve-status" role="status" aria-live="polite"></p>
      </form>
    </div>
    </section>`;
}

/** 테마 토큰을 CSS 변수로. 서버 템플릿도 같은 변수 이름을 쓴다. */
export function themeCssVars(theme: HomepageTheme): string {
  const vars: Array<[string, string]> = [
    ['--paper', theme.paper],
    ['--outer', theme.outer],
    ['--ink', theme.ink],
    ['--muted', theme.muted],
    ['--line', theme.line],
    ['--accent', theme.accent],
    ['--accent-ink', theme.accentInk],
    ['--on-accent', theme.onAccent],
    ['--hero-bg', theme.heroBg],
    ['--hero-ink', theme.heroInk],
    ['--hero-muted', theme.heroMuted],
    ['--hero-mark', theme.heroMark],
    ['--radius', `${theme.radius}px`],
    ['--btn-radius', `${theme.buttonRadius}px`],
    ['--input-radius', `${Math.min(theme.radius, 12)}px`],
    ['--name-weight', String(theme.nameWeight)],
    ['--display-font', theme.display === 'serif' ? SERIF_FONT : SANS_FONT],
  ];
  return vars.map(([key, value]) => `${key}:${value}`).join(';');
}

/**
 * 페이지 CSS. 서버(abi-home)에도 같은 CSS가 복사돼 있다 — 고치면 양쪽 다 고친다.
 * 글씨는 본문 17px 이상, 가장 작은 표시도 14px 아래로 내려가지 않는다.
 */
export const SALES_PAGE_CSS = `
  * { box-sizing: border-box; -webkit-text-size-adjust: 100%; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: ${SANS_FONT};
    background: var(--outer, #ECE5D6);
    color: var(--ink, #25221C);
    font-size: 17px;
    line-height: 1.7;
    -webkit-font-smoothing: antialiased;
  }
  ::selection { background: var(--accent); color: var(--on-accent); }
  .btn:focus-visible, .crow:focus-visible, .copy:focus-visible, .bar .call:focus-visible {
    outline: 2px solid var(--accent); outline-offset: 3px;
  }
  .page { background: var(--paper); max-width: 760px; margin: 0 auto; min-height: 100vh; }
  @media (min-width: 761px) {
    .page { margin: 36px auto; min-height: calc(100vh - 72px); box-shadow: 0 24px 60px rgba(30, 25, 18, 0.16); }
  }
  .photo { margin: 0; overflow: hidden; background: var(--hero-bg); }
  .photo img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .photo-full { aspect-ratio: 4 / 3; }
  .photo-frame { aspect-ratio: 4 / 3; margin: 0 36px; border-radius: var(--radius); outline: 1px solid var(--line); outline-offset: 10px; }
  @media (min-width: 641px) { .photo-full { aspect-ratio: 16 / 9; } }
  .hero { position: relative; overflow: hidden; padding: 72px 36px 60px; color: var(--ink); }
  .hero-auto, .hero-poster { background: var(--hero-bg); color: var(--hero-ink); }
  .hero-auto { padding: 84px 36px 72px; }
  .hero-poster { padding: 80px 36px 68px; }
  .hero-sign { margin: 22px 22px 0; border: 1px solid var(--line); padding: 52px 30px 46px; }
  .hero-sign:before { content: ''; position: absolute; inset: 7px; border: 1px solid var(--line); pointer-events: none; }
  .hero-sign.hero-auto { margin: 0; border: 0; padding: 88px 38px 76px; }
  .hero-auto:before, .hero-poster:before { content: ''; position: absolute; inset: 14px; border: 1px solid var(--hero-mark); pointer-events: none; }
  .mark {
    position: absolute; right: -14px; top: 50%; transform: translateY(-54%);
    font-family: var(--display-font); font-size: 244px; line-height: 1; font-weight: 700;
    color: var(--hero-mark); pointer-events: none; user-select: none;
  }
  .hero-inner { position: relative; z-index: 1; }
  .align-center .hero, .align-center section, .align-center .closing-block { text-align: center; }
  .kicker {
    display: flex; align-items: center; gap: 12px; margin: 0;
    font-size: 14px; letter-spacing: 3.4px; font-weight: 700; color: var(--accent-ink);
  }
  .kicker-rule { flex: none; width: 44px; height: 1px; background: var(--accent); }
  .align-center .kicker { justify-content: center; }
  .align-center .kicker:after { content: ''; flex: none; width: 44px; height: 1px; background: var(--accent); }
  .hero-poster .kicker { color: var(--hero-muted); }
  .hero-poster .kicker-rule, .align-center .hero-poster .kicker:after { background: var(--hero-ink); opacity: 0.55; }
  h1 {
    font-family: var(--display-font);
    font-size: clamp(40px, 9.5vw, 64px); line-height: 1.12;
    letter-spacing: -1px; font-weight: var(--name-weight);
    margin: 28px 0 20px; word-break: keep-all;
  }
  .display-serif h1 { letter-spacing: -0.5px; }
  [data-theme="boutique"] h1 { font-size: clamp(46px, 11.5vw, 76px); letter-spacing: -2.5px; }
  .tagline { font-size: 19px; line-height: 1.82; color: var(--muted); margin: 0; max-width: 26em; word-break: keep-all; }
  .hero-auto .tagline, .hero-poster .tagline { color: var(--hero-muted); }
  .align-center .tagline { margin-left: auto; margin-right: auto; }
  .actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 40px; }
  .align-center .actions { justify-content: center; }
  .btn {
    display: inline-flex; align-items: center; justify-content: center;
    min-height: 60px; padding: 0 34px; border-radius: var(--btn-radius); letter-spacing: 0.4px;
    background: var(--accent); color: var(--on-accent);
    font-size: 17px; font-weight: 700; text-decoration: none;
  }
  .btn.ghost { background: transparent; color: var(--ink); border: 1px solid var(--line); }
  .hero-auto .btn.ghost { color: var(--hero-ink); border-color: var(--hero-mark); }
  .hero-poster .btn { background: var(--hero-ink); color: var(--hero-bg); }
  .hero-poster .btn.ghost { background: transparent; color: var(--hero-ink); border-color: var(--hero-muted); }
  section { padding: 64px 36px; border-top: 1px solid var(--line); }
  .photo-frame + section, .hero-sign + .photo-frame { margin-top: 52px; }
  .label {
    display: flex; align-items: center; gap: 12px;
    font-size: 14px; letter-spacing: 3.2px; font-weight: 700;
    color: var(--accent-ink); margin-bottom: 32px;
  }
  .label:before { content: ''; flex: none; width: 32px; height: 1px; background: var(--accent); }
  .align-center .label { justify-content: center; }
  .align-center .label:after { content: ''; flex: none; width: 32px; height: 1px; background: var(--accent); }
  .intro { font-size: 19px; line-height: 1.92; color: var(--ink); margin: 0; max-width: 30em; word-break: keep-all; }
  .display-serif .intro { font-family: var(--display-font); font-size: 21px; }
  .align-center .intro { margin-left: auto; margin-right: auto; }
  .item { display: grid; grid-template-columns: 52px 1fr; gap: 18px; padding: 30px 0; border-top: 1px solid var(--line); text-align: left; }
  .item:first-child { border-top: 0; padding-top: 0; }
  .item:last-child { padding-bottom: 0; }
  .item .n { font-family: var(--display-font); font-size: 20px; font-weight: 700; color: var(--accent-ink); padding-top: 3px; }
  .layout-index .item { grid-template-columns: 58px 1fr; }
  .layout-index .item .n { font-size: 30px; line-height: 1.2; padding-top: 0; }
  .layout-signboard .item { display: block; text-align: center; }
  .layout-signboard .item .n { font-size: 14px; letter-spacing: 2px; padding: 0 0 8px; }
  .item h3 { margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.3px; line-height: 1.5; word-break: keep-all; }
  .item p { margin: 9px 0 0; font-size: 17px; line-height: 1.82; color: var(--muted); word-break: keep-all; }
  .reserve-wrap { border-top: 0; padding: 12px 36px 64px; }
  .reserve-panel { background: var(--hero-bg); color: var(--hero-ink); border: 1px solid var(--hero-mark); border-radius: var(--radius); padding: 44px 36px 38px; }
  .reserve-panel .label { color: var(--accent-ink); }
  .layout-poster .reserve-panel .label { color: var(--hero-muted); }
  .layout-poster .reserve-panel .label:before, .layout-poster .reserve-panel .label:after { background: var(--hero-ink); opacity: 0.55; }
  .reserve-lede { font-size: 17px; line-height: 1.72; color: var(--hero-muted); margin: 0 0 26px; word-break: keep-all; }
  #reserve-form { display: grid; gap: 18px; text-align: left; }
  #reserve-form label { display: grid; gap: 8px; font-size: 17px; font-weight: 700; color: var(--hero-ink); }
  #reserve-form input, #reserve-form textarea {
    width: 100%; min-height: 56px; border: 1px solid var(--line); border-radius: var(--input-radius);
    background: #FFFFFF; padding: 14px 16px; font: inherit; font-size: 17px; color: #1C1C1E;
  }
  #reserve-form input:focus, #reserve-form textarea:focus { outline: 2px solid var(--accent); outline-offset: 1px; border-color: var(--accent); }
  #reserve-form textarea { min-height: 96px; resize: vertical; }
  .reserve-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .reserve-button {
    min-height: 60px; border: 0; border-radius: var(--btn-radius);
    background: var(--accent); color: var(--on-accent);
    font: inherit; font-size: 18px; font-weight: 700; cursor: pointer;
  }
  .layout-poster .reserve-button { background: var(--hero-ink); color: var(--hero-bg); }
  .reserve-button:disabled { opacity: 0.45; }
  .reserve-status { min-height: 28px; margin: 0; font-size: 17px; font-weight: 700; color: var(--accent-ink); }
  .layout-poster .reserve-status { color: var(--hero-ink); }
  .reserve-status.error { color: #9B2C1F; }
  .layout-poster .reserve-status.error { color: #FFB4A2; }
  .hp { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0; }
  .crow { display: flex; align-items: center; gap: 14px; padding: 22px 0; border-top: 1px solid var(--line); text-decoration: none; color: inherit; text-align: left; }
  .crow:first-child { border-top: 0; padding-top: 0; }
  .crow:last-child { padding-bottom: 0; }
  .crow .k { flex: none; width: 84px; font-size: 14px; letter-spacing: 1.4px; font-weight: 700; color: var(--muted); }
  .crow .v { flex: 1; font-size: 17px; font-weight: 700; text-align: right; word-break: break-all; }
  .crow .arrow { flex: none; color: var(--muted); font-size: 17px; }
  .copy {
    flex: none; min-height: 46px; padding: 0 18px; border: 1px solid var(--line);
    background: transparent; color: var(--ink); font-family: inherit;
    font-size: 15px; font-weight: 700; border-radius: var(--btn-radius); cursor: pointer;
  }
  .closing-block { padding: 72px 36px; }
  .closing-rule { width: 48px; height: 1px; background: var(--accent); margin-bottom: 28px; }
  .align-center .closing-rule { margin-left: auto; margin-right: auto; }
  .closing { margin: 0; font-family: var(--display-font); font-size: 23px; line-height: 1.9; color: var(--ink); word-break: keep-all; }
  .foot {
    padding: 32px 36px 48px; border-top: 1px solid var(--line); letter-spacing: 0.6px;
    display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 16px;
    font-size: 14px; color: var(--muted);
  }
  .bar { display: none; }
  @media (max-width: 640px) {
    .hero { padding: 56px 26px 48px; }
    .hero-auto { padding: 68px 26px 60px; }
    .hero-poster { padding: 64px 26px 56px; }
    .hero-sign { margin: 16px 16px 0; padding: 44px 24px 40px; }
    .hero-sign.hero-auto { padding: 72px 28px 64px; }
    .photo-frame { margin-left: 26px; margin-right: 26px; }
    section { padding: 52px 26px; }
    .reserve-wrap { padding: 8px 26px 54px; }
    .reserve-panel { padding: 38px 26px 32px; }
    .reserve-row { grid-template-columns: 1fr; }
    .actions .btn { flex: 1 1 auto; }
    .foot { padding-bottom: 104px; }
    .bar {
      display: flex; position: fixed; left: 0; right: 0; bottom: 0; z-index: 5;
      align-items: center; justify-content: space-between; gap: 14px;
      padding: 12px 18px calc(12px + env(safe-area-inset-bottom));
      background: var(--paper); border-top: 1px solid var(--line);
    }
    .bar .who { font-size: 15px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bar .call {
      flex: none; display: inline-flex; align-items: center; min-height: 50px; padding: 0 24px;
      border-radius: var(--btn-radius); background: var(--accent); color: var(--on-accent);
      font-size: 17px; font-weight: 700; text-decoration: none;
    }
  }
  @media print {
    body { background: #FFFFFF; }
    .bar { display: none !important; }
    .page { max-width: none; margin: 0; box-shadow: none; }
    section { break-inside: avoid; }
  }
`;

export function renderSalesSite(input: SalesSiteInput, copy: SalesCopy): string {
  const theme = salesThemeOf(input, copy);
  const name = input.businessName.trim();
  const headline = customerText(copy.headline) || name;
  const tagline = customerText(copy.tagline);
  const intro = customerText(copy.intro);
  const primary = heroAction(input);
  const secondary = secondaryAction(input);
  const rows = contactRows(input);
  const strengths = copy.strengths
    .map((item) => ({ title: customerText(item.title), body: customerText(item.body) }))
    .filter((item) => item.title)
    .slice(0, 3);
  const photoUrl = input.photoUrl?.trim() ?? '';
  const publicUrl = normalizeLink(input.publicUrl ?? '');
  const ogImage = /^https:\/\//i.test(photoUrl) ? photoUrl : '';

  const actions =
    primary || secondary
      ? `<div class="actions">
        ${primary ? `<a class="btn" href="${esc(primary.href)}"${primary.href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${esc(primary.label)}</a>` : ''}
        ${secondary ? `<a class="btn ghost" href="${esc(secondary.href)}"${secondary.href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${esc(secondary.label)}</a>` : ''}
      </div>`
      : '';

  const mark = Array.from(headline || name || '가')[0] ?? '가';
  const heroInner = `<div class="hero-inner">
      <p class="kicker"><span class="kicker-rule" aria-hidden="true"></span>${esc(theme.kicker)}</p>
      <h1>${esc(headline)}</h1>
      ${tagline ? `<p class="tagline">${esc(tagline)}</p>` : ''}
      ${actions}
    </div>`;

  const photoFigure = (framed: boolean) =>
    photoUrl
      ? `<figure class="photo ${framed ? 'photo-frame' : 'photo-full'}"><img class="hero-photo" src="${esc(photoUrl)}" alt="${esc(name)} 대표 사진" /></figure>`
      : '';

  let heroBlock: string;
  if (!photoUrl) {
    const sign = theme.layout === 'signboard' ? ' hero-sign' : '';
    const poster = theme.layout === 'poster' ? ' hero-poster' : '';
    heroBlock = `<header class="hero hero-auto${sign}${poster}"><span class="mark" aria-hidden="true">${esc(mark)}</span>${heroInner}</header>`;
  } else if (theme.layout === 'editorial') {
    heroBlock = `${photoFigure(false)}<header class="hero">${heroInner}</header>`;
  } else if (theme.layout === 'signboard') {
    heroBlock = `<header class="hero hero-sign">${heroInner}</header>${photoFigure(true)}`;
  } else if (theme.layout === 'poster') {
    heroBlock = `<header class="hero hero-poster">${heroInner}</header>${photoFigure(false)}`;
  } else {
    heroBlock = `<header class="hero">${heroInner}</header>${photoFigure(true)}`;
  }

  const introSection = intro
    ? `<section>
      <div class="label">소개</div>
      <p class="intro">${esc(intro)}</p>
    </section>`
    : '';

  const strengthsSection =
    strengths.length > 0
      ? `<section>
      <div class="label">자랑할 점</div>
      <div class="strong">${strengths.map(itemHtml).join('')}</div>
    </section>`
      : '';

  const contactSection =
    rows.length > 0
      ? `<section>
      <div class="label">연락처</div>
      <div class="contact">${rows.map(contactHtml).join('')}</div>
    </section>`
      : '';

  const closingText = customerText(copy.closing);
  const closing = closingText
    ? `<section class="closing-block"><div class="closing-rule" aria-hidden="true"></div><p class="closing">${esc(closingText)}</p></section>`
    : '';

  const bar = primary
    ? `<div class="bar"><span class="who">${esc(name)}</span><a class="call" href="${esc(
        primary.href
      )}"${primary.href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${esc(
        primary.href === '#reserve' || primary.href.startsWith('http') ? '예약하기' : '전화하기'
      )}</a></div>`
    : '';

  const title = tagline ? `${name} — ${tagline}` : name;

  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="theme-color" content="${esc(theme.paper)}" />
<meta name="description" content="${esc(tagline || intro || name)}" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(tagline || intro || name)}" />
${publicUrl ? `<meta property="og:url" content="${esc(publicUrl)}" />` : ''}
${ogImage ? `<meta property="og:image" content="${esc(ogImage)}" />
<meta name="twitter:card" content="summary_large_image" />` : ''}
<title>${esc(title)}</title>
<style>${SALES_PAGE_CSS}</style></head>
<body style="${esc(themeCssVars(theme))}"><div class="page layout-${theme.layout} align-${theme.align} display-${theme.display}" data-theme="${esc(theme.id)}">
  ${heroBlock}
  ${introSection}
  ${strengthsSection}
  ${reservationHtml(input)}
  ${contactSection}
  ${closing}
  <div class="foot"><span>© ${new Date().getFullYear()} ${esc(name)}</span></div>
  ${bar}
</div>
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
    var form = document.getElementById('reserve-form');
    if (form) {
      var dateInput = form.querySelector('input[name="date"]');
      if (dateInput) {
        var today = new Date();
        var local = new Date(today.getTime() - today.getTimezoneOffset() * 60000);
        dateInput.min = local.toISOString().slice(0, 10);
      }
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        var button = form.querySelector('.reserve-button');
        var status = form.querySelector('.reserve-status');
        var data = new FormData(form);
        button.disabled = true;
        button.textContent = '보내는 중…';
        status.className = 'reserve-status';
        status.textContent = '';
        fetch(form.getAttribute('data-endpoint'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerName: data.get('customerName'),
            phone: data.get('phone'),
            date: data.get('date'),
            time: data.get('time'),
            note: data.get('note'),
            company: data.get('company')
          })
        }).then(function (response) {
          if (!response.ok) throw new Error('failed');
          form.reset();
          status.textContent = '예약이 접수됐어요. 가게에서 확인 후 연락드릴게요.';
          button.textContent = '예약 보냈어요';
        }).catch(function () {
          status.className = 'reserve-status error';
          status.textContent = '예약을 보내지 못했어요. 전화로 연락해 주세요.';
          button.disabled = false;
          button.textContent = '예약 보내기';
        });
      });
    }
    document.addEventListener('click', function (event) {
      var button = event.target && event.target.closest ? event.target.closest('.copy') : null;
      if (!button) return;
      var value = button.getAttribute('data-copy') || '';
      copyText(value).then(function () {
        button.textContent = '복사했어요';
        setTimeout(function () { button.textContent = '복사'; }, 1800);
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
  lines.push(customerText(copy.headline) || name);
  if (customerText(copy.tagline)) lines.push(customerText(copy.tagline));
  if (customerText(copy.intro)) lines.push('', customerText(copy.intro));
  const strengths = copy.strengths
    .map((item) => ({ title: customerText(item.title), body: customerText(item.body) }))
    .filter((item) => item.title);
  if (strengths.length > 0) {
    lines.push('', '자랑할 점');
    strengths.forEach((item, index) => {
      lines.push(`0${index + 1} ${item.title}${item.body ? ` — ${item.body}` : ''}`);
    });
  }
  const rows = contactRows(input);
  if (rows.length > 0) {
    lines.push('', '연락처');
    rows.forEach((row) => lines.push(`${row.label} ${row.raw}`));
  }
  if (customerText(copy.closing)) lines.push('', customerText(copy.closing));
  return lines.join('\n');
}

/* ------------------------------------------------------------------ *
 * 대표 이미지 카드 — 카톡 공유 시 사진으로 함께 보낼 1200×630 카드.
 * 홈페이지 히어로와 같은 테마로 그린다: 히어로 바탕색 위에 큰 첫 글자,
 * 업종 표시, 가게 이름, 한 줄 소개, 자랑할 점, 연락처.
 * ------------------------------------------------------------------ */

export interface SalesCardData {
  kicker: string;
  title: string;
  tagline: string;
  strengths: string[];
  contacts: Array<{ label: string; value: string }>;
  accent: string;
  accentInk: string;
  soft: string;
  paper: string;
  ink: string;
  muted: string;
  line: string;
  heroBg: string;
  heroInk: string;
  heroMuted: string;
  heroMark: string;
  display: 'serif' | 'sans';
  align: 'left' | 'center';
  layout: string;
  mark: string;
}

export function salesCardData(
  input: SalesSiteInput,
  copy?: SalesCopy,
  palette?: HomepageTheme
): SalesCardData {
  const theme =
    palette && isHomepageTheme(palette) ? palette : salesThemeOf(input, copy);
  const name = input.businessName.trim();
  const title = copy?.headline.trim() || name || '내 가게';
  const strengths = (copy?.strengths ?? [])
    .map((item) => item.title.trim())
    .filter(Boolean)
    .slice(0, 3);
  return {
    kicker: theme.kicker,
    title,
    tagline: copy?.tagline.trim() || input.tagline.trim(),
    strengths:
      strengths.length > 0
        ? strengths
        : input.strengths.map((item) => item.trim()).filter(Boolean).slice(0, 3),
    contacts: contactRows(input).map((row) => ({ label: row.label, value: row.value })),
    accent: theme.accent,
    accentInk: theme.accentInk,
    soft: theme.heroBg,
    paper: theme.paper,
    ink: theme.ink,
    muted: theme.muted,
    line: theme.line,
    heroBg: theme.heroBg,
    heroInk: theme.heroInk,
    heroMuted: theme.heroMuted,
    heroMark: theme.heroMark,
    display: theme.display,
    align: theme.align,
    layout: theme.layout,
    mark: Array.from(title)[0] ?? '가',
  };
}

export function renderSalesCardHtml(input: SalesSiteInput, copy?: SalesCopy): string {
  const card = salesCardData(input, copy);
  const displayFont = card.display === 'serif' ? SERIF_FONT : SANS_FONT;
  const centered = card.align === 'center';
  const strengthsHtml = card.strengths
    .map(
      (strength, index) =>
        `<div class="item"><span class="n">0${index + 1}</span><span>${esc(strength)}</span></div>`
    )
    .join('');
  const contactsHtml = card.contacts
    .map(
      (contact) =>
        `<div class="crow"><span class="k">${esc(contact.label)}</span><span class="v">${esc(contact.value)}</span></div>`
    )
    .join('');
  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(card.title)}</title>
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body { font-family: ${SANS_FONT}; background: #EDEBE6; color: ${card.heroInk}; }
  .card {
    position: relative; overflow: hidden;
    width: 1200px; height: 630px; max-width: 100vw;
    background: ${card.heroBg}; padding: 58px 68px;
    display: flex; flex-direction: column;
    ${centered ? 'align-items: center; text-align: center;' : ''}
  }
  .mark {
    position: absolute; right: -20px; top: 50%; transform: translateY(-54%);
    font-family: ${displayFont}; font-size: 380px; line-height: 1; font-weight: 700;
    color: ${card.heroMark};
  }
  .card > *:not(.mark) { position: relative; z-index: 1; }
  .rule { width: 56px; height: 4px; background: ${card.layout === 'poster' ? card.heroInk : card.accent}; margin-bottom: 26px; }
  .kicker { font-size: 19px; letter-spacing: 4px; font-weight: 700; color: ${card.layout === 'poster' ? card.heroMuted : card.accentInk}; }
  h1 { font-family: ${displayFont}; font-size: 72px; line-height: 1.16; letter-spacing: -1.5px; margin: 20px 0 14px; word-break: keep-all; }
  .tagline { font-size: 31px; line-height: 1.52; color: ${card.heroMuted}; margin: 0 0 30px; word-break: keep-all; }
  .item { display: flex; gap: 18px; font-size: 28px; font-weight: 700; padding: 11px 0; border-top: 1px solid ${card.heroMark}; word-break: keep-all; ${centered ? 'justify-content: center;' : ''} }
  .item .n { font-family: ${displayFont}; color: ${card.layout === 'poster' ? card.heroMuted : card.accentInk}; font-size: 20px; padding-top: 7px; }
  .contact { margin-top: auto; display: flex; flex-wrap: wrap; gap: 10px 38px; border-top: 1px solid ${card.heroMark}; padding-top: 24px; ${centered ? 'justify-content: center;' : ''} }
  .crow { display: flex; gap: 12px; font-size: 25px; }
  .crow .k { color: ${card.heroMuted}; font-size: 20px; font-weight: 700; padding-top: 4px; }
  .crow .v { font-weight: 700; word-break: break-all; }
  @page { size: 1200px 630px; margin: 0; }
  @media print { body { background: #FFFFFF; } .card { max-width: none; } }
</style></head>
<body><div class="card">
  <span class="mark" aria-hidden="true">${esc(card.mark)}</span>
  <div class="rule" aria-hidden="true"></div>
  <div class="kicker">${esc(card.kicker)}</div>
  <h1>${esc(card.title)}</h1>
  ${card.tagline ? `<p class="tagline">${esc(card.tagline)}</p>` : ''}
  ${strengthsHtml}
  ${contactsHtml ? `<div class="contact">${contactsHtml}</div>` : ''}
</div></body></html>`;
}

/**
 * 캔버스(1200×630)에 카드를 그려 PNG data URL 문자열을 반환하는 JS 식.
 * 실행 환경(WebView·브라우저)에 document가 있어야 한다.
 */
export function salesCardCanvasScript(data: SalesCardData): string {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return `(function () {
  var data = ${json};
  var W = 1200, H = 630, PAD = 68;
  var canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  var ctx = canvas.getContext('2d');
  var centered = data.align === 'center';
  var poster = data.layout === 'poster';
  var font = function (weight, size) {
    var family = data.display === 'serif'
      ? '"Noto Serif KR", "Nanum Myeongjo", "AppleMyungjo", Batang, Georgia, serif'
      : '-apple-system, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
    return weight + ' ' + size + 'px ' + family;
  };
  var sans = function (weight, size) {
    return weight + ' ' + size + 'px -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
  };
  var wrap = function (text, maxWidth, maxLines) {
    var lines = [], line = '';
    var words = String(text || '').split(/\\s+/).filter(Boolean);
    for (var i = 0; i < words.length; i++) {
      var trial = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(trial).width <= maxWidth || !line) { line = trial; }
      else { lines.push(line); line = words[i]; if (lines.length === maxLines) break; }
    }
    if (line && lines.length < maxLines) lines.push(line);
    if (lines.length === maxLines) {
      var last = lines[maxLines - 1];
      while (last.length > 1 && ctx.measureText(last + '…').width > maxWidth) last = last.slice(0, -1);
      lines[maxLines - 1] = last;
    }
    return lines;
  };
  var drawX = centered ? W / 2 : PAD;
  ctx.fillStyle = data.heroBg || '#FFFFFF'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = data.heroMark; ctx.font = font('700', 380);
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.fillText(data.mark || '', W + 20, H / 2 - 10);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = centered ? 'center' : 'left';
  ctx.fillStyle = poster ? data.heroInk : data.accent;
  ctx.fillRect(centered ? W / 2 - 28 : PAD, 58, 56, 4);
  var y = 118;
  ctx.fillStyle = poster ? data.heroMuted : data.accentInk; ctx.font = sans('700', 20);
  ctx.fillText(data.kicker, drawX, y); y += 26;
  ctx.fillStyle = data.heroInk; ctx.font = font('700', 72);
  var titleLines = wrap(data.title, W - PAD * 2, 2);
  for (var t = 0; t < titleLines.length; t++) { y += 82; ctx.fillText(titleLines[t], drawX, y); }
  if (data.tagline) {
    ctx.fillStyle = data.heroMuted; ctx.font = sans('400', 31);
    var tagLines = wrap(data.tagline, W - PAD * 2, 2);
    for (var g = 0; g < tagLines.length; g++) { y += 46; ctx.fillText(tagLines[g], drawX, y); }
  }
  y += 30;
  for (var s = 0; s < data.strengths.length && s < 3; s++) {
    y += 34;
    ctx.strokeStyle = data.heroMark; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(PAD, y - 38); ctx.lineTo(W - PAD, y - 38); ctx.stroke();
    ctx.font = sans('700', 28);
    var sLines = wrap(data.strengths[s], W - PAD * 2 - 60, 1);
    var label = '0' + (s + 1);
    if (centered) {
      ctx.fillStyle = poster ? data.heroMuted : data.accentInk; ctx.font = font('700', 20);
      var labelW = ctx.measureText(label).width;
      ctx.font = sans('700', 28);
      var textW = ctx.measureText(sLines[0] || '').width;
      var startX = (W - labelW - 18 - textW) / 2;
      ctx.textAlign = 'left';
      ctx.fillStyle = poster ? data.heroMuted : data.accentInk; ctx.font = font('700', 20);
      ctx.fillText(label, startX, y);
      ctx.fillStyle = data.heroInk; ctx.font = sans('700', 28);
      ctx.fillText(sLines[0] || '', startX + labelW + 18, y);
      ctx.textAlign = 'center';
    } else {
      ctx.fillStyle = poster ? data.heroMuted : data.accentInk; ctx.font = font('700', 20);
      ctx.fillText(label, PAD, y);
      ctx.fillStyle = data.heroInk; ctx.font = sans('700', 28);
      ctx.fillText(sLines[0] || '', PAD + 58, y);
    }
    y += 24;
  }
  if (data.contacts.length > 0) {
    var cy = H - 58;
    ctx.strokeStyle = data.heroMark;
    ctx.beginPath(); ctx.moveTo(PAD, cy - 48); ctx.lineTo(W - PAD, cy - 48); ctx.stroke();
    var x = PAD;
    ctx.textAlign = 'left';
    for (var c = 0; c < data.contacts.length && c < 4; c++) {
      ctx.fillStyle = data.heroMuted; ctx.font = sans('700', 20);
      var cLabel = data.contacts[c].label;
      ctx.fillText(cLabel, x, cy);
      x += ctx.measureText(cLabel).width + 12;
      ctx.fillStyle = data.heroInk; ctx.font = sans('700', 25);
      var value = data.contacts[c].value;
      if (x + ctx.measureText(value).width > W - PAD) break;
      ctx.fillText(value, x, cy);
      x += ctx.measureText(value).width + 42;
    }
  }
  return canvas.toDataURL('image/png');
})()`;
}
