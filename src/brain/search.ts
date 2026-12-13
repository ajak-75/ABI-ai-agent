import type { SearchOutcome, SearchSource } from '../store/types';

/**
 * Search-first pipeline.
 *
 * Every employee searches before answering. We use two public endpoints that
 * work without a key and allow cross-origin calls:
 *   · Korean Wikipedia search API (origin=*)
 *   · DuckDuckGo Instant Answer API
 *
 * If both are unreachable (offline, blocked network, CORS), the outcome is
 * `blocked` and the reply must say "실시간 검색 확인 불가 — 추정하지 않음".
 * Nothing is invented to fill the gap.
 */

const TIMEOUT_MS = 7000;
const cache = new Map<string, SearchOutcome>();

const NOISE_PATTERNS = [
  /(해주세요|해줘|해봐|알려줘|알려주세요|찾아줘|찾아주세요|분석해줘|분석해|계산해줘|계산해|작성해줘|작성해|만들어줘|만들어|정리해줘|정리해|뽑아줘|부탁해|부탁드려요)/g,
  /(대해서|대하여|관련해서|관련하여|관하여|어때|어떻게|인지|인가요|일까요|할까요|해볼까)/g,
  /(직원|보고서|보고|검토|확인|시켜|줘|좀|제발|지금|바로)/g,
];

/** Extracts a compact search query from a conversational Korean instruction. */
export function buildSearchQuery(text: string): string {
  let cleaned = text.replace(/[?!.,"'“”‘’()[\]{}~:;·•\n\r]/g, ' ');
  for (const pattern of NOISE_PATTERNS) {
    cleaned = cleaned.replace(pattern, ' ');
  }
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  const tokens = cleaned.split(' ').filter((token) => token.length > 0);
  const kept: string[] = [];
  for (const token of tokens) {
    if (/^\d[\d,]*원?$/.test(token) && kept.length > 0) continue;
    kept.push(token);
    if (kept.join(' ').length >= 48) break;
  }

  const query = kept.join(' ').trim();
  return query.length >= 2 ? query : text.trim().slice(0, 48);
}

function decodeEntities(input: string): string {
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchJson(url: string): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    return (await response.json()) as unknown;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface WikiResponse {
  query?: {
    search?: Array<{ title?: string; snippet?: string; pageid?: number }>;
  };
}

interface DdgResponse {
  AbstractText?: string;
  AbstractURL?: string;
  Heading?: string;
  RelatedTopics?: Array<
    | { Text?: string; FirstURL?: string }
    | { Topics?: Array<{ Text?: string; FirstURL?: string }> }
  >;
}

async function searchWikipedia(query: string): Promise<{ sources: SearchSource[]; reachable: boolean }> {
  const url =
    'https://ko.wikipedia.org/w/api.php?action=query&format=json&origin=*' +
    `&list=search&srlimit=3&srprop=snippet&srsearch=${encodeURIComponent(query)}`;
  const json = (await fetchJson(url)) as WikiResponse | null;
  if (json === null) return { sources: [], reachable: false };

  const items = json.query?.search ?? [];
  const sources: SearchSource[] = items
    .filter((item) => item.title)
    .map((item) => ({
      title: decodeEntities(item.title ?? ''),
      snippet: decodeEntities(item.snippet ?? ''),
      url: `https://ko.wikipedia.org/wiki/${encodeURIComponent((item.title ?? '').replace(/ /g, '_'))}`,
      source: '위키백과',
    }));
  return { sources, reachable: true };
}

async function searchDuckDuckGo(query: string): Promise<{ sources: SearchSource[]; reachable: boolean }> {
  const url =
    'https://api.duckduckgo.com/?format=json&no_html=1&skip_disambig=1&t=abiceo' +
    `&q=${encodeURIComponent(query)}`;
  const json = (await fetchJson(url)) as DdgResponse | null;
  if (json === null) return { sources: [], reachable: false };

  const sources: SearchSource[] = [];
  if (json.AbstractText && json.AbstractURL) {
    sources.push({
      title: decodeEntities(json.Heading || query),
      snippet: decodeEntities(json.AbstractText).slice(0, 320),
      url: json.AbstractURL,
      source: 'DuckDuckGo',
    });
  }

  for (const topic of json.RelatedTopics ?? []) {
    if (sources.length >= 3) break;
    if ('Topics' in topic && Array.isArray(topic.Topics)) {
      for (const inner of topic.Topics) {
        if (sources.length >= 3) break;
        if (inner.Text && inner.FirstURL) {
          sources.push({
            title: decodeEntities(inner.Text).slice(0, 60),
            snippet: decodeEntities(inner.Text).slice(0, 260),
            url: inner.FirstURL,
            source: 'DuckDuckGo',
          });
        }
      }
      continue;
    }
    if ('Text' in topic && topic.Text && topic.FirstURL) {
      sources.push({
        title: decodeEntities(topic.Text).slice(0, 60),
        snippet: decodeEntities(topic.Text).slice(0, 260),
        url: topic.FirstURL,
        source: 'DuckDuckGo',
      });
    }
  }

  return { sources, reachable: true };
}

export async function searchWeb(rawQuery: string): Promise<SearchOutcome> {
  const query = buildSearchQuery(rawQuery);
  const key = query.toLowerCase();
  const cached = cache.get(key);
  if (cached) return cached;

  const [wiki, ddg] = await Promise.all([searchWikipedia(query), searchDuckDuckGo(query)]);
  const reachable = wiki.reachable || ddg.reachable;

  const seen = new Set<string>();
  const sources: SearchSource[] = [];
  for (const source of [...wiki.sources, ...ddg.sources]) {
    if (!source.url || seen.has(source.url)) continue;
    if (!source.snippet) continue;
    seen.add(source.url);
    sources.push(source);
    if (sources.length >= 4) break;
  }

  const outcome: SearchOutcome =
    sources.length > 0
      ? {
          query,
          status: 'ok',
          sources,
          note: `실시간 검색 ${sources.length}건 확인 (${sources.map((item) => item.source).join(', ')})`,
          checkedAt: Date.now(),
        }
      : reachable
        ? {
            query,
            status: 'empty',
            sources: [],
            note: '검색은 연결됐지만 이 주제의 공개 자료를 찾지 못했습니다. 추정하지 않습니다.',
            checkedAt: Date.now(),
          }
        : {
            query,
            status: 'blocked',
            sources: [],
            note: '실시간 검색 확인 불가 — 추정하지 않음 (오프라인/차단/응답 없음)',
            checkedAt: Date.now(),
          };

  cache.set(key, outcome);
  return outcome;
}

/** Test / settings helper. */
export function clearSearchCache(): void {
  cache.clear();
}

export function searchStatusLabel(outcome: SearchOutcome | null): string {
  if (!outcome) return '검색 안 함';
  if (outcome.status === 'ok') return `서치 근거 ${outcome.sources.length}건`;
  if (outcome.status === 'empty') return '검색 결과 없음 · 추정 안 함';
  return '검색 확인 불가 · 추정 안 함';
}
