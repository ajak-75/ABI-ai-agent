import { loadBrain } from '../store';
import type {
  BrainProvider,
  CompanyProfile,
  PhoneAction,
  SearchOutcome,
  SearchSource,
  Staff,
} from '../store/types';
import { buildPhoneActions } from './actions';
import { classifyIntent } from './intent';
import type { BrainIntent } from './intent';
import { readBrainKey } from './keyStore';
import { localReply } from './local';
import type { BrainTaskDraft } from './local';
import {
  askAutoFree,
  askGemini,
  askGroq,
  buildSystemPrompt,
  cleanModelMarkdown,
  ensureHonestyFooter,
  sanitizeForGateway,
} from './llm';
import { buildSearchQuery, searchWeb } from './search';

/**
 * 영업 본부장 두뇌 진입점.
 *
 * 흐름: 의도 분류 → (외부 사실일 때만) 검색 → 결정적 일은 내장 엔진이 확정,
 * 글쓰기·일반 질문은 AI 게이트웨이, 실패하면 내장 엔진으로 폴백.
 * 계산·견적·접힌 기능·영업 사이트 안내는 LLM을 거치지 않는다.
 */

export interface BrainRequest {
  staff: Staff;
  text: string;
  profile: CompanyProfile;
  meeting?: boolean;
  colleagues?: Staff[];
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  /** Shared search outcome (옛 전체 회의에서는 한 번만 검색한다). */
  search?: SearchOutcome | null;
  /** 버튼 흐름(SNS 글 등)에서 의도를 이미 아는 경우. */
  intent?: BrainIntent;
}

export interface BrainResponse {
  content: string;
  sources: SearchSource[];
  actions: PhoneAction[];
  tasks: BrainTaskDraft[];
  provider: BrainProvider;
  model: string | null;
  /** 검색한 경우에만 채워진다. 검색이 필요 없던 답은 null (출처 칩 없음). */
  search: SearchOutcome | null;
  /** Set when the cloud brain failed and the local engine answered. */
  fallbackNote: string | null;
}

/**
 * 검색이 필요한 의도일 때만 실제로 검색한다.
 * 계산·글쓰기 등에서는 네트워크를 타지 않고 "검색 안 함"을 돌려준다.
 */
export async function runSearch(text: string): Promise<SearchOutcome> {
  if (!classifyIntent(text).needsSearch) {
    return {
      query: buildSearchQuery(text),
      status: 'empty',
      sources: [],
      note: '검색 안 함',
      checkedAt: Date.now(),
    };
  }
  try {
    return await searchWeb(buildSearchQuery(text));
  } catch {
    return {
      query: buildSearchQuery(text),
      status: 'blocked',
      sources: [],
      note: '검색으로 확인하지 못했습니다.',
      checkedAt: Date.now(),
    };
  }
}

function mergeSources(search: SearchOutcome | null, extra: SearchSource[]): SearchSource[] {
  const seen = new Set<string>();
  const merged: SearchSource[] = [];
  for (const source of [...(search?.sources ?? []), ...extra]) {
    if (!source.url || seen.has(source.url)) continue;
    seen.add(source.url);
    merged.push(source);
    if (merged.length >= 5) break;
  }
  return merged;
}

/** LLM을 거치지 않고 내장 엔진이 확정하는 의도. */
const DETERMINISTIC_INTENTS: ReadonlySet<BrainIntent> = new Set([
  'calc',
  'quote',
  'folded',
  'sales_site',
]);

const FALLBACK_LINE = '(AI 연결이 안 돼 내장 엔진으로 답했어요.)';

export async function respond(request: BrainRequest): Promise<BrainResponse> {
  const classified = classifyIntent(request.text, { meeting: request.meeting });
  const intent = request.intent ?? classified.intent;
  const needsSearch =
    intent === 'external_fact'
      ? true
      : classified.intent === intent
        ? classified.needsSearch
        : false;

  // 외부 사실이 필요할 때만 검색한다. 호출 쪽이 미리 검색해 넘겼어도
  // 필요 없는 검색 결과는 쓰지 않는다(출처·경고가 새지 않게).
  const search: SearchOutcome | null = needsSearch
    ? (request.search ?? (await runSearch(request.text)))
    : null;

  const local = localReply({
    staff: request.staff,
    text: request.text,
    profile: request.profile,
    search,
    needsSearch,
    intent,
    meeting: request.meeting,
    colleagues: request.colleagues,
    history: request.history,
  });
  const sources = needsSearch ? (search?.sources.slice(0, 5) ?? []) : [];

  const localResponse = (fallbackNote: string | null, content = local.content): BrainResponse => ({
    content,
    sources,
    actions: local.actions,
    tasks: local.tasks,
    provider: 'local',
    model: null,
    search,
    fallbackNote,
  });

  // 계산·견적 합계·접힌 기능 안내·영업 사이트 안내는 코드가 확정한다.
  if (DETERMINISTIC_INTENTS.has(intent)) {
    return localResponse(null);
  }

  const brain = await loadBrain();
  const provider = brain.provider;
  if (provider === 'local') {
    return localResponse(null);
  }

  const system = buildSystemPrompt(request.staff, request.profile, search, {
    needsSearch,
    meeting: request.meeting,
    intent,
  });
  // 연락처 등 개인정보는 게이트웨이 프롬프트에 넣지 않는다.
  const userText = sanitizeForGateway(
    request.meeting
      ? `전체 회의 안건: ${request.text}\n다른 직원: ${(request.colleagues ?? [])
          .filter((mate) => mate.id !== request.staff.id)
          .map((mate) => `${mate.name}(${mate.role})`)
          .join(', ')}\n당신의 담당 관점에서만 보고하세요.`
      : request.text
  );

  // 기본 AI 두뇌: no key, no setup, a real LLM on a public free gateway.
  // 마감·경합은 llm.ts가 맡고, 실패하면 내장 엔진으로 답한다.
  if (provider === 'auto') {
    const isWritingTask = intent === 'sns' || intent === 'cs_reply';
    try {
      const result = await askAutoFree(system, userText, {
        maxTokens: isWritingTask ? 800 : 1100,
        temperature: 0.4,
        kind: isWritingTask ? 'task' : 'chat',
      });
      const content = ensureHonestyFooter(cleanModelMarkdown(result.text), search, {
        needsSearch,
      });
      if (!content) throw new Error('빈 응답');
      return {
        content,
        sources,
        actions: local.actions,
        tasks: local.tasks,
        provider: 'auto',
        model: result.model,
        search,
        fallbackNote: null,
      };
    } catch {
      return localResponse(FALLBACK_LINE, `${local.content}\n\n${FALLBACK_LINE}`);
    }
  }

  const key = await readBrainKey(provider);
  if (!key) {
    const line = '(AI 키가 없어 내장 엔진으로 답했어요.)';
    return localResponse(line, `${local.content}\n\n${line}`);
  }

  try {
    const result =
      provider === 'groq'
        ? await askGroq(key, system, userText)
        : await askGemini(key, system, userText, needsSearch && brain.searchGrounding);

    const content = ensureHonestyFooter(cleanModelMarkdown(result.text), search, {
      needsSearch,
    });
    if (!content) throw new Error('빈 응답');
    const actions = buildPhoneActions({
      text: request.text,
      searchQuery: needsSearch ? search?.query : undefined,
      title: request.text.slice(0, 60),
    });

    return {
      content,
      sources: needsSearch ? mergeSources(search, result.sources) : [],
      actions: actions.length > 0 ? actions : local.actions,
      tasks: local.tasks,
      provider,
      model: result.model,
      search,
      fallbackNote: null,
    };
  } catch {
    return localResponse(FALLBACK_LINE, `${local.content}\n\n${FALLBACK_LINE}`);
  }
}

export { buildSearchQuery, searchWeb, searchStatusLabel } from './search';
export { buildPhoneActions } from './actions';
export { NO_HALLUCINATION_SUMMARY } from './policy';
export { classifyIntent, FOLDED_GUIDE } from './intent';
export type { BrainIntent, IntentResult } from './intent';
export {
  addVat,
  calcMargin,
  calcQuote,
  calcRecommendedPrice,
  formatPct,
  formatWon,
  parseMarginNumbers,
  parseQuoteLines,
  splitVat,
} from './calc';
export type {
  MarginInput,
  MarginNumbers,
  MarginResult,
  QuoteLineInput,
  QuoteLineResult,
  QuoteResult,
  VatSplit,
} from './calc';
