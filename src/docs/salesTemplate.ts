/**
 * 한장 홈페이지 렌더러 (v5.1).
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
import { heroPaletteFor } from '../homepage/hero';
import type { HeroPalette } from '../homepage/hero';
import { PAPER_FONT, PASTEL, esc } from './templates';

export type { HeroPalette };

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
  /** 사장님이 이름을 붙인 본부장. 홈페이지 인사말에 쓴다. */
  directorName?: string;
  /** 자동 히어로 디자인 카드 색. 없으면 가게 정보로 자동 선택한다. */
  heroPalette?: HeroPalette;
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
  if (input.reservationEndpoint) return { href: '#reserve', label: '예약하기' };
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
  if (input.booking.trim() && !input.reservationEndpoint) {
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

function reservationHtml(input: SalesSiteInput): string {
  if (!input.reservationEndpoint) return '';
  return `<section id="reserve" class="reserve">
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
    </section>`;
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

  const photoUrl = input.photoUrl?.trim() ?? '';
  const palette =
    input.heroPalette ??
    heroPaletteFor({
      businessName: name,
      tagline,
      strengths: input.strengths,
      tone: input.tone,
    });
  const publicUrl = normalizeLink(input.publicUrl ?? '');
  const ogImage = /^https:\/\//i.test(photoUrl) ? photoUrl : '';
  const directorName = input.directorName?.trim() ?? '';
  const reservationSection = reservationHtml(input);

  const closing = copy.closing.trim()
    ? `<section class="closing-block"><p class="closing">${esc(copy.closing.trim())}</p></section>`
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
<meta name="theme-color" content="#FFFFFF" />
<meta name="description" content="${esc(tagline || copy.intro.trim() || name)}" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(tagline || copy.intro.trim() || name)}" />
${publicUrl ? `<meta property="og:url" content="${esc(publicUrl)}" />` : ''}
${ogImage ? `<meta property="og:image" content="${esc(ogImage)}" />
<meta name="twitter:card" content="summary_large_image" />` : ''}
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
  .hero-auto { background: ${palette.soft}; border-top: 10px solid ${palette.accent}; }
  .hero-auto .kicker { color: ${palette.accentInk}; }
  .hero-auto .kicker:before { background: ${palette.accent}; }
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
  .item .n { font-size: 14px; letter-spacing: 1.2px; font-weight: 700; color: #A1A1AA; padding-top: 6px; }
  .item h3 { margin: 0; font-size: 17px; font-weight: 600; letter-spacing: -0.35px; line-height: 1.45; word-break: keep-all; }
  .item p { margin: 6px 0 0; font-size: 14px; line-height: 1.75; color: #71717A; word-break: keep-all; }
  .contact { display: grid; }
  .crow { display: flex; align-items: center; gap: 14px; padding: 16px 0; border-top: 1px solid #F2F1EE; text-decoration: none; color: inherit; }
  .crow:first-child { border-top: 0; }
  .crow .k { flex: none; width: 74px; font-size: 14px; letter-spacing: 1.1px; color: #9A9AA0; }
  .crow .v { flex: 1; font-size: 14.5px; font-weight: 600; text-align: right; word-break: break-all; }
  .crow .arrow { flex: none; color: #C4C4CB; font-size: 14px; }
  .copy { flex: none; border: 1px solid #DCDCD6; background: #FFFFFF; color: #111111; font-family: inherit; font-size: 14px; font-weight: 600; padding: 6px 10px; border-radius: 8px; }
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
    .bar .who { font-size: 14px; font-weight: 700; letter-spacing: 0.2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bar .call { flex: none; display: inline-flex; align-items: center; min-height: 42px; padding: 0 20px; border-radius: 9px; background: #111111; color: #FFFFFF; font-size: 14px; font-weight: 600; text-decoration: none; }
  }
  .hero-photo { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; background: #F4F3F0; }
  .reserve-lede { font-size: 16px; line-height: 1.7; color: #3A3A40; margin: 0 0 22px; word-break: keep-all; }
  #reserve-form { display: grid; gap: 16px; }
  #reserve-form label { display: grid; gap: 7px; font-size: 15px; font-weight: 700; color: #111111; }
  #reserve-form input, #reserve-form textarea {
    width: 100%; min-height: 54px; border: 1px solid #DCDCD6; border-radius: 12px;
    background: #F7F7F5; padding: 13px 15px; font: inherit; font-size: 17px; color: #111111;
  }
  #reserve-form textarea { min-height: 92px; resize: vertical; }
  .reserve-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .reserve-button {
    min-height: 58px; border: 0; border-radius: 12px; background: #111111; color: #FFFFFF;
    font: inherit; font-size: 18px; font-weight: 700; cursor: pointer;
  }
  .reserve-button:disabled { opacity: 0.45; }
  .reserve-status { min-height: 26px; margin: 0; font-size: 16px; font-weight: 700; color: #15803D; }
  .reserve-status.error { color: #9B2C1F; }
  .hp { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0; }
  @media (max-width: 640px) { .reserve-row { grid-template-columns: 1fr; } }
  @media print {
    body { background: #FFFFFF; }
    .bar { display: none !important; }
    .page { max-width: none; box-shadow: none; }
    section { break-inside: avoid; }
  }
</style></head>
<body><div class="page">
  ${photoUrl ? `<img class="hero-photo" src="${esc(photoUrl)}" alt="${esc(name)} 대표 사진" />` : ''}
  <div class="hero${photoUrl ? '' : ' hero-auto'}">
    <div class="kicker">${esc(tone.kicker)}</div>
    <h1>${esc(headline)}</h1>
    ${tagline ? `<p class="tagline">${esc(tagline)}</p>` : ''}
    ${actions}
  </div>

  ${introSection}
  ${strengthsSection}
  ${reservationSection}
  ${contactSection}
  ${closing}

  <div class="foot"><span>© ${new Date().getFullYear()} ${esc(name)}</span><span>${directorName ? `${esc(directorName)} 본부장이 만들었어요` : 'ABI 홈페이지'}</span></div>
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

/* ------------------------------------------------------------------ *
 * 대표 이미지 카드 (발견 9) — 카톡 공유 시 사진으로 함께 보낼 1200×630 카드.
 *
 * 상호·소개·강점·연락처를 기기 안에서만 그린다 (AI·서버 없음).
 * - salesCardData: 카드에 들어갈 값 (순수 함수)
 * - renderSalesCardHtml: 미리보기·인쇄·PDF 폴백용 HTML
 * - salesCardCanvasScript: 캔버스에 그려 PNG data URL을 돌려주는 JS 문자열.
 *   네이티브는 숨은 WebView에서 실행하고(salesCard.tsx), 웹은 그대로 실행한다.
 *   Hermes에서 Function.toString을 믿을 수 없어 스크립트는 문자열로 둔다.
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
}

export function salesCardData(
  input: SalesSiteInput,
  copy?: SalesCopy,
  palette?: HeroPalette
): SalesCardData {
  const tone = TONES[input.tone];
  const hero =
    palette ??
    input.heroPalette ??
    heroPaletteFor({
      businessName: input.businessName,
      tagline: copy?.tagline || input.tagline,
      strengths: input.strengths,
      tone: input.tone,
    });
  const name = input.businessName.trim();
  const strengths = (copy?.strengths ?? [])
    .map((item) => item.title.trim())
    .filter(Boolean)
    .slice(0, 3);
  return {
    kicker: tone.kicker,
    title: copy?.headline.trim() || name || '내 가게',
    tagline: copy?.tagline.trim() || input.tagline.trim(),
    strengths:
      strengths.length > 0
        ? strengths
        : input.strengths.map((item) => item.trim()).filter(Boolean).slice(0, 3),
    contacts: contactRows(input).map((row) => ({ label: row.label, value: row.value })),
    accent: hero.accent,
    accentInk: hero.accentInk,
    soft: hero.soft,
  };
}

export function renderSalesCardHtml(input: SalesSiteInput, copy?: SalesCopy): string {
  const card = salesCardData(input, copy);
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
  body { font-family: ${PAPER_FONT}; background: #F4F3F0; color: #111111; }
  .card { width: 1200px; height: 630px; max-width: 100vw; background: ${card.soft}; padding: 56px 64px; display: flex; flex-direction: column; border-top: 14px solid ${card.accent}; }
  .kicker { font-size: 15px; letter-spacing: 3px; font-weight: 700; color: ${card.accentInk}; text-transform: uppercase; }
  h1 { font-size: 64px; line-height: 1.15; letter-spacing: -1.5px; margin: 18px 0 12px; word-break: keep-all; }
  .tagline { font-size: 30px; line-height: 1.5; color: #3A3A40; margin: 0 0 28px; word-break: keep-all; }
  .item { display: flex; gap: 16px; font-size: 27px; font-weight: 600; padding: 9px 0; border-top: 1px solid #F2F1EE; word-break: keep-all; }
  .item .n { color: ${card.accentInk}; font-size: 18px; font-weight: 700; padding-top: 8px; }
  .contact { margin-top: auto; display: flex; flex-wrap: wrap; gap: 10px 36px; border-top: 1px solid #EFEFEB; padding-top: 22px; }
  .crow { display: flex; gap: 12px; font-size: 24px; }
  .crow .k { color: #9A9AA0; font-size: 19px; padding-top: 4px; }
  .crow .v { font-weight: 700; word-break: break-all; }
  @page { size: 1200px 630px; margin: 0; }
  @media print { body { background: #FFFFFF; } .card { max-width: none; } }
</style></head>
<body><div class="card">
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
  var W = 1200, H = 630, PAD = 64;
  var canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  var ctx = canvas.getContext('2d');
  var font = function (weight, size) {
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
  ctx.fillStyle = data.soft || '#FFFFFF'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = data.accent; ctx.fillRect(0, 0, W, 14);
  var y = 86;
  ctx.fillStyle = data.accentInk; ctx.font = font('700', 17);
  ctx.fillText(data.kicker, PAD, y); y += 30;
  ctx.fillStyle = '#111111'; ctx.font = font('700', 66);
  var titleLines = wrap(data.title, W - PAD * 2, 2);
  for (var t = 0; t < titleLines.length; t++) { y += 74; ctx.fillText(titleLines[t], PAD, y); }
  if (data.tagline) {
    ctx.fillStyle = '#3A3A40'; ctx.font = font('400', 31);
    var tagLines = wrap(data.tagline, W - PAD * 2, 2);
    for (var g = 0; g < tagLines.length; g++) { y += 46; ctx.fillText(tagLines[g], PAD, y); }
  }
  y += 26;
  ctx.font = font('600', 28);
  for (var s = 0; s < data.strengths.length && s < 3; s++) {
    y += 30;
    ctx.strokeStyle = '#F2F1EE'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(PAD, y - 34); ctx.lineTo(W - PAD, y - 34); ctx.stroke();
    ctx.fillStyle = data.accentInk; ctx.font = font('700', 19);
    ctx.fillText('0' + (s + 1), PAD, y);
    ctx.fillStyle = '#111111'; ctx.font = font('600', 28);
    var sLines = wrap(data.strengths[s], W - PAD * 2 - 56, 1);
    ctx.fillText(sLines[0] || '', PAD + 56, y);
    y += 22;
  }
  if (data.contacts.length > 0) {
    var cy = H - 56;
    ctx.strokeStyle = '#EFEFEB';
    ctx.beginPath(); ctx.moveTo(PAD, cy - 44); ctx.lineTo(W - PAD, cy - 44); ctx.stroke();
    var x = PAD;
    for (var c = 0; c < data.contacts.length && c < 4; c++) {
      ctx.fillStyle = '#9A9AA0'; ctx.font = font('400', 20);
      var label = data.contacts[c].label;
      ctx.fillText(label, x, cy);
      x += ctx.measureText(label).width + 12;
      ctx.fillStyle = '#111111'; ctx.font = font('700', 25);
      var value = data.contacts[c].value;
      if (x + ctx.measureText(value).width > W - PAD) break;
      ctx.fillText(value, x, cy);
      x += ctx.measureText(value).width + 40;
    }
  }
  return canvas.toDataURL('image/png');
})()`;
}
