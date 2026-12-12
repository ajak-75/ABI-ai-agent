/**
 * 문서·제작 스튜디오의 HTML 렌더러 (v4.0).
 *
 * Every template is a complete standalone HTML document: no remote assets, no
 * fonts to download, works offline in the app's WebView and prints to A4 /
 * 16:9 PDF through expo-print. Colours follow the v4 pastel palette.
 */

export const PAPER_FONT =
  "'Pretendard', 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', system-ui, sans-serif";

export const PASTEL = {
  peach: '#FADCD9',
  peachInk: '#5C2B29',
  sky: '#D6E8FA',
  skyInk: '#1E3F5E',
  mint: '#D5EFE3',
  mintInk: '#1B4D3E',
  lavender: '#E6DDF7',
  lavenderInk: '#3D2C5E',
  butter: '#FAF0CA',
  butterInk: '#594A1E',
  charcoal: '#1A1A1A',
  paper: '#FFFDFB',
  ink: '#141414',
  muted: '#6B6B70',
  faint: '#9A9AA0',
  line: '#E6E2DA',
} as const;

export function esc(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** "19,900원" — Korean money formatting without Intl surprises. */
export function won(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '협의';
  return `${Math.round(value).toLocaleString('ko-KR')}원`;
}

const BASE_CSS = `
  * { box-sizing: border-box; -webkit-text-size-adjust: 100%; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: ${PAPER_FONT};
    background: #F2F0EC;
    color: ${PASTEL.ink};
    font-size: 14px;
    line-height: 1.65;
    -webkit-font-smoothing: antialiased;
  }
  .sheet {
    background: ${PASTEL.paper};
    width: 100%;
    max-width: 820px;
    margin: 0 auto;
    padding: 44px 40px 60px;
    min-height: 100vh;
  }
  .doc-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid ${PASTEL.ink}; padding-bottom: 14px; }
  .brand { font-size: 12px; letter-spacing: 3px; font-weight: 700; color: ${PASTEL.muted}; text-transform: uppercase; }
  .docno { font-size: 11px; color: ${PASTEL.faint}; text-align: right; letter-spacing: .3px; }
  h1 { font-size: 30px; line-height: 1.25; letter-spacing: -1px; margin: 26px 0 4px; font-weight: 700; }
  .subtitle { font-size: 12.5px; color: ${PASTEL.muted}; margin: 0 0 22px; letter-spacing: .2px; }
  .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 22px; border: 1px solid ${PASTEL.line}; background: #FBF9F5; padding: 16px 18px; border-radius: 10px; margin-bottom: 26px; }
  .meta-item { display: flex; gap: 8px; font-size: 12px; line-height: 1.5; }
  .meta-item dt { color: ${PASTEL.faint}; min-width: 62px; margin: 0; }
  .meta-item dd { margin: 0; color: ${PASTEL.ink}; font-weight: 600; }
  .meta-item dd span { font-weight: 400; color: ${PASTEL.muted}; }
  section.block { margin: 0 0 22px; }
  section.block h2 { font-size: 14.5px; font-weight: 700; letter-spacing: -.2px; margin: 0 0 8px; padding-left: 10px; border-left: 3px solid ${PASTEL.peach}; }
  section.block p { margin: 0 0 7px; font-size: 13px; line-height: 1.75; color: #2B2B2E; }
  .table-wrap { overflow-x: auto; margin: 8px 0 20px; }
  table.items { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  table.items thead th { background: ${PASTEL.ink}; color: #fff; font-weight: 600; padding: 9px 10px; text-align: left; letter-spacing: .2px; white-space: nowrap; }
  table.items tbody td { border-bottom: 1px solid ${PASTEL.line}; padding: 10px; vertical-align: top; }
  table.items tbody tr:nth-child(even) td { background: #FBFAF7; }
  table.items td.num, table.items th.num { text-align: right; white-space: nowrap; }
  .totals { display: flex; justify-content: flex-end; margin: 4px 0 22px; }
  .totals table { border-collapse: collapse; min-width: 290px; font-size: 13px; }
  .totals td { padding: 6px 10px; }
  .totals td.label { color: ${PASTEL.muted}; text-align: right; }
  .totals td.value { text-align: right; font-weight: 600; white-space: nowrap; }
  .totals tr.grand td { border-top: 2px solid ${PASTEL.ink}; font-size: 16px; font-weight: 700; padding-top: 10px; }
  .notes { border: 1px solid ${PASTEL.line}; border-radius: 10px; padding: 14px 16px; background: #FBFAF7; margin-bottom: 24px; }
  .notes h3 { margin: 0 0 6px; font-size: 11px; letter-spacing: 1.4px; color: ${PASTEL.faint}; font-weight: 700; }
  .notes ul { margin: 0; padding-left: 17px; }
  .notes li { font-size: 11.8px; line-height: 1.7; color: ${PASTEL.muted}; }
  .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 34px; }
  .sign { border: 1px solid ${PASTEL.line}; border-radius: 10px; padding: 14px; text-align: center; }
  .sign .label { font-size: 10px; letter-spacing: 1.2px; color: ${PASTEL.faint}; }
  .sign .line { margin-top: 30px; border-top: 1px solid #BDB8AE; padding-top: 6px; font-size: 10.5px; color: ${PASTEL.faint}; }
  .doc-foot { margin-top: 34px; padding-top: 12px; border-top: 1px solid ${PASTEL.line}; font-size: 9.5px; color: ${PASTEL.faint}; display: flex; justify-content: space-between; gap: 10px; letter-spacing: .2px; }
  .stamp { display: inline-block; margin-top: 16px; border: 1px solid ${PASTEL.line}; color: ${PASTEL.faint}; font-size: 10px; letter-spacing: .8px; padding: 4px 10px; border-radius: 999px; }
  @media (max-width: 560px) {
    .sheet { padding: 28px 20px 44px; }
    h1 { font-size: 23px; }
    .meta-grid { grid-template-columns: 1fr; }
    .signatures { grid-template-columns: 1fr; }
    /* 견적·발주·명세 표는 좁은 화면에서 카드형으로: 오른쪽이 잘리지 않는다.
       품목 칸은 전체 폭 제목, 나머지 칸은 "라벨 · 값" 줄로 쌓인다.
       No·규격처럼 hide-mobile 칸은 숨긴다. 인쇄(A4)는 아래 print 규칙이
       원래 표로 되돌린다. */
    .table-wrap { overflow-x: visible; }
    table.items, table.items tbody, table.items tr, table.items td { display: block; width: 100%; }
    table.items thead { display: none; }
    table.items tbody tr {
      border: 1px solid ${PASTEL.line};
      border-radius: 12px;
      padding: 6px 14px 10px;
      margin-bottom: 10px;
      background: #FBFAF7;
    }
    table.items tbody td {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 16px;
      padding: 7px 0;
      border-bottom: 1px solid ${PASTEL.line};
      font-size: 13.5px;
      text-align: right;
      word-break: keep-all;
    }
    table.items tbody td:last-child { border-bottom: 0; }
    table.items tbody td::before {
      content: attr(data-label);
      flex: none;
      color: ${PASTEL.faint};
      font-size: 11.5px;
      letter-spacing: .4px;
      text-align: left;
    }
    table.items tbody td.cell-title {
      display: block;
      text-align: left;
      font-size: 16px;
      font-weight: 700;
      line-height: 1.45;
      padding: 10px 0 8px;
    }
    table.items tbody td.cell-title::before { content: none; }
    table.items tbody td.hide-mobile { display: none; }
    .totals { justify-content: stretch; }
    .totals table { min-width: 0; width: 100%; }
  }
  @page { size: A4; margin: 12mm; }
  @media print {
    body { background: #fff; }
    .sheet { max-width: none; box-shadow: none; padding: 0; min-height: 0; }
    section.block { break-inside: avoid; }
    /* 인쇄는 화면 폭과 무관하게 A4 표 그대로 (모바일 카드형 해제). */
    .table-wrap { overflow-x: visible; }
    table.items { display: table; break-inside: auto; }
    table.items thead { display: table-header-group; }
    table.items tbody { display: table-row-group; }
    table.items tbody tr { display: table-row; border: 0; padding: 0; margin: 0; background: none; }
    table.items tbody td {
      display: table-cell;
      width: auto;
      padding: 10px;
      border-bottom: 1px solid ${PASTEL.line};
      font-size: 12.5px;
      text-align: left;
    }
    table.items tbody td.num { text-align: right; }
    table.items tbody td::before { content: none; }
    table.items tbody td.cell-title { display: table-cell; font-size: 12.5px; font-weight: 400; padding: 10px; }
    table.items tbody td.hide-mobile { display: table-cell; }
    .totals { justify-content: flex-end; }
    .totals table { min-width: 290px; width: auto; }
  }
`;

export interface OfficeMeta {
  brand: string;
  docLabel: string;
  docNo: string;
  dateText: string;
  title: string;
  subtitle?: string;
  meta: Array<[string, string]>;
  blocks: Array<{ title: string; paragraphs: string[] }>;
  table?: {
    head: string[];
    rows: string[][];
    numericColumns?: number[];
    caption?: string;
    /** 모바일 카드형에서 전체 폭 제목으로 보여줄 칸 (예: 품목). */
    titleColumn?: number;
    /** 모바일 카드형에서 숨길 칸 (예: No·규격). 인쇄에서는 그대로 보인다. */
    hideOnMobileColumns?: number[];
  } | null;
  totals?: Array<{ label: string; value: string; grand?: boolean }>;
  notes?: string[];
  signatures?: Array<{ label: string; name: string; role: string }>;
  footer?: string;
}

export function renderOfficeDocument(input: OfficeMeta): string {
  const metaHtml = input.meta
    .map(
      ([term, value]) =>
        `<div class="meta-item"><dt>${esc(term)}</dt><dd>${esc(value)}</dd></div>`
    )
    .join('');

  const blocksHtml = input.blocks
    .map(
      (block) =>
        `<section class="block"><h2>${esc(block.title)}</h2>${block.paragraphs
          .map((paragraph) => `<p>${esc(paragraph)}</p>`)
          .join('')}</section>`
    )
    .join('');

  const tableHtml = input.table
    ? `<div class="table-wrap"><table class="items"><thead><tr>${input.table.head
        .map(
          (head, index) =>
            `<th${(input.table?.numericColumns ?? []).includes(index) ? ' class="num"' : ''}>${esc(head)}</th>`
        )
        .join('')}</tr></thead><tbody>${input.table.rows
        .map(
          (row) =>
            `<tr>${row
              .map((cell, index) => {
                const classes = [
                  (input.table?.numericColumns ?? []).includes(index) ? 'num' : '',
                  input.table?.titleColumn === index ? 'cell-title' : '',
                  (input.table?.hideOnMobileColumns ?? []).includes(index)
                    ? 'hide-mobile'
                    : '',
                ]
                  .filter(Boolean)
                  .join(' ');
                const label = input.table?.head[index] ?? '';
                return `<td${classes ? ` class="${classes}"` : ''} data-label="${esc(label)}">${esc(cell)}</td>`;
              })
              .join('')}</tr>`
        )
        .join('')}</tbody></table></div>`
    : '';

  const totalsHtml =
    input.totals && input.totals.length > 0
      ? `<div class="totals"><table>${input.totals
          .map(
            (row) =>
              `<tr${row.grand ? ' class="grand"' : ''}><td class="label">${esc(row.label)}</td><td class="value">${esc(row.value)}</td></tr>`
          )
          .join('')}</table></div>`
      : '';

  const notesHtml =
    input.notes && input.notes.length > 0
      ? `<div class="notes"><h3>안내 · 특약</h3><ul>${input.notes
          .map((note) => `<li>${esc(note)}</li>`)
          .join('')}</ul></div>`
      : '';

  const signaturesHtml =
    input.signatures && input.signatures.length > 0
      ? `<div class="signatures">${input.signatures
          .map(
            (sign) =>
              `<div class="sign"><div class="label">${esc(sign.label)}</div><div class="line">${esc(sign.name)} · ${esc(sign.role)}</div></div>`
          )
          .join('')}</div>`
      : '';

  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(input.title)}</title><style>${BASE_CSS}</style></head>
<body><div class="sheet">
  <div class="doc-head"><div class="brand">${esc(input.brand)}</div><div class="docno">${esc(input.docLabel)} · ${esc(input.docNo)}<br />${esc(input.dateText)}</div></div>
  <h1>${esc(input.title)}</h1>
  ${input.subtitle ? `<p class="subtitle">${esc(input.subtitle)}</p>` : ''}
  <dl class="meta-grid">${metaHtml}</dl>
  ${blocksHtml}
  ${tableHtml}
  ${totalsHtml}
  ${notesHtml}
  ${signaturesHtml}
  <div class="stamp">ABI DOCUMENT STUDIO</div>
  <div class="doc-foot"><span>${esc(input.footer ?? 'ABI 문서 스튜디오에서 생성한 문서입니다.')}</span><span>${esc(input.brand)}</span></div>
</div></body></html>`;
}

export interface DetailPageInput {
  brand: string;
  productName: string;
  tagline: string;
  category: string;
  priceText: string;
  priceNote: string;
  benefits: Array<{ title: string; body: string }>;
  specs: Array<{ label: string; value: string }>;
  faqs: Array<{ q: string; a: string }>;
  story: string[];
  cta: string;
}

export function renderDetailPage(input: DetailPageInput): string {
  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(input.productName)}</title>
<style>
  * { box-sizing: border-box; -webkit-text-size-adjust: 100%; }
  html, body { margin: 0; padding: 0; }
  body { font-family: ${PAPER_FONT}; background: #F3F1ED; color: ${PASTEL.ink}; line-height: 1.65; font-size: 14px; }
  .phone { max-width: 480px; margin: 0 auto; background: #fff; min-height: 100vh; padding-bottom: 92px; box-shadow: 0 0 40px rgba(0,0,0,.06); }
  .topbar { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; border-bottom: 1px solid #F0EDE7; font-size: 11px; color: ${PASTEL.faint}; letter-spacing: .6px; }
  .hero { margin: 0; padding: 38px 22px 30px; background: linear-gradient(135deg, ${PASTEL.peach} 0%, ${PASTEL.butter} 52%, ${PASTEL.mint} 100%); position: relative; overflow: hidden; }
  .hero:after { content: ''; position: absolute; width: 220px; height: 220px; border-radius: 50%; background: rgba(255,255,255,.38); right: -70px; top: -80px; }
  .hero .category { font-size: 10.5px; letter-spacing: 2px; color: ${PASTEL.peachInk}; font-weight: 700; text-transform: uppercase; }
  .hero h1 { font-size: 29px; line-height: 1.28; letter-spacing: -1px; margin: 12px 0 8px; color: #221B18; position: relative; z-index: 1; }
  .hero p { margin: 0; font-size: 13px; color: #4A3B34; position: relative; z-index: 1; }
  .price-row { display: flex; align-items: baseline; gap: 8px; padding: 18px 22px 4px; }
  .price-row .price { font-size: 24px; font-weight: 700; letter-spacing: -.5px; }
  .price-row .note { font-size: 11px; color: ${PASTEL.faint}; }
  .section { padding: 24px 22px 4px; }
  .section h2 { font-size: 16px; font-weight: 700; letter-spacing: -.4px; margin: 0 0 12px; padding-left: 11px; border-left: 3px solid ${PASTEL.peach}; }
  .section h2 em { font-style: normal; color: ${PASTEL.faint}; font-size: 10px; letter-spacing: 1.5px; display: block; font-weight: 600; margin-bottom: 2px; }
  .benefit { display: flex; gap: 11px; padding: 11px 0; border-bottom: 1px solid #F2EFE9; }
  .benefit .dot { flex: none; width: 30px; height: 30px; border-radius: 50%; background: ${PASTEL.mint}; color: ${PASTEL.mintInk}; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; }
  .benefit h3 { margin: 0 0 2px; font-size: 13.5px; font-weight: 700; }
  .benefit p { margin: 0; font-size: 12.3px; color: ${PASTEL.muted}; line-height: 1.6; }
  .story p { margin: 0 0 10px; font-size: 13px; color: #34343A; line-height: 1.8; }
  table.spec { width: 100%; border-collapse: collapse; font-size: 12.3px; }
  table.spec th, table.spec td { border-bottom: 1px solid #F0EDE7; padding: 9px 4px; text-align: left; vertical-align: top; }
  table.spec th { width: 34%; color: ${PASTEL.faint}; font-weight: 600; }
  details.faq { border-bottom: 1px solid #F0EDE7; padding: 12px 0; }
  details.faq summary { font-size: 13px; font-weight: 600; cursor: pointer; list-style: none; display: flex; justify-content: space-between; gap: 10px; }
  details.faq summary::-webkit-details-marker { display: none; }
  details.faq summary:after { content: '+'; color: ${PASTEL.faint}; font-weight: 400; }
  details.faq[open] summary:after { content: '−'; }
  details.faq p { margin: 8px 0 0; font-size: 12.3px; color: ${PASTEL.muted}; line-height: 1.7; }
  .cta { position: fixed; left: 50%; transform: translateX(-50%); bottom: 0; width: 100%; max-width: 480px; padding: 12px 16px 18px; background: rgba(255,255,255,.94); border-top: 1px solid #F0EDE7; backdrop-filter: blur(8px); }
  .cta button { width: 100%; border: 0; background: ${PASTEL.charcoal}; color: #fff; font-family: inherit; font-size: 15px; font-weight: 700; letter-spacing: .2px; padding: 15px; border-radius: 12px; }
  .foot { padding: 22px 22px 10px; font-size: 10px; color: ${PASTEL.faint}; text-align: center; letter-spacing: .3px; }
  @media print { body { background: #fff; } .phone { box-shadow: none; max-width: none; } .cta { display: none; } }
</style></head>
<body><div class="phone">
  <div class="topbar"><span>${esc(input.brand)}</span><span>${esc(input.category)}</span></div>
  <div class="hero">
    <div class="category">${esc(input.category)}</div>
    <h1>${esc(input.productName)}</h1>
    <p>${esc(input.tagline)}</p>
  </div>
  <div class="price-row"><span class="price">${esc(input.priceText)}</span><span class="note">${esc(input.priceNote)}</span></div>

  <div class="section"><h2><em>WHY</em>이 제품을 골라야 하는 이유</h2>
    ${input.benefits
      .map(
        (benefit, index) =>
          `<div class="benefit"><div class="dot">0${index + 1}</div><div><h3>${esc(benefit.title)}</h3><p>${esc(benefit.body)}</p></div></div>`
      )
      .join('')}
  </div>

  <div class="section story"><h2><em>STORY</em>만든 사람의 이야기</h2>
    ${input.story.map((paragraph) => `<p>${esc(paragraph)}</p>`).join('')}
  </div>

  <div class="section"><h2><em>DETAIL</em>제품 정보</h2>
    <table class="spec"><tbody>${input.specs
      .map((spec) => `<tr><th>${esc(spec.label)}</th><td>${esc(spec.value)}</td></tr>`)
      .join('')}</tbody></table>
  </div>

  <div class="section"><h2><em>FAQ</em>자주 묻는 질문</h2>
    ${input.faqs
      .map(
        (faq) =>
          `<details class="faq"><summary>${esc(faq.q)}</summary><p>${esc(faq.a)}</p></details>`
      )
      .join('')}
  </div>

  <div class="foot">이 상세페이지는 ${esc(input.brand)}의 ABI 문서 스튜디오에서 만들었습니다.<br />가격·배송·재고는 판매처 기준으로 최종 확인하세요.</div>
  <div class="cta"><button type="button">${esc(input.cta)}</button></div>
</div></body></html>`;
}

export interface Slide {
  title: string;
  kicker?: string;
  bullets: string[];
  note?: string;
}

export function renderDeck(brand: string, topic: string, slides: Slide[]): string {
  const slideHtml = slides
    .map((slide, index) => {
      const cover = index === 0;
      const closing = index === slides.length - 1;
      const cls = cover ? 'slide cover' : closing ? 'slide closing' : 'slide';
      return `<section class="${cls}">
        <div class="slide-inner">
          <div class="kicker">${esc(slide.kicker ?? (cover ? brand : `0${index + 1}`))}</div>
          <h2>${esc(slide.title)}</h2>
          <ul>${slide.bullets.map((bullet) => `<li>${esc(bullet)}</li>`).join('')}</ul>
          ${slide.note ? `<p class="note">${esc(slide.note)}</p>` : ''}
        </div>
        <div class="slide-num">${index + 1} / ${slides.length}</div>
      </section>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(topic)} — 발표자료</title>
<style>
  * { box-sizing: border-box; -webkit-text-size-adjust: 100%; }
  html, body { margin: 0; padding: 0; background: #111; }
  body { font-family: ${PAPER_FONT}; color: ${PASTEL.ink}; }
  .deck { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; height: 100vh; scrollbar-width: none; }
  .deck::-webkit-scrollbar { display: none; }
  .slide { flex: 0 0 100%; scroll-snap-align: start; position: relative; background: ${PASTEL.paper}; display: flex; align-items: center; justify-content: center; padding: 8vh 7vw; }
  .slide-inner { width: 100%; max-width: 960px; }
  .kicker { font-size: 11px; letter-spacing: 2.6px; font-weight: 700; color: ${PASTEL.peachInk}; text-transform: uppercase; margin-bottom: 18px; }
  h2 { font-size: clamp(22px, 4.4vw, 46px); line-height: 1.22; letter-spacing: -1.2px; margin: 0 0 24px; font-weight: 700; }
  ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 12px; }
  li { position: relative; padding-left: 22px; font-size: clamp(13px, 1.7vw, 18px); line-height: 1.55; color: #33333A; }
  li:before { content: ''; position: absolute; left: 2px; top: .55em; width: 7px; height: 7px; border-radius: 50%; background: ${PASTEL.peach}; }
  .note { margin: 26px 0 0; font-size: 11px; color: ${PASTEL.faint}; letter-spacing: .3px; }
  .slide.cover { background: ${PASTEL.charcoal}; color: #fff; }
  .slide.cover h2 { font-size: clamp(28px, 6vw, 64px); letter-spacing: -2px; }
  .slide.cover .kicker { color: #C9C4BA; }
  .slide.cover li { color: #DCD8D0; }
  .slide.cover li:before { background: ${PASTEL.butter}; }
  .slide.closing { background: ${PASTEL.peach}; }
  .slide.closing h2 { color: ${PASTEL.peachInk}; }
  .slide.closing li:before { background: ${PASTEL.peachInk}; }
  .slide-num { position: absolute; right: 4vw; bottom: 3vh; font-size: 10px; letter-spacing: 1.4px; color: ${PASTEL.faint}; }
  .slide.cover .slide-num { color: #8A857C; }
  .nav { position: fixed; left: 0; right: 0; bottom: 0; display: flex; justify-content: center; gap: 10px; padding: 10px; pointer-events: none; }
  .nav button { pointer-events: auto; border: 0; background: rgba(255,255,255,.9); color: #111; border-radius: 999px; width: 40px; height: 40px; font-size: 17px; box-shadow: 0 2px 10px rgba(0,0,0,.18); font-family: inherit; }
  .nav button:disabled { opacity: .3; }
  @media (max-width: 620px) { .slide { padding: 9vh 8vw 14vh; } .slide-inner { max-width: none; } }
  @page { size: 297mm 167mm; margin: 0; }
  @media print {
    html, body { background: #fff; }
    .nav { display: none; }
    .deck { display: block; height: auto; overflow: visible; }
    .slide { width: 297mm; height: 167mm; page-break-after: always; break-after: page; padding: 22mm 20mm; }
  }
</style></head>
<body>
<div class="deck" id="deck">${slideHtml}</div>
<div class="nav"><button type="button" id="prev" aria-label="이전 슬라이드">‹</button><button type="button" id="next" aria-label="다음 슬라이드">›</button></div>
<script>
  (function () {
    var deck = document.getElementById('deck');
    var slides = deck.querySelectorAll('.slide');
    var prev = document.getElementById('prev');
    var next = document.getElementById('next');
    function index() { return Math.round(deck.scrollLeft / deck.clientWidth); }
    function go(step) {
      var target = Math.min(slides.length - 1, Math.max(0, index() + step));
      deck.scrollTo({ left: target * deck.clientWidth, behavior: 'smooth' });
    }
    function sync() { prev.disabled = index() <= 0; next.disabled = index() >= slides.length - 1; }
    prev.addEventListener('click', function () { go(-1); });
    next.addEventListener('click', function () { go(1); });
    deck.addEventListener('scroll', sync);
    window.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowRight' || event.key === 'PageDown') go(1);
      if (event.key === 'ArrowLeft' || event.key === 'PageUp') go(-1);
    });
    sync();
  })();
</script>
</body></html>`;
}

export interface CardNewsCard {
  title: string;
  body: string;
  kicker?: string;
}

export function renderCardNews(brand: string, topic: string, cards: CardNewsCard[]): string {
  const tones = [PASTEL.peach, PASTEL.sky, PASTEL.mint, PASTEL.lavender, PASTEL.butter, PASTEL.peach, PASTEL.sky];
  const inks = [PASTEL.peachInk, PASTEL.skyInk, PASTEL.mintInk, PASTEL.lavenderInk, PASTEL.butterInk, PASTEL.peachInk, PASTEL.skyInk];
  const cardsHtml = cards
    .map(
      (card, index) => `<article class="card" style="background:${tones[index % tones.length]};color:${inks[index % inks.length]}">
        <div class="card-top"><span class="brand">${esc(brand)}</span><span class="count">${index + 1} / ${cards.length}</span></div>
        <div class="card-body">
          <div class="kicker">${esc(card.kicker ?? (index === 0 ? 'CARD NEWS' : index === cards.length - 1 ? 'SAVE THIS' : `POINT 0${index}`))}</div>
          <h2>${esc(card.title)}</h2>
          <p>${esc(card.body)}</p>
        </div>
        <div class="card-foot"><span>${esc(topic)}</span><span class="dots">${cards
          .map((_, dot) => `<i class="${dot === index ? 'on' : ''}"></i>`)
          .join('')}</span></div>
      </article>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(topic)} — 카드뉴스</title>
<style>
  * { box-sizing: border-box; -webkit-text-size-adjust: 100%; }
  html, body { margin: 0; padding: 0; background: #111; }
  body { font-family: ${PAPER_FONT}; }
  .rail { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; height: 100vh; scrollbar-width: none; }
  .rail::-webkit-scrollbar { display: none; }
  .card { flex: 0 0 100%; scroll-snap-align: start; padding: 7vh 7vw; display: flex; flex-direction: column; justify-content: space-between; }
  .card-top { display: flex; justify-content: space-between; align-items: center; font-size: 10.5px; letter-spacing: 1.8px; font-weight: 700; opacity: .8; }
  .brand { text-transform: uppercase; }
  .count { letter-spacing: 1px; }
  .card-body { max-width: 620px; margin: 0 auto; width: 100%; }
  .kicker { font-size: 10.5px; letter-spacing: 2.4px; font-weight: 700; opacity: .7; margin-bottom: 16px; }
  h2 { font-size: clamp(27px, 5.8vw, 54px); line-height: 1.2; letter-spacing: -1.6px; margin: 0 0 20px; font-weight: 700; }
  p { font-size: clamp(13.5px, 1.9vw, 20px); line-height: 1.7; margin: 0; opacity: .88; }
  .card-foot { display: flex; justify-content: space-between; align-items: center; font-size: 10px; letter-spacing: .8px; opacity: .75; gap: 12px; }
  .dots { display: flex; gap: 5px; }
  .dots i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; opacity: .28; display: block; }
  .dots i.on { opacity: 1; }
  .hint { position: fixed; bottom: 12px; left: 0; right: 0; text-align: center; color: rgba(255,255,255,.6); font-size: 9.5px; letter-spacing: .8px; pointer-events: none; }
  @media (min-width: 700px) { .card { padding: 8vh 10vw; } }
  @page { size: 297mm 167mm; margin: 0; }
  @media print {
    html, body { background: #fff; }
    .rail { display: block; height: auto; overflow: visible; }
    .card { width: 297mm; height: 167mm; page-break-after: always; break-after: page; }
    .hint { display: none; }
  }
</style></head>
<body><div class="rail">${cardsHtml}</div><div class="hint">옆으로 넘겨 보세요 · ${esc(cards.length)}장</div></body></html>`;
}
