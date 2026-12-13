/**
 * 손님 문자·카카오톡용 가게 인사말 (v4.2).
 *
 * 영업본부장이 홈페이지와 함께 건네는 “첫 문장”이다. 기본은 가게 정보만으로
 * 만드는 로컬 문구이고(지어내는 사실 없음), 무료 AI 두뇌가 있으면 말투만 다듬는다.
 * 링크는 인사말 안에 넣지 않는다 — 복사·공유할 때 앱이 붙인다.
 */

import { askAutoFree } from '../brain/llm';
import { loadBrain } from '../store';
import type { SalesTone } from '../store/types';
import { SALES_TONE_LABELS } from '../store/types';
import { composeShareText, localGreeting, tidyGreeting } from './greetingCopy';
import type { SalesCopy, SalesSiteInput } from './salesTemplate';

export { composeShareText, localGreeting, tidyGreeting };

export interface GreetingResult {
  text: string;
  source: 'local' | 'auto';
  note: string | null;
}

const AI_SYSTEM = [
  '너는 가게 사장님을 대신해 손님에게 문자·카카오톡으로 보낼 짧은 인사말을 쓰는 한국어 카피라이터다.',
  '규칙:',
  '1. 4~6줄, 전체 280자 이내. 첫 줄은 인사, 마지막 줄은 부담 없는 초대 문장.',
  '2. 입력에 없는 실적·수상·가격·영업시간·주소·할인은 절대 만들지 않는다.',
  '3. 이모지·해시태그·따옴표·마크다운·링크(URL)는 넣지 않는다. 앱이 링크를 따로 붙인다.',
  '4. 상호와 입력한 강점의 뜻을 유지한다. 과장 형용사(최고, 완벽, 1위) 금지.',
  '5. 담백하고 다정한 존댓말. 광고 문구가 아니라 사람이 보낸 문자처럼 쓴다.',
  '6. 인사말 본문만 출력한다. 설명·머리말·줄번호 없이.',
].join('\n');

/**
 * Writes the greeting. The model may only polish; if it fails or drifts from the
 * owner's words, the local greeting stands.
 */
export async function generateGreeting(
  input: SalesSiteInput,
  copy: SalesCopy
): Promise<GreetingResult> {
  const local = localGreeting(input, copy);
  try {
    const brain = await loadBrain();
    if (brain.provider === 'local') return { text: local, source: 'local', note: null };
    const result = await askAutoFree(
      AI_SYSTEM,
      [
        `업종: ${SALES_TONE_LABELS[input.tone as SalesTone]}`,
        `상호: ${input.businessName}`,
        `한 줄 소개: ${copy.tagline.trim() || input.tagline || '(없음)'}`,
        `핵심 강점: ${
          copy.strengths
            .map((item) => item.title.trim())
            .filter(Boolean)
            .join(' / ') || '(없음)'
        }`,
        `전화: ${input.phone.trim() || '(없음)'}`,
        '위 내용만으로 손님에게 보낼 인사말을 써 주세요.',
      ].join('\n'),
      { maxTokens: 400, temperature: 0.6 }
    );
    const text = tidyGreeting(result.text);
    // A greeting that lost the shop name is not an improvement — keep the local
    // one instead of shipping a message about a different shop.
    const keepsName = text.includes(input.businessName.trim().slice(0, 4));
    if (text.length >= 30 && keepsName) return { text, source: 'auto', note: null };
    return {
      text: local,
      source: 'local',
      note: 'AI 문구가 가게 정보와 어긋나 입력한 말로 만들었습니다.',
    };
  } catch {
    return { text: local, source: 'local', note: null };
  }
}
