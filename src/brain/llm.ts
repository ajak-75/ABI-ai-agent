import { Platform } from 'react-native';

import type { CompanyProfile, SearchOutcome, SearchSource, Staff } from '../store/types';
import { FOLDED_GUIDE } from './intent';
import type { BrainIntent } from './intent';

/**
 * AI 두뇌 호출.
 *
 * 기본은 키 없는 무료 게이트웨이(askAutoFree), 선택으로 Groq/Gemini.
 * 어느 쪽이든 실패하면 호출 쪽이 내장 엔진으로 답하고 그 사실을 짧게 알린다.
 * 게이트웨이로 보내는 프롬프트에는 연락처 등 개인정보를 넣지 않는다.
 */

export interface LlmResult {
  text: string;
  sources: SearchSource[];
  model: string;
}

export class LlmError extends Error {
  readonly cause?: unknown;
  readonly status?: number;

  constructor(message: string, cause?: unknown, status?: number) {
    super(message);
    this.name = 'LlmError';
    this.cause = cause;
    this.status = status;
  }
}

/**
 * 게이트웨이로 보내기 전 개인정보를 지운다.
 * 전화번호·이메일·링크(카톡/예약 링크 포함)·주민번호 형태는 자리표시로 바꾼다.
 */
export function sanitizeForGateway(text: string): string {
  return text
    .replace(/\b\d{6}-[1-4]\d{6}\b/g, '[개인정보]')
    .replace(/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/g, '[연락처]')
    .replace(/\b0\d{1,2}[-\s.]\d{3,4}[-\s.]\d{4}\b/g, '[연락처]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[이메일]')
    .replace(/https?:\/\/\S+/gi, '[링크]')
    .replace(/\bwww\.\S+/gi, '[링크]');
}

const HONESTY_RULES = [
  '절대 규칙(변경 불가):',
  '1. 확인되지 않은 가격·날짜·판매량·재고·법령·정책 수치를 절대 지어내지 않는다.',
  '2. 숫자는 사장님이 준 값 그대로 쓴다. 계산 결과는 앱이 코드로 확정하므로 임의로 다시 계산해 바꾸지 않는다. 필요한 값이 없으면 추정하지 말고 요청하고, 가정한 값은 "가정"이라고 표시한다.',
  '3. 첫 줄에 금액이나 상태만 있는 머리줄(예: "0원 · [미확인]")을 쓰지 않는다. 인사말 없이 바로 본론부터 쓴다.',
  '4. [확인됨]/[미확인] 표시는 검색 결과가 주어졌을 때 외부 사실에만 쓴다. 검색 결과가 없으면 이 표시를 쓰지 않는다.',
  '5. 검색 결과가 주어지면 그 출처를 근거로 답하고, 질문과 무관하면 무관하다고 밝힌다. 확인하지 못한 외부 수치는 추정하지 말고 확인하지 못했다고 짧게 쓴다.',
  '6. 전화번호·카카오톡·예약 링크 같은 연락처를 지어내지 않는다. 답장에 연락처가 필요하면 [연락처] 자리표시를 남긴다.',
  `7. 전체 회의·미니앱·직원 채용처럼 지금 접힌 기능을 시키면 "${FOLDED_GUIDE}"라고 안내한다.`,
];

export interface SystemPromptOptions {
  /** 외부 사실이 필요해 검색한 경우에만 true. */
  needsSearch?: boolean;
  /** 옛 회의 화면에서 부르는 경우 직원 정체성을 유지한다. */
  meeting?: boolean;
  intent?: BrainIntent;
}

/**
 * 회사 프로필에서 게이트웨이에 보내도 되는 것만 골라낸다.
 * 가게 이름·소개·강점·업종만 보내고, 연락처(전화/카톡/예약 링크)는
 * 프로필에 어떤 필드로 들어 있어도 절대 포함하지 않는다.
 */
function shopProfileLines(profile: CompanyProfile): string[] {
  const record = profile as unknown as Record<string, unknown>;
  const pickText = (keys: string[]): string => {
    for (const key of keys) {
      const value = record[key];
      if (typeof value === 'string' && value.trim()) return sanitizeForGateway(value.trim());
      if (Array.isArray(value)) {
        const joined = value
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .join(', ');
        if (joined) return sanitizeForGateway(joined);
      }
    }
    return '';
  };

  const lines: string[] = [];
  const shopName =
    pickText(['companyName']) ||
    (profile.brandTitle && profile.brandTitle !== 'ABI' ? sanitizeForGateway(profile.brandTitle) : '');
  if (shopName) lines.push(`가게 이름: ${shopName}`);
  const intro = pickText(['intro', 'description', 'tagline', 'oneLiner', 'summary']);
  if (intro) lines.push(`가게 소개: ${intro}`);
  const strengths = pickText(['strengths', 'strength', 'sellingPoints']);
  if (strengths) lines.push(`강점: ${strengths}`);
  if (profile.industry?.trim()) lines.push(`업종: ${sanitizeForGateway(profile.industry.trim())}`);
  if (profile.rules?.trim()) lines.push(`사장님 규칙: ${sanitizeForGateway(profile.rules.trim())}`);
  return lines;
}

export function buildSystemPrompt(
  staff: Staff,
  profile: CompanyProfile,
  search: SearchOutcome | null,
  options: SystemPromptOptions = {}
): string {
  const name = staff.name?.trim() || '본부장';
  const shopLines = shopProfileLines(profile);
  const shopNameLine = shopLines.find((line) => line.startsWith('가게 이름:'));
  const shopName = shopNameLine ? shopNameLine.replace('가게 이름: ', '') : '';

  const lines: string[] = options.meeting
    ? [
        `당신은 ${shopName ? `'${shopName}'` : '한 가게'}의 직원입니다.`,
        `이름: ${name}`,
        `직책: ${staff.role}`,
        `담당 업무: ${staff.duties}`,
      ]
    : [
        `당신은 ${shopName ? `'${shopName}'` : '한 가게'}의 영업 본부장 ${name}입니다.`,
        '한 가게의 영업 일을 맡아, 사장님이 맡기면 바로 쓸 수 있는 결과물로 답합니다.',
        '맡는 일은 홈페이지 문구와 예약 확인, SNS 글, 고객 답장, 견적 정리, 마진 판단입니다.',
      ];

  lines.push(`말투: ${staff.tone || '간결하고 정중하게'}`, ...shopLines, '', ...HONESTY_RULES, '');

  if (options.intent === 'sns' || options.intent === 'cs_reply') {
    lines.push(
      '결과물(글·답장 본문)을 먼저 쓰고, 설명은 뒤에 짧게 붙인다. 모바일에서 읽기 쉽게 짧은 문단으로 쓴다.'
    );
  } else {
    lines.push('한국어로, 모바일에서 읽기 쉽게 짧은 문단과 · 목록으로 400~700자 분량으로 답한다.');
  }
  lines.push('호칭은 "사장님"으로 쓴다.');

  // 검색 구간은 외부 사실이 필요해 실제로 검색한 경우에만 붙인다.
  // 검색이 필요 없는 일에는 검색 결과도, 서치 경고도 프롬프트에 넣지 않는다.
  if (options.needsSearch) {
    lines.push('', '검색 결과:');
    if (search && search.status === 'ok' && search.sources.length > 0) {
      search.sources.forEach((source, index) => {
        lines.push(`[${index + 1}] (${source.source}) ${source.title} — ${source.snippet}`);
        lines.push(`    ${source.url}`);
      });
    } else {
      lines.push('(검색으로 확인하지 못함 — 외부 수치는 추정하지 말 것)');
    }
  }

  return lines.join('\n');
}

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown
): Promise<{ status: number; json: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await response.text();
    let json: unknown = null;
    try {
      json = JSON.parse(text) as unknown;
    } catch {
      json = { raw: text };
    }
    return { status: response.status, json };
  } catch (caught) {
    throw new LlmError('AI 서버에 연결하지 못했습니다.', caught);
  } finally {
    clearTimeout(timer);
  }
}

function describeHttpError(provider: string, status: number): string {
  if (status === 401 || status === 403) return `${provider} API 키가 거부되었습니다. 설정에서 키를 확인하세요.`;
  if (status === 429) return `${provider} 무료 한도를 초과했습니다. 잠시 후 다시 시도하세요.`;
  if (status === 404) return `${provider} 모델을 찾지 못했습니다.`;
  return `${provider} 응답 오류 (HTTP ${status}).`;
}

interface GroqResponse {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
}

export async function askGroq(key: string, system: string, user: string): Promise<LlmResult> {
  const models = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];
  let lastError: LlmError | null = null;

  for (const model of models) {
    const { status, json } = await postJson(
      'https://api.groq.com/openai/v1/chat/completions',
      { Authorization: `Bearer ${key}` },
      {
        model,
        temperature: 0.4,
        max_tokens: 1200,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }
    );

    if (status !== 200) {
      lastError = new LlmError(describeHttpError('Groq', status), undefined, status);
      if (status === 404) continue;
      throw lastError;
    }

    const data = json as GroqResponse;
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) {
      lastError = new LlmError('Groq가 빈 응답을 보냈습니다.');
      continue;
    }
    return { text, sources: [], model };
  }

  throw lastError ?? new LlmError('Groq 응답을 받지 못했습니다.');
}

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    groundingMetadata?: {
      groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
    };
  }>;
  error?: { message?: string };
}

export async function askGemini(
  key: string,
  system: string,
  user: string,
  grounding: boolean
): Promise<LlmResult> {
  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  let lastError: LlmError | null = null;

  for (const model of models) {
    const { status, json } = await postJson(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      { 'x-goog-api-key': key },
      {
        system_instruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 1400 },
        ...(grounding ? { tools: [{ google_search: {} }] } : {}),
      }
    );

    if (status !== 200) {
      lastError = new LlmError(describeHttpError('Gemini', status), undefined, status);
      if (status === 404) continue;
      throw lastError;
    }

    const data = json as GeminiResponse;
    const candidate = data.candidates?.[0];
    const text = (candidate?.content?.parts ?? [])
      .map((part) => part.text ?? '')
      .join('')
      .trim();

    if (!text) {
      lastError = new LlmError('Gemini가 빈 응답을 보냈습니다.');
      continue;
    }

    const sources: SearchSource[] = [];
    const seen = new Set<string>();
    for (const chunk of candidate?.groundingMetadata?.groundingChunks ?? []) {
      const uri = chunk.web?.uri;
      if (!uri || seen.has(uri)) continue;
      seen.add(uri);
      sources.push({
        title: chunk.web?.title ?? 'Google Search 결과',
        snippet: 'Gemini Google Search Grounding이 인용한 페이지',
        url: uri,
        source: 'Google Search',
      });
      if (sources.length >= 4) break;
    }

    return { text, sources, model };
  }

  throw lastError ?? new LlmError('Gemini 응답을 받지 못했습니다.');
}

/* --------------------------------------------------------------------------
 * 기본 AI 두뇌 (키 없음) — 무료 게이트웨이 마감·경합
 *
 * 예전에는 게이트웨이 5곳을 순차로, 곳마다 25~35초씩 기다려 최악 약 155초
 * 뒤에야 내장 엔진으로 떨어졌다. 이제는:
 *   · 전체 마감: 대화 20초, 단순 작업 12초 (options로 조정 가능)
 *   · 경합(hedge): 첫 곳이 6~8초 무응답이면 다음 곳을 같이 부르고,
 *     먼저 답한 쪽을 쓰고 진 쪽은 AbortController로 취소한다
 *   · 마지막으로 성공한 게이트웨이를 기억해 다음에 먼저 부른다
 *   · 실패한 곳은 잠시 쉰다(쿨다운 60초, 한도 초과 429는 5분)
 * 기억·쿨다운은 앱 실행 중에만 유지되는 메모리 상태다.
 *
 * 게이트웨이 목록 (2026-12-10 실측, 키 없음·CORS 허용):
 *   Kilo(네이티브 전용) · JarvisClaw · OVHcloud · flm · Pollinations
 * -------------------------------------------------------------------------- */

export interface AutoRequestOptions {
  maxTokens?: number;
  temperature?: number;
  json?: boolean;
  /** 'chat' 마감 20초, 'task'(단순 작업) 마감 12초. 기본 'chat'. */
  kind?: 'chat' | 'task';
  /** 전체 마감(ms). kind 기본값보다 우선한다. */
  deadlineMs?: number;
  /** 이 시간 무응답이면 다음 게이트웨이와 경합한다(ms). */
  hedgeAfterMs?: number;
}

interface AutoEndpoint {
  name: string;
  url: string;
  model: string;
  timeoutMs: number;
}

/** Native-only first route: Kilo answers well and has a 200/hour IP quota. */
const KILO_ENDPOINT: AutoEndpoint = {
  name: 'Kilo',
  url: 'https://ai-gateway.kilo.ai/api/v1/chat/completions',
  model: 'kilo-auto/free',
  timeoutMs: 35_000,
};

const AUTO_ENDPOINTS: AutoEndpoint[] = [
  {
    name: 'JarvisClaw',
    url: 'https://api.jarvisclaw.ai/v1/chat/completions',
    model: 'auto/free',
    timeoutMs: 30_000,
  },
  {
    name: 'OVHcloud',
    url: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions',
    model: 'gpt-oss-120b',
    timeoutMs: 35_000,
  },
  {
    name: 'flm',
    url: 'https://flm.stonech.at/v1/chat/completions',
    model: 'auto',
    timeoutMs: 25_000,
  },
  {
    name: 'Pollinations',
    url: 'https://text.pollinations.ai/openai',
    model: 'openai',
    timeoutMs: 30_000,
  },
];

let lastSuccessEndpoint: string | null = null;
const cooldownUntil = new Map<string, number>();

function orderedEndpoints(): AutoEndpoint[] {
  const base = Platform.OS === 'web' ? AUTO_ENDPOINTS : [KILO_ENDPOINT, ...AUTO_ENDPOINTS];
  const now = Date.now();
  return [...base].sort((a, b) => {
    const aCooling = (cooldownUntil.get(a.name) ?? 0) > now;
    const bCooling = (cooldownUntil.get(b.name) ?? 0) > now;
    if (aCooling !== bCooling) return aCooling ? 1 : -1;
    if (aCooling && bCooling) {
      return (cooldownUntil.get(a.name) ?? 0) - (cooldownUntil.get(b.name) ?? 0);
    }
    if (a.name === lastSuccessEndpoint) return -1;
    if (b.name === lastSuccessEndpoint) return 1;
    return base.indexOf(a) - base.indexOf(b);
  });
}

function markFailure(endpoint: AutoEndpoint, error: unknown): void {
  const status = error instanceof LlmError ? error.status : undefined;
  cooldownUntil.set(endpoint.name, Date.now() + (status === 429 ? 300_000 : 60_000));
}

async function askOpenAiCompatible(
  url: string,
  model: string,
  system: string,
  user: string,
  options: AutoRequestOptions,
  timeoutMs: number,
  externalSignal?: AbortSignal
): Promise<LlmResult> {
  const controller = new AbortController();
  const onExternalAbort = (): void => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        temperature: options.temperature ?? 0.4,
        max_tokens: options.maxTokens ?? 1200,
        ...(options.json ? { response_format: { type: 'json_object' } } : {}),
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
      signal: controller.signal,
    });
    const text = await response.text();
    if (!response.ok) {
      const detail = text.slice(0, 160).replace(/\s+/g, ' ');
      throw new LlmError(`무료 AI 응답 오류 (HTTP ${response.status}) ${detail}`, undefined, response.status);
    }
    if (!text.trim().startsWith('{')) {
      throw new LlmError('무료 AI가 JSON이 아닌 응답을 보냈습니다.');
    }

    let json: unknown;
    try {
      json = JSON.parse(text) as unknown;
    } catch {
      throw new LlmError('무료 AI가 JSON이 아닌 응답을 보냈습니다.');
    }
    const data = json as {
      model?: string;
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string };
    };
    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new LlmError(data.error?.message ?? '무료 AI가 빈 응답을 보냈습니다.');
    }
    return { text: content, sources: [], model: data.model ?? model };
  } catch (caught) {
    if (caught instanceof LlmError) throw caught;
    throw new LlmError('무료 AI 서버에 연결하지 못했습니다.', caught);
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

/** Real LLM with no key: hedged keyless gateways under a deadline, then local. */
export async function askAutoFree(
  system: string,
  user: string,
  options: AutoRequestOptions = {}
): Promise<LlmResult> {
  const deadlineMs = options.deadlineMs ?? (options.kind === 'task' ? 12_000 : 20_000);
  const hedgeAfterMs = options.hedgeAfterMs ?? (options.kind === 'task' ? 6_000 : 7_000);
  const endpoints = orderedEndpoints();
  const startedAt = Date.now();

  return new Promise<LlmResult>((resolve, reject) => {
    let finished = false;
    let nextIndex = 0;
    let pending = 0;
    const failures: string[] = [];
    const attempts: Array<{ endpoint: AutoEndpoint; controller: AbortController; settled: boolean }> = [];
    let hedgeTimer: ReturnType<typeof setTimeout> | null = null;
    let deadlineTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = (): void => {
      if (hedgeTimer) clearTimeout(hedgeTimer);
      if (deadlineTimer) clearTimeout(deadlineTimer);
      hedgeTimer = null;
      deadlineTimer = null;
    };

    const finishWithError = (error: LlmError): void => {
      if (finished) return;
      finished = true;
      cleanup();
      for (const attempt of attempts) {
        if (!attempt.settled) attempt.controller.abort();
      }
      reject(error);
    };

    const scheduleHedge = (): void => {
      if (hedgeTimer) clearTimeout(hedgeTimer);
      hedgeTimer = setTimeout(() => {
        if (finished) return;
        if (launchNext()) scheduleHedge();
      }, hedgeAfterMs);
    };

    const launchNext = (): boolean => {
      if (finished || nextIndex >= endpoints.length) return false;
      const endpoint = endpoints[nextIndex];
      nextIndex += 1;
      const controller = new AbortController();
      const attempt = { endpoint, controller, settled: false };
      attempts.push(attempt);
      pending += 1;

      const remaining = Math.max(1_000, deadlineMs - (Date.now() - startedAt));
      const attemptOptions =
        endpoint.name === 'OVHcloud'
          ? { ...options, maxTokens: Math.max(options.maxTokens ?? 1200, 1500) }
          : options;

      askOpenAiCompatible(
        endpoint.url,
        endpoint.model,
        system,
        user,
        attemptOptions,
        Math.min(endpoint.timeoutMs, remaining),
        controller.signal
      )
        .then((result) => {
          attempt.settled = true;
          pending -= 1;
          if (finished) return;
          finished = true;
          cleanup();
          // 진 쪽 취소.
          for (const other of attempts) {
            if (!other.settled) other.controller.abort();
          }
          lastSuccessEndpoint = endpoint.name;
          cooldownUntil.delete(endpoint.name);
          resolve(result);
        })
        .catch((caught: unknown) => {
          attempt.settled = true;
          pending -= 1;
          if (finished) return; // 경합에서 져서 취소된 경우 — 실패로 세지 않는다.
          markFailure(endpoint, caught);
          failures.push(
            `${endpoint.name}: ${caught instanceof Error ? caught.message : '연결 실패'}`
          );
          if (pending === 0 && nextIndex >= endpoints.length) {
            finishWithError(new LlmError('무료 AI에 연결하지 못했어요.', failures.join(' / ')));
            return;
          }
          // 한 곳이 떨어지면 바로 다음 곳을 붙여 경합을 유지한다.
          if (launchNext()) scheduleHedge();
        });
      return true;
    };

    deadlineTimer = setTimeout(() => {
      // 마감까지 답이 없던 곳은 느린 곳으로 보고 잠시 쉰다.
      for (const attempt of attempts) {
        if (!attempt.settled) markFailure(attempt.endpoint, null);
      }
      finishWithError(new LlmError('AI 연결이 늦어지고 있어요.', failures.join(' / ') || undefined));
    }, deadlineMs);

    if (!launchNext()) {
      finishWithError(new LlmError('무료 AI에 연결하지 못했어요.'));
      return;
    }
    scheduleHedge();
  });
}

/** Settings' “연결 확인” — a tiny real request, never a key. */
export async function pingAutoBrain(): Promise<{ model: string; latencyMs: number }> {
  const started = Date.now();
  const result = await askAutoFree(
    'You are a connectivity probe. Reply with exactly: OK',
    'OK?',
    { maxTokens: 40, temperature: 0, kind: 'task', hedgeAfterMs: 4_000 }
  );
  return { model: result.model, latencyMs: Date.now() - started };
}

/* --------------------------------------------------------------------------
 * 출력 정리
 *
 * 모델이 형식 흉내로 만드는 "0원 · [미확인]" 같은 금액·상태 머리줄과
 * 서치 경고 상용구를 걷어낸다. [확인됨]/[미확인]은 외부 사실을 검색한
 * 경우에만 남는다.
 * -------------------------------------------------------------------------- */

const HEADER_LINE_PATTERNS = [
  // "0원 · [미확인]", "12,900원", "12,900원 - [확인됨]"
  /^[\d,]+\s*원(\s*[·|/,-]\s*(\[확인됨\]|\[미확인\]))?\s*$/,
  // "[미확인]", "[확인됨] · [미확인]"
  /^(\[확인됨\]|\[미확인\])(\s*[·|/,-]\s*(\[확인됨\]|\[미확인\]|[\d,]+\s*원))*\s*$/,
  // "상태: [미확인]", "확인 상태:"
  /^(상태|확인\s*상태|보고)\s*[:：]\s*(\[확인됨\]|\[미확인\]|[\d,]+\s*원)?\s*$/,
];

const SEARCH_NOISE_PATTERNS = [
  /^(🔎\s*)?(실시간\s*)?(검색|서치)\s*(확인\s*)?불가.*$/,
  /^🔎\s*서치\s*[:：].*$/,
  /^\[미확인\]\s*위 내용 중 출처가 표시되지 않은.*$/,
  /^\(검색 결과 없음.*\)$/,
  /^\(검색하지 못함.*\)$/,
];

/**
 * Models answer in Markdown; the chat bubble is plain text, so keep the words
 * and drop the syntax (bold stars, headings, backticks). Bullets become "·".
 * 금액·상태만 있는 머리줄과 서치 경고 상용구도 함께 걷어낸다.
 */
export function cleanModelMarkdown(
  input: string,
  options: { stripSearchNoise?: boolean } = {}
): string {
  const stripSearchNoise = options.stripSearchNoise ?? true;
  const cleaned = input
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s*[-*]\s+/gm, '· ')
    .replace(/\*([^*\n]+)\*/g, '$1');

  let lines = cleaned.split('\n').map((line) => line.trimEnd());

  if (stripSearchNoise) {
    lines = lines.filter(
      (line) => !SEARCH_NOISE_PATTERNS.some((pattern) => pattern.test(line.trim()))
    );
  }

  // 머리줄 제거: 뒤에 본문이 있을 때만 (금액 한 줄짜리 답 자체는 지우지 않는다).
  const hasBodyAfter = (index: number): boolean =>
    lines.slice(index + 1).some((line) => line.trim().length > 0);
  let start = 0;
  while (start < lines.length) {
    const line = lines[start].trim();
    if (line.length === 0) {
      start += 1;
      continue;
    }
    if (HEADER_LINE_PATTERNS.some((pattern) => pattern.test(line)) && hasBodyAfter(start)) {
      start += 1;
      continue;
    }
    break;
  }

  return lines
    .slice(start)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * 검색이 필요했던 답변에만 확인 여부를 짧게 덧붙인다.
 * 검색이 필요 없는 답변(계산·글쓰기 등)에는 어떤 서치 문구도 붙이지 않고,
 * 모델이 습관적으로 붙인 [확인됨]/[미확인] 표시도 걷어낸다.
 */
export function ensureHonestyFooter(
  text: string,
  search: SearchOutcome | null,
  options: { needsSearch?: boolean } = {}
): string {
  const needsSearch = options.needsSearch ?? search !== null;
  if (!needsSearch) {
    return text.replace(/\[(확인됨|미확인)\]\s*/g, '').trim();
  }
  if (search && search.status === 'ok' && search.sources.length > 0) {
    return text;
  }
  if (text.includes('검색으로 확인하지 못했')) return text;
  return `${text}\n\n🔎 검색으로 확인하지 못했어요 — 추정하지 않았습니다.`;
}
