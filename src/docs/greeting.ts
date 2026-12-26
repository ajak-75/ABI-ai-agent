/**
 * 손님 문자·카카오톡용 가게 인사말 (v5.9.5).
 *
 * 영업본부장이 광고페이지와 함께 건네는 “첫 문장”이다. 기본은 가게 정보만으로
 * 만드는 로컬 문구이고(지어내는 사실 없음), 무료 AI 두뇌가 있으면 말투만 다듬는다.
 * 링크는 인사말 안에 넣지 않는다 — 복사·공유할 때 앱이 붙인다.
 *
 * v5.9.5 — 번역체를 프롬프트에서 금지하고, 돌아온 글을 `awkwardPhrases`로 다시
 * 검사한다. 어색한 문장은 손님에게 나가지 않고 로컬 문장이 그대로 나간다.
 */

import { askAutoFree } from '../brain/llm';
import { loadBrain } from '../store';
import type { SalesTone } from '../store/types';
import { SALES_TONE_LABELS } from '../store/types';
import { AWKWARD_COPY_LIST, awkwardPhrases } from './korean';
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
  '가장 중요한 것: 실제 사장님이 손님에게 보낸 문자처럼 자연스럽고 다정해야 한다. 번역체·광고문구체는 실패다.',
  '규칙:',
  '1. 첫 줄은 "안녕하세요, (상호)입니다."로 시작한다. 전체 2~4문장, 250자 이내. 인사 → 한 줄 소개 → 부담 없는 초대만 담는다.',
  `2. 다음 표현은 절대 쓰지 않는다 — ${AWKWARD_COPY_LIST}.`,
  '3. "빵을 만났어요", "함께 만나요", "경험하세요"처럼 상품을 사람처럼 만나는 표현 금지. 빵은 굽고, 수업은 열고, 상담은 받는다.',
  '4. 입력에 없는 실적·수상·가격·영업시간·주소·할인은 절대 만들지 않는다.',
  '5. 이모지·해시태그·따옴표·마크다운·링크(URL)·목록 기호(·)는 넣지 않는다. 앱이 링크를 따로 붙인다.',
  '6. 입력한 강점 세 가지는 한 문장으로 자연스럽게 잇는다(예: "매일 아침 굽고, 주차도 편하고, 예약하면 기다리지 않아도 됩니다").',
  '7. 담백하고 다정한 해요체. 과장 형용사(최고, 완벽, 1위)와 "오늘도", "꼭 한 번" 같은 광고 상투어는 쓰지 않는다.',
  '8. 조건부 약속 금지 — "찾아주시면 더 맛있게 만들어드릴게요", "와 주시면 보답해 드릴게요"처럼 손님 행동을 조건으로 무언가를 약속하지 않는다. "만들어놨어요" 대신 "준비해 두었어요"처럼 담백하게 쓴다.',
  '9. 마지막은 "편하실 때 아래에서 메뉴와 영업시간 확인해 보세요." 또는 "편하게 연락 주세요."처럼 부담 없는 초대로 끝낸다.',
  '10. 인사말 본문만 출력한다. 설명·머리말·줄번호 없이.',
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
        `업종: ${input.kind?.trim() ? input.kind.trim() : SALES_TONE_LABELS[input.tone as SalesTone]}`,
        `상호: ${input.businessName}`,
        `한 줄 소개: ${copy.tagline.trim() || input.tagline || '(없음)'}`,
        `핵심 강점: ${
          copy.strengths
            .map((item) => item.title.trim())
            .filter(Boolean)
            .join(' / ') || '(없음)'
        }`,
        `영업시간: ${input.hours?.trim() || '(없음)'} · 대표 메뉴: ${input.menu?.trim() || '(없음)'}`,
        `전화: ${input.phone.trim() || '(없음)'}`,
        '위 내용만으로 손님에게 보낼 인사말을 써 주세요.',
      ].join('\n'),
      { maxTokens: 400, temperature: 0.55 }
    );
    const text = tidyGreeting(result.text);
    // A greeting that lost the shop name is not an improvement — keep the local
    // one instead of shipping a message about a different shop.
    const keepsName = text.includes(input.businessName.trim().slice(0, 4));
    const natural = awkwardPhrases(text).length === 0;
    if (text.length >= 30 && keepsName && natural) return { text, source: 'auto', note: null };
    return {
      text: local,
      source: 'local',
      note: natural
        ? 'AI 문구가 가게 정보와 어긋나 입력한 말로 만들었습니다.'
        : 'AI 문구에 어색한 표현이 있어 사장님 말투로 다시 썼습니다.',
    };
  } catch {
    return { text: local, source: 'local', note: null };
  }
}
