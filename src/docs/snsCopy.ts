/**
 * SNS 홍보 글 (순수 모듈).
 *
 * 스레드 · 인스타그램 · 당근 동네소식 · 네이버 소식에 올릴 글을 사장님이 적은
 * 재료만으로 만든다. AI·저장소·React에 기대지 않으므로 오프라인 테스트가 그대로
 * 부르고, AI가 실패해도 손에 쥘 글이 항상 나온다.
 * 없는 가격·행사·영업시간·주소는 만들지 않는다.
 */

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
  thread: '짧고 톡 쏘는 구어체로',
  instagram: '감성 문장과 해시태그로',
  danggeun: '동네 이웃에게 친근하게, 혜택을 또렷하게',
  naver: '플레이스 공지·방문 안내 톤으로',
};

export const SNS_CHANNEL_TONES: Record<SnsChannel, string> = {
  thread: '짧고 톡 쏘는 구어체. 두세 줄, 말하듯이. 해시태그는 1~2개.',
  instagram: '감성적인 첫 문장 + 짧은 사실 + 해시태그 4~5개.',
  danggeun: '동네 이웃에게 말 걸듯 친근하게. 혜택·소식을 또렷하게, 이웃이 바로 올 수 있게.',
  naver: '플레이스 공지·방문 안내 톤. 차분한 존댓말로 소식과 방문 안내를 정리.',
};

export const SNS_TOPIC_PLACEHOLDER: Record<SnsChannel, string> = {
  thread: '예: 이번 주 토요일도 정상 영업합니다',
  instagram: '예: 오늘 구운 소금빵 1+1 이벤트',
  danggeun: '예: 오늘 구운 소금빵 1+1, 이웃님 먼저 드려요',
  naver: '예: 12월 신메뉴와 연말 예약 안내',
};

/** 홈페이지가 있든 없든 글에 쓸 수 있는, 사장님이 확인해 준 사실만. */
export interface ShopFacts {
  businessName: string;
  tagline: string;
  strengths: string[];
  phone: string;
  url: string | null;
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
  '합니다', '있습니다', '드립니다', '합니다', '새로운', '많은', '조금',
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

const CHANNEL_TAGS: Record<SnsChannel, string[]> = {
  thread: ['#동네가게'],
  instagram: ['#가게홍보', '#매장소식'],
  danggeun: ['#당근동네소식', '#동네가게'],
  naver: ['#가게소식', '#방문안내'],
};

export function hashtagsFor(input: SnsInput): string[] {
  const tags = [
    input.shop ? nameTag(input.shop.businessName) : '',
    ...topicTags(input.topic),
    ...CHANNEL_TAGS[input.channel],
  ].filter(Boolean);
  // 네 개까지만 — 한 줄에 담겨야 보기 좋다.
  return [...new Set(tags)].slice(0, 4);
}

function lines(...parts: Array<string | null | undefined | false>): string {
  return parts.filter((part): part is string => Boolean(part && String(part).trim())).join('\n');
}

function bulletList(strengths: string[]): string {
  return strengths
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((item) => `· ${item}`)
    .join('\n');
}

/**
 * 채널 성격에 맞춰, 사장님이 적은 말 그대로의 홍보 글.
 * 비어 있는 항목은 통째로 빠지고, 어떤 문장도 새 사실을 만들지 않는다.
 */
export function localSnsPost(input: SnsInput): string {
  const shop = input.shop;
  const topic = input.topic.trim();
  const name = shop?.businessName.trim() ?? '';
  const tagline = shop?.tagline.trim() ?? '';
  const intro = topic || tagline;
  const bullets = shop ? bulletList(shop.strengths) : '';
  const phone = shop?.phone.trim() ?? '';
  const url = shop?.url ?? '';
  const tags = hashtagsFor(input).join(' ');

  if (input.channel === 'thread') {
    return lines(
      intro || (name ? `${name} 소식` : '가게 소식'),
      name ? `${name}입니다.` : null,
      phone ? `문의 ${phone}` : null,
      url,
      tags
    ).trim();
  }

  if (input.channel === 'danggeun') {
    return lines(
      name ? `이웃님들, ${name} 소식이에요.` : '이웃님들께 알려 드려요.',
      intro,
      tagline && tagline !== intro ? tagline : null,
      bullets,
      phone ? `궁금하시면 ${phone}로 편하게 연락 주세요.` : null,
      url,
      '',
      tags
    ).trim();
  }

  if (input.channel === 'naver') {
    return lines(
      `[${name || '가게 소식'}] ${intro || '새로운 소식을 전합니다'}`,
      '',
      name ? `안녕하세요, ${name}입니다.` : '안녕하세요.',
      tagline && tagline !== intro ? tagline : null,
      bullets,
      phone ? `방문·문의 ${phone}` : null,
      url ? `자세한 안내: ${url}` : null,
      '',
      tags
    ).trim();
  }

  // 인스타그램 — 감성 첫 문장, 짧은 사실, 해시태그.
  return lines(
    intro || (name ? `${name}의 하루` : '가게의 하루'),
    '',
    name && intro !== tagline ? `— ${name}` : null,
    bullets,
    phone ? `예약·문의 ${phone}` : null,
    url,
    '',
    tags
  ).trim();
}
