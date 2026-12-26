/**
 * 인사말 문구 (순수 모듈, v5.9.5).
 *
 * AI·저장소·React에 기대지 않는다. 오프라인 테스트가 그대로 불러 검사하고,
 * AI가 없거나 실패해도 손님께 보낼 문장이 항상 나오게 하는 바닥선이다.
 *
 * v5.9.5 — 실제 사장님이 손님에게 보내는 문자처럼 다시 썼다: 인사 → 한 줄 소개 →
 * 강점 세 가지를 한 문장으로 → 부담 없는 초대 → 전화. 목록 기호(·)는 쓰지 않는다.
 */

import type { SalesCopy, SalesSiteInput } from './salesTemplate';
import { asSentence, keepsTagline, stitch, tidyFragment } from './korean';

/** 한 줄 소개를 그대로 문장으로 만든다 — 이미 문장이면 그대로, 아니면 살짝 잇는다. */
function taglineSentence(tagline: string, tone: SalesSiteInput['tone']): string {
  const value = tidyFragment(tagline);
  if (!value) return '';
  if (/(다|요|까|죠|네|야|어|해|돼|오)$/.test(value)) return asSentence(value);
  if (tone === 'teacher') return asSentence(`${value}, 이런 수업을 열고 있어요`);
  if (tone === 'b2b' || tone === 'pro') return asSentence(`${value}, 이 일을 하고 있어요`);
  return asSentence(`${value} 준비해 두었어요`);
}

/** 업종마다 손님을 부르는 마지막 한 마디 — 부담 없는 초대. */
function invitation(input: SalesSiteInput): string {
  const tone = input.tone;
  if (tone === 'teacher') return '관심 있으시면 편하게 연락 주세요. 수업 안내는 아래 링크에서 보실 수 있습니다.';
  if (tone === 'b2b') return '자료와 진행 방식은 아래 링크에 정리해 두었습니다. 편하게 연락 주세요.';
  if (tone === 'pro') return '상담이 필요하시면 편하게 연락 주세요. 자세한 내용은 아래 링크에 있습니다.';
  // 메뉴·영업시간을 적어 두었으면 광고페이지에서 확인해 보시라고 권한다.
  const hasDetails = Boolean((input.menu ?? '').trim() || (input.hours ?? '').trim());
  if (hasDetails) return '편하실 때 아래에서 메뉴와 영업시간 확인해 보세요.';
  return '편하게 들러 주세요. 궁금하신 점은 전화로 물어보셔도 됩니다.';
}

/** The owner's own words, arranged as a message a customer can read. */
export function localGreeting(input: SalesSiteInput, copy: SalesCopy): string {
  const name = (copy.headline || input.businessName).trim();
  const tagline = copy.tagline.trim() || input.tagline.trim();
  const strengths = copy.strengths
    .map((item) => item.title.trim())
    .filter(Boolean)
    .slice(0, 3);

  const lines: string[] = [];
  lines.push(name ? `안녕하세요, ${name}입니다.` : '안녕하세요.');
  const intro = keepsTagline(tagline, strengths) ? taglineSentence(tagline, input.tone) : '';
  if (intro) lines.push(intro);
  const strengthLine = stitch(strengths, 'haeyo');
  if (strengthLine) lines.push(strengthLine);
  lines.push(invitation(input));
  if (input.phone.trim()) lines.push(`전화 ${input.phone.trim()}`);
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** What lands on the clipboard and in the share sheet: greeting + the real link. */
export function composeShareText(greeting: string, url: string | null): string {
  const body = greeting.trim();
  if (!url) return body;
  return `${body}\n\n${url}`;
}

/**
 * 모델이 쓴 인사말을 손님 문자에 바로 쓸 수 있게 다듬는다 — 마크다운·링크·이모지를
 * 걷어내고 줄 수와 길이를 제한한다. (앱 UI는 화이트 럭셔리 톤이라 이모지를 쓰지 않는다.)
 */
export function tidyGreeting(raw: string): string {
  const cleaned = raw
    .replace(/```[a-z]*/gi, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '')
    .replace(/^\s*[#>*\-·]+\s*/gm, '')
    .replace(/[*_`]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/ {2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return cleaned.split('\n').slice(0, 8).join('\n').slice(0, 400).trim();
}
