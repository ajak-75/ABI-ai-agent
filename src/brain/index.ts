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
  LlmError,
} from './llm';
import { buildSearchQuery, searchWeb } from './search';

export interface BrainRequest {
  staff: Staff;
  text: string;
  profile: CompanyProfile;
  meeting?: boolean;
  colleagues?: Staff[];
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  /** Shared search outcome (전체 회의에서는 한 번만 검색한다). */
  search?: SearchOutcome | null;
}

export interface BrainResponse {
  content: string;
  sources: SearchSource[];
  actions: PhoneAction[];
  tasks: BrainTaskDraft[];
  provider: BrainProvider;
  model: string | null;
  search: SearchOutcome;
  /** Set when the cloud brain failed and the local engine answered. */
  fallbackNote: string | null;
}

export async function runSearch(text: string): Promise<SearchOutcome> {
  try {
    return await searchWeb(buildSearchQuery(text));
  } catch {
    return {
      query: buildSearchQuery(text),
      status: 'blocked',
      sources: [],
      note: '실시간 검색 확인 불가 — 추정하지 않음 (오프라인/차단/응답 없음)',
      checkedAt: Date.now(),
    };
  }
}

function mergeSources(search: SearchOutcome, extra: SearchSource[]): SearchSource[] {
  const seen = new Set<string>();
  const merged: SearchSource[] = [];
  for (const source of [...search.sources, ...extra]) {
    if (!source.url || seen.has(source.url)) continue;
    seen.add(source.url);
    merged.push(source);
    if (merged.length >= 5) break;
  }
  return merged;
}

export async function respond(request: BrainRequest): Promise<BrainResponse> {
  const search = request.search ?? (await runSearch(request.text));
  const local = localReply({
    staff: request.staff,
    text: request.text,
    profile: request.profile,
    search,
    meeting: request.meeting,
    colleagues: request.colleagues,
    history: request.history,
  });

  const brain = await loadBrain();
  const provider = brain.provider;

  if (provider === 'local') {
    return {
      content: local.content,
      sources: search.sources,
      actions: local.actions,
      tasks: local.tasks,
      provider: 'local',
      model: null,
      search,
      fallbackNote: null,
    };
  }

  // 기본 AI 두뇌: no key, no setup, a real LLM on a public free gateway.
  // Only a failed call (offline, rate limit, gateway down) drops to local.
  if (provider === 'auto') {
    const autoSystem = buildSystemPrompt(request.staff, request.profile, search);
    const autoUser = request.meeting
      ? `전체 회의 안건: ${request.text}\n다른 직원: ${(request.colleagues ?? [])
          .filter((mate) => mate.id !== request.staff.id)
          .map((mate) => `${mate.name}(${mate.role})`)
          .join(', ')}\n당신의 담당 관점에서만 보고하세요.`
      : request.text;
    try {
      const result = await askAutoFree(autoSystem, autoUser, {
        maxTokens: 1100,
        temperature: 0.4,
      });
      return {
        content: ensureHonestyFooter(cleanModelMarkdown(result.text), search),
        sources: search.sources.slice(0, 5),
        actions: local.actions,
        tasks: local.tasks,
        provider: 'auto',
        model: result.model,
        search,
        fallbackNote: null,
      };
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : '기본 AI 두뇌에 연결하지 못했습니다.';
      return {
        content: `${local.content}\n\n⚠️ 기본 AI 두뇌 연결이 잠시 지연되어 내장 엔진으로 답변했습니다.`,
        sources: search.sources,
        actions: local.actions,
        tasks: local.tasks,
        provider: 'local',
        model: null,
        search,
        fallbackNote: message,
      };
    }
  }

  const key = await readBrainKey(provider);
  if (!key) {
    return {
      content: `${local.content}\n\n⚠️ ${provider === 'groq' ? 'Groq' : 'Gemini'} 키가 저장되어 있지 않아 내장 엔진으로 답변했습니다.`,
      sources: search.sources,
      actions: local.actions,
      tasks: local.tasks,
      provider: 'local',
      model: null,
      search,
      fallbackNote: 'API 키 없음',
    };
  }

  const system = buildSystemPrompt(request.staff, request.profile, search);
  const userText = request.meeting
    ? `전체 회의 안건: ${request.text}\n다른 직원: ${(request.colleagues ?? [])
        .filter((mate) => mate.id !== request.staff.id)
        .map((mate) => `${mate.name}(${mate.role})`)
        .join(', ')}\n당신의 담당 관점에서만 보고하세요.`
    : request.text;

  try {
    const result =
      provider === 'groq'
        ? await askGroq(key, system, userText)
        : await askGemini(key, system, userText, brain.searchGrounding);

    const content = ensureHonestyFooter(cleanModelMarkdown(result.text), search);
    const actions = buildPhoneActions({
      text: request.text,
      searchQuery: search.query,
      title: request.text.slice(0, 60),
    });

    return {
      content,
      sources: mergeSources(search, result.sources),
      actions:
        actions.length > 0
          ? actions
          : local.actions,
      tasks: local.tasks,
      provider,
      model: result.model,
      search,
      fallbackNote: null,
    };
  } catch (caught) {
    const message =
      caught instanceof LlmError
        ? caught.message
        : caught instanceof Error
          ? caught.message
          : 'AI 호출에 실패했습니다.';
    return {
      content: `${local.content}\n\n⚠️ ${message} 내장 엔진으로 답변했습니다.`,
      sources: search.sources,
      actions: local.actions,
      tasks: local.tasks,
      provider: 'local',
      model: null,
      search,
      fallbackNote: message,
    };
  }
}

export { buildSearchQuery, searchWeb, searchStatusLabel } from './search';
export { buildPhoneActions } from './actions';
export { NO_HALLUCINATION_SUMMARY } from './policy';
