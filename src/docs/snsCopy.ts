/**
 * SNS 홍보 글 (순수 모듈, v5.9.5).
 *
 * 스레드 · 인스타그램 · 당근 동네소식 · 네이버 소식에 올릴 글을 사장님이 적은
 * 재료만으로 만든다. AI·저장소·React에 기대지 않으므로 오프라인 테스트가 그대로
 * 부르고, AI가 실패해도 손에 쥘 글이 항상 나온다.
 *
 * v5.9.5 — 채널마다 실제 한국 사장님이 쓰는 말투로 다시 썼다.
 *   · 스레드: 반말 구어체, 줄바꿈, 해시태그 없음
 *   · 인스타그램: 차분한 존댓말 + 해시태그 2~3개
 *   · 당근: 이웃에게 말 걸듯 친근하게, 방문 편의까지
 *   · 네이버: 플레이스 공지처럼 단정하게
 * 없는 가격·행사·영업시간·주소는 만들지 않는다.
 */

import type { SalesTone } from '../store/types';
import { asSentence, keepsTagline, stitch, tidyFragment, toSpeech, withParticle } from './korean';

export type SnsChannel = 'thread' | 'instagram' | 'danggeun' | 'naver';

/** 대표님이 정한 순서 그대로 (2026-12-14). */
export const SNS_CHANNELS: SnsChannel[] = ['thread', 'instagram', 'danggeun', 'naver'];

export const SNS_CHANNEL_LABELS: Record<SnsChannel, string> = {
  thread: '스레드',
  instagram: '인스타그램',
  danggeun: '당근 동네소식',
  naver: '네이버 소식',
};

/** 채널마다의 결 — 화면 안내 한 줄과 글쓰기 규칙이 같은 말을 쓴다. */
export const SNS_CHANNEL_HINTS: Record<SnsChannel, string> = {
  thread: '반말로 쓰듯 툭, 해시태그 없이',
  instagram: '차분한 존댓말, 해시태그 2~3개',
  danggeun: '이웃에게 말 걸듯 친근하게, 방문 편의까지',
  naver: '플레이스 공지처럼 단정하게',
};

export const SNS_CHANNEL_TONES: Record<SnsChannel, string> = {
  thread:
    '한국 스레드 말투. 반말 구어체(~어/~야/~봐/~돼)로 2~4줄, 줄바꿈으로 끊어 쓴다. 사장님이 옆에서 말하듯 1인칭. 해시태그 금지.',
  instagram:
    '차분한 존댓말(해요체). 첫 줄은 사장님이 적은 내용 그대로, 이어서 짧은 문장 1~2개. 마지막 줄에 관련 해시태그 2~3개.',
  danggeun:
    '동네 이웃에게 말 걸듯 친근한 존댓말. 방문 편의·혜택을 또렷하게, 이웃이 바로 올 수 있게. 해시태그 없음.',
  naver:
    '가게 공지 톤의 단정한 존댓말. 첫 줄은 [상호] + 소식 제목, 이어서 방문 안내. 해시태그 없음.',
};

export const SNS_TOPIC_PLACEHOLDER: Record<SnsChannel, string> = {
  thread: '예: 이번 주 토요일도 정상 영업합니다',
  instagram: '예: 오늘 구운 소금빵 1+1 이벤트',
  danggeun: '예: 오늘 구운 소금빵 1+1, 이웃님 먼저 드려요',
  naver: '예: 12월 신메뉴와 연말 예약 안내',
};

/** 광고페이지가 있든 없든 글에 쓸 수 있는, 사장님이 확인해 준 사실만. */
export interface ShopFacts {
  businessName: string;
  tagline: string;
  strengths: string[];
  phone: string;
  url: string | null;
  /** 영업시간 (v5.9.8) — 있으면 원터치 상황 버튼 문구에 쓴다. */
  hours?: string;
  /** 업종 톤 (v5.9.8) — 말투를 조금 더 맞춘다. */
  tone?: SalesTone;
  /** v7.1 — 1페이지 5문답에서 사장님이 적은 대표 상품(이름·가격). 없으면 그 줄을 안 쓴다. */
  products?: string[];
  /** v7.1 — 1페이지 5문답의 휴무·영업 안내(이미 hours 에 합쳐져 있으면 따로 안 쓴다). */
  closed?: string;
}

export interface SnsInput {
  channel: SnsChannel;
  /** 사장님이 적은 한 줄. 비어 있으면 가게 소개로 대신한다. */
  topic: string;
  shop: ShopFacts | null;
}

/** 같은 가게 이름이 채널마다 같은 해시태그가 되도록 공백을 지운다. */
function nameTag(name: string): string {
  const cleaned = name.replace(/[^\p{L}\p{N}]/gu, '');
  return cleaned.length >= 2 && cleaned.length <= 12 ? `#${cleaned}` : '';
}

/** 해시태그로 쓰기엔 의미가 약한 말 — 지어내지 않고 빼기만 한다. */
const WEAK_TAGS = new Set([
  '오늘', '내일', '이번', '주말', '저희', '우리', '정상', '안내', '소식', '그리고',
  '합니다', '있습니다', '드립니다', '새로운', '많은', '조금', '영업', '때문',
]);

/** 사장님이 적은 한 줄에서 해시태그 후보를 뽑는다 — 뜻이 또렷한 말부터. */
function topicTags(topic: string): string[] {
  const words = topic
    .split(/[\s,·/!?~+&]+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter(
      (word) =>
        word.length >= 2 && word.length <= 10 && !WEAK_TAGS.has(word) && !/^\d+$/.test(word)
    );
  return words
    .map((word, index) => ({ word, index }))
    .sort((a, b) => b.word.length - a.word.length || a.index - b.index)
    .slice(0, 2)
    .sort((a, b) => a.index - b.index)
    .map((entry) => `#${entry.word}`);
}

/** 인스타그램만 해시태그를 쓴다 — 스레드·당근·네이버는 붙이지 않는다. */
export function hashtagsFor(input: SnsInput): string[] {
  if (input.channel !== 'instagram') return [];
  const tags = [
    input.shop ? nameTag(input.shop.businessName) : '',
    ...topicTags(input.topic),
  ].filter(Boolean);
  // 두 개가 안 되면 가게를 설명하는 성글 하나만 보탠다 — 없는 말은 안 만든다.
  if (tags.length < 2) tags.push('#동네가게');
  // 세 개까지 — 한 줄에 담겨야 보기 좋다.
  return [...new Set(tags)].slice(0, 3);
}

function block(parts: Array<string | null | undefined | false>): string {
  return parts
    .filter((part): part is string => Boolean(part && String(part).trim()))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** 상호를 문장 안에서 부르는 형태 — 받침에 맞춰 '이에요/예요', '이야/야'. */
function nameLine(name: string, sentenceEnd: 'haeyo' | 'banmal'): string {
  if (!name) return '';
  const called = withParticle(name, sentenceEnd === 'haeyo' ? '이에요/예요' : '이/야');
  return `${called}.`;
}

/** 당근·네이버(동네 소식·공지)에서만 전화를 안내한다. */
function phoneLine(phone: string): string {
  if (!phone) return '';
  return `문의는 ${withParticle(phone, '으로/로')} 연락 주세요.`;
}

/** 이미 서술어로 끝나는 문장인가 — "…이벤트"처럼 명사로 끝나면 서술어를 붙인다. */
function endsAsSentence(text: string): boolean {
  return /(다|요|까|죠|네|야|어|아|해|돼|줘|봐|워|와|러|려|지|게|오)$/.test(text.trim());
}

/** 사장님이 적은 한 줄을 채널 말투의 첫 문장으로 — 명사구는 "…예요/…야"로 잇는다. */
function hook(text: string, style: 'haeyo' | 'banmal'): string {
  const spoken = toSpeech(tidyFragment(text), style);
  if (!spoken) return '';
  if (endsAsSentence(spoken)) return asSentence(spoken);
  return asSentence(withParticle(spoken, style === 'haeyo' ? '이에요/예요' : '이/야'));
}

/**
 * 채널 성격에 맞춰, 사장님이 적은 말 그대로의 홍보 글.
 * 비어 있는 항목은 통째로 빠지고, 어떤 문장도 새 사실을 만들지 않는다.
 */
export function localSnsPost(input: SnsInput): string {
  const shop = input.shop;
  const topic = tidyFragment(input.topic);
  const name = (shop?.businessName ?? '').trim();
  const tagline = tidyFragment(shop?.tagline ?? '');
  const strengths = (shop?.strengths ?? []).map(tidyFragment).filter(Boolean);
  const phone = (shop?.phone ?? '').trim();
  const url = shop?.url ?? '';
  const strengthLine = stitch(strengths, input.channel === 'thread' ? 'banmal' : 'haeyo');
  // 강점과 같은 말이면 한 줄 소개를 접는다 — 같은 말을 두 번 하지 않는다.
  const showTagline = keepsTagline(tagline, strengths);
  // v7.1 — 1페이지 5문답에서 사장님이 적은 대표 상품만 그대로 옮긴다(지어낸 메뉴 0).
  const products = (shop?.products ?? [])
    .map((item) => tidyFragment(item))
    .filter(Boolean)
    .slice(0, 3);
  const menuLine = products.length > 0 ? products.join(', ') : '';

  if (input.channel === 'thread') {
    const lines: string[] = [];
    if (topic) lines.push(hook(topic, 'banmal'));
    const intro = nameLine(name, 'banmal');
    if (intro) lines.push([intro, strengthLine].filter(Boolean).join(' '));
    else if (strengthLine) lines.push(strengthLine);
    if (!topic && showTagline) lines.push(hook(tagline, 'banmal'));
    // 스레드 본문에는 전화번호도 링크도 넣지 않는다 (v5.9.6) —
    // 링크는 올린 뒤 첫 댓글(고정 댓글)에 따로 붙인다.
    lines.push('근처면 편하게 들러 봐. 궁금한 건 댓글로 물어봐.');
    return block(lines);
  }

  if (input.channel === 'danggeun') {
    return block([
      name ? `이웃님들, ${nameLine(name, 'haeyo')}` : '이웃님들께 알려 드려요.',
      topic ? hook(topic, 'haeyo') : null,
      showTagline && tagline !== topic ? hook(tagline, 'haeyo') : null,
      strengthLine,
      menuLine ? `대표 메뉴는 ${menuLine}예요.` : null,
      phone ? `가까우시면 편하게 들러 주세요. ${phoneLine(phone)}` : '가까우시면 편하게 들러 주세요.',
      url,
    ]);
  }

  if (input.channel === 'naver') {
    const headline = name ? `[${name}] ${topic || tagline || '가게 소식'}` : topic || tagline || '가게 소식';
    return block([
      headline,
      '',
      name ? `안녕하세요, ${name}입니다.` : '안녕하세요.',
      showTagline && tagline !== topic ? hook(tagline, 'haeyo') : null,
      strengthLine,
      menuLine ? `대표 메뉴는 ${menuLine}입니다.` : null,
      phone ? `방문·문의 ${phone}` : null,
      url ? `자세한 안내는 ${url}` : null,
    ]);
  }

  // 인스타그램 — 사장님의 첫 줄, 짧은 사실, 해시태그 2~3개.
  // 인스타그램도 본문에는 전화번호·링크 없이 글과 해시태그만 (링크는 첫 댓글에).
  const tags = hashtagsFor(input).join(' ');
  return block([
    hook(topic || tagline || (name ? `${name}의 오늘` : '가게의 오늘'), 'haeyo'),
    showTagline && tagline !== topic && !topic ? hook(tagline, 'haeyo') : null,
    strengthLine,
    menuLine ? `대표 메뉴는 ${menuLine}예요.` : null,
    tags ? `\n${tags}` : null,
  ]);
}
