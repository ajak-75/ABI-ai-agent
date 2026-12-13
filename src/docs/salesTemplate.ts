/**
 * 1페이지 영업 사이트 렌더러 (v4.1).
 *
 * Pure module: no AI, no store, no React — it takes the owner's four answers
 * plus the copy and returns one standalone HTML document that a customer can
 * open on a phone, print, or receive as a file. Keeping it pure lets the
 * offline test suite render and inspect the page without a device.
 *
 * Design: white paper, one charcoal ink, hairlines and whitespace. The only
 * colour is one pastel accent chosen by the industry tone, used for a dot, a
 * rule and the item numbers.
 */

import type { SalesTone } from '../store/types';
import { PAPER_FONT, PASTEL, esc } from './templates';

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
  accent: string;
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
    accent: PASTEL.peach,
    accentInk: PASTEL.peachInk,
    kicker: '매장 · 음식점',
    strengthsLabel: '이 가게를 고르는 이유',
    cta: '전화 주문 · 문의',
  },
  teacher: {
    accent: PASTEL.sky,
    accentInk: PASTEL.skyInk,
    kicker: '강사 · 클래스',
    strengthsLabel: '수업에서 얻어 가는 것',
    cta: '수업 문의하기',
  },
  b2b: {
    accent: PASTEL.mint,
    accentInk: PASTEL.mintInk,
    kicker: '영업 · B2B',
    strengthsLabel: '우리가 하는 일',
    cta: '상담 · 제안 요청',
  },
  pro: {
    accent: PASTEL.lavender,
    accentInk: PASTEL.lavenderInk,
    kicker: '전문직 · 서비스',
    strengthsLabel: '업무 분야',
    cta: '상담 예약하기',
  },
};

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

export function renderSalesSite(input: SalesSiteInput, copy: SalesCopy): string {
  const tone = TONES[input.tone];
  const name = input.businessName.trim();
  const headline = copy.headline.trim() || name;
  const tagline = copy.tagline.trim();
  const primary = heroAction(input);
  const secondary = secondaryAction(input);
  const rows = contactRows(input);
  const strengths = copy.strengths.filter((item) => item.title.trim()).slice(0, 3);

  const introSection = copy.intro.trim()
    ? `<section>
      <div class="label">소개</div>
      <p class="intro">${esc(copy.intro.trim())}</p>
    </section>`
    : '';

  const strengthsSection =
    strengths.length > 0
      ? `<section>
      <div class="label">${esc(tone.strengthsLabel)}</div>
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

  const title = tagline ? `${name} — ${tagline}` : name;

  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="theme-color" content="#FFFFFF" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(tagline || copy.intro.trim() || name)}" />
<title>${esc(title)}</title>
<style>
  * { box-sizing: border-box; -webkit-text-size-adjust: 100%; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: ${PAPER_FONT};
    background: #F4F3F0;
    color: #111111;
    font-size: 15px;
    line-height: 1.7;
    -webkit-font-smoothing: antialiased;
  }
  .page { background: #FFFFFF; max-width: 760px; margin: 0 auto; min-height: 100vh; }
  .hero { padding: 62px 26px 46px; }
  .kicker { display: flex; align-items: center; gap: 10px; font-size: 9.5px; letter-spacing: 2.2px; font-weight: 700; text-transform: uppercase; color: ${tone.accentInk}; }
  .kicker:before { content: ''; width: 22px; height: 1px; background: ${tone.accent}; display: block; }
  h1 { font-size: clamp(32px, 7.6vw, 52px); line-height: 1.14; letter-spacing: -1.6px; font-weight: 600; margin: 22px 0 16px; word-break: keep-all; }
  .tagline { font-size: clamp(15px, 3.4vw, 17.5px); line-height: 1.68; color: #3A3A40; margin: 0; max-width: 26em; word-break: keep-all; }
  .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 32px; }
  .btn { display: inline-flex; align-items: center; justify-content: center; min-height: 50px; padding: 0 26px; border-radius: 10px; background: #111111; color: #FFFFFF; font-size: 14.5px; font-weight: 600; letter-spacing: 0.2px; text-decoration: none; }
  .btn.ghost { background: #FFFFFF; color: #111111; border: 1px solid #DCDCD6; }
  section { padding: 42px 26px; border-top: 1px solid #EFEFEB; }
  .label { display: flex; align-items: center; gap: 10px; font-size: 9.5px; letter-spacing: 2.2px; font-weight: 700; text-transform: uppercase; color: #9A9AA0; margin-bottom: 24px; }
  .label:before { content: ''; width: 16px; height: 1px; background: ${tone.accent}; display: block; }
  .intro { font-size: 15.5px; line-height: 1.85; color: #2C2C32; margin: 0; max-width: 30em; word-break: keep-all; }
  .strong { display: grid; }
  .item { display: grid; grid-template-columns: 38px 1fr; gap: 12px; padding: 20px 0; border-top: 1px solid #F2F1EE; }
  .item:first-child { border-top: 0; padding-top: 0; }
  .item:last-child { padding-bottom: 0; }
  .item .n { font-size: 10px; letter-spacing: 1.2px; font-weight: 700; color: #A1A1AA; padding-top: 6px; }
  .item h3 { margin: 0; font-size: 17px; font-weight: 600; letter-spacing: -0.35px; line-height: 1.45; word-break: keep-all; }
  .item p { margin: 6px 0 0; font-size: 13.5px; line-height: 1.75; color: #71717A; word-break: keep-all; }
  .contact { display: grid; }
  .crow { display: flex; align-items: center; gap: 14px; padding: 16px 0; border-top: 1px solid #F2F1EE; text-decoration: none; color: inherit; }
  .crow:first-child { border-top: 0; }
  .crow .k { flex: none; width: 74px; font-size: 11px; letter-spacing: 1.1px; color: #9A9AA0; }
  .crow .v { flex: 1; font-size: 14.5px; font-weight: 600; text-align: right; word-break: break-all; }
  .crow .arrow { flex: none; color: #C4C4CB; font-size: 12px; }
  .copy { flex: none; border: 1px solid #DCDCD6; background: #FFFFFF; color: #111111; font-family: inherit; font-size: 11px; font-weight: 600; padding: 6px 10px; border-radius: 8px; }
  .copy:active { background: #F7F7F5; }
  .closing-block { padding-bottom: 54px; }
  .closing { margin: 0; font-size: 15px; line-height: 1.8; color: #2C2C32; word-break: keep-all; }
  .foot { padding: 26px 26px 40px; border-top: 1px solid #EFEFEB; display: flex; justify-content: space-between; gap: 12px; font-size: 9.5px; letter-spacing: 0.4px; color: #A1A1AA; }
  .bar { display: none; }
  @media (max-width: 640px) {
    .hero { padding: 46px 22px 36px; }
    section { padding: 34px 22px; }
    .foot { padding: 22px 22px 96px; }
    .actions .btn { flex: 1 1 auto; }
    .bar {
      display: flex; position: fixed; left: 0; right: 0; bottom: 0;
      align-items: center; justify-content: space-between; gap: 14px;
      padding: 10px 18px calc(10px + env(safe-area-inset-bottom));
      background: rgba(255, 255, 255, 0.97); border-top: 1px solid #EFEFEB;
      backdrop-filter: blur(8px);
    }
    .bar .who { font-size: 12px; font-weight: 700; letter-spacing: 0.2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bar .call { flex: none; display: inline-flex; align-items: center; min-height: 42px; padding: 0 20px; border-radius: 9px; background: #111111; color: #FFFFFF; font-size: 13.5px; font-weight: 600; text-decoration: none; }
  }
  @media print {
    body { background: #FFFFFF; }
    .bar { display: none !important; }
    .page { max-width: none; box-shadow: none; }
    section { break-inside: avoid; }
  }
</style></head>
<body><div class="page">
  <div class="hero">
    <div class="kicker">${esc(tone.kicker)}</div>
    <h1>${esc(headline)}</h1>
    ${tagline ? `<p class="tagline">${esc(tagline)}</p>` : ''}
    ${actions}
  </div>

  ${introSection}
  ${strengthsSection}
  ${contactSection}
  ${closing}

  <div class="foot"><span>© ${new Date().getFullYear()} ${esc(name)}</span><span>1PAGE SALES SITE</span></div>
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
