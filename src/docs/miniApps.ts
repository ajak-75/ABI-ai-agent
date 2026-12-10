import { askAutoFree, cleanModelMarkdown } from '../brain/llm';
import { loadBrain } from '../store';
import type { MiniAppKind } from '../store/types';
import { MINI_APP_KIND_LABELS, MINI_APP_TEMPLATES } from '../store/types';
import { PASTEL, PAPER_FONT, esc } from './templates';

/**
 * 나만의 미니앱 빌더 (v4.0).
 *
 * The owner types a sentence ("마진 계산기 만들어줘") or picks a template. The
 * keyless AI brain turns that into a small JSON spec (title, kind, field labels,
 * starter items); this module renders a complete standalone HTML+JS app from a
 * vetted component library, so what runs in the WebView is interactive, stores
 * its values in localStorage, and can never be broken code from a model.
 */

export interface GenerateMiniAppInput {
  prompt: string;
  templateId?: string | null;
}

export interface MiniAppSpec {
  title: string;
  kind: MiniAppKind;
  subtitle: string;
  items: string[];
  fields: Array<{ label: string; type: 'text' | 'number' | 'date' }>;
  accent: 'peach' | 'sky' | 'mint' | 'lavender' | 'butter';
}

export interface GeneratedMiniApp {
  title: string;
  kind: MiniAppKind;
  html: string;
  spec: MiniAppSpec;
  generatedBy: 'local' | 'auto';
  model: string | null;
  aiNote: string | null;
}

const DEFAULT_ITEMS: Record<MiniAppKind, string[]> = {
  margin_calc: [],
  ledger: [],
  checklist: [
    '최저가 마진 20% 이상인가',
    '부피·무게가 배송비를 넘기지 않는가',
    '반품률·파손 위험이 낮은가',
    'AS·교환 대응이 가능한가',
    '인증·표시 사항이 확인됐는가',
    '공급처 재고가 안정적인가',
  ],
  quote_calc: [],
  board: ['소싱 후보 확인하기', '상세페이지 문구 다듬기', '거래처에 회신하기'],
  custom: [],
};

const DEFAULT_SUBTITLE: Record<MiniAppKind, string> = {
  margin_calc: '값을 넣으면 순수익과 마진율을 바로 계산합니다.',
  ledger: '오늘의 매출과 지출을 적으면 합계가 자동으로 맞춰집니다.',
  checklist: '체크한 만큼 진행률이 올라갑니다. 메모도 함께 남기세요.',
  quote_calc: '품목·수량·단가를 넣으면 공급가·부가세·합계가 나옵니다.',
  board: '오늘 할 일을 적고, 끝난 일은 체크하세요.',
  custom: '필요한 항목을 직접 적어 쓰는 기록장입니다.',
};

const KIND_KEYWORDS: Array<[MiniAppKind, RegExp]> = [
  ['margin_calc', /마진|원가|수수료|순익|수익률/],
  ['ledger', /장부|매출|가계|지출|기록장|판매 기록|일일/],
  ['checklist', /체크|검수|점검|리스트|소싱/],
  ['quote_calc', /견적|단가|수량|부가세/],
  ['board', /할 ?일|보드|todo|투두|스케줄/],
];

function cleanTitle(prompt: string): string {
  const stripped = prompt
    .replace(/(만들어\s*줘|만들어|생성해\s*줘|생성해|해\s*줘|해줘|부탁해|부탁드려요)[.!?~]*\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped) return '나의 미니앱';
  return stripped.length > 28 ? `${stripped.slice(0, 28)}…` : stripped;
}

function detectKind(prompt: string, templateId?: string | null): MiniAppKind {
  const template = MINI_APP_TEMPLATES.find((item) => item.id === templateId);
  if (template) return template.kind;
  for (const [kind, pattern] of KIND_KEYWORDS) {
    if (pattern.test(prompt)) return kind;
  }
  return 'board';
}

function localSpec(input: GenerateMiniAppInput): MiniAppSpec {
  const template = MINI_APP_TEMPLATES.find((item) => item.id === input.templateId);
  const kind = detectKind(input.prompt, input.templateId);
  const title = template?.title ?? cleanTitle(input.prompt);
  const items = DEFAULT_ITEMS[kind];
  return {
    title: title || MINI_APP_KIND_LABELS[kind],
    kind,
    subtitle: template?.caption ?? DEFAULT_SUBTITLE[kind],
    items,
    fields: [],
    accent: kind === 'checklist' ? 'mint' : kind === 'ledger' ? 'sky' : kind === 'quote_calc' ? 'lavender' : 'peach',
  };
}

function parseJson(raw: string): Record<string, unknown> | null {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const AI_SYSTEM = [
  '너는 1인 사업자의 미니앱을 설계하는 직원이다.',
  '사용자가 원하는 도구를 아래 형식의 JSON 하나로만 설계한다.',
  'kind는 margin_calc(마진 계산기), ledger(매출·지출 장부), checklist(체크리스트), quote_calc(견적 계산기), board(할 일 보드), custom 중 하나다.',
  'items는 체크리스트/보드의 초기 항목이고, fields는 직접 입력받을 항목이다. 없으면 빈 배열.',
  '설명·코드블록 없이 JSON만 출력한다.',
].join('\n');

const AI_SHAPE =
  '{"title":"앱 이름","kind":"ledger","subtitle":"한 줄 설명","items":["초기 항목"],"fields":[{"label":"항목 이름","type":"text"}],"accent":"peach|sky|mint|lavender|butter"}';

function mergeSpec(base: MiniAppSpec, raw: Record<string, unknown>): MiniAppSpec {
  const allowed: MiniAppKind[] = ['margin_calc', 'ledger', 'checklist', 'quote_calc', 'board', 'custom'];
  const kind = typeof raw.kind === 'string' && allowed.includes(raw.kind as MiniAppKind)
    ? (raw.kind as MiniAppKind)
    : base.kind;
  const title =
    typeof raw.title === 'string' && raw.title.trim()
      ? cleanModelMarkdown(raw.title).slice(0, 32)
      : base.title;
  const subtitle =
    typeof raw.subtitle === 'string' && raw.subtitle.trim()
      ? cleanModelMarkdown(raw.subtitle).slice(0, 90)
      : base.subtitle;
  const items = Array.isArray(raw.items)
    ? raw.items
        .map((item) => (typeof item === 'string' ? cleanModelMarkdown(item) : ''))
        .filter(Boolean)
        .slice(0, 12)
    : base.items;
  const fields = Array.isArray(raw.fields)
    ? raw.fields
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const record = item as Record<string, unknown>;
          const label = typeof record.label === 'string' ? cleanModelMarkdown(record.label) : '';
          const type = record.type === 'number' || record.type === 'date' ? record.type : 'text';
          return label ? { label: label.slice(0, 20), type } : null;
        })
        .filter((item): item is { label: string; type: 'text' | 'number' | 'date' } => item !== null)
        .slice(0, 8)
    : base.fields;
  const accent =
    raw.accent === 'sky' || raw.accent === 'mint' || raw.accent === 'lavender' || raw.accent === 'butter'
      ? raw.accent
      : 'peach';
  return { title, kind, subtitle, items, fields, accent };
}

/* ------------------------------------------------------------------ *
 * HTML shell + interactive apps
 * ------------------------------------------------------------------ */

/** JSON that is safe inside a <script> block (no closing-tag breakout). */
function jsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

function shell(spec: MiniAppSpec, storageKey: string, body: string, script: string): string {
  const accent = PASTEL[spec.accent];
  const ink =
    spec.accent === 'sky'
      ? PASTEL.skyInk
      : spec.accent === 'mint'
        ? PASTEL.mintInk
        : spec.accent === 'lavender'
          ? PASTEL.lavenderInk
          : spec.accent === 'butter'
            ? PASTEL.butterInk
            : PASTEL.peachInk;

  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
<title>${esc(spec.title)}</title>
<style>
  * { box-sizing: border-box; -webkit-text-size-adjust: 100%; }
  html, body { margin: 0; padding: 0; }
  body { font-family: ${PAPER_FONT}; background: #F4F2EE; color: ${PASTEL.ink}; font-size: 14px; line-height: 1.55; }
  .app { max-width: 520px; margin: 0 auto; min-height: 100vh; background: #FBFAF7; padding-bottom: 30px; }
  header { padding: 22px 18px 20px; background: ${accent}; color: ${ink}; }
  header .kicker { font-size: 9.5px; letter-spacing: 2px; font-weight: 700; opacity: .7; text-transform: uppercase; }
  header h1 { font-size: 21px; letter-spacing: -.6px; margin: 6px 0 3px; line-height: 1.3; }
  header p { margin: 0; font-size: 11.8px; opacity: .85; line-height: 1.5; }
  main { padding: 16px; display: grid; gap: 12px; }
  .card { background: #fff; border: 1px solid #E9E4DA; border-radius: 14px; padding: 14px; }
  .card h2 { font-size: 11px; letter-spacing: 1.1px; color: ${PASTEL.faint}; margin: 0 0 10px; font-weight: 700; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
  .field { display: grid; gap: 4px; }
  .field.full { grid-column: 1 / -1; }
  label { font-size: 10.5px; color: ${PASTEL.muted}; font-weight: 600; letter-spacing: .1px; }
  input, select, textarea { width: 100%; font-family: inherit; font-size: 14px; color: ${PASTEL.ink}; background: #F7F5F0; border: 1px solid #E7E2D8; border-radius: 9px; padding: 10px 11px; outline: none; }
  input:focus, select:focus { border-color: #B9B2A4; background: #fff; }
  button { font-family: inherit; cursor: pointer; }
  .primary { width: 100%; border: 0; background: ${PASTEL.charcoal}; color: #fff; font-size: 14px; font-weight: 700; padding: 12px; border-radius: 10px; letter-spacing: .2px; }
  .primary:active { opacity: .8; }
  .ghost { border: 1px solid #DFD9CD; background: #fff; color: ${PASTEL.ink}; font-size: 11.5px; font-weight: 600; padding: 8px 10px; border-radius: 8px; }
  .row { display: flex; gap: 8px; align-items: center; }
  .row > * { min-width: 0; }
  .result { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .stat { background: #F7F5F0; border-radius: 10px; padding: 11px 12px; }
  .stat .k { font-size: 10px; color: ${PASTEL.faint}; letter-spacing: .6px; }
  .stat .v { font-size: 19px; font-weight: 700; letter-spacing: -.6px; margin-top: 2px; word-break: break-all; }
  .stat .v small { font-size: 11px; font-weight: 600; color: ${PASTEL.muted}; margin-left: 2px; }
  .verdict { margin-top: 9px; font-size: 11.5px; font-weight: 700; padding: 8px 10px; border-radius: 8px; background: #F1EFE9; color: ${PASTEL.muted}; }
  .verdict.ok { background: ${PASTEL.mint}; color: ${PASTEL.mintInk}; }
  .verdict.warn { background: ${PASTEL.butter}; color: ${PASTEL.butterInk}; }
  .verdict.bad { background: ${PASTEL.peach}; color: ${PASTEL.peachInk}; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { text-align: left; padding: 8px 4px; border-bottom: 1px solid #F0ECE4; vertical-align: top; }
  th { font-size: 9.5px; letter-spacing: .6px; color: ${PASTEL.faint}; font-weight: 700; }
  td.num, th.num { text-align: right; white-space: nowrap; }
  .empty { font-size: 11.5px; color: ${PASTEL.faint}; padding: 10px 0; text-align: center; }
  .del { border: 0; background: transparent; color: #A88A86; font-size: 11px; padding: 2px 4px; }
  .check { display: flex; gap: 10px; align-items: flex-start; padding: 9px 0; border-bottom: 1px solid #F0ECE4; }
  .check input[type=checkbox] { width: 18px; height: 18px; accent-color: ${PASTEL.charcoal}; flex: none; margin-top: 1px; }
  .check .text { flex: 1; font-size: 12.8px; line-height: 1.5; }
  .check.done .text { text-decoration: line-through; color: ${PASTEL.faint}; }
  .check .memo { font-size: 10.5px; color: ${PASTEL.faint}; margin-top: 2px; }
  .progress { height: 6px; background: #EDE8DE; border-radius: 99px; overflow: hidden; margin: 4px 0 10px; }
  .progress i { display: block; height: 100%; background: ${PASTEL.charcoal}; border-radius: 99px; }
  .foot { text-align: center; font-size: 9.5px; color: ${PASTEL.faint}; letter-spacing: .3px; padding: 8px 0 2px; }
  .toast { position: fixed; left: 50%; transform: translateX(-50%); bottom: 18px; background: rgba(20,20,20,.9); color: #fff; font-size: 11.5px; padding: 8px 14px; border-radius: 99px; opacity: 0; transition: opacity .2s; pointer-events: none; }
  .toast.on { opacity: 1; }
</style></head>
<body><div class="app">
  <header><div class="kicker">ABI MINI APP</div><h1>${esc(spec.title)}</h1><p>${esc(spec.subtitle)}</p></header>
  <main>${body}</main>
  <div class="foot">ABI 미니앱 · 입력값은 이 기기에만 저장됩니다</div>
  <div class="toast" id="toast"></div>
</div>
<script>
  var STORAGE_KEY = '${esc(storageKey)}';
  function saveState(value) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); } catch (e) {} }
  function loadState(fallback) { try { var raw = localStorage.getItem(STORAGE_KEY); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; } }
  function toast(message) { var el = document.getElementById('toast'); if (!el) return; el.textContent = message; el.className = 'toast on'; setTimeout(function () { el.className = 'toast'; }, 1600); }
  function money(value) { var n = Math.round(Number(value) || 0); return n.toLocaleString('ko-KR') + '원'; }
  function esc(value) { return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  ${script}
</script>
</body></html>`;
}

function marginApp(spec: MiniAppSpec, key: string): string {
  const body = `
    <div class="card"><h2>입력</h2>
      <div class="grid">
        <div class="field"><label for="cost">도매가 (원)</label><input id="cost" inputmode="numeric" value="8900" /></div>
        <div class="field"><label for="ship">배송비 (원)</label><input id="ship" inputmode="numeric" value="2500" /></div>
        <div class="field"><label for="price">판매가 (원)</label><input id="price" inputmode="numeric" value="19900" /></div>
        <div class="field"><label for="fee">수수료율 (%)</label><input id="fee" inputmode="decimal" value="11" /></div>
        <div class="field full"><label><input type="checkbox" id="vat" style="width:auto;margin-right:6px" />판매가에 부가세 포함</label></div>
      </div>
    </div>
    <div class="card"><h2>결과</h2>
      <div class="result">
        <div class="stat"><div class="k">순수익</div><div class="v" id="net">0원</div></div>
        <div class="stat"><div class="k">마진율</div><div class="v" id="rate">0<small>%</small></div></div>
        <div class="stat"><div class="k">수수료</div><div class="v" id="feeOut">0원</div></div>
        <div class="stat"><div class="k">부가세</div><div class="v" id="vatOut">0원</div></div>
      </div>
      <div class="verdict" id="verdict">값을 넣어 주세요</div>
    </div>
    <button class="primary" id="save">이 조건 저장하기</button>`;

  const script = `
    var inputs = ['cost', 'ship', 'price', 'fee'];
    function num(id) { var el = document.getElementById(id); var v = Number(String(el.value || '').replace(/[^0-9.]/g, '')); return isNaN(v) ? 0 : v; }
    function calc() {
      var cost = num('cost'), ship = num('ship'), price = num('price'), feeRate = num('fee');
      var fee = price * feeRate / 100;
      var vat = document.getElementById('vat').checked ? price / 11 : 0;
      var net = price - fee - vat - cost - ship;
      var rate = price > 0 ? (net / price) * 100 : 0;
      document.getElementById('net').textContent = money(net);
      document.getElementById('rate').innerHTML = (Math.round(rate * 10) / 10) + '<small>%</small>';
      document.getElementById('feeOut').textContent = money(fee);
      document.getElementById('vatOut').textContent = money(vat);
      var verdict = document.getElementById('verdict');
      if (price <= 0) { verdict.className = 'verdict'; verdict.textContent = '판매가를 넣어 주세요'; }
      else if (rate >= 20) { verdict.className = 'verdict ok'; verdict.textContent = '진행 — 마진율 ' + (Math.round(rate * 10) / 10) + '%'; }
      else if (rate >= 10) { verdict.className = 'verdict warn'; verdict.textContent = '검토 — 마진율 ' + (Math.round(rate * 10) / 10) + '%'; }
      else { verdict.className = 'verdict bad'; verdict.textContent = '패스 — 마진율 ' + (Math.round(rate * 10) / 10) + '%'; }
    }
    function persist() {
      saveState({ cost: document.getElementById('cost').value, ship: document.getElementById('ship').value, price: document.getElementById('price').value, fee: document.getElementById('fee').value, vat: document.getElementById('vat').checked });
    }
    (function () {
      var saved = loadState(null);
      if (saved) {
        if (saved.cost != null) document.getElementById('cost').value = saved.cost;
        if (saved.ship != null) document.getElementById('ship').value = saved.ship;
        if (saved.price != null) document.getElementById('price').value = saved.price;
        if (saved.fee != null) document.getElementById('fee').value = saved.fee;
        document.getElementById('vat').checked = !!saved.vat;
      }
      inputs.forEach(function (id) {
        document.getElementById(id).addEventListener('input', function () { calc(); persist(); });
      });
      document.getElementById('vat').addEventListener('change', function () { calc(); persist(); });
      document.getElementById('save').addEventListener('click', function () { persist(); toast('저장했습니다'); });
      calc();
    })();`;

  return shell(spec, key, body, script);
}

function ledgerApp(spec: MiniAppSpec, key: string): string {
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const body = `
    <div class="card"><h2>오늘 기록</h2>
      <div class="grid">
        <div class="field"><label for="date">날짜</label><input id="date" type="date" value="${iso}" /></div>
        <div class="field"><label for="kind">구분</label><select id="kind"><option value="in">매출</option><option value="out">지출</option></select></div>
        <div class="field full"><label for="item">항목</label><input id="item" placeholder="예: 실리콘 찜기 판매" /></div>
        <div class="field"><label for="amount">금액 (원)</label><input id="amount" inputmode="numeric" placeholder="0" /></div>
        <div class="field"><label for="memo">메모</label><input id="memo" placeholder="선택" /></div>
      </div>
      <div style="height:10px"></div>
      <button class="primary" id="add">기록 추가</button>
    </div>
    <div class="card"><h2>합계</h2>
      <div class="result">
        <div class="stat"><div class="k">총매출</div><div class="v" id="inTotal">0원</div></div>
        <div class="stat"><div class="k">총지출</div><div class="v" id="outTotal">0원</div></div>
        <div class="stat"><div class="k">남은 금액</div><div class="v" id="netTotal">0원</div></div>
        <div class="stat"><div class="k">기록 수</div><div class="v" id="count">0<small>건</small></div></div>
      </div>
    </div>
    <div class="card"><h2>기록장</h2><div id="list"></div></div>
    <button class="ghost" id="clear">이 기록장 비우기</button>`;

  const script = `
    var entries = loadState([]);
    function render() {
      var list = document.getElementById('list');
      if (!entries.length) { list.innerHTML = '<div class="empty">아직 기록이 없습니다. 첫 기록을 남겨 보세요.</div>'; }
      else {
        var rows = entries.slice().reverse().map(function (entry) {
          var sign = entry.kind === 'in' ? '+' : '−';
          var color = entry.kind === 'in' ? '#1B4D3E' : '#9B2C1F';
          return '<div class="check" style="align-items:center"><div class="text"><strong>' + esc(entry.item) + '</strong><div class="memo">' + esc(entry.date) + (entry.memo ? ' · ' + esc(entry.memo) : '') + '</div></div><div style="font-weight:700;color:' + color + ';white-space:nowrap">' + sign + money(entry.amount) + '</div><button class="del" data-del="' + entry.id + '">삭제</button></div>';
        }).join('');
        list.innerHTML = rows;
      }
      var income = 0, expense = 0;
      entries.forEach(function (entry) { if (entry.kind === 'in') income += Number(entry.amount) || 0; else expense += Number(entry.amount) || 0; });
      document.getElementById('inTotal').textContent = money(income);
      document.getElementById('outTotal').textContent = money(expense);
      document.getElementById('netTotal').textContent = money(income - expense);
      document.getElementById('count').innerHTML = entries.length + '<small>건</small>';
      saveState(entries);
    }
    document.getElementById('add').addEventListener('click', function () {
      var item = document.getElementById('item').value.trim();
      var amount = Number(String(document.getElementById('amount').value).replace(/[^0-9]/g, '')) || 0;
      if (!item) { document.getElementById('item').focus(); toast('항목을 입력하세요'); return; }
      if (amount <= 0) { document.getElementById('amount').focus(); toast('금액을 입력하세요'); return; }
      entries.push({ id: 'e' + Date.now() + Math.floor(Math.random() * 999), date: document.getElementById('date').value, item: item, kind: document.getElementById('kind').value, amount: amount, memo: document.getElementById('memo').value.trim() });
      document.getElementById('item').value = ''; document.getElementById('amount').value = ''; document.getElementById('memo').value = '';
      render(); toast('기록했습니다');
    });
    document.getElementById('list').addEventListener('click', function (event) {
      var id = event.target && event.target.getAttribute('data-del');
      if (!id) return;
      entries = entries.filter(function (entry) { return entry.id !== id; });
      render();
    });
    document.getElementById('clear').addEventListener('click', function () {
      if (!entries.length) return;
      if (confirm('기록을 모두 지울까요?')) { entries = []; render(); }
    });
    render();`;

  return shell(spec, key, body, script);
}

function checklistApp(spec: MiniAppSpec, key: string): string {
  const items = spec.items.length > 0 ? spec.items : DEFAULT_ITEMS.checklist;
  const body = `
    <div class="card"><h2>진행률</h2>
      <div class="progress"><i id="bar" style="width:0%"></i></div>
      <div class="row" style="justify-content:space-between"><span style="font-size:11.5px;color:#6B6B70" id="progressText">0 / ${items.length}</span><button class="ghost" id="reset">전체 해제</button></div>
    </div>
    <div class="card"><h2>검수 항목</h2><div id="list"></div></div>
    <div class="card"><h2>항목 추가</h2><div class="row"><input id="newItem" placeholder="새 점검 항목" /><button class="ghost" id="add" style="flex:none">추가</button></div></div>`;

  const script = `
    var seed = ${jsonForScript(items)};
    var items = loadState(seed.map(function (label, index) { return { id: 'c' + index, label: label, done: false, memo: '' }; }));
    function render() {
      var list = document.getElementById('list');
      list.innerHTML = items.map(function (entry) {
        return '<div class="check ' + (entry.done ? 'done' : '') + '"><input type="checkbox" data-check="' + entry.id + '" ' + (entry.done ? 'checked' : '') + ' /><div class="text"><div>' + esc(entry.label) + '</div><input data-memo="' + entry.id + '" value="' + esc(entry.memo) + '" placeholder="메모" style="margin-top:5px;font-size:11.5px;padding:6px 8px" /></div><button class="del" data-del="' + entry.id + '">삭제</button></div>';
      }).join('') || '<div class="empty">항목을 추가해 주세요.</div>';
      var done = items.filter(function (entry) { return entry.done; }).length;
      var rate = items.length ? Math.round((done / items.length) * 100) : 0;
      document.getElementById('bar').style.width = rate + '%';
      document.getElementById('progressText').textContent = done + ' / ' + items.length + ' · ' + rate + '%';
      saveState(items);
    }
    document.getElementById('list').addEventListener('change', function (event) {
      var id = event.target.getAttribute('data-check');
      if (id) { items = items.map(function (entry) { return entry.id === id ? { id: entry.id, label: entry.label, memo: entry.memo, done: event.target.checked } : entry; }); render(); return; }
      var memoId = event.target.getAttribute('data-memo');
      if (memoId) { items = items.map(function (entry) { return entry.id === memoId ? { id: entry.id, label: entry.label, done: entry.done, memo: event.target.value } : entry; }); saveState(items); }
    });
    document.getElementById('list').addEventListener('click', function (event) {
      var id = event.target.getAttribute('data-del');
      if (!id) return;
      items = items.filter(function (entry) { return entry.id !== id; });
      render();
    });
    document.getElementById('add').addEventListener('click', function () {
      var value = document.getElementById('newItem').value.trim();
      if (!value) return;
      items.push({ id: 'c' + Date.now(), label: value, done: false, memo: '' });
      document.getElementById('newItem').value = '';
      render(); toast('추가했습니다');
    });
    document.getElementById('reset').addEventListener('click', function () {
      items = items.map(function (entry) { return { id: entry.id, label: entry.label, memo: entry.memo, done: false }; });
      render();
    });
    render();`;

  return shell(spec, key, body, script);
}

function quoteApp(spec: MiniAppSpec, key: string): string {
  const body = `
    <div class="card"><h2>품목 추가</h2>
      <div class="grid">
        <div class="field full"><label for="name">품목</label><input id="name" placeholder="예: 실리콘 찜기 2종" /></div>
        <div class="field"><label for="qty">수량</label><input id="qty" inputmode="numeric" value="1" /></div>
        <div class="field"><label for="unit">단가 (원)</label><input id="unit" inputmode="numeric" placeholder="0" /></div>
        <div class="field full"><label><input type="checkbox" id="vat" checked style="width:auto;margin-right:6px" />부가세 별도 (10%)</label></div>
      </div>
      <div style="height:10px"></div>
      <button class="primary" id="add">품목 추가</button>
    </div>
    <div class="card"><h2>견적 내용</h2><div id="list"></div>
      <div style="height:10px"></div>
      <div class="result">
        <div class="stat"><div class="k">공급가액</div><div class="v" id="supply">0원</div></div>
        <div class="stat"><div class="k">부가세</div><div class="v" id="vatOut">0원</div></div>
        <div class="stat"><div class="k">합계</div><div class="v" id="total">0원</div></div>
        <div class="stat"><div class="k">품목 수</div><div class="v" id="count">0<small>개</small></div></div>
      </div>
    </div>
    <button class="ghost" id="clear">견적 비우기</button>`;

  const script = `
    var rows = loadState([]);
    function render() {
      var list = document.getElementById('list');
      list.innerHTML = rows.length ? ('<table><thead><tr><th>품목</th><th class="num">수량</th><th class="num">단가</th><th class="num">금액</th><th></th></tr></thead><tbody>' + rows.map(function (row) {
        return '<tr><td>' + esc(row.name) + '</td><td class="num">' + row.qty + '</td><td class="num">' + Number(row.unit).toLocaleString('ko-KR') + '</td><td class="num">' + money(row.qty * row.unit) + '</td><td><button class="del" data-del="' + row.id + '">삭제</button></td></tr>';
      }).join('') + '</tbody></table>') : '<div class="empty">품목을 추가해 주세요.</div>';
      var supply = rows.reduce(function (sum, row) { return sum + row.qty * row.unit; }, 0);
      var vat = document.getElementById('vat').checked ? Math.round(supply * 0.1) : 0;
      document.getElementById('supply').textContent = money(supply);
      document.getElementById('vatOut').textContent = money(vat);
      document.getElementById('total').textContent = money(supply + vat);
      document.getElementById('count').innerHTML = rows.length + '<small>개</small>';
      saveState(rows);
    }
    document.getElementById('add').addEventListener('click', function () {
      var name = document.getElementById('name').value.trim();
      var qty = Math.max(1, Math.round(Number(document.getElementById('qty').value) || 1));
      var unit = Number(String(document.getElementById('unit').value).replace(/[^0-9]/g, '')) || 0;
      if (!name) { document.getElementById('name').focus(); toast('품목을 입력하세요'); return; }
      if (unit <= 0) { document.getElementById('unit').focus(); toast('단가를 입력하세요'); return; }
      rows.push({ id: 'r' + Date.now(), name: name, qty: qty, unit: unit });
      document.getElementById('name').value = ''; document.getElementById('qty').value = '1'; document.getElementById('unit').value = '';
      render(); toast('추가했습니다');
    });
    document.getElementById('list').addEventListener('click', function (event) {
      var id = event.target.getAttribute('data-del');
      if (!id) return;
      rows = rows.filter(function (row) { return row.id !== id; });
      render();
    });
    document.getElementById('vat').addEventListener('change', render);
    document.getElementById('clear').addEventListener('click', function () {
      if (rows.length && confirm('견적 항목을 모두 지울까요?')) { rows = []; render(); }
    });
    render();`;

  return shell(spec, key, body, script);
}

function boardApp(spec: MiniAppSpec, key: string): string {
  const items = spec.items.length > 0 ? spec.items : DEFAULT_ITEMS.board;
  const body = `
    <div class="card"><h2>오늘 할 일</h2>
      <div class="row"><input id="newTask" placeholder="할 일을 입력하세요" /><button class="ghost" id="add" style="flex:none">추가</button></div>
      <div style="height:12px"></div>
      <div class="progress"><i id="bar" style="width:0%"></i></div>
      <div id="list"></div>
    </div>
    <div class="card"><h2>메모</h2><textarea id="memo" rows="4" placeholder="오늘 기억할 것"></textarea></div>`;

  const script = `
    var seed = ${jsonForScript(items)};
    var tasks = loadState({ tasks: seed.map(function (text, index) { return { id: 't' + index, text: text, done: false }; }), memo: '' });
    if (Array.isArray(tasks)) tasks = { tasks: tasks, memo: '' };
    function render() {
      var list = document.getElementById('list');
      list.innerHTML = tasks.tasks.map(function (task) {
        return '<div class="check ' + (task.done ? 'done' : '') + '"><input type="checkbox" data-check="' + task.id + '" ' + (task.done ? 'checked' : '') + ' /><div class="text">' + esc(task.text) + '</div><button class="del" data-del="' + task.id + '">삭제</button></div>';
      }).join('') || '<div class="empty">할 일을 추가해 보세요.</div>';
      var done = tasks.tasks.filter(function (task) { return task.done; }).length;
      var rate = tasks.tasks.length ? Math.round((done / tasks.tasks.length) * 100) : 0;
      document.getElementById('bar').style.width = rate + '%';
      document.getElementById('memo').value = tasks.memo || '';
      saveState(tasks);
    }
    document.getElementById('add').addEventListener('click', function () {
      var value = document.getElementById('newTask').value.trim();
      if (!value) return;
      tasks.tasks.push({ id: 't' + Date.now(), text: value, done: false });
      document.getElementById('newTask').value = '';
      render();
    });
    document.getElementById('list').addEventListener('change', function (event) {
      var id = event.target.getAttribute('data-check');
      if (!id) return;
      tasks.tasks = tasks.tasks.map(function (task) { return task.id === id ? { id: task.id, text: task.text, done: event.target.checked } : task; });
      render();
    });
    document.getElementById('list').addEventListener('click', function (event) {
      var id = event.target.getAttribute('data-del');
      if (!id) return;
      tasks.tasks = tasks.tasks.filter(function (task) { return task.id !== id; });
      render();
    });
    document.getElementById('memo').addEventListener('input', function (event) { tasks.memo = event.target.value; saveState(tasks); });
    document.getElementById('newTask').addEventListener('keydown', function (event) { if (event.key === 'Enter') document.getElementById('add').click(); });
    render();`;

  return shell(spec, key, body, script);
}

function fieldNoteApp(spec: MiniAppSpec, key: string): string {
  const body = `
    <div class="card"><h2>기록 추가</h2>
      <div class="grid">
        <div class="field full"><label for="title">제목</label><input id="title" placeholder="무엇을 기록할까요?" /></div>
        ${spec.fields
          .map(
            (field, index) =>
              `<div class="field"><label for="f${index}">${esc(field.label)}</label><input id="f${index}" type="${field.type}" ${
                field.type === 'number' ? 'inputmode="numeric"' : ''
              } placeholder="${esc(field.label)}" /></div>`
          )
          .join('')}
        <div class="field full"><label for="memo">메모</label><input id="memo" placeholder="선택" /></div>
      </div>
      <div style="height:10px"></div>
      <button class="primary" id="add">기록 추가</button>
    </div>
    <div class="card"><h2>기록장</h2><div id="list"></div></div>`;

  const fieldLabels = jsonForScript(spec.fields.map((field) => field.label));
  const script = `
    var labels = ${fieldLabels};
    var entries = loadState([]);
    function render() {
      var list = document.getElementById('list');
      list.innerHTML = entries.length ? entries.slice().reverse().map(function (entry) {
        var extra = labels.map(function (label, index) { return entry.values[index] ? esc(label) + ' ' + esc(entry.values[index]) : ''; }).filter(Boolean).join(' · ');
        return '<div class="check" style="align-items:center"><div class="text"><strong>' + esc(entry.title) + '</strong><div class="memo">' + esc(entry.date) + (extra ? ' · ' + extra : '') + (entry.memo ? ' · ' + esc(entry.memo) : '') + '</div></div><button class="del" data-del="' + entry.id + '">삭제</button></div>';
      }).join('') : '<div class="empty">아직 기록이 없습니다.</div>';
      saveState(entries);
    }
    document.getElementById('add').addEventListener('click', function () {
      var title = document.getElementById('title').value.trim();
      if (!title) { document.getElementById('title').focus(); return; }
      var values = labels.map(function (label, index) { var el = document.getElementById('f' + index); return el ? el.value : ''; });
      entries.push({ id: 'x' + Date.now(), date: new Date().toISOString().slice(0, 10), title: title, values: values, memo: document.getElementById('memo').value.trim() });
      document.getElementById('title').value = ''; document.getElementById('memo').value = '';
      labels.forEach(function (label, index) { var el = document.getElementById('f' + index); if (el) el.value = ''; });
      render(); toast('기록했습니다');
    });
    document.getElementById('list').addEventListener('click', function (event) {
      var id = event.target.getAttribute('data-del');
      if (!id) return;
      entries = entries.filter(function (entry) { return entry.id !== id; });
      render();
    });
    render();`;

  return shell(spec, key, body, script);
}

function renderApp(spec: MiniAppSpec, key: string): string {
  switch (spec.kind) {
    case 'margin_calc':
      return marginApp(spec, key);
    case 'ledger':
      return ledgerApp(spec, key);
    case 'checklist':
      return checklistApp(spec, key);
    case 'quote_calc':
      return quoteApp(spec, key);
    case 'board':
      return boardApp(spec, key);
    default:
      return fieldNoteApp(spec, key);
  }
}

function storageKeyFor(title: string): string {
  let hash = 0;
  for (let index = 0; index < title.length; index += 1) {
    hash = (hash * 31 + title.charCodeAt(index)) % 1000003;
  }
  return `abi.mini.${hash.toString(36)}.${Date.now().toString(36)}`;
}

export async function generateMiniApp(input: GenerateMiniAppInput): Promise<GeneratedMiniApp> {
  const base = localSpec(input);
  let spec = base;
  let generatedBy: 'local' | 'auto' = 'local';
  let model: string | null = null;
  let aiNote: string | null = null;

  const brain = await loadBrain();
  if (brain.provider !== 'local') {
    try {
      const result = await askAutoFree(
        AI_SYSTEM,
        [`사용자 요청: ${input.prompt}`, input.templateId ? `선택한 템플릿: ${input.templateId}` : '', `출력 형식: ${AI_SHAPE}`]
          .filter(Boolean)
          .join('\n'),
        { maxTokens: 700, temperature: 0.4, json: true }
      );
      const parsed = parseJson(result.text);
      if (parsed) {
        spec = mergeSpec(base, parsed);
        // An explicitly chosen template keeps its structure; the AI only names
        // and describes it.
        if (input.templateId) {
          spec.kind = base.kind;
          spec.title = base.title;
        }
        generatedBy = 'auto';
        model = result.model;
      } else {
        aiNote = 'AI 응답을 앱 구조로 읽지 못해 기본 템플릿으로 만들었습니다.';
      }
    } catch (caught) {
      aiNote = caught instanceof Error ? caught.message : '기본 AI 두뇌에 연결하지 못했습니다.';
    }
  }

  const key = storageKeyFor(spec.title);
  return {
    title: spec.title,
    kind: spec.kind,
    html: renderApp(spec, key),
    spec,
    generatedBy,
    model,
    aiNote,
  };
}
