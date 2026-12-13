/**
 * 손님 문의·리뷰 답장 (순수 모듈).
 *
 * 사장님이 손님에게 보낼 답장을 정중한 한국어로 만든다. 확인되지 않은 예약 가능
 * 여부·가격·영업시간은 절대 단정하지 않고, 필요하면 "확인 후 바로 안내"라고 쓴다.
 * AI가 없어도 이 문장이 그대로 나가므로 오프라인 테스트가 검사한다.
 */

export type ReplySituation = 'booking' | 'price' | 'review' | 'complaint';

export const REPLY_SITUATIONS: ReplySituation[] = ['booking', 'price', 'review', 'complaint'];

export const REPLY_SITUATION_LABELS: Record<ReplySituation, string> = {
  booking: '예약·시간 문의',
  price: '가격·상품 문의',
  review: '리뷰 감사 답장',
  complaint: '불만·양해 답장',
};

/** 칩만 눌러도 바로 답장을 쓸 수 있게, 상황마다 실제 손님 말투 예시를 둔다. */
export const REPLY_SITUATION_EXAMPLES: Record<ReplySituation, string> = {
  booking: '오늘 저녁 7시에 두 명 예약할 수 있나요?',
  price: '소금빵 가격이 어떻게 되나요?',
  review: '빵이 정말 맛있었어요. 다음에 또 갈게요!',
  complaint: '주문한 빵이 조금 늦게 도착했어요.',
};

export interface ReplyInput {
  situation: ReplySituation;
  /** 손님이 보낸 말 또는 리뷰. 비어 있어도 상황만으로 답장을 쓴다. */
  message: string;
  shopName: string;
  phone: string;
}

function head(input: ReplyInput): string {
  return input.shopName.trim()
    ? `안녕하세요, ${input.shopName.trim()}입니다.`
    : '안녕하세요, 문의 주셔서 감사합니다.';
}

function tail(input: ReplyInput): string {
  return input.phone.trim() ? `궁금한 점은 ${input.phone.trim()}로 연락 주시면 바로 도와드리겠습니다.` : '';
}

function lines(...parts: Array<string | null | undefined | false>): string {
  return parts
    .filter((part): part is string => Boolean(part && String(part).trim()))
    .join('\n\n')
    .trim();
}

/** 상황별 정중한 답장 — 숫자·약속은 확인 없이 만들지 않는다. */
export function localReply(input: ReplyInput): string {
  const greeting = head(input);
  const contact = tail(input);

  if (input.situation === 'review') {
    return lines(
      greeting,
      '따뜻한 말씀 남겨 주셔서 정말 감사합니다. 그 말씀이 큰 힘이 됩니다.',
      '다음에 오실 때도 정성껏 준비해 두겠습니다. 편하게 들러 주세요.',
      contact
    );
  }

  if (input.situation === 'complaint') {
    return lines(
      greeting,
      '먼저 불편을 드려 정말 죄송합니다. 말씀해 주신 내용은 놓치지 않고 확인하고 있습니다.',
      '확인되는 대로 바로 연락드리고, 같은 일이 반복되지 않도록 더 꼼꼼히 챙기겠습니다.',
      contact
    );
  }

  if (input.situation === 'price') {
    return lines(
      greeting,
      '문의 주셔서 감사합니다. 말씀하신 상품의 정확한 가격은 확인한 뒤 바로 안내드리겠습니다.',
      '원하시는 수량이나 날짜를 알려 주시면 더 정확하게 도와드릴 수 있습니다.',
      contact
    );
  }

  return lines(
    greeting,
    '문의 주셔서 감사합니다. 말씀하신 날짜와 시간은 매장 일정을 확인한 뒤 바로 안내드리겠습니다.',
    '급하시면 전화로 연락 주시면 바로 확인해 드리겠습니다.',
    contact
  );
}

/** AI 답장이 상황에 맞는지 검사한다 — 인사·길이·없는 링크 금지. */
export function looksLikeReply(text: string, input: ReplyInput): boolean {
  const body = text.trim();
  if (body.length < 25 || body.length > 600) return false;
  if (/https?:\/\//.test(body)) return false;
  if (!body.startsWith('안녕하세요')) return false;
  if (input.shopName.trim() && !body.includes(input.shopName.trim().slice(0, 4))) return false;
  return true;
}
