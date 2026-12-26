/**
 * 한국어 문장 다듬기 (순수 모듈, v5.9.5).
 *
 * 사장님이 적은 짧은 말("매일 아침 직접 굽습니다")을 손님이 읽을 문장으로 이어
 * 붙이고, 채널에 맞는 말투(해요체·반말)로 바꾼다. AI·저장소·React에 기대지
 * 않으므로 오프라인 테스트가 그대로 검사한다.
 *
 * 원칙: 확신할 수 없는 문장은 건드리지 않는다. 조사(을/를, 이/가 …)는 받침으로
 * 정하고, 어미 변환은 규칙이 확실한 형태(합니다·습니다·해요·예요)만 다룬다.
 * 어색한 번역체는 만들지도, 남기지도 않는다 — 아래 `awkwardPhrases`가 잡는다.
 */

/* ── 한글 받침 ─────────────────────────────────────────────────────────── */

const HANGUL_BASE = 0xac00;
const HANGUL_LAST = 0xd7a3;

function lastSyllable(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const code = trimmed.codePointAt(trimmed.length - 1);
  if (code === undefined || code < HANGUL_BASE || code > HANGUL_LAST) return null;
  return code;
}

/** 마지막 글자에 받침이 있는가. 한글이 아니면 false. */
export function hasBatchim(text: string): boolean {
  const code = lastSyllable(text);
  if (code === null) return false;
  return (code - HANGUL_BASE) % 28 !== 0;
}

export type ParticlePair = '을/를' | '이/가' | '은/는' | '과/와' | '으로/로' | '이/야' | '이에요/예요';

/** "빵" + 을/를 → "빵을", "케이크" + 을/를 → "케이크를". */
export function withParticle(word: string, pair: ParticlePair): string {
  const value = word.trim();
  if (!value) return value;
  const batchim = hasBatchim(value);
  switch (pair) {
    case '을/를':
      return value + (batchim ? '을' : '를');
    case '이/가':
      return value + (batchim ? '이' : '가');
    case '은/는':
      return value + (batchim ? '은' : '는');
    case '과/와':
      return value + (batchim ? '과' : '와');
    case '으로/로': {
      // ㄹ 받침은 '로'를 쓴다 (서울로, 빵으로).
      const code = lastSyllable(value);
      const jong = code === null ? 0 : (code - HANGUL_BASE) % 28;
      if (!jong || jong === 8) return value + '로';
      return value + '으로';
    }
    case '이/야':
      return value + (batchim ? '이야' : '야');
    case '이에요/예요':
      return value + (batchim ? '이에요' : '예요');
  }
}

/* ── 어미 변환 ─────────────────────────────────────────────────────────── */

export type SpeechStyle = 'haeyo' | 'banmal';

/** ㅂ불규칙처럼 규칙으로 만들 수 없는 몇 가지는 손으로 적어 둔다. */
const IRREGULAR: Record<string, [string, string]> = {
  드립니다: ['드려요', '드려'],
  봅니다: ['봐요', '봐'],
  옵니다: ['와요', '와'],
  갑니다: ['가요', '가'],
  쉽니다: ['쉬워요', '쉬워'],
};

const VOWEL_ORDER = 28; // 중성 한 칸의 폭

function vowelOf(code: number): number {
  return Math.floor((code - HANGUL_BASE) / VOWEL_ORDER) % 21;
}

function finalOf(code: number): number {
  return (code - HANGUL_BASE) % 28;
}

const JONG_BIEUP = 17;

/** '굽' → '구워', '받' → '받아' — ㅂ불규칙과 모음조화를 지킨다. */
function attachAra(text: string, withYo: boolean): string {
  const code = lastSyllable(text);
  if (code === null) return text;
  const head = text.slice(0, -1);
  const vowel = vowelOf(code);
  const final = finalOf(code);
  if (final === JONG_BIEUP) {
    // ㅂ을 떼고 와/워로 (돕→도와, 굽→구워, 가깝→가까워).
    const bare = String.fromCodePoint(code - final);
    const merged = vowel === 8 /* ㅗ */ ? '와' : '워';
    return head + bare + merged + (withYo ? '요' : '');
  }
  const merged = vowel === 0 /* ㅏ */ || vowel === 8 /* ㅗ */ ? '아' : '어';
  return text + merged + (withYo ? '요' : '');
}

/**
 * 한 문장을 해요체 또는 반말로 바꾼다. 규칙이 확실한 어미만 다루고, 모르는
 * 문장은 그대로 둔다 — 어색한 문장을 만드는 것보다 낫다.
 */
export function toSpeech(sentence: string, style: SpeechStyle): string {
  const text = sentence.trim();
  if (!text) return text;
  const haeyo = style === 'haeyo';
  for (const [ending, forms] of Object.entries(IRREGULAR)) {
    if (text.endsWith(ending)) {
      return text.slice(0, -ending.length) + forms[haeyo ? 0 : 1];
    }
  }

  if (text.endsWith('입니다')) {
    const stem = text.slice(0, -3);
    return withParticle(stem, haeyo ? '이에요/예요' : '이/야');
  }
  if (text.endsWith('합니다')) return `${text.slice(0, -3)}${haeyo ? '해요' : '해'}`;
  if (text.endsWith('됩니다')) return `${text.slice(0, -3)}${haeyo ? '돼요' : '돼'}`;
  if (text.endsWith('습니다')) return attachAra(text.slice(0, -3), haeyo);
  if (text.endsWith('하세요')) return haeyo ? text : `${text.slice(0, -3)}해`;
  if (text.endsWith('주세요')) return haeyo ? text : `${text.slice(0, -3)}줘`;
  if (text.endsWith('이에요')) return haeyo ? text : `${text.slice(0, -3)}이야`;
  if (text.endsWith('예요')) return haeyo ? text : `${text.slice(0, -3)}야`;
  if (text.endsWith('해요')) return haeyo ? text : text.slice(0, -1);
  // "구워요·좋아요·바라요"처럼 모음이 달라도 '요'만 떼면 반말이 된다.
  if (text.endsWith('요')) return haeyo ? text : text.slice(0, -1);
  return text;
}

/** 문장 끝에 마침표가 없으면 붙인다 (링크·전화번호 줄은 그대로). */
export function asSentence(text: string): string {
  const value = text.trim().replace(/[~ㅋㅎ]+$/, '').trim();
  if (!value) return value;
  if (/[.!?]$/.test(value)) return value;
  if (/^(https?:|www\.|[a-z0-9.-]+\.[a-z]{2,}\/|[0-9-]{8,}$)/i.test(value)) return value;
  return `${value}.`;
}

/** 사장님이 적은 조각을 문장 재료로 다듬는다 — 앞뒤 공백·중복 마침표만. */
export function tidyFragment(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/[.。]+$/, '')
    .replace(/\s*[.!?]{2,}/g, '')
    .trim();
}

/** "매일 아침 직접 굽습니다" → "매일 아침 직접 굽고" (이어 붙일 수 없으면 null). */
function clauseForm(sentence: string): string | null {
  const text = sentence.trim();
  if (text.endsWith('합니다')) return `${text.slice(0, -3)}하고`;
  if (text.endsWith('됩니다')) return `${text.slice(0, -3)}되고`;
  if (text.endsWith('습니다')) return `${text.slice(0, -3)}고`;
  if (text.endsWith('해요')) return `${text.slice(0, -2)}하고`;
  return null;
}

/**
 * 사장님이 적은 강점 3개를 한 문장으로 잇는다.
 *
 *   ["매일 아침 직접 굽습니다", "주차와 포장이 편합니다", "예약 손님은 기다리지 않습니다"]
 *   → "매일 아침 직접 굽고, 주차와 포장이 편하고, 예약 손님은 기다리지 않아요."
 *
 * 이어 붙일 수 없는 문장은 그대로 한 문장씩 둔다 — 문법을 억지로 만들지 않는다.
 */
export function stitch(sentences: string[], style: SpeechStyle): string {
  const items = sentences.map(tidyFragment).filter(Boolean);
  if (items.length === 0) return '';
  if (items.length === 1) return asSentence(toSpeech(items[0], style));

  const parts: string[] = [];
  let chain: string[] = [];

  items.forEach((item, index) => {
    const last = index === items.length - 1;
    const clause = last ? null : clauseForm(item);
    if (clause) {
      chain.push(clause);
      return;
    }
    if (chain.length > 0) {
      parts.push(`${chain.join(', ')},`);
      chain = [];
    }
    parts.push(asSentence(toSpeech(item, style)));
  });
  if (chain.length > 0) {
    parts.push(asSentence(toSpeech(chain.join(', '), style)));
  }
  return parts.join(' ').replace(/,\s*\./g, '.').replace(/\s{2,}/g, ' ').trim();
}

/* ── 번역체 필터 ───────────────────────────────────────────────────────── */

interface AwkwardRule {
  label: string;
  test: RegExp;
}

/**
 * AI가 자주 내는 어색한 번역체. 하나라도 걸리면 그 글은 쓰지 않고 앱이 만든
 * 자연스러운 문장을 대신 내보낸다(후처리 필터).
 */
const AWKWARD_RULES: AwkwardRule[] = [
  { label: '만났어요', test: /(?:을|를|가|이)?\s*만났|만나(?:요|보세요|실 수 있|게 됩)/ },
  { label: '함께 만나요', test: /함께\s*(?:만나|해요|하세요|하는|합시다)/ },
  { label: '경험하세요', test: /경험(?:하세요|해보세요|을 선사|해 보시)/ },
  { label: '선사합니다', test: /선사(?:합니다|해요|드립니다)/ },
  { label: '다양한', test: /다양한\s+[가-힣]+(?:을|를|과|와)?\s*(?:준비|제공|만나|경험)/ },
  { label: '특별한 경험', test: /특별한\s*(?:경험|순간|만남)/ },
  { label: '소중한 고객', test: /소중한\s*(?:고객|손)님/ },
  { label: '최상의', test: /최상의|최고의|완벽한|업계 1위/ },
  { label: '감사를 표합니다', test: /감사를 표|에 대한 감사/ },
  { label: '기대합니다', test: /기대(?:합니다|드립니다|바랍니다)/ },
  { label: '즐기세요', test: /즐기(?:세요|시기 바랍니다|실 수 있)/ },
  { label: '제공해 드립니다', test: /제공(?:해 드립니다|합니다|드려요)/ },
  { label: '맛을 전합니다', test: /맛(?:과 감동)?을 전(?:합니다|해요|달)/ },
  { label: '고품격', test: /고품격|품격 있는|프리미엄한/ },
  // v6.1.1 — AI 인사말이 자주 내는 '엉성한 약속·말끝' (실제 사장님 문자엔 안 쓰는 말).
  { label: '만들어놨어요', test: /(?:만들어|준비해|구워)\s?놨어요|(?:만들어|준비해|구워)\s?놓았어요/ },
  {
    label: '찾아주시면 … 약속',
    test: /(?:찾아|방문|들러|와|오)\s?주시면[^.?!\n]{0,25}(?:드릴게요|드리겠습니다|만들어|준비해|보답)/,
  },
  { label: '꼭 한 번 찾아주세요', test: /꼭\s?한\s?번\s?(?:찾아|와|들러|방문)\s?주/ },
  {
    label: '더 … 만들어드릴게요',
    test: /(?:맛있게|예쁘게|신선하게|정성껏)\s?만들어\s?드릴게요|(?:더|꼭)\s?[가-힣]{0,6}\s?(?:만들어|해)\s?드릴게요/,
  },
];

/** 글 안에 남아 있는 번역체. 비어 있으면 손님에게 보내도 되는 문장이다. */
export function awkwardPhrases(text: string): string[] {
  const body = text.replace(/\s+/g, ' ');
  const found: string[] = [];
  AWKWARD_RULES.forEach((rule) => {
    if (rule.test.test(body) && !found.includes(rule.label)) found.push(rule.label);
  });
  return found;
}

/** 프롬프트에 그대로 넣는 금지 목록 — AI가 읽는 말과 필터가 보는 말을 맞춘다. */
export const AWKWARD_COPY_LIST =
  '만났어요, 함께 만나요, 경험하세요, 선사합니다, 다양한 …, 특별한 경험, 소중한 고객님, 최상의·최고의·완벽한, 감사를 표합니다, 기대합니다, 즐기세요, 제공해 드립니다, 고품격, 만들어놨어요, 찾아주시면 … 만들어드릴게요, 꼭 한 번 찾아주세요, 더 … 만들어드릴게요';

/** 마크다운·이모지·따옴표를 걷어내고 문장만 남긴다. */
export function polishCopy(text: string): string {
  return text
    .replace(/```[a-z]*/gi, '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^[>*\-·]\s+/gm, '')
    .replace(/[*_`]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?([,.!?])/g, '$1')
    .replace(/([.!?])\1+/g, '$1')
    .replace(/^["'“”‘’\s]+|["'“”‘’\s]+$/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .map((line) => line.replace(/,\s*\.$/, '.').trimEnd())
    .join('\n')
    .trim();
}

/** 스레드 글이 실제로 반말인가 — 존댓말 어미가 하나라도 보이면 false. */
export function isBanmal(text: string): boolean {
  const body = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !/^(https?:|www\.|[a-z0-9.-]+\.[a-z]{2,}\/|[0-9-]{8,})/i.test(line))
    .join(' ');
  if (!body) return false;
  return !/(니다|해요|어요|아요|예요|이에요|세요|십시오|습디다)/.test(body);
}

export function hashtagsIn(text: string): string[] {
  return text.match(/#[^\s#]+/g) ?? [];
}

/**
 * 두 문장이 같은 말을 되풀이하는가 — "매일 아침 굽는 무첨가 빵"과 "매일 아침 직접
 * 굽습니다"가 한 글에 둘 다 들어가면 같은 말을 두 번 하게 된다.
 */
export function sharesWords(a: string, b: string): boolean {
  const tokens = (text: string) =>
    text
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((word) => word.length >= 2);
  const left = new Set(tokens(a));
  const right = tokens(b);
  const common = right.filter((word) => left.has(word)).length;
  if (common >= 2) return true;
  return [...left].some((word) => word.length >= 4 && b.includes(word));
}

/** 한 줄 소개를 쓸지 — 강점과 같은 말이면 접어서 되풀이하지 않는다. */
export function keepsTagline(tagline: string, strengths: string[]): boolean {
  const value = tagline.trim();
  if (!value) return false;
  return !strengths.some((item) => item.trim() && sharesWords(value, item));
}

/** 모든 프롬프트가 함께 쓰는 자연스러운 한국어 규칙 (llm.ts가 붙여 쓴다). */
export const NATURAL_KOREAN_RULES = [
  '문장은 실제 한국인이 말하듯 쓴다. 번역체 금지: ' + AWKWARD_COPY_LIST + '.',
  '같은 뜻이면 짧게. 명사 나열 대신 동사를 살린다(빵은 굽고, 수업은 열고, 상담은 받는다).',
  '상품·서비스를 사람처럼 "만나다"라고 쓰지 않는다.',
].join('\n');
