/**
 * 인사말 문구 (순수 모듈).
 *
 * AI·저장소·React에 기대지 않는다. 오프라인 테스트가 그대로 불러 검사하고,
 * AI가 없거나 실패해도 손님께 보낼 문장이 항상 나오게 하는 바닥선이다.
 */

import type { SalesCopy, SalesSiteInput } from './salesTemplate';

/** The owner's own words, arranged as a message a customer can read. */
export function localGreeting(input: SalesSiteInput, copy: SalesCopy): string {
  const name = (copy.headline || input.businessName).trim();
  const tagline = copy.tagline.trim() || input.tagline.trim();
  const strengths = copy.strengths
    .map((item) => item.title.trim())
    .filter(Boolean)
    .slice(0, 3);

  const lines: string[] = [];
  lines.push(`안녕하세요, ${name}입니다.`);
  if (tagline) lines.push(tagline);
  if (strengths.length > 0) {
    lines.push('');
    strengths.forEach((item) => lines.push(`· ${item}`));
  }
  lines.push('');
  lines.push(
    input.tone === 'teacher'
      ? '수업 안내와 시간표는 아래 링크에서 보실 수 있습니다.'
      : input.tone === 'b2b'
        ? '자료와 진행 방식은 아래 링크에 정리해 두었습니다.'
        : '자세한 안내는 아래 링크에서 보실 수 있습니다.'
  );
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
    .replace(/^\s*[#>*\-]+\s*/gm, '')
    .replace(/[*_`]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/ {2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return cleaned.split('\n').slice(0, 8).join('\n').slice(0, 400).trim();
}
