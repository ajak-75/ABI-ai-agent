import type {
  CompanyProfile,
  PhoneAction,
  SearchOutcome,
  Staff,
  StaffSkill,
} from '../store/types';
import { buildPhoneActions, parseDateHint } from './actions';
import {
  calcMargin,
  calcQuote,
  calcRecommendedPrice,
  formatPct,
  formatWon,
  parseMarginNumbers,
  parseQuoteLines,
} from './calc';
import { classifyIntent, FOLDED_GUIDE } from './intent';
import type { BrainIntent } from './intent';

/**
 * 내장 엔진 — 0원, 오프라인, 결정적.
 *
 * 역할이 둘이다.
 *  1. 숫자가 들어온 계산(마진·견적 합계)은 LLM을 거치지 않고 여기서 확정한다.
 *  2. AI 연결이 늦거나 실패하면 글쓰기·답장 초안을 대신 만든다.
 *
 * 검색은 외부 사실이 필요할 때만 한다(게이트는 intent.ts). 검색이 필요 없는
 * 답변에는 서치 경고도, [확인됨]/[미확인] 표시도 붙이지 않는다.
 * 확인되지 않은 가격·날짜·법령 수치는 지어내지 않고, 없는 숫자는 요청한다.
 */

export interface BrainTaskDraft {
  title: string;
  detail?: string;
  dueLabel?: string;
}

export interface BrainOutput {
  content: string;
  actions: PhoneAction[];
  tasks: BrainTaskDraft[];
  usedSearch: boolean;
}

export interface BrainInput {
  staff: Staff;
  text: string;
  profile: CompanyProfile;
  /** 검색한 경우에만 채워진다. 검색 안 했으면 null이고 경고도 붙지 않는다. */
  search: SearchOutcome | null;
  /** 외부 사실이 필요해 검색을 시도한 경우 true. */
  needsSearch?: boolean;
  intent?: BrainIntent;
  meeting?: boolean;
  /** Other employees in the meeting, for cross-references. */
  colleagues?: Staff[];
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}

interface ShopInfo {
  name: string;
  tagline: string;
  strengths: string[];
}

function shopInfo(profile: CompanyProfile): ShopInfo {
  const record = profile as unknown as Record<string, unknown>;
  const text = (key: string): string =>
    typeof record[key] === 'string' ? (record[key] as string).trim() : '';
  const strengthsRaw = record.strengths;
  return {
    name:
      text('companyName') ||
      (profile.brandTitle && profile.brandTitle !== 'ABI' ? profile.brandTitle : ''),
    tagline: text('tagline') || text('intro'),
    strengths: Array.isArray(strengthsRaw)
      ? strengthsRaw.filter(
          (item): item is string => typeof item === 'string' && item.trim().length > 0
        )
      : [],
  };
}

function extractTopic(text: string): string {
  const firstSentence = text.split(/[.!?\n]/)[0] ?? text;
  let cleaned = firstSentence
    .replace(/(SNS|sns|콘텐츠|문구|카피|제목|본문|해시태그|고정댓글|각자|관점으로|관점|보고해줘|보고해|검토해줘|검토해|등록하고|등록해|전화해줘|전화해|만들어줘|만들어|작성해줘|작성해|뽑아줘|정리해줘|정리해|기획해줘|기획해|주제로|주제|글\s*써줘|글\s*써주세요|써줘|써주세요|해줘|해주세요|대한|대해서)/g, ' ')
    .replace(/[?!.,"'“”‘’()[\]{}~:;·•\n\r]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length < 2) {
    cleaned = firstSentence.replace(/\s+/g, ' ').trim();
  }
  return cleaned.slice(0, 32).trim();
}

/**
 * 검색 구간은 외부 사실이 필요해 실제로 검색한 경우에만 붙는다.
 * 그 외에는 빈 문자열 — 서치 경고가 답변에 새지 않는다.
 */
function searchBlock(search: SearchOutcome | null, needsSearch: boolean): string {
  if (!needsSearch) return '';
  if (search && search.status === 'ok' && search.sources.length > 0) {
    const top = search.sources[0];
    return [
      `🔎 검색 근거 ${search.sources.length}건 (아래 출처). 첫 결과: "${top.title}" — ${top.snippet.slice(0, 110)}…`,
      '최신 수치·가격·정책은 원문에서 한 번 더 확인해 주세요.',
    ].join('\n');
  }
  return '🔎 검색으로 확인하지 못했어요 — 추정하지 않았습니다.';
}

function withSearchBlock(lines: string[], search: SearchOutcome | null, needsSearch: boolean): string {
  const block = searchBlock(search, needsSearch);
  const all = block ? [...lines, '', block] : lines;
  return all.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function searchActionQuery(
  needsSearch: boolean,
  query: string
): string | undefined {
  return needsSearch && query.trim().length >= 2 ? query : undefined;
}

/* ------------------------------------------------------------------ */
/* 1. 마진 계산 — 코드로 확정                                            */
/* ------------------------------------------------------------------ */

function marginReport(input: BrainInput): BrainOutput {
  const { text, search } = input;
  const needsSearch = input.needsSearch ?? false;
  const numbers = parseMarginNumbers(text);
  const product = numbers.product ?? extractTopic(text);
  const feeRatePct = numbers.feeRatePct ?? 11;
  const feeIsAssumption = numbers.feeRatePct === null;
  const shipping = numbers.shipping ?? 0;
  const lines: string[] = [];

  if (numbers.cost === null) {
    lines.push('계산에 필요한 숫자가 아직 없어요. 원가를 임의로 추정하지 않을게요.', '');
    lines.push('아래처럼 보내주시면 바로 계산해 드립니다.');
    lines.push('· 예: "도매가 8,900원, 배송비 2,500원, 판매가 19,900원, 수수료 11%"');
    lines.push('· 판매가를 아직 모르면 "도매가 8,900원, 배송비 2,500원"만 주셔도 목표 마진별 권장가를 계산합니다.');
    return {
      content: withSearchBlock(lines, search, needsSearch),
      actions: buildPhoneActions({ text, searchQuery: searchActionQuery(needsSearch, product || text) }),
      tasks: [],
      usedSearch: needsSearch && Boolean(search),
    };
  }

  if (numbers.price === null) {
    const base = numbers.cost + shipping;
    lines.push(
      `입력값 — 도매가 ${formatWon(numbers.cost)}, 배송비 ${formatWon(shipping)}, 수수료 ${feeRatePct}%${feeIsAssumption ? ' (가정: 수수료를 주지 않으셔서 11% 적용)' : ''}`
    );
    lines.push('');
    lines.push(`판매가를 주지 않으셔서, 목표 마진별 권장 판매가를 계산했어요. (배송비 포함 원가 ${formatWon(base)})`);
    lines.push('');
    for (const target of [15, 20, 30]) {
      const recommended = calcRecommendedPrice({
        cost: numbers.cost,
        shipping,
        feeRatePct,
        targetMarginPct: target,
      });
      if (recommended !== null) {
        lines.push(`· 마진 ${target}% 목표 → ${formatWon(recommended)} 이상`);
      }
    }
    lines.push('');
    lines.push('판매가를 보내주시면 순수익·마진율을 계산해 진행/보류/패스로 결론내 드릴게요.');
    return {
      content: withSearchBlock(lines, search, needsSearch),
      actions: buildPhoneActions({ text, searchQuery: searchActionQuery(needsSearch, product || text) }),
      tasks: [],
      usedSearch: needsSearch && Boolean(search),
    };
  }

  const result = calcMargin({
    cost: numbers.cost,
    shipping,
    price: numbers.price,
    feeRatePct,
  });

  let verdict: string;
  if (result.marginRatePct >= 20) verdict = '✅ 진행 추천';
  else if (result.marginRatePct >= 10) verdict = '⏸ 보류 — 조건 협상 필요';
  else verdict = '⛔ 패스';

  lines.push(
    `입력값 — 도매가 ${formatWon(result.cost)}, 배송비 ${formatWon(result.shipping)}, 판매가 ${formatWon(result.price)}, 수수료 ${result.feeRatePct}%${feeIsAssumption ? ' (가정: 수수료를 주지 않으셔서 11% 적용)' : ''}`
  );
  lines.push('');
  lines.push('📊 계산 결과');
  lines.push(`· 수수료: ${formatWon(result.fee)} (판매가 × ${result.feeRatePct}%)`);
  lines.push(`· 순수익: ${formatWon(result.net)}`);
  lines.push(`· 마진율: ${formatPct(result.marginRatePct)}`);
  lines.push(`· 손익분기 판매가: ${formatWon(result.breakEvenPrice)} (이 아래로 팔면 손실)`);
  lines.push('');
  lines.push(`🧾 판정: ${verdict}`);
  if (result.marginRatePct >= 20) {
    lines.push('· 10% 할인을 해도 마진이 남는 구간입니다. 다만 광고비·반품 비용은 별도로 빼야 합니다.');
  } else if (result.marginRatePct >= 10) {
    lines.push('· 도매가 5~10% 인하 또는 배송비 조건 개선이 되면 진행 가능합니다.');
  } else {
    lines.push('· 이 조건으로는 광고비를 넣는 순간 손실입니다. 다른 공급처를 보는 편이 낫습니다.');
  }
  lines.push('');
  lines.push('이 계산에 넣지 않은 비용: 부가세, 광고비, 반품·교환 비용, 포장비. 실제 수수료율이 다르면 알려주세요.');

  return {
    content: withSearchBlock(lines, search, needsSearch),
    actions: buildPhoneActions({ text, searchQuery: searchActionQuery(needsSearch, product || text) }),
    tasks: [],
    usedSearch: needsSearch && Boolean(search),
  };
}

/* ------------------------------------------------------------------ */
/* 2. 견적 합계 — 코드로 확정                                            */
/* ------------------------------------------------------------------ */

function quoteReport(input: BrainInput): BrainOutput {
  const { text } = input;
  const quoteLines = parseQuoteLines(text);

  if (quoteLines.length === 0) {
    return {
      content: [
        '견적 합계를 계산하려면 품목·수량·단가가 필요해요.',
        '',
        '· 예: "실리콘 찜기 10개 12,900원 견적서 만들어줘"',
        '· 홈 화면의 견적서 만들기 버튼에서는 칸에 넣기만 하면 합계가 바로 나옵니다.',
      ].join('\n'),
      actions: [],
      tasks: [],
      usedSearch: false,
    };
  }

  const vatExcluded = /(부가세\s*별도|VAT\s*별도|세금\s*별도)/i.test(text);
  const quote = calcQuote(quoteLines, { vatIncluded: !vatExcluded });
  const lines: string[] = ['🧾 견적 합계'];
  for (const line of quote.lines) {
    lines.push(
      `· ${line.name ?? '품목'} ${line.qty}개 × ${formatWon(line.unitPrice)} = ${formatWon(line.amount)}`
    );
  }
  lines.push('');
  lines.push(`· 공급가액: ${formatWon(quote.supply)}`);
  lines.push(`· 부가세: ${formatWon(quote.vat)}`);
  lines.push(`· 합계: ${formatWon(quote.total)} (${vatExcluded ? '부가세 별도 단가 기준' : '부가세 포함'})`);
  lines.push('');
  lines.push('견적서 문서로 만들려면 홈 화면의 견적서 만들기 버튼에 같은 품목을 넣어주세요. 합계는 여기서 계산한 값과 똑같이 나옵니다.');

  return { content: lines.join('\n'), actions: [], tasks: [], usedSearch: false };
}

/* ------------------------------------------------------------------ */
/* 3. SNS 글 (내장 초안)                                                 */
/* ------------------------------------------------------------------ */

function snsReport(input: BrainInput): BrainOutput {
  const { text, profile, search } = input;
  const needsSearch = input.needsSearch ?? false;
  const topic = extractTopic(text);
  const shop = shopInfo(profile);

  if (!topic) {
    return {
      content: '무엇을 알릴지 한 줄만 주시면 SNS 글 한 편을 바로 써 드릴게요. 예: "신상품 실리콘 찜기 입고"',
      actions: [],
      tasks: [],
      usedSearch: false,
    };
  }

  const hashBase = topic.replace(/\s+/g, '');
  const lines: string[] = [
    `${topic}, ${shop.name ? `${shop.name}에서 ` : ''}준비했어요.`,
    '',
    shop.tagline || '필요한 것만 골라 정리했습니다. 저장해 두고 필요할 때 꺼내 보세요.',
  ];
  if (shop.strengths.length > 0) {
    lines.push('', ...shop.strengths.slice(0, 3).map((strength) => `· ${strength}`));
  }
  lines.push('', '궁금한 점은 댓글로 남겨 주세요.');
  lines.push(
    `#${hashBase}${shop.name ? ` #${shop.name.replace(/\s+/g, '')}` : ''} #추천템 #신상품`
  );

  return {
    content: withSearchBlock(lines, search, needsSearch),
    actions: buildPhoneActions({ text, searchQuery: searchActionQuery(needsSearch, topic) }),
    tasks: [],
    usedSearch: needsSearch && Boolean(search),
  };
}

/* ------------------------------------------------------------------ */
/* 4. 고객 답장 (내장 초안)                                               */
/* ------------------------------------------------------------------ */

function csReport(input: BrainInput): BrainOutput {
  const { text, profile } = input;
  const shop = shopInfo(profile);
  const isB2B = /(거래처|도매|납품|견적|단가|입고|발주|B2B|업체)/.test(text);
  const isDelivery = /(배송|택배|출고|언제|지연|도착)/.test(text);
  const isDefect = /(불량|파손|하자|깨|고장|오염)/.test(text);
  const isRefund = /(반품|교환|환불|취소)/.test(text);

  const lines: string[] = ['✉️ 답장 초안', ''];
  lines.push(
    `안녕하세요, ${isB2B ? '담당자님' : '고객님'}.${shop.name ? ` ${shop.name}입니다.` : ''}`
  );
  if (isB2B) {
    lines.push('문의 주신 품목과 수량은 확인했습니다. 정확한 단가와 납기는 재고 확인 후 오늘 안으로 다시 안내드리겠습니다.');
    lines.push('희망 납기일과 수량을 알려주시면 그에 맞춰 견적서를 정리해 드리겠습니다.');
  } else if (isDefect) {
    lines.push('불편을 드려 죄송합니다. 파손·불량으로 접수해 두었습니다.');
    lines.push('사진 1~2장과 주문번호를 보내주시면 확인 후 교환 또는 환불 중 원하시는 방법으로 처리해 드리겠습니다.');
  } else if (isDelivery) {
    lines.push('배송 지연으로 기다리게 해 죄송합니다. 주문번호를 확인해 운송장 상태를 조회하겠습니다.');
    lines.push('확인되는 즉시 도착 예정일을 문자로 안내드리겠습니다.');
  } else if (isRefund) {
    lines.push('반품·교환 요청 접수했습니다. 주문번호와 사유를 확인했습니다.');
    lines.push('수거 일정을 잡은 뒤 처리 결과를 안내드리겠습니다. 상품 상태 확인 후 교환 또는 환불로 진행됩니다.');
  } else {
    lines.push('문의 남겨 주셔서 감사합니다. 말씀하신 내용 확인했습니다.');
    lines.push('확인 후 24시간 안에 다시 안내드리겠습니다.');
  }
  lines.push('감사합니다.');
  lines.push('');
  lines.push('보내기 전에 주문번호·배송 상태·재고를 한 번 확인해 주세요. 모르는 가격·날짜는 확정해서 약속하지 않았습니다.');

  return {
    content: lines.join('\n'),
    actions: buildPhoneActions({ text }),
    tasks: [],
    usedSearch: false,
  };
}

/* ------------------------------------------------------------------ */
/* 5. 일정·실행                                                         */
/* ------------------------------------------------------------------ */

function splitTasks(text: string): string[] {
  const cleaned = text
    .replace(/(해\s*주세요|해줘|해주세용|부탁해|부탁드려요|정리해|알려줘)[.!?]?\s*$/g, '')
    .trim();
  const parts = cleaned
    .split(/\n|,|·|그리고|하고|및|\.\s/)
    .map((part) =>
      part
        .replace(/^[-•\s]+/, '')
        .replace(/[.!?]+\s*$/, '')
        .replace(/(해\s*줘|해주세요|해)$/g, '')
        .trim()
    )
    .filter((part) => part.length >= 3);
  const unique: string[] = [];
  for (const part of parts) {
    if (!unique.some((item) => item === part)) unique.push(part.slice(0, 60));
  }
  return unique.slice(0, 5);
}

function scheduleReport(input: BrainInput): BrainOutput {
  const { text, search } = input;
  const needsSearch = input.needsSearch ?? false;
  const hint = parseDateHint(text);
  const items = splitTasks(text);
  const taskItems = items.length > 0 ? items : [text.trim().slice(0, 60)];
  const lines: string[] = ['지시에서 읽은 내용', ...taskItems.map((item) => `· ${item}`), ''];

  if (hint) {
    lines.push(`일정: ${hint.label} — 아래 캘린더 버튼으로 초안을 열 수 있어요(저장은 직접 확인).`);
  } else {
    lines.push('날짜·시간이 지시에 없어 임의로 정하지 않았어요. "내일 오후 2시"처럼 알려주세요.');
  }
  const phone = text.match(/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/);
  if (phone) {
    lines.push('입력하신 번호로 전화·문자 버튼을 준비했어요.');
  }

  return {
    content: withSearchBlock(lines, search, needsSearch),
    actions: buildPhoneActions({
      text,
      searchQuery: searchActionQuery(needsSearch, taskItems[0] ?? ''),
      title: taskItems[0],
    }),
    tasks: taskItems.map((item) => ({
      title: item,
      detail: '본부장 지시에서 자동 추출',
      dueLabel: hint?.label ?? undefined,
    })),
    usedSearch: needsSearch && Boolean(search),
  };
}

/* ------------------------------------------------------------------ */
/* 6. 그 밖의 질문·외부 사실 (내장 폴백)                                   */
/* ------------------------------------------------------------------ */

function checklistReport(input: BrainInput): BrainOutput {
  const { staff, text, search } = input;
  const needsSearch = input.needsSearch ?? false;
  const topic = extractTopic(text) || text.trim().slice(0, 30);
  const lines: string[] = [];

  if (needsSearch && search && search.status === 'ok' && search.sources.length > 0) {
    lines.push(`"${topic}" 관련해서 찾은 자료예요.`);
    lines.push('');
    for (const source of search.sources.slice(0, 3)) {
      lines.push(`· ${source.title} — ${source.snippet.slice(0, 120)}`);
    }
    lines.push('');
    lines.push('원문은 아래 출처에서 확인해 주세요. 자료에 없는 수치·날짜는 추정하지 않았습니다.');
  } else {
    lines.push(`요청: ${text.trim().slice(0, 100)}`);
    lines.push('');
    lines.push('🧭 실행 순서');
    lines.push(`1. 목표 한 줄 정리: ${topic}`);
    lines.push('2. 필요한 자료·비용 목록 작성 (금액은 실제 견적 확인)');
    lines.push('3. 오늘 할 수 있는 1개를 먼저 실행');
    lines.push('4. 결과 기록 후 다음 판단');
    if (staff.duties) {
      lines.push('', `담당 관점(${staff.role}): ${staff.duties.slice(0, 90)}`);
    }
  }

  return {
    content: withSearchBlock(lines, search, needsSearch),
    actions: buildPhoneActions({
      text,
      searchQuery: searchActionQuery(needsSearch, topic),
      title: topic,
    }),
    tasks: [],
    usedSearch: needsSearch && Boolean(search),
  };
}

/* ------------------------------------------------------------------ */
/* 접힌 기능·영업 사이트 안내                                             */
/* ------------------------------------------------------------------ */

function foldedReport(): BrainOutput {
  return { content: FOLDED_GUIDE, actions: [], tasks: [], usedSearch: false };
}

function salesSiteReport(input: BrainInput): BrainOutput {
  const shop = shopInfo(input.profile);
  const lines: string[] = [
    '영업 사이트는 홈 화면의 "영업 사이트 만들기" 버튼으로 바로 만들 수 있어요.',
    '',
    shop.name
      ? `가게 정보(${shop.name})가 미리 채워져 있어 확인만 하고 만들면 됩니다.`
      : '가게 이름·소개·강점·연락처를 한 번 넣어두면 다음부터는 확인만 하면 됩니다.',
    '만든 뒤에는 미리보기에서 HTML 파일로 카카오톡에 보낼 수 있어요.',
  ];
  return { content: lines.join('\n'), actions: [], tasks: [], usedSearch: false };
}

/* ------------------------------------------------------------------ */
/* 옛 전체 회의 (보관함 이전 자료에서 여는 경우)                            */
/* ------------------------------------------------------------------ */

function meetingReport(input: BrainInput, base: BrainOutput): BrainOutput {
  const { staff, text, search } = input;
  const needsSearch = input.needsSearch ?? false;
  const primary: StaffSkill = staff.skills[0] ?? 'checklist';
  const topic = extractTopic(text);
  const hint = parseDateHint(text);
  const lines: string[] = [`${staff.role} 관점 실행안입니다.`, ''];

  if (primary === 'margin_calc') {
    lines.push('· 판단: 숫자가 없으면 마진 판정을 하지 않습니다. 도매가·배송비·판매가·수수료 4개가 필요합니다.');
    lines.push('· 지금 할 일: 후보 상품의 4개 숫자를 한 줄로 정리해 전달');
    lines.push('· 제가 맡을 것: 수수료 포함 순수익·손익분기 계산 후 진행/보류/패스 판정');
  } else if (primary === 'sns_copy') {
    lines.push(`· 판단: 콘텐츠 각도 — "${topic || '안건'}"를 30초 쇼츠 1편 + 본편 1편으로.`);
    lines.push(`· 지금 할 일: 쇼츠 첫 3초 훅 — "${topic || '이 방법'}, 30초면 됩니다"`);
    lines.push('· 제가 맡을 것: 본편 설명·고정댓글에 쇼츠 링크를 연결합니다.');
  } else if (primary === 'cs_reply') {
    lines.push('· 판단: 거래처 통화 전 확인 3가지 — 재고, 납기, 단가 유효기간.');
    lines.push('· 지금 할 일: 통화 후 "확인 후 오늘 안으로 안내드리겠습니다" 문자 발송');
    lines.push('· 제가 맡을 것: 확정 단가·확정 납기를 약속하지 않는 정중한 문자 초안');
  } else {
    lines.push(
      hint
        ? `· 일정: ${hint.label} — 캘린더 초안 버튼을 준비했습니다. 저장은 직접 확인해 주세요.`
        : '· 일정: 날짜·시간이 없어 비워 두었습니다. "내일 오후 2시"처럼 알려주세요.'
    );
    lines.push('· 지금 할 일: 확인 가능한 자료부터 정리');
    lines.push('· 제가 맡을 것: 체크리스트와 다음 단계 정리');
  }

  return {
    content: withSearchBlock(lines, search, needsSearch),
    actions: base.actions,
    tasks: [],
    usedSearch: needsSearch && Boolean(search),
  };
}

/* ------------------------------------------------------------------ */
/* 진입점                                                               */
/* ------------------------------------------------------------------ */

const SCHEDULE_PATTERN = /(일정|캘린더|알림\s*(맞춰|설정)|전화\s*(해|걸)|문자\s*(보내|해))/;

export function localReply(input: BrainInput): BrainOutput {
  const classified = classifyIntent(input.text, { meeting: input.meeting });
  const intent = input.intent ?? classified.intent;
  const resolved: BrainInput = {
    ...input,
    intent,
    needsSearch: input.needsSearch ?? classified.needsSearch,
  };

  let output: BrainOutput;
  switch (intent) {
    case 'calc':
      output = marginReport(resolved);
      break;
    case 'quote':
      output = quoteReport(resolved);
      break;
    case 'sns':
      output = snsReport(resolved);
      break;
    case 'cs_reply':
      output = csReport(resolved);
      break;
    case 'sales_site':
      output = salesSiteReport(resolved);
      break;
    case 'folded':
      output = foldedReport();
      break;
    default:
      output = SCHEDULE_PATTERN.test(input.text)
        ? scheduleReport(resolved)
        : checklistReport(resolved);
      break;
  }

  if (!input.meeting) return output;
  // 회의에서는 계산·견적처럼 숫자가 확정된 답은 그대로 두고,
  // 나머지는 직원 관점 실행안으로 바꾼다.
  if (intent === 'calc' || intent === 'quote') return output;
  return meetingReport(resolved, output);
}

/** A meeting-ready summary of who answered and what each one owns. */
export function meetingSummary(staffList: Staff[]): string {
  return staffList
    .map((staff) => `· ${staff.name} — ${staff.role}: ${staff.duties.slice(0, 40)}…`)
    .join('\n');
}
