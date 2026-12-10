import type { CompanyProfile, SearchOutcome, SearchSource, Staff } from '../store/types';

/**
 * Optional free LLM brain (Groq / Gemini). The API key is read from the device
 * keystore and used only for this request. If anything fails, the caller falls
 * back to the local engine and says so — a failed call never produces a made-up
 * answer.
 */

export interface LlmResult {
  text: string;
  sources: SearchSource[];
  model: string;
}

export class LlmError extends Error {
  readonly cause?: unknown;

  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = 'LlmError';
    this.cause = cause;
  }
}

const NO_HALLUCINATION_RULES = [
  '절대 규칙(변경 불가):',
  '1. 확인되지 않은 가격·날짜·판매량·재고·법령·정책 수치를 절대 지어내지 않는다.',
  '2. 모든 사실 진술은 [확인됨] 또는 [미확인]으로 구분해 보고한다.',
  '3. 계산에 필요한 값(원가·수수료·판매가)이 없으면 추정하지 말고 필요한 값을 요청한다.',
  '4. 검색 결과는 실제로 조회된 자료다. 질문과 무관하면 "검색 결과가 질문과 직접 관련 없음"이라고 밝힌다.',
  '5. 확인하지 못했으면 "실시간 검색 확인 불가 — 추정하지 않음"이라고 쓴다.',
  '6. 답변 마지막에 다음 실행 1가지를 제안한다.',
];

export function buildSystemPrompt(
  staff: Staff,
  profile: CompanyProfile,
  search: SearchOutcome | null
): string {
  const lines = [
    `당신은 1인 사업자 '${profile.brandTitle}'의 직원입니다.`,
    `이름: ${staff.name}`,
    `직책: ${staff.role}`,
    `담당 업무: ${staff.duties}`,
    `말투: ${staff.tone || '간결하고 정중하게'}`,
    `회사명: ${profile.companyName || '(미입력)'}`,
    `대표: ${profile.ownerName || profile.brandTitle}`,
    `업종: ${profile.industry || '(미입력)'}`,
    `회사 공통 규칙: ${profile.rules || '(없음)'}`,
    '',
    ...NO_HALLUCINATION_RULES,
    '',
    '한국어로, 모바일에서 읽기 쉽게 짧은 문단과 · 목록으로 400~700자 분량으로 답한다.',
    '호칭은 반드시 "' + profile.brandTitle + '님"으로 쓴다.',
    '',
    '검색 결과:',
  ];

  if (search && search.status === 'ok' && search.sources.length > 0) {
    search.sources.forEach((source, index) => {
      lines.push(`[${index + 1}] (${source.source}) ${source.title} — ${source.snippet}`);
      lines.push(`    ${source.url}`);
    });
  } else if (search) {
    lines.push(`(검색 결과 없음: ${search.note})`);
  } else {
    lines.push('(검색하지 못함: 실시간 검색 확인 불가 — 추정하지 않음)');
  }

  return lines.join('\n');
}

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown
): Promise<{ status: number; json: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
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
      lastError = new LlmError(describeHttpError('Groq', status));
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
      lastError = new LlmError(describeHttpError('Gemini', status));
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

/** Appends an honest footer when the reply may contain unverified claims. */
export function ensureHonestyFooter(text: string, search: SearchOutcome | null): string {
  const hasMarkers = text.includes('[확인됨]') || text.includes('[미확인]');
  const searchBlocked = !search || search.status !== 'ok';
  const footer: string[] = [];

  if (!hasMarkers) {
    footer.push('[미확인] 위 내용 중 출처가 표시되지 않은 수치는 확인되지 않았습니다.');
  }
  if (searchBlocked) {
    footer.push('🔎 실시간 검색 확인 불가 — 추정하지 않음');
  }

  return footer.length > 0 ? `${text}\n\n${footer.join('\n')}` : text;
}
