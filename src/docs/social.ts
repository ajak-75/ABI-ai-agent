/**
 * SNS 홍보 글 · 손님 답장의 AI 다듬기 (v5.9.5).
 *
 * 기본은 앱 안에서 만드는 로컬 문장(`snsCopy`, `replyCopy`)이고, 키 없는 무료 AI
 * 두뇌가 연결되면 말투만 다듬는다. AI가 실패하거나 규칙을 어기면 로컬 문장을
 * 그대로 쓴다 — 화면에는 언제나 복사할 수 있는 글이 있다.
 *
 * v5.9.5 — 번역체("빵을 만났어요", "함께 만나요")를 프롬프트에서 금지하고,
 * 돌아온 글을 `awkwardPhrases`로 다시 검사한다. 스레드는 반말·무해시태그를 강제한다.
 */

import { askAutoFree } from '../brain/llm';
import { loadBrain } from '../store';
import { AWKWARD_COPY_LIST, awkwardPhrases, hashtagsIn, polishCopy } from './korean';
import { hashtagsFor, localSnsPost, SNS_CHANNEL_LABELS, SNS_CHANNEL_TONES } from './snsCopy';
import type { SnsChannel, SnsInput } from './snsCopy';
import { localReply, looksLikeReply, REPLY_SITUATION_LABELS } from './replyCopy';
import type { ReplyInput } from './replyCopy';
import { localQuickReply } from './quickCopy';
import type { ReplyQuick } from './quickCopy';

export interface SocialResult {
  text: string;
  source: 'local' | 'auto';
  note: string | null;
}

const SNS_SYSTEM = [
  '너는 동네 가게 사장님을 대신해 스레드·인스타그램·당근·네이버에 올릴 홍보 글을 쓰는 한국어 카피라이터다.',
  '가장 중요한 것: 실제 한국 사장님이 손으로 쓴 것처럼 자연스러워야 한다. 번역체는 실패다.',
  '',
  '규칙:',
  `1. 다음 표현은 절대 쓰지 않는다 — ${AWKWARD_COPY_LIST}.`,
  '2. "~을 만나다", "함께 만나요", "경험하세요", "선사합니다"처럼 상품을 사람처럼 만나는 표현 금지. 빵은 굽고, 수업은 열고, 상담은 받는다.',
  '3. 입력에 없는 가격·할인·행사·영업시간·주소·수상·재고는 절대 만들지 않는다.',
  '4. 채널의 말투를 지킨다 — 스레드: 반말 구어체(~어/~야/~봐/~돼), 해시태그 금지 / 인스타그램: 차분한 존댓말 + 해시태그 2~3개 / 당근 동네소식: 이웃에게 말 걸듯 친근한 존댓말, 해시태그 없음 / 네이버 소식: 플레이스 공지 톤의 단정한 존댓말, 해시태그 없음.',
  '5. 사장님이 적은 문장의 뜻과 단어를 살린다. 과장 형용사(최고, 완벽, 1위) 금지.',
  '6. 해시태그가 아닌 본문 안에 상호를 자연스럽게 한 번 넣는다.',
  '7. 스레드·인스타그램 본문에는 전화번호도 링크(URL)도 절대 쓰지 않는다. 링크는 손님이 첫 댓글에 직접 단다.',
  '8. 당근·네이버에서 링크가 주어졌으면 그 링크를 한 번만 그대로 넣는다. 새 링크를 만들지 않는다.',
  '9. 이모지·마크다운·따옴표 금지. 글 본문만 출력한다.',
].join('\n');

const REPLY_SYSTEM = [
  '너는 동네 가게 사장님을 대신해 손님 문의·리뷰에 답장을 쓰는 한국어 응대 담당자다.',
  '규칙:',
  '1. 첫 줄은 반드시 "안녕하세요, (상호)입니다."로 시작한다.',
  '2. 확인되지 않은 예약 가능 여부·가격·영업시간·재고·배송일을 단정하지 않는다. 필요하면 "확인한 뒤 바로 알려 드릴게요"라고 쓴다.',
  `3. 번역체·상투어 금지 — ${AWKWARD_COPY_LIST}. 사람이 실제로 손님에게 답장하듯 쓴다.`,
  '4. 3~5문장, 300자 이내. 정중한 존댓말, 다정하고 담백하게.',
  '5. 이모지·해시태그·마크다운·링크 금지.',
  '6. 답장 본문만 출력한다. 설명·머리말 없이.',
].join('\n');

function tidy(text: string): string {
  return polishCopy(text);
}

function shopBlock(input: SnsInput): string[] {
  const shop = input.shop;
  // 스레드·인스타그램은 본문에 전화·링크를 쓰지 않으므로 모델에 주지도 않는다.
  const contactFree = input.channel === 'thread' || input.channel === 'instagram';
  return [
    `채널: ${SNS_CHANNEL_LABELS[input.channel]} — ${SNS_CHANNEL_TONES[input.channel]}`,
    `상호: ${shop?.businessName || '(아직 없음)'}`,
    `한 줄 소개: ${shop?.tagline || '(없음)'}`,
    `핵심 강점: ${shop?.strengths.filter(Boolean).join(' / ') || '(없음)'}`,
    contactFree ? null : `전화: ${shop?.phone || '(없음)'}`,
    contactFree ? null : `광고페이지 링크: ${shop?.url || '(없음)'}`,
    `오늘 알릴 내용: ${input.topic.trim() || '(없음 — 가게 소개로 써 주세요)'}`,
    `해시태그 후보: ${hashtagsFor(input).join(' ') || '(없음 — 해시태그를 쓰지 않는 채널)'}`,
  ].filter((line): line is string => Boolean(line));
}

/** 전화번호·링크가 본문에 들어갔는지 — 스레드·인스타그램은 첫 댓글로 보낸다. */
function hasContact(text: string): boolean {
  return /https?:\/\//.test(text) || /\b0\d{1,2}[-\s]?\d{3,4}[-\s]?\d{4}\b/.test(text);
}

/** 인스타그램은 해시태그 2~3개를 마지막 줄에 둔다. */
function fitsInstagram(text: string): boolean {
  const tags = hashtagsIn(text);
  return tags.length >= 2 && tags.length <= 4 && !hasContact(text);
}

/** 손님 문의·리뷰 답장. 같은 원칙으로 로컬 문장이 바닥선이다. */
export async function generateSnsPost(input: SnsInput): Promise<SocialResult> {
  const local = localSnsPost(input);
  const channel: SnsChannel = input.channel;
  // 스레드는 앱이 쓴 반말 문장을 그대로 쓴다 — 짧은 반말은 모델이 말투를 흔들기 쉽고
  // ("예약 손님은 입장 즉시 끊어줄게" 같은 문장), 사장님 말을 그대로 잇는 쪽이 정확하다.
  if (channel === 'thread') return { text: local, source: 'local', note: null };
  try {
    const brain = await loadBrain();
    if (brain.provider === 'local') return { text: local, source: 'local', note: null };
    const result = await askAutoFree(
      SNS_SYSTEM,
      [...shopBlock(input), '위 내용만으로 홍보 글을 써 주세요.'].join('\n'),
      { maxTokens: 700, temperature: 0.65 }
    );
    const text = tidy(result.text);
    // 해시태그가 아니라 본문에서 가게를 부르는지 본다.
    const bodyOnly = text
      .split('\n')
      .filter((line) => !line.trim().startsWith('#'))
      .join(' ');
    const keepsName =
      !input.shop || bodyOnly.includes(input.shop.businessName.trim().slice(0, 3));
    const natural = awkwardPhrases(text).length === 0;
    const fitsChannel = channel === 'instagram' ? fitsInstagram(text) : true;
    if (text.length >= 40 && keepsName && natural && fitsChannel) {
      return { text, source: 'auto', note: null };
    }
    return {
      text: local,
      source: 'local',
      note: 'AI 글이 가게 정보나 말투와 어긋나, 입력한 말로 만든 글입니다.',
    };
  } catch {
    return { text: local, source: 'local', note: null };
  }
}

/** 손님 문의·리뷰 답장. */
export async function generateCustomerReply(
  input: ReplyInput & { quick?: ReplyQuick; hours?: string }
): Promise<SocialResult> {
  // 원터치 상황이 정해졌으면 그 상황 전용 문장이 바닥선이다(v5.9.8).
  const local = input.quick
    ? localQuickReply(input.quick, {
        businessName: input.shopName,
        phone: input.phone,
        hours: input.hours,
      })
    : localReply(input);
  try {
    const brain = await loadBrain();
    if (brain.provider === 'local') return { text: local, source: 'local', note: null };
    const result = await askAutoFree(
      REPLY_SYSTEM,
      [
        `상황: ${REPLY_SITUATION_LABELS[input.situation]}`,
        `상호: ${input.shopName.trim() || '(아직 없음 — 상호 없이 정중하게)'}`,
        `전화: ${input.phone.trim() || '(없음)'}`,
        `손님이 보낸 말: ${input.message.trim() || '(없음 — 상황에 맞는 일반 답장)'}`,
        '위 내용에 대한 답장을 써 주세요.',
      ].join('\n'),
      { maxTokens: 500, temperature: 0.55 }
    );
    const text = tidy(result.text);
    if (looksLikeReply(text, input)) return { text, source: 'auto', note: null };
    return {
      text: local,
      source: 'local',
      note: 'AI 답장이 규칙과 어긋나 기본 답장으로 만들었습니다.',
    };
  } catch {
    return { text: local, source: 'local', note: null };
  }
}
