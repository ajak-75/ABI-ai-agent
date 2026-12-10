import type {
  CompanyProfile,
  PhoneAction,
  SearchOutcome,
  Staff,
  StaffSkill,
} from '../store/types';
import { buildPhoneActions, parseDateHint } from './actions';

/**
 * Local brain — 0원, offline, deterministic.
 *
 * Absolute rules baked into every answer:
 *   1. 확인되지 않은 가격·날짜·판매량·재고·법령 수치를 지어내지 않는다.
 *   2. 확인된 사실은 [확인됨], 확인하지 못한 것은 [미확인]으로 나눠 보고한다.
 *   3. 계산에 쓰는 값 중 사용자가 주지 않은 것은 "가정"이라고 명시하고,
 *      부족하면 값을 요청한다.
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
  search: SearchOutcome | null;
  meeting?: boolean;
  /** Other employees in the meeting, for cross-references. */
  colleagues?: Staff[];
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}

const WON = (value: number): string =>
  `${Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',')}원`;

function pct(value: number): string {
  return `${value.toFixed(1)}%`;
}

/** Human-readable date for a due label. */
function todayLabel(): string {
  const now = new Date();
  return `${now.getMonth() + 1}월 ${now.getDate()}일`;
}

function parseAmount(raw: string, unit: string | undefined): number {
  const value = Number(raw.replace(/,/g, ''));
  if (!Number.isFinite(value)) return 0;
  if (unit === '만원' || unit === '만') return value * 10_000;
  if (unit === '천원') return value * 1_000;
  return value;
}

interface SourcingNumbers {
  cost: number | null;
  shipping: number | null;
  price: number | null;
  feeRate: number | null;
  product: string | null;
}

function extractSourcingNumbers(text: string): SourcingNumbers {
  const pick = (pattern: RegExp): { value: number; unit?: string } | null => {
    const match = text.match(pattern);
    if (!match) return null;
    const value = parseAmount(match[2], match[3]);
    return value > 0 ? { value, unit: match[3] } : null;
  };

  const cost = pick(/(도매가|매입가|사입가|원가|공급가)[^\d]{0,10}([\d,]+)\s*(만원|천원|원)?/);
  const shipping = pick(/(배송비|택배비|배송)[^\d]{0,10}([\d,]+)\s*(만원|천원|원)?/);
  const price = pick(/(판매가|판매단가|소비자가|정가|판매\s*가격)[^\d]{0,10}([\d,]+)\s*(만원|천원|원)?/);
  const feeMatch = text.match(/수수료[^\d]{0,8}([\d.]+)\s*%/);

  const productMatch = text.match(/([가-힣A-Za-z0-9]+(?:\s+[가-힣A-Za-z0-9]+){0,3})\s*(?:도매|매입|판매|마진|소싱)/);

  return {
    cost: cost?.value ?? null,
    shipping: shipping?.value ?? null,
    price: price?.value ?? null,
    feeRate: feeMatch ? Number(feeMatch[1]) : null,
    product: productMatch?.[1]?.trim() ?? null,
  };
}

function extractTopic(text: string): string {
  const firstSentence = text.split(/[.!?\n]/)[0] ?? text;
  let cleaned = firstSentence
    .replace(/(SNS|sns|콘텐츠|문구|카피|제목|본문|해시태그|고정댓글|각자|관점으로|관점|보고해줘|보고해|검토해줘|검토해|등록하고|등록해|전화해줘|전화해|만들어줘|만들어|작성해줘|작성해|뽑아줘|정리해줘|정리해|기획해줘|기획해|주제로|주제|해줘|해주세요|대한|대해서)/g, ' ')
    .replace(/[?!.,"'“”‘’()[\]{}~:;·•\n\r]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length < 2) {
    cleaned = firstSentence.replace(/\s+/g, ' ').trim();
  }
  return cleaned.slice(0, 32).trim();
}

function searchBlock(search: SearchOutcome | null, relevantTopic: string): string {
  if (!search) {
    return [
      '🔎 서치: 실시간 검색 확인 불가 — 추정하지 않음',
      '[미확인] 공개 자료를 확인하지 못했습니다. 아래 내용은 입력하신 정보만으로 정리한 것입니다.',
    ].join('\n');
  }

  const lines: string[] = [`🔎 서치: ${search.note}`];

  if (search.status === 'ok' && search.sources.length > 0) {
    const top = search.sources[0];
    lines.push(
      `[확인됨] 공개 자료 ${search.sources.length}건 조회 (아래 출처 칩). 첫 결과: "${top.title}" — ${top.snippet.slice(0, 110)}…`
    );
    lines.push(
      `[미확인] "${relevantTopic}"에 이 자료가 직접 해당하는지, 최신 수치·가격·정책은 원문과 판매처에서 확인해야 합니다.`
    );
  } else if (search.status === 'empty') {
    lines.push('[미확인] 검색은 연결됐지만 공개 자료가 없습니다. 추정하지 않습니다.');
  } else {
    lines.push('실시간 검색 확인 불가 — 추정하지 않음');
  }

  return lines.join('\n');
}

function greeting(staff: Staff, profile: CompanyProfile): string {
  const brand = profile.brandTitle;
  return `${brand}님, ${staff.role} 담당 ${staff.name}입니다. ${staff.role} 관점에서 보고드립니다.`;
}

function toneTail(staff: Staff): string {
  const tone = staff.tone;
  if (/짧|간결|핵심/.test(tone)) return '핵심만 말씀드렸습니다. 바로 실행할지 알려주세요.';
  if (/정중|격식/.test(tone)) return '검토 후 말씀 주시면 정중히 진행하겠습니다.';
  if (/밝|유쾌|친근|다정/.test(tone)) return '바로 써먹을 수 있게 준비했어요. 원하시면 더 다듬을게요!';
  return '다음 단계로 진행할지 알려주세요.';
}

/* ------------------------------------------------------------------ */
/* 1. 소싱·원가 분석                                                    */
/* ------------------------------------------------------------------ */

function marginReport(staff: Staff, profile: CompanyProfile, text: string, search: SearchOutcome | null): BrainOutput {
  const numbers = extractSourcingNumbers(text);
  const product = numbers.product ?? extractTopic(text);
  const brand = profile.brandTitle;
  const feeGiven = numbers.feeRate;
  const feeRate = feeGiven ?? 11;
  const feeIsAssumption = feeGiven === null;
  const shipping = numbers.shipping ?? 0;
  const lines: string[] = [greeting(staff, profile), ''];

  if (numbers.cost === null) {
    lines.push('계산에 필요한 숫자가 아직 없습니다. 원가를 임의로 추정하지 않겠습니다.', '');
    lines.push('[확인됨] 요청 내용: ' + (product || text.trim()).slice(0, 80));
    lines.push('[미확인] 도매가·배송비·판매가(또는 희망 마진율)');
    lines.push('');
    lines.push('아래처럼 보내주시면 바로 판정해 드립니다.');
    lines.push('· 예: "도매가 8,900원, 배송비 2,500원, 판매가 19,900원, 수수료 11%"');
    lines.push('· 판매가를 아직 모르면 "도매가 8,900원, 배송비 2,500원"만 주셔도 희망 마진별 권장가를 계산합니다.');
    lines.push('');
    lines.push('체크할 항목');
    lines.push('· 부피·무게(배송비 상승 요인)');
    lines.push('· 반품률과 AS 비용');
    lines.push('· 동일 상품 최저가(판매가 상한)');
    lines.push('');
    lines.push(searchBlock(search, product || brand));
    lines.push('');
    lines.push(toneTail(staff));

    return {
      content: lines.join('\n'),
      actions: buildPhoneActions({ text, searchQuery: product || text }),
      tasks: [
        {
          title: `${product || '소싱 후보'} 원가·판매가 숫자 정리`,
          detail: '도매가, 배송비, 판매가, 수수료율을 한 줄로 정리해 직원에게 전달',
          dueLabel: '오늘',
        },
      ],
      usedSearch: Boolean(search),
    };
  }

  if (numbers.price === null) {
    const base = numbers.cost + shipping;
    const priceFor = (margin: number): number => {
      const raw = base / (1 - feeRate / 100 - margin / 100);
      return Math.ceil(raw / 100) * 100;
    };
    const p15 = priceFor(15);
    const p20 = priceFor(20);
    const p30 = priceFor(30);

    lines.push(`[확인됨] 입력값 — 도매가 ${WON(numbers.cost)}, 배송비 ${WON(shipping)}, 수수료 ${feeRate}%${feeIsAssumption ? ' (가정: 사용자가 수수료를 주지 않아 11% 적용)' : ''}`);
    lines.push('[미확인] 실제 판매가·플랫폼 수수료·부가세·반품률');
    lines.push('');
    lines.push(`판매가를 주지 않으셔서, 순수익 목표별 권장 판매가를 계산했습니다. (배송비 포함 원가 ${WON(base)})`);
    lines.push('');
    lines.push(`· 마진 15% 목표 → ${WON(p15)} 이상`);
    lines.push(`· 마진 20% 목표 → ${WON(p20)} 이상`);
    lines.push(`· 마진 30% 목표 → ${WON(p30)} 이상`);
    lines.push('');
    lines.push('판정은 판매가를 주셔야 합니다. 판매가를 보내주시면 순수익·마진율을 계산해 진행/보류/패스로 결론내겠습니다.');
    lines.push('');
    lines.push(searchBlock(search, product || brand));
    lines.push('');
    lines.push(toneTail(staff));

    return {
      content: lines.join('\n'),
      actions: buildPhoneActions({ text, searchQuery: product || text }),
      tasks: [
        {
          title: `${product || '소싱 후보'} 판매가 조사`,
          detail: `권장가 ${WON(p20)} 기준으로 경쟁 최저가 확인`,
          dueLabel: '오늘',
        },
      ],
      usedSearch: Boolean(search),
    };
  }

  const price = numbers.price;
  const fee = price * (feeRate / 100);
  const net = price - numbers.cost - shipping - fee;
  const marginRate = (net / price) * 100;
  const breakEven = Math.ceil((numbers.cost + shipping) / (1 - feeRate / 100) / 100) * 100;

  let verdict: string;
  let tone: 'success' | 'warning' | 'danger' = 'warning';
  if (marginRate >= 20) {
    verdict = '✅ 진행 추천';
    tone = 'success';
  } else if (marginRate >= 10) {
    verdict = '⏸ 보류 — 조건 협상 필요';
  } else {
    verdict = '⛔ 패스';
    tone = 'danger';
  }
  void tone;

  lines.push(`[확인됨] 입력값 — 도매가 ${WON(numbers.cost)}, 배송비 ${WON(shipping)}, 판매가 ${WON(price)}`);
  lines.push(
    `수수료 ${feeRate}%${feeIsAssumption ? '는 사용자가 주지 않아 가정한 값입니다(실제 수수료 확인 필요)' : '(입력값)'}`
  );
  lines.push('');
  lines.push('📊 계산 결과');
  lines.push(`· 수수료: ${WON(fee)}`);
  lines.push(`· 순수익: ${WON(net)}`);
  lines.push(`· 마진율: ${pct(marginRate)}`);
  lines.push(`· 손익분기 판매가: ${WON(breakEven)} (이 아래로 팔면 손실)`);
  lines.push('');
  lines.push(`🧾 판정: ${verdict}`);
  if (marginRate >= 20) {
    lines.push('· 10% 할인을 해도 마진이 남는 구간입니다. 다만 광고비·반품 비용은 별도로 빼야 합니다.');
  } else if (marginRate >= 10) {
    lines.push('· 도매가 5~10% 인하 또는 배송비 조건 개선이 되면 진행 가능합니다.');
    lines.push('· 판매가를 올릴 수 있다면 목표 마진 20% 판매가를 계산해 드립니다.');
  } else {
    lines.push('· 이 조건으로는 광고비를 넣는 순간 손실입니다. 다른 공급처를 보는 편이 낫습니다.');
  }
  lines.push('');
  lines.push('⚠️ [미확인] 이 판정에 넣지 않은 비용: 플랫폼 실제 수수료(입점 유형별), 부가세, 광고비, 반품·교환 비용, 보관·포장비.');
  lines.push('정확히 판정하려면 이 5가지를 알려주세요. 숫자 없이 결론을 꾸미지 않겠습니다.');
  lines.push('');
  lines.push(searchBlock(search, product || brand));
  lines.push('');
  lines.push(toneTail(staff));

  return {
    content: lines.join('\n'),
    actions: buildPhoneActions({ text, searchQuery: product || text }),
    tasks: [
      {
        title: `${product || '소싱 후보'} ${marginRate >= 10 ? '조건 협상' : '패스 처리'}`,
        detail: `마진율 ${pct(marginRate)} · 순수익 ${WON(net)} · 손익분기 ${WON(breakEven)}`,
        dueLabel: '오늘',
      },
    ],
    usedSearch: Boolean(search),
  };
}

/* ------------------------------------------------------------------ */
/* 2. SNS·콘텐츠                                                        */
/* ------------------------------------------------------------------ */

function snsReport(staff: Staff, profile: CompanyProfile, text: string, search: SearchOutcome | null): BrainOutput {
  const topic = extractTopic(text);
  const brand = profile.brandTitle;
  const lines: string[] = [greeting(staff, profile), ''];

  if (!topic) {
    lines.push('주제가 비어 있습니다. 어떤 소재인지 한 줄만 주시면 4개 플랫폼 문구를 한 번에 뽑겠습니다.');
    return {
      content: lines.join('\n'),
      actions: [],
      tasks: [],
      usedSearch: false,
    };
  }

  const hashBase = topic.replace(/\s+/g, '');
  lines.push(`[확인됨] 요청 주제: "${topic}"`);
  lines.push('[미확인] 실제 조회수·유행어·경쟁 채널 반응 (아래 문구는 제안이며 성과를 보장하지 않습니다)');
  lines.push('');
  lines.push('📺 유튜브 본편');
  lines.push(`제목 1안: ${topic}, 이렇게 하면 달라집니다`);
  lines.push(`제목 2안: ${topic} — 3분 만에 정리해 드립니다`);
  lines.push(`제목 3안: ${topic} 직접 해봤습니다 (결과 공개)`);
  lines.push(`설명 첫 2줄: ${topic}를 처음 시작하는 분께 필요한 것만 골랐습니다.\n영상 끝에 다음 편 예고와 쇼츠 링크가 있습니다.`);
  lines.push(`태그: #${hashBase} #${brand} #살림템 #리뷰 #초보가이드`);
  lines.push('');
  lines.push('⚡ 쇼츠·릴스 (본편 연결)');
  lines.push(`첫 3초 훅: "${topic}, 아직 이렇게 하고 계세요?"`);
  lines.push('제목: 30초면 끝나는 방법');
  lines.push('고정댓글: "전체 과정과 비교는 본편 영상에서 확인하세요 👉 (본편 링크)"');
  lines.push('');
  lines.push('📸 인스타');
  lines.push(`캡션: ${topic} 하나로 정리했습니다.\n① 준비물 ② 순서 ③ 주의점 순서로 저장해 두세요.\n궁금한 점은 댓글로 남겨 주세요.`);
  lines.push(`해시태그: #${hashBase} #살림꿀팁 #주부일상 #리뷰 #추천템 #${brand}`);
  lines.push('고정댓글: "링크는 프로필에 정리해 두었어요 🙌"');
  lines.push('');
  lines.push('🎵 틱톡');
  lines.push(`훅: "${topic}" 3초 만에 보여드림`);
  lines.push(`캡션: ${topic} 따라 하기 #${hashBase} #틱톡추천`);
  lines.push('');
  lines.push('연결 원칙: 쇼츠 고정댓글 → 본편, 본편 설명 → 쇼츠. 두 편이 서로를 가리키게 두었습니다.');
  lines.push('');
  lines.push(searchBlock(search, topic));
  lines.push('');
  lines.push(toneTail(staff));

  return {
    content: lines.join('\n'),
    actions: buildPhoneActions({ text, searchQuery: topic }),
    tasks: [
      { title: `${topic} 본편 업로드`, detail: '제목 3안 중 선택 후 설명·태그 적용', dueLabel: '오늘' },
      { title: `${topic} 쇼츠 컷 편집`, detail: '첫 3초 훅 + 고정댓글에 본편 링크', dueLabel: '내일' },
    ],
    usedSearch: Boolean(search),
  };
}

/* ------------------------------------------------------------------ */
/* 3. 일정·실행 비서                                                   */
/* ------------------------------------------------------------------ */

function splitTasks(text: string): string[] {
  const cleaned = text
    .replace(/(해\s*주세요|해줘|해주세용|부탁해|부탁드려요|정리해|알려줘)[.!?]?\s*$/g, '')
    .replace(/(각자\s*관점으로\s*보고해줘|각자\s*보고해줘|관점으로\s*보고해줘|보고해줘)[.!?]?/g, '')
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

function scheduleReport(staff: Staff, profile: CompanyProfile, text: string, search: SearchOutcome | null): BrainOutput {
  const brand = profile.brandTitle;
  const hint = parseDateHint(text);
  const items = splitTasks(text);
  const taskItems = items.length > 0 ? items : [text.trim().slice(0, 60)];
  const lines: string[] = [greeting(staff, profile), ''];

  lines.push('[확인됨] 지시에서 읽은 내용');
  for (const item of taskItems) {
    lines.push(`· ${item}`);
  }
  lines.push('');
  if (hint) {
    lines.push(`[확인됨] 일정: ${hint.label}`);
  } else {
    lines.push('[미확인] 날짜·시간 — 지시에 없어 임의로 정하지 않았습니다. "내일 오후 2시"처럼 알려주세요.');
  }
  lines.push('[미확인] 캘린더 저장 여부 — 아래 버튼을 눌러 직접 저장해야 반영됩니다.');
  lines.push('');
  lines.push('▶ 바로 실행');
  if (hint) {
    lines.push('· 📅 캘린더 버튼: 지시 내용으로 일정 초안을 엽니다(저장은 직접 확인).');
  } else {
    lines.push('· 날짜를 알려주시면 캘린더 버튼이 생깁니다.');
  }
  const phone = text.match(/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/);
  if (phone) {
    lines.push('· 📞 전화 / 💬 문자 버튼: 입력하신 번호로 바로 연결합니다.');
  }
  lines.push('· 🔍 검색 버튼: 관련 자료를 새 탭에서 확인합니다.');
  lines.push('');
  lines.push(`오늘(${todayLabel()}) 우선순위: ${taskItems[0]}`);
  lines.push('');
  lines.push(searchBlock(search, taskItems[0] ?? brand));
  lines.push('');
  lines.push(toneTail(staff));

  return {
    content: lines.join('\n'),
    actions: buildPhoneActions({ text, searchQuery: taskItems[0], title: taskItems[0] }),
    tasks: taskItems.map((item) => ({
      title: item,
      detail: '업무실 지시에서 자동 추출',
      dueLabel: hint?.label ?? undefined,
    })),
    usedSearch: Boolean(search),
  };
}

/* ------------------------------------------------------------------ */
/* 4. 고객 CS·거래처                                                   */
/* ------------------------------------------------------------------ */

function csReport(staff: Staff, profile: CompanyProfile, text: string, search: SearchOutcome | null): BrainOutput {
  const brand = profile.brandTitle;
  const isB2B = /(거래처|도매|납품|견적|단가|입고|발주|B2B|업체)/.test(text);
  const isDelivery = /(배송|택배|출고|언제|지연|도착)/.test(text);
  const isDefect = /(불량|파손|하자|깨|고장|오염)/.test(text);
  const isRefund = /(반품|교환|환불|취소)/.test(text);

  const lines: string[] = [greeting(staff, profile), ''];
  lines.push('[확인됨] 문의 유형: ' + (isB2B ? '거래처·견적' : isDefect ? '불량·파손' : isDelivery ? '배송·출고' : isRefund ? '반품·교환' : '일반 문의'));
  lines.push('[미확인] 주문번호·실제 배송 상태·재고·환불 규정 — 고객에게 약속하기 전에 확인이 필요합니다.');
  lines.push('');
  lines.push('✉️ 답장 초안');
  lines.push('안녕하세요, ' + (isB2B ? '담당자님' : '고객님') + '. ' + (profile.companyName || brand) + '입니다.');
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
  lines.push('📝 내부 처리 메모');
  lines.push('· 확인할 것: 주문번호, 결제일, 배송 상태, 재고');
  lines.push('· 약속하지 말 것: 확정 환불 금액, 확정 도착 시각 (확인 전)');
  lines.push('· 답장 전 한 번 더: 고객 이름·주문 상품명 맞는지');
  lines.push('');
  lines.push(searchBlock(search, extractTopic(text)));
  lines.push('');
  lines.push(toneTail(staff));

  return {
    content: lines.join('\n'),
    actions: buildPhoneActions({ text, searchQuery: extractTopic(text) }),
    tasks: [
      {
        title: 'CS 답장 초안 검토·발송',
        detail: isB2B ? '거래처 견적 회신' : '주문 상태 확인 후 답장',
        dueLabel: '오늘',
      },
    ],
    usedSearch: Boolean(search),
  };
}

/* ------------------------------------------------------------------ */
/* 5. 체크리스트 (범용)                                                 */
/* ------------------------------------------------------------------ */

function checklistReport(staff: Staff, profile: CompanyProfile, text: string, search: SearchOutcome | null): BrainOutput {
  const brand = profile.brandTitle;
  const topic = extractTopic(text) || text.trim().slice(0, 30);
  const lines: string[] = [greeting(staff, profile), ''];
  lines.push(`[확인됨] 요청: ${text.trim().slice(0, 100)}`);
  lines.push('[미확인] 판매량, 시장 가격, 정책 수치 — 검색으로 확인되지 않은 값은 쓰지 않았습니다.');
  lines.push('');
  lines.push('🧭 실행 순서');
  lines.push(`1. 목표 한 줄 정리: ${topic}`);
  lines.push('2. 필요한 자료·비용 목록 작성 (금액은 실제 견적 확인)');
  lines.push('3. 오늘 할 수 있는 1개를 먼저 실행');
  lines.push('4. 결과 기록 후 다음 판단');
  lines.push('');
  lines.push(`담당 관점(${staff.role}): ${staff.duties.slice(0, 90)}`);
  lines.push('');
  lines.push(searchBlock(search, topic));
  lines.push('');
  lines.push(toneTail(staff));

  return {
    content: lines.join('\n'),
    actions: buildPhoneActions({ text, searchQuery: topic, title: topic }),
    tasks: [
      { title: `${topic} 목표·자료 정리`, detail: '필요 자료와 실제 비용 확인', dueLabel: '오늘' },
    ],
    usedSearch: Boolean(search),
  };
}

const SKILL_RUNNERS: Record<StaffSkill, (staff: Staff, profile: CompanyProfile, text: string, search: SearchOutcome | null) => BrainOutput> = {
  margin_calc: marginReport,
  sns_copy: snsReport,
  phone_action: scheduleReport,
  checklist: checklistReport,
  cs_reply: csReport,
  web_search: checklistReport,
};

/* ------------------------------------------------------------------ */
/* 전체 회의 — 직원별 '실행안' 한 건씩                                    */
/* ------------------------------------------------------------------ */

function meetingReport(
  staff: Staff,
  profile: CompanyProfile,
  text: string,
  search: SearchOutcome | null,
  base: BrainOutput,
  primary: StaffSkill
): BrainOutput {
  const brand = profile.brandTitle;
  const topic = extractTopic(text);
  const hint = parseDateHint(text);
  // The bubble header already shows monogram · name · role, so the report
  // starts with the finding, not a repeated name tag.
  const lines: string[] = [
    `${brand}님, ${staff.role} 관점 실행안입니다.`,
    '',
  ];

  if (primary === 'margin_calc') {
    lines.push('· 판단: 숫자가 없으면 마진 판정을 하지 않습니다. 도매가·배송비·판매가·수수료 4개가 필요합니다.');
    lines.push('· 지금 할 일: 후보 상품의 4개 숫자를 한 줄로 정리해 전달');
    lines.push('· 제가 맡을 것: 수수료 포함 순수익·손익분기 계산 후 진행/보류/패스 판정');
  } else if (primary === 'sns_copy') {
    lines.push(`· 판단: 콘텐츠 각도 — "${topic || '안건'}"를 30초 쇼츠 1편 + 본편 1편으로.`);
    lines.push(`· 지금 할 일: 쇼츠 첫 3초 훅 — "${topic || '이 방법'}, 30초면 됩니다"`);
    lines.push('· 제가 맡을 것: 본편 설명·고정댓글에 쇼츠 링크를 연결해 조회수 흐름을 만듭니다.');
  } else if (primary === 'phone_action' || primary === 'checklist') {
    lines.push(
      hint
        ? `· 일정: ${hint.label} — 캘린더 초안 버튼을 준비했습니다. 저장은 직접 확인해 주세요.`
        : '· 일정: 날짜·시간이 없어 비워 두었습니다. "내일 오후 2시"처럼 알려주세요.'
    );
    lines.push('· 지금 할 일: 거래처 통화 → 재고·납기·단가 순서로 확인하고 문자로 요약');
    lines.push('· 제가 맡을 것: 체크리스트 저장과 전화·문자 버튼 실행');
  } else if (primary === 'cs_reply') {
    lines.push('· 판단: 거래처 통화 전 확인 3가지 — 재고, 납기, 단가 유효기간.');
    lines.push('· 지금 할 일: 통화 후 "확인 후 오늘 안으로 안내드리겠습니다" 문자 발송');
    lines.push('· 제가 맡을 것: 약속하지 않을 항목(확정 단가·확정 납기)을 뺀 정중한 문자 초안');
  } else {
    lines.push(`· 판단: ${staff.duties.slice(0, 60)}…`);
    lines.push('· 지금 할 일: 확인 가능한 자료부터 정리');
    lines.push('· 제가 맡을 것: 체크리스트와 다음 단계 정리');
  }

  lines.push('');
  lines.push(`[확인됨] 지시: ${text.trim().slice(0, 50)}${hint ? ` / 일정: ${hint.label}` : ''}`);
  lines.push(`[미확인] ${primary === 'margin_calc' ? '원가·수수료율(미제공)' : primary === 'sns_copy' ? '실제 조회수·유행어' : primary === 'cs_reply' ? '확정 단가·납기' : '거래처 실제 재고·납기'}`);
  lines.push(
    search && search.status === 'ok' && search.sources.length > 0
      ? `🔎 서치: ${search.note} · 출처: ${search.sources[0].title}`
      : `🔎 서치: ${search?.note ?? '실시간 검색 확인 불가 — 추정하지 않음'}`
  );

  return { content: lines.join('\n'), actions: base.actions, tasks: base.tasks, usedSearch: base.usedSearch };
}

export function localReply(input: BrainInput): BrainOutput {
  const { staff, profile, text, search } = input;
  const primary = staff.skills[0] ?? 'checklist';
  const runner = SKILL_RUNNERS[primary] ?? checklistReport;
  const output = runner(staff, profile, text, search);

  if (!input.meeting) return output;
  return meetingReport(staff, profile, text, search, output, primary);
}

/** A meeting-ready summary of who answered and what each one owns. */
export function meetingSummary(staffList: Staff[]): string {
  return staffList
    .map((staff) => `· ${staff.name} — ${staff.role}: ${staff.duties.slice(0, 40)}…`)
    .join('\n');
}
