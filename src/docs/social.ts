/**
 * SNS 홍보 글 · 손님 답장의 AI 다듬기 (v5.9.2).
 *
 * 기본은 앱 안에서 만드는 로컬 문장(`snsCopy`, `replyCopy`)이고, 키 없는 무료 AI
 * 두뇌가 연결되면 말투만 다듬는다. AI가 실패하거나 규칙을 어기면 로컬 문장을
 * 그대로 쓴다 — 화면에는 언제나 복사할 수 있는 글이 있다.
 */

import { askAutoFree, cleanModelMarkdown } from '../brain/llm';
import { loadBrain } from '../store';
import { hashtagsFor, localSnsPost, SNS_CHANNEL_LABELS, SNS_CHANNEL_TONES } from './snsCopy';
import type { SnsInput } from './snsCopy';
import { localReply, looksLikeReply, REPLY_SITUATION_LABELS } from './replyCopy';
import type { ReplyInput } from './replyCopy';

export interface SocialResult {
  text: string;
  source: 'local' | 'auto';
  note: string | null;
}

const SNS_SYSTEM = [
  '너는 동네 가게 사장님을 대신해 인스타그램·네이버 블로그·스레드·당근에 올릴 홍보 글을 쓰는 한국어 카피라이터다.',
  '규칙:',
  '1. 입력에 없는 가격·할인·행사·영업시간·주소·수상·재고는 절대 만들지 않는다.',
  '2. 채널의 결을 지킨다 — 스레드: 짧고 톡 쏘는 구어체 / 인스타그램: 감성 문장과 해시태그 / 당근 동네소식: 동네 이웃에게 친근하게 혜택을 또렷하게 / 네이버 소식: 플레이스 공지·방문 안내 톤.',
  '3. 사장님이 적은 문장의 뜻과 단어를 유지한다. 과장 형용사(최고, 완벽, 1위) 금지.',
  '3-1. 해시태그가 아닌 본문 안에 상호를 자연스럽게 한 번 넣는다.',
  '4. 마지막 줄에 해시태그 3~4개. 이모지·마크다운·따옴표 금지.',
  '5. 링크가 주어졌으면 그 링크를 한 번만 그대로 넣는다. 새 링크를 만들지 않는다.',
  '6. 글 본문만 출력한다. 설명·머리말·번호 없이.',
].join('\n');

const REPLY_SYSTEM = [
  '너는 동네 가게 사장님을 대신해 손님 문의·리뷰에 답장을 쓰는 한국어 응대 담당자다.',
  '규칙:',
  '1. 첫 줄은 반드시 "안녕하세요, (상호)입니다."로 시작한다.',
  '2. 확인되지 않은 예약 가능 여부·가격·영업시간·재고·배송일을 단정하지 않는다. 필요하면 "확인 후 바로 안내드리겠습니다"라고 쓴다.',
  '3. 3~5문장, 300자 이내. 정중한 존댓말, 담백하고 다정하게.',
  '3-1. 번역체·상투어(기대합니다, ~에 대한 감사를 표합니다, 항상 최선을 다하겠습니다) 대신 사람이 실제로 쓰는 말을 쓴다.',
  '4. 이모지·해시태그·마크다운·링크 금지.',
  '5. 답장 본문만 출력한다. 설명·머리말 없이.',
].join('\n');

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu;

function tidy(text: string): string {
  return cleanModelMarkdown(text)
    .replace(EMOJI, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.!?])/g, '$1')
    .replace(/^["'“”‘’\s]+|["'“”‘’\s]+$/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function shopBlock(input: SnsInput): string[] {
  const shop = input.shop;
  return [
    `채널: ${SNS_CHANNEL_LABELS[input.channel]} — ${SNS_CHANNEL_TONES[input.channel]}`,
    `상호: ${shop?.businessName || '(아직 없음)'}`,
    `한 줄 소개: ${shop?.tagline || '(없음)'}`,
    `핵심 강점: ${shop?.strengths.filter(Boolean).join(' / ') || '(없음)'}`,
    `전화: ${shop?.phone || '(없음)'}`,
    `홈페이지 링크: ${shop?.url || '(없음)'}`,
    `오늘 알릴 내용: ${input.topic.trim() || '(없음 — 가게 소개로 써 주세요)'}`,
    `해시태그 후보: ${hashtagsFor(input).join(' ') || '(없음)'}`,
  ];
}

/** 인스타·네이버·당근에 올릴 글. AI가 없거나 어긋나면 로컬 글이 그대로 나간다. */
export async function generateSnsPost(input: SnsInput): Promise<SocialResult> {
  const local = localSnsPost(input);
  try {
    const brain = await loadBrain();
    if (brain.provider === 'local') return { text: local, source: 'local', note: null };
    const result = await askAutoFree(SNS_SYSTEM, [...shopBlock(input), '위 내용만으로 홍보 글을 써 주세요.'].join('\n'), {
      maxTokens: 700,
      temperature: 0.7,
    });
    const text = tidy(result.text);
    // 해시태그가 아니라 본문에서 가게를 부르는지 본다.
    const bodyOnly = text
      .split('\n')
      .filter((line) => !line.trim().startsWith('#'))
      .join(' ');
    const keepsName =
      !input.shop || bodyOnly.includes(input.shop.businessName.trim().slice(0, 3));
    const hasTags = /#\S+/.test(text);
    if (text.length >= 40 && keepsName && hasTags) return { text, source: 'auto', note: null };
    return {
      text: local,
      source: 'local',
      note: 'AI 글이 가게 정보와 어긋나 입력한 말로 만들었습니다.',
    };
  } catch {
    return { text: local, source: 'local', note: null };
  }
}

/** 손님 문의·리뷰 답장. 같은 원칙으로 로컬 문장이 바닥선이다. */
export async function generateCustomerReply(input: ReplyInput): Promise<SocialResult> {
  const local = localReply(input);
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
      { maxTokens: 500, temperature: 0.6 }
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
