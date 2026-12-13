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
}

const TONES: Record<SalesTone, ToneStyle> = {
  store: {
    accent: '#B08D57',
    accentInk: '#4A3826',
    kicker: '매장 · 음식점',
    strengthsLabel: '이 가게를 고르는 이유',
    cta: '전화 주문 · 문의',
  },
  teacher: {
    accent: '#9C8F63',
    accentInk: '#413A24',
    kicker: '강사 · 클래스',
    strengthsLabel: '수업에서 얻어 가는 것',
    cta: '수업 문의하기',
  },
  b2b: {
    accent: '#8C7B5B',
    accentInk: '#3B3223',
    kicker: '영업 · B2B',
    strengthsLabel: '우리가 하는 일',
    cta: '상담 · 제안 요청',
  },
  pro: {
    accent: '#A07E4E',
    accentInk: '#3F3020',
    kicker: '전문직 · 서비스',
    strengthsLabel: '업무 분야',
    cta: '상담 예약하기',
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

function heroAction(input: SalesSiteInput): { href: string; label: string } | null {
  const booking = normalizeLink(input.booking);
  if (booking) return { href: booking, label: '예약하기' };
  const tel = telHref(input.phone);
  if (tel) return { href: tel, label: TONES[input.tone].cta };
  return null;
}

function secondaryAction(
  input: SalesSiteInput
): { href: string; label: string } | null {
  const kakao = normalizeLink(input.kakao);
  if (kakao) return { href: kakao, label: '카카오톡 상담' };
  const naver = naverHref(input.businessName, input.naver);
  if (naver && input.naver.trim()) return { href: naver, label: '네이버에서 보기' };
  return null;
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
  const name = input.businessName.trim();
  const headline = copy.headline.trim() || name;
  const tagline = copy.tagline.trim();
  const primary = heroAction(input);
  const secondary = secondaryAction(input);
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
    primary || secondary
      ? `<div class="actions">
        ${primary ? `<a class="btn" href="${esc(primary.href)}"${primary.href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${esc(primary.label)}</a>` : ''}
        ${secondary ? `<a class="btn ghost" href="${esc(secondary.href)}" target="_blank" rel="noopener">${esc(secondary.label)}</a>` : ''}
      </div>`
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

  const photoBlock = photoUrl
    ? `<figure class="hero-photo"><img src="${esc(photoUrl)}" alt="${esc(headline)}" /></figure>`
    : '';

  const monogram = photoUrl
    ? ''
    : `<div class="monogram" aria-hidden="true">${esc((headline || name).slice(0, 1))}</div>`;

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
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=Noto+Serif+KR:wght@300;400;500;600&family=Noto+Sans+KR:wght@400;500;700&display=swap" rel="stylesheet" />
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
  .serif { font-family: 'Noto Serif KR', 'Cormorant Garamond', 'Apple SD Gothic Neo', serif; }

  /* ── Hero ───────────────────────────────────────────── */
  .hero { padding: 44px 26px 46px; }
  .hero.photo { padding: 0 26px 44px; }
  .hero-photo { margin: 0 -26px 30px; }
  .hero-photo img { display: block; width: 100%; aspect-ratio: 4 / 5; object-fit: cover; }
  .monogram {
    width: 88px; height: 88px; margin: 0 0 34px;
    display: flex; align-items: center; justify-content: center;
    border: 1px solid ${EDITORIAL.line};
    font-family: 'Cormorant Garamond', 'Noto Serif KR', serif;
    font-size: 38px; line-height: 1; font-weight: 500;
    color: ${tone.accentInk}; letter-spacing: 0;
  }
  .kicker {
    display: flex; align-items: center; gap: 12px; margin: 0;
    font-size: 10px; letter-spacing: 0.32em; font-weight: 600;
    color: ${tone.accentInk};
  }
  .kicker:before { content: ''; width: 26px; height: 1px; background: ${tone.accent}; display: block; }
  h1 {
    font-family: 'Noto Serif KR', 'Cormorant Garamond', serif;
    font-size: clamp(34px, 8.8vw, 56px);
    line-height: 1.18; letter-spacing: -0.035em; font-weight: 500;
    margin: 20px 0 14px; word-break: keep-all;
  }
  .tagline {
    font-family: 'Noto Serif KR', 'Cormorant Garamond', serif;
    font-size: clamp(15.5px, 3.6vw, 17.5px); line-height: 1.75;
    color: ${EDITORIAL.muted}; margin: 0; max-width: 26em; word-break: keep-all; font-weight: 400;
  }
  .rule { height: 1px; background: ${EDITORIAL.line}; margin: 34px 0 0; }
  .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 28px; }
  .btn {
    display: inline-flex; align-items: center; justify-content: center;
    min-height: 52px; padding: 0 26px; border-radius: 2px;
    background: ${EDITORIAL.ink}; color: #FFFFFF;
    font-size: 14.5px; font-weight: 600; letter-spacing: 0.02em; text-decoration: none;
  }
  .btn.ghost { background: transparent; color: ${EDITORIAL.ink}; border: 1px solid ${EDITORIAL.ink}; }

  /* ── Sections ───────────────────────────────────────── */
  section { padding: 40px 26px 42px; border-top: 1px solid ${EDITORIAL.line}; }
  .label {
    display: flex; align-items: center; gap: 12px; margin: 0 0 22px;
    font-size: 10px; letter-spacing: 0.32em; font-weight: 600;
    color: ${tone.accentInk};
  }
  .label:before { content: ''; width: 18px; height: 1px; background: ${tone.accent}; display: block; }
  .intro {
    font-family: 'Noto Serif KR', 'Cormorant Garamond', serif;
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
    margin: 0; font-family: 'Noto Serif KR', 'Cormorant Garamond', serif;
    font-size: 19px; line-height: 1.55; font-weight: 500; letter-spacing: -0.015em;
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
    margin: 0; font-family: 'Noto Serif KR', 'Cormorant Garamond', serif;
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
    .hero { padding: 34px 22px 38px; }
    .hero.photo { padding: 0 22px 36px; }
    .hero-photo { margin: 0 -22px 26px; }
    section { padding: 32px 22px 34px; }
    .foot { padding: 22px 22px 96px; }
    .actions { flex-direction: column; align-items: stretch; }
    .actions .btn { width: 100%; }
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
<body><main class="page">
  <div class="hero${photoUrl ? ' photo' : ''}">
    ${photoBlock}
    <div class="hero-body">
      ${monogram}
      <p class="kicker">${esc(tone.kicker)}</p>
      <h1>${esc(headline)}</h1>
      ${tagline ? `<p class="tagline">${esc(tagline)}</p>` : ''}
      ${actions ? `<div class="rule"></div>${actions}` : ''}
    </div>
  </div>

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
