import { askAutoFree, cleanModelMarkdown } from '../brain/llm';
import { loadBrain } from '../store';
import type { DocumentMeta, SalesTone } from '../store/types';
import { SALES_TONE_LABELS } from '../store/types';
import { AWKWARD_COPY_LIST, awkwardPhrases } from './korean';
import { cleanFaqItems, localSalesCopy, renderSalesSite, salesPlainText } from './salesTemplate';
import type { SalesCopy, SalesSiteInput } from './salesTemplate';

/**
 * 1페이지 영업 사이트 생성기 (v4.1).
 *
 * The owner fills four things (상호 · 한 줄 소개 · 강점 3 · 연락처). Numbers,
 * links, layout and the whole page are built locally, so the result is always
 * complete and never a broken model output. The keyless AI brain only writes
 * the Korean copy inside that structure (headline, intro, one line per
 * strength, closing). If it cannot answer, the owner's own words are used and
 * the caller is told which one it got.
 *
 * Nothing the owner did not type is invented: no awards, history, prices or
 * numbers may appear in the copy.
 */

export interface GeneratedSalesSite {
  title: string;
  html: string;
  text: string;
  copy: SalesCopy;
  meta: DocumentMeta;
  generatedBy: 'local' | 'auto';
  model: string | null;
  aiNote: string | null;
}

const AI_SYSTEM = [
  '너는 소상공인·1인 사업자의 1페이지 영업 사이트 문구를 쓰는 한국어 카피라이터다.',
  '아래 JSON 형식 하나로만 답한다. 설명·코드블록·머리말 없이 JSON만 출력한다.',
  '{"headline":"...","tagline":"...","intro":"...","strengths":[{"title":"...","body":"..."}],"closing":"..."}',
  '규칙:',
  '1. 입력에 없는 실적·수치·수상·연혁·가격·영업시간·주소를 절대 만들지 않는다.',
  '2. headline은 상호를 그대로 두거나 24자 이내로 다듬는다.',
  '3. tagline은 고객이 바로 이해하는 한 문장, 45자 이내.',
  '4. intro는 두 문장 이내 120자 이내. 입력한 강점을 자연스럽게 엮는다.',
  '5. strengths는 입력한 강점과 같은 개수·같은 순서로, title은 입력 문구를 그대로 쓰고 body만 60자 이내 한 문장으로 쓴다.',
  '6. closing은 30자 이내 한 문장. 없으면 빈 문자열.',
  '7. 이모지·따옴표·마크다운·과장 형용사(최고, 완벽, 압도적, 업계 1위) 금지. 담백한 존댓말.',
  `8. 실제 한국 사장님이 쓴 것처럼 자연스러운 문장. 번역체 금지 — ${AWKWARD_COPY_LIST}.`,
  '9. 빵은 굽고, 수업은 열고, 상담은 받는다. 상품을 사람처럼 "만나다"고 쓰지 않는다.',
].join('\n');

const AI_SHAPE =
  '{"headline":"상호 또는 다듬은 이름","tagline":"한 문장 소개","intro":"두 문장 이내 소개","strengths":[{"title":"입력한 강점","body":"한 문장 설명"}],"closing":"마무리 한 문장"}';

function oneLine(raw: unknown, limit: number): string {
  if (typeof raw !== 'string') return '';
  const cleaned = cleanModelMarkdown(raw)
    .replace(/^["'“”‘’\s]+|["'“”‘’\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  const sliced = cleaned.length > limit ? cleaned.slice(0, limit) : cleaned;
  return sliced.trim();
}

function parseJson(raw: string): Record<string, unknown> | null {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Owner's own words win for strength titles; the model only writes the lines. */
function mergeCopy(base: SalesCopy, raw: Record<string, unknown>): SalesCopy {
  const aiStrengths = Array.isArray(raw.strengths) ? raw.strengths : [];
  const strengths = base.strengths.map((item, index) => {
    const candidate = aiStrengths[index];
    // 사장님이 이미 완전한 문장으로 적었으면 설명을 덧붙이지 않는다 — 같은 말을
    // 두 번 쓰면 AI가 쓴 티가 나고, 짧은 낱말 하나일 때만 한 줄 설명이 도움이 된다.
    const alreadySentence =
      /(습니다|입니다|해요|돼요|됩니다|드립니다|합니다)[.!]?$/.test(item.title) || item.title.length >= 18;
    const body =
      !alreadySentence && candidate && typeof candidate === 'object'
        ? oneLine((candidate as Record<string, unknown>).body, 60)
        : '';
    return { title: item.title, body };
  });

  return {
    headline: oneLine(raw.headline, 28) || base.headline,
    tagline: oneLine(raw.tagline, 50) || base.tagline,
    intro: oneLine(raw.intro, 140) || base.intro,
    strengths,
    closing: oneLine(raw.closing, 70),
  };
}

export function normalizeSalesInput(input: SalesSiteInput): SalesSiteInput {
  const strengths: string[] = [];
  for (const item of input.strengths) {
    const value = item.replace(/\s+/g, ' ').trim().slice(0, 40);
    if (value && !strengths.includes(value)) strengths.push(value);
    if (strengths.length === 3) break;
  }
  return {
    businessName: input.businessName.replace(/\s+/g, ' ').trim().slice(0, 40),
    tagline: input.tagline.replace(/\s+/g, ' ').trim().slice(0, 80),
    strengths,
    phone: input.phone.trim().slice(0, 30),
    hours: (input.hours ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) || undefined,
    kind: (input.kind ?? '').replace(/\s+/g, ' ').trim().slice(0, 30) || undefined,
    address: (input.address ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) || undefined,
    // v7.1 — 대표 상품 3~6개 + 한 줄 특징까지 담으므로 상한을 넉넉히(60 → 600자).
    menu: (input.menu ?? '').replace(/\s+/g, ' ').trim().slice(0, 600) || undefined,
    kakao: input.kakao.trim().slice(0, 120),
    naver: input.naver.trim().slice(0, 160),
    booking: input.booking.trim().slice(0, 200),
    tone: input.tone,
    ...(input.photoMode ? { photoMode: input.photoMode } : {}),
    reserve: input.reserve === 'yes' || input.reserve === 'no' ? input.reserve : undefined,
    parking:
      input.parking === 'yes' || input.parking === 'no' || input.parking === 'paid'
        ? input.parking
        : undefined,
    extraFaq: (input.extraFaq ?? '').replace(/\s+/g, ' ').trim().slice(0, 160) || undefined,
    // v7.1 — 5문답: 사장님이 직접 적은 FAQ·건너뛴 항목
    ...(cleanFaqItems(input.faqItems).length > 0 ? { faqItems: cleanFaqItems(input.faqItems) } : {}),
    ...(input.skipMenu ? { skipMenu: true } : {}),
    ...(input.skipStrengths ? { skipStrengths: true } : {}),
    ...(input.skipFaq ? { skipFaq: true } : {}),
  };
}

export function salesMetaOf(
  input: SalesSiteInput,
  generatedBy: DocumentMeta['generatedBy']
): DocumentMeta {
  return {
    topic: input.businessName,
    businessName: input.businessName || undefined,
    tagline: input.tagline || undefined,
    strengths: input.strengths.length > 0 ? input.strengths : undefined,
    phone: input.phone || undefined,
    hours: input.hours || undefined,
    kind: input.kind || undefined,
    address: input.address || undefined,
    menu: input.menu || undefined,
    kakao: input.kakao || undefined,
    naver: input.naver || undefined,
    booking: input.booking || undefined,
    tone: input.tone,
    photoMode: input.photoMode,
    reserve: input.reserve,
    parking: input.parking,
    extraFaq: input.extraFaq,
    ...(input.faqItems && input.faqItems.length > 0 ? { faqItems: input.faqItems } : {}),
    ...(input.skipMenu ? { skipMenu: true } : {}),
    ...(input.skipStrengths ? { skipStrengths: true } : {}),
    ...(input.skipFaq ? { skipFaq: true } : {}),
    generatedBy,
  };
}

export async function generateSalesSite(
  rawInput: SalesSiteInput,
  options: { photo?: string | null; photoMode?: SalesSiteInput['photoMode'] } = {}
): Promise<GeneratedSalesSite> {
  const input = normalizeSalesInput({
    ...rawInput,
    ...(options.photoMode ? { photoMode: options.photoMode } : {}),
  });
  const base = localSalesCopy(input);
  let copy = base;
  let generatedBy: 'local' | 'auto' = 'local';
  let model: string | null = null;
  let aiNote: string | null = null;

  if (input.businessName) {
    const brain = await loadBrain();
    if (brain.provider !== 'local') {
      try {
        const result = await askAutoFree(
          AI_SYSTEM,
          [
            `업종 톤: ${SALES_TONE_LABELS[input.tone as SalesTone]}`,
            `업종: ${input.kind || '(없음)'}`,
            `상호: ${input.businessName}`,
            `한 줄 소개: ${input.tagline || '(없음)'}`,
            `핵심 강점: ${
              input.strengths.length > 0 ? input.strengths.join(' / ') : '(없음)'
            }`,
            `영업시간: ${input.hours || '(없음)'} · 대표 메뉴: ${input.menu || '(없음)'} · 주소: ${input.address || '(없음)'}`,
            `연락처: 전화 ${input.phone || '(없음)'} · 카카오톡 ${
              input.kakao || '(없음)'
            } · 예약 ${input.booking || '(없음)'}`,
            `출력 형식: ${AI_SHAPE}`,
          ].join('\n'),
          { maxTokens: 700, temperature: 0.5, json: true }
        );
        const parsed = parseJson(result.text);
        if (parsed) {
          const merged = mergeCopy(base, parsed);
          const written = [merged.headline, merged.tagline, merged.intro, merged.closing, ...merged.strengths.map((item) => item.body)]
            .filter(Boolean)
            .join(' ');
          // 번역체가 섞이면 AI 문구를 버리고 사장님 말로 만든 문구를 쓴다.
          if (awkwardPhrases(written).length === 0) {
            copy = merged;
            generatedBy = 'auto';
            model = result.model;
          } else {
            aiNote = 'AI 문구에 어색한 표현이 있어 입력한 말로 만들었습니다.';
          }
        } else {
          aiNote = 'AI 응답을 문구로 읽지 못해 입력한 내용 그대로 만들었습니다.';
        }
      } catch (caught) {
        aiNote = caught instanceof Error ? caught.message : '기본 AI 두뇌에 연결하지 못했습니다.';
      }
    }
  }

  const title = input.businessName || '내 가게 영업 사이트';
  const html = renderSalesSite(input, copy, options.photo ?? null);
  return {
    title,
    html,
    text: salesPlainText(input, copy),
    copy,
    meta: salesMetaOf(input, generatedBy),
    generatedBy,
    model,
    aiNote,
  };
}
