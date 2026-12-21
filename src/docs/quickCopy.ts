/**
 * 원터치 상황 문구 (순수 모듈, v5.9.8).
 *
 * 타이핑이 귀찮은 사장님을 위해, 상황 버튼 하나만 누르면 그 자리에서 완성된
 * 홍보 글(3번 SNS)과 손님 답장(4번)이 바로 나온다. AI·저장소·React에 기대지
 * 않으므로 오프라인 테스트가 그대로 검사한다.
 *
 * 원칙
 *   · 사장님이 저장해 둔 가게 정보(상호·영업시간·연락처·링크·강점)만 쓴다.
 *     없는 메뉴 이름·가격·할인율·재고는 만들지 않는다.
 *   · 스레드는 반말 구어체·해시태그 없음·본문에 전화번호/링크 없음(v5.9.6 규칙).
 *   · 인스타그램은 차분한 해요체 + 해시태그 2~3개, 본문에 전화번호/링크 없음.
 *   · 당근은 이웃에게 말 걸듯 친근하게 + 전화·링크, 네이버는 플레이스 공지 톤.
 *   · 번역체·상투어 금지(`awkwardPhrases`가 0개여야 한다).
 */

import { asSentence, stitch, tidyFragment, withParticle } from './korean';
import type { SnsChannel } from './snsCopy';

/* ── 3번 SNS 글 — 원터치 상황 버튼 4종 ─────────────────────────────────── */

export type SnsQuick = 'open' | 'closed' | 'deal' | 'thanks';

export const SNS_QUICKS: SnsQuick[] = ['open', 'closed', 'deal', 'thanks'];

export const SNS_QUICK_LABELS: Record<SnsQuick, string> = {
  open: '오늘 영업 안내',
  closed: '오늘 휴무 안내',
  deal: '신메뉴·할인',
  thanks: '단골 감사 인사',
};

/** 버튼 아이콘 — 미니멀 라인 아이콘만(@expo/vector-icons Ionicons 이름). */
export const SNS_QUICK_ICONS: Record<SnsQuick, string> = {
  open: 'time-outline',
  closed: 'moon-outline',
  deal: 'pricetag-outline',
  thanks: 'heart-outline',
};

/** 자유 입력칸에 미리 채워 두는 한 줄 — 사장님이 다듬어 다시 쓸 수 있다. */
export const SNS_QUICK_TOPICS: Record<SnsQuick, string> = {
  open: '오늘 정상 영업합니다',
  closed: '오늘은 휴무입니다',
  deal: '새 메뉴와 할인 소식',
  thanks: '늘 찾아주셔서 감사합니다',
};

/* ── 4번 고객 답장 — 원터치 상황 버튼 4종 ──────────────────────────────── */

export type ReplyQuick = 'price_booking' | 'hours_location' | 'review5' | 'apology';

export const REPLY_QUICKS: ReplyQuick[] = ['price_booking', 'hours_location', 'review5', 'apology'];

export const REPLY_QUICK_LABELS: Record<ReplyQuick, string> = {
  price_booking: '가격·예약 문의',
  hours_location: '위치·영업시간',
  review5: '별점 5점 감사',
  apology: '불만 정중 사과',
};

export const REPLY_QUICK_ICONS: Record<ReplyQuick, string> = {
  price_booking: 'receipt-outline',
  hours_location: 'location-outline',
  review5: 'star-outline',
  apology: 'chatbubble-ellipses-outline',
};

/** 가게에 대해 저장해 둔 사실만 — 지어내지 않는다. */
export interface QuickShop {
  businessName: string;
  tagline?: string;
  strengths?: string[];
  phone: string;
  url?: string | null;
  hours?: string;
}

function clean(value: string | undefined | null): string {
  return (value ?? '').trim();
}

function block(parts: Array<string | null | undefined | false>): string {
  return parts
    .filter((part): part is string => Boolean(part && String(part).trim()))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function nameTag(name: string): string {
  const cleaned = name.replace(/[^\p{L}\p{N}]/gu, '');
  return cleaned.length >= 2 && cleaned.length <= 12 ? `#${cleaned}` : '';
}

function tagsFor(name: string, extra: string): string {
  const list = [nameTag(name), extra, '#동네가게'].filter(Boolean);
  return [...new Set(list)].slice(0, 3).join(' ');
}

/** 영업시간을 문장에 넣을 때 — "…예요" / "…야" (받침에 맞춰). */
function hoursSentence(hours: string, style: 'haeyo' | 'banmal'): string {
  if (!hours) return '';
  if (style === 'banmal') return asSentence(`영업시간은 ${withParticle(hours, '이/야')}`);
  return asSentence(`영업시간은 ${withParticle(hours, '이에요/예요')}`);
}

/** 당근·네이버에서만 전화를 안내한다. */
function phoneLead(phone: string, style: 'haeyo' | 'banmal'): string {
  if (!phone) return '';
  if (style === 'banmal') return `궁금한 건 ${withParticle(phone, '으로/로')} 연락해.`;
  return `문의는 ${withParticle(phone, '으로/로')} 연락 주세요.`;
}

/**
 * 상황 버튼 하나로 만드는 채널별 완성 글.
 * 스레드·인스타그램은 본문에 전화·링크를 넣지 않는다(첫 댓글에 단다).
 */
export function localQuickSns(
  quick: SnsQuick,
  channel: SnsChannel,
  shopInput: QuickShop | null
): string {
  const shop = shopInput ?? { businessName: '', phone: '' };
  const name = clean(shop.businessName);
  const hours = clean(shop.hours);
  const phone = clean(shop.phone);
  const url = clean(shop.url);
  const strengths = (shop.strengths ?? []).map(tidyFragment).filter(Boolean);
  const banmal = channel === 'thread';
  const strengthLine = stitch(strengths, banmal ? 'banmal' : 'haeyo');

  if (channel === 'thread') {
    if (quick === 'open') {
      return block([
        '오늘도 문 열었어.',
        name
          ? `${withParticle(name, '이/야')}. ${hoursSentence(hours, 'banmal') || '평소처럼 정상 영업해.'}`
          : hoursSentence(hours, 'banmal') || '평소처럼 정상 영업해.',
        strengthLine,
        '근처면 편하게 들러 봐.',
      ]);
    }
    if (quick === 'closed') {
      return block([
        '오늘은 하루 쉬어.',
        name ? `${withParticle(name, '이/야')}. 내일 다시 문 열게.` : '내일 다시 문 열게.',
        '급한 일은 댓글로 남겨 줘.',
      ]);
    }
    if (quick === 'deal') {
      return block([
        '새 메뉴와 할인 소식이야.',
        name ? `${name}에 새로 나온 메뉴랑 할인을 준비했어.` : '새로 나온 메뉴랑 할인을 준비했어.',
        strengthLine,
        '와서 직접 보고 가. 근처면 편하게 들러 봐.',
      ]);
    }
    return block([
      name ? `${withParticle(name, '이/야')}. 늘 찾아와 줘서 고마워.` : '늘 찾아와 줘서 고마워.',
      strengthLine,
      '다음에도 편하게 들러 봐.',
    ]);
  }

  if (channel === 'instagram') {
    if (quick === 'open') {
      return block([
        '오늘도 정상 영업해요.',
        name
          ? `${name}은 오늘도 문을 열고 있어요. ${hoursSentence(hours, 'haeyo')}`
          : hoursSentence(hours, 'haeyo') || '오늘도 문을 열고 있어요.',
        strengthLine,
        '오늘도 편하게 들러 주세요.',
        `\n${tagsFor(name, '#오늘영업')}`,
      ]);
    }
    if (quick === 'closed') {
      return block([
        '오늘은 하루 쉬어갑니다.',
        name ? `${name}은 오늘 휴무예요. 내일 다시 문을 열게요.` : '오늘은 휴무예요. 내일 다시 문을 열게요.',
        `\n${tagsFor(name, '#휴무안내')}`,
      ]);
    }
    if (quick === 'deal') {
      return block([
        '새 메뉴와 할인 소식이 들어왔어요.',
        name ? `${name}에 새 메뉴를 준비했어요. 이번에는 할인 소식도 함께예요.` : '새 메뉴를 준비했어요. 이번에는 할인 소식도 함께예요.',
        strengthLine,
        '자세한 내용은 매장에서 확인해 주세요.',
        `\n${tagsFor(name, '#신메뉴')}`,
      ]);
    }
    return block([
      '늘 찾아주셔서 감사합니다.',
      name
        ? `${name}을 찾아 주시는 분들이 있어 오늘도 힘이 났어요.`
        : '찾아 주시는 분들이 있어 오늘도 힘이 났어요.',
      strengthLine,
      '다음에도 정성껏 준비해 둘게요.',
      `\n${tagsFor(name, '#단골감사')}`,
    ]);
  }

  if (channel === 'danggeun') {
    if (quick === 'open') {
      return block([
        name ? `이웃님들, ${withParticle(name, '은/는')} 오늘도 정상 영업해요.` : '이웃님들, 오늘도 정상 영업해요.',
        hoursSentence(hours, 'haeyo'),
        strengthLine,
        phone ? `가까우시면 편하게 들러 주세요. ${phoneLead(phone, 'haeyo')}` : '가까우시면 편하게 들러 주세요.',
        url,
      ]);
    }
    if (quick === 'closed') {
      return block([
        name ? `이웃님들, 오늘 ${withParticle(name, '은/는')} 하루 쉬어요.` : '이웃님들, 오늘은 하루 쉬어요.',
        '내일 다시 정상 영업합니다.',
        phone ? `급하신 일은 ${withParticle(phone, '으로/로')} 연락 주세요.` : null,
        url,
      ]);
    }
    if (quick === 'deal') {
      return block([
        name ? `이웃님들, ${name}에 새 소식이 있어요.` : '이웃님들, 새 소식이 있어요.',
        '새 메뉴와 할인을 준비했어요.',
        strengthLine,
        phone ? `가까우시면 편하게 들러 주세요. ${phoneLead(phone, 'haeyo')}` : '가까우시면 편하게 들러 주세요.',
        url,
      ]);
    }
    return block([
      name ? `이웃님들, 늘 ${withParticle(name, '을/를')} 찾아주셔서 감사해요.` : '이웃님들, 늘 찾아주셔서 감사해요.',
      strengthLine,
      phone ? `가까우시면 다음에도 편하게 들러 주세요. ${phoneLead(phone, 'haeyo')}` : '가까우시면 다음에도 편하게 들러 주세요.',
      url,
    ]);
  }

  // naver — 플레이스 공지 톤: [상호] 제목, 한 줄 띄고 본문
  const notice = (headline: string, lines: Array<string | null | undefined | false>) =>
    `${headline}\n\n${block([
      name ? `안녕하세요, ${name}입니다.` : '안녕하세요.',
      ...lines,
      phone ? `방문·문의 ${phone}` : null,
      url ? `자세한 안내는 ${url}` : null,
    ])}`;

  if (quick === 'open') {
    return notice(name ? `[${name}] 오늘 정상 영업 안내` : '오늘 정상 영업 안내', [
      `오늘도 문을 열었습니다. ${hoursSentence(hours, 'haeyo')}`,
      strengthLine,
    ]);
  }
  if (quick === 'closed') {
    return notice(name ? `[${name}] 오늘 휴무 안내` : '오늘 휴무 안내', [
      '오늘은 하루 휴무입니다. 내일부터 정상 영업합니다.',
    ]);
  }
  if (quick === 'deal') {
    return notice(name ? `[${name}] 신메뉴·할인 소식` : '신메뉴·할인 소식', [
      '새 메뉴와 할인 소식을 알려 드립니다. 자세한 내용은 매장에서 확인해 주세요.',
      strengthLine,
    ]);
  }
  return notice(name ? `[${name}] 늘 찾아주셔서 감사합니다` : '늘 찾아주셔서 감사합니다', [
    name
      ? `${name}을 찾아 주신 손님들 덕분에 오늘도 문을 열었습니다. 늘 감사드립니다.`
      : '찾아 주신 손님들 덕분에 오늘도 문을 열었습니다. 늘 감사드립니다.',
    strengthLine,
  ]);
}

/* ── 4번 고객 답장 — 상황 버튼 하나로 완성되는 정중한 답장 ────────────── */

function greet(shop: QuickShop): string {
  const name = clean(shop.businessName);
  return name ? `안녕하세요, ${name}입니다.` : '안녕하세요, 문의 주셔서 감사합니다.';
}

function contactTail(shop: QuickShop): string {
  const phone = clean(shop.phone);
  if (!phone) return '';
  return `더 궁금하신 점은 ${withParticle(phone, '으로/로')} 연락 주세요.`;
}

/**
 * 상황 버튼 하나로 만드는 손님 답장.
 * 확인되지 않은 가격·예약 가능 여부·영업시간은 단정하지 않는다(영업시간은 사장님이 적은 경우에만).
 */
export function localQuickReply(quick: ReplyQuick, shopInput: QuickShop | null): string {
  const shop = shopInput ?? { businessName: '', phone: '' };
  const name = clean(shop.businessName);
  const hours = clean(shop.hours);

  if (quick === 'price_booking') {
    return block([
      greet(shop),
      '문의 주신 가격과 예약 가능 여부는 매장 일정을 확인한 뒤 바로 알려 드릴게요.',
      '원하시는 날짜와 시간, 인원을 함께 알려 주시면 더 정확하게 도와드릴 수 있어요.',
      contactTail(shop),
    ]);
  }

  if (quick === 'hours_location') {
    const hoursLine = hours
      ? `영업시간은 ${withParticle(hours, '이에요/예요')}.`
      : '영업시간은 확인한 뒤 바로 알려 드릴게요.';
    const walkLine = name
      ? `찾아오시는 길은 네이버 지도에서 '${name}'${withParticle(name, '을/를').slice(name.length)} 검색하시면 바로 나옵니다.`
      : '찾아오시는 길은 매장 안내를 확인해 주세요.';
    return block([greet(shop), hoursLine, walkLine, contactTail(shop)]);
  }

  if (quick === 'review5') {
    return block([
      greet(shop),
      '별점 5점 남겨 주셔서 정말 감사합니다. 이런 말씀 한 줄이 하루 종일 힘이 돼요.',
      '다음에 오실 때도 정성껏 준비해 두고 있겠습니다. 편하게 들러 주세요.',
      contactTail(shop),
    ]);
  }

  return block([
    greet(shop),
    '불편을 드려 진심으로 죄송합니다. 말씀해 주신 내용은 놓치지 않고 바로 확인하고 있습니다.',
    '확인되는 대로 연락드리고, 같은 일이 다시 생기지 않도록 더 꼼꼼히 챙기겠습니다.',
    contactTail(shop),
  ]);
}

/**
 * 자유 입력칸에 손님이 보낸 말을 적었을 때, 어느 원터치 상황에 가까운지 고른다.
 * (AI가 꺼져 있어도 상황에 맞는 답장이 나오게 하는 기준)
 */
export function detectReplyQuick(message: string): ReplyQuick {
  const text = message.trim();
  if (!text) return 'price_booking';
  if (/(환불|불편|불만|늦게|늦었|실망|문제|최악|항의|짜증|엉망|식었|미지근|안 와|취소하고)/.test(text)) {
    return 'apology';
  }
  if (/(별점|리뷰|맛있|좋았|감사|최고|또 갈|또 올|친절|맛나|예뻤|만족|잘 먹)/.test(text)) {
    return 'review5';
  }
  if (/(위치|주소|어디|어느 쪽|찾아|오시는 길|주차|영업시간|몇 시에 열|몇 시까지|문 여|문 닫)/.test(text)) {
    return 'hours_location';
  }
  return 'price_booking';
}

/** 원터치 상황 → 기존 답장 상황(프롬프트·AI 다듬기용). */
export function quickToSituation(quick: ReplyQuick): 'booking' | 'price' | 'review' | 'complaint' {
  switch (quick) {
    case 'review5':
      return 'review';
    case 'apology':
      return 'complaint';
    case 'price_booking':
      return 'price';
    default:
      return 'booking';
  }
}
