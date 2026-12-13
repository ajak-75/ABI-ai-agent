import { askAutoFree, cleanModelMarkdown } from '../brain/llm';
import { loadBrain } from '../store';
import type { DocumentMeta, SalesTone } from '../store/types';
import { SALES_TONE_LABELS } from '../store/types';
import {
  customerText,
  localSalesCopy,
  renderSalesSite,
  salesPlainText,
} from './salesTemplate';
import type { SalesCopy, SalesSiteInput } from './salesTemplate';

/**
 * 한장 홈페이지 생성기 (v5.1).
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
 *
 * Privacy (설계 3번): 연락처(전화·카톡·네이버·예약)는 무료 AI 게이트웨이로
 * 보내지 않는다. AI에는 가게 이름·소개·강점·업종 톤만 보내고, 연락처는
 * 기기 안에서 템플릿(renderSalesSite)에만 끼워 넣는다.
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
  '1. 입력에 없는 실적·수치·수상·연혁·가격·영업시간·주소·연락처·전화번호·링크를 절대 만들지 않는다.',
  '2. headline은 상호를 그대로 두거나 24자 이내로 다듬는다.',
  '3. tagline은 고객이 바로 이해하는 한 문장, 45자 이내.',
  '4. intro는 두 문장 이내 120자 이내. 입력한 강점을 자연스럽게 엮는다.',
  '5. strengths는 입력한 강점과 같은 개수·같은 순서로, title은 입력 문구를 그대로 쓰고 body만 60자 이내 한 문장으로 쓴다.',
  '6. closing은 30자 이내 한 문장. 없으면 빈 문자열.',
  '7. 이모지·따옴표·마크다운·과장 형용사(최고, 완벽, 압도적, 업계 1위) 금지. 담백한 존댓말.',
  '8. 본부장·아비·AI 같은 만드는 쪽 이야기는 쓰지 않는다. 손님을 맞는 건 가게다.',
].join('\n');

const AI_SHAPE =
  '{"headline":"상호 또는 다듬은 이름","tagline":"한 문장 소개","intro":"두 문장 이내 소개","strengths":[{"title":"입력한 강점","body":"한 문장 설명"}],"closing":"마무리 한 문장"}';

/** AI가 지어낸 전화번호·링크가 문구에 섞여도 페이지에 나가지 않게 걷어낸다. */
function scrubContacts(value: string): string {
  return value
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\b0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}\b/g, ' ')
    .replace(/\b(?:www\.)?[a-z0-9-]+\.(?:com|net|kr|io|me|co\.kr)(?:\/\S*)?/gi, ' ');
}

function oneLine(raw: unknown, limit: number): string {
  if (typeof raw !== 'string') return '';
  const cleaned = scrubContacts(cleanModelMarkdown(raw))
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
    const body =
      candidate && typeof candidate === 'object'
        ? customerText(oneLine((candidate as Record<string, unknown>).body, 70))
        : '';
    return { title: item.title, body };
  });

  return {
    headline: customerText(oneLine(raw.headline, 28)) || base.headline,
    tagline: customerText(oneLine(raw.tagline, 50)) || base.tagline,
    intro: customerText(oneLine(raw.intro, 140)) || base.intro,
    strengths,
    closing: customerText(oneLine(raw.closing, 70)),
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
    kakao: input.kakao.trim().slice(0, 120),
    naver: input.naver.trim().slice(0, 160),
    booking: input.booking.trim().slice(0, 200),
    tone: input.tone,
    photoUrl: input.photoUrl?.trim() || undefined,
    publicUrl: input.publicUrl?.trim() || undefined,
    reservationEndpoint: input.reservationEndpoint?.trim() || undefined,
    directorName: input.directorName?.trim().slice(0, 20) || undefined,
    heroPalette: input.heroPalette,
  };
}

export function salesMetaOf(
  input: SalesSiteInput,
  generatedBy: DocumentMeta['generatedBy'],
  copy?: SalesCopy
): DocumentMeta {
  return {
    topic: input.businessName,
    businessName: input.businessName || undefined,
    tagline: input.tagline || undefined,
    strengths: input.strengths.length > 0 ? input.strengths : undefined,
    phone: input.phone || undefined,
    kakao: input.kakao || undefined,
    naver: input.naver || undefined,
    booking: input.booking || undefined,
    tone: input.tone,
    generatedBy,
    salesCopy: copy
      ? {
          headline: copy.headline,
          tagline: copy.tagline,
          intro: copy.intro,
          strengths: copy.strengths,
          closing: copy.closing,
        }
      : undefined,
  };
}

export async function generateSalesSite(rawInput: SalesSiteInput): Promise<GeneratedSalesSite> {
  const input = normalizeSalesInput(rawInput);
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
            `상호: ${input.businessName}`,
            `한 줄 소개: ${input.tagline || '(없음)'}`,
            `핵심 강점: ${
              input.strengths.length > 0 ? input.strengths.join(' / ') : '(없음)'
            }`,
            // 연락처(전화·카톡·네이버·예약)는 일부러 넣지 않는다.
            // 문구 작성에 필요 없고, 무료 게이트웨이로 개인정보를 보내지 않는다.
            `출력 형식: ${AI_SHAPE}`,
          ].join('\n'),
          { maxTokens: 700, temperature: 0.5, json: true }
        );
        const parsed = parseJson(result.text);
        if (parsed) {
          copy = mergeCopy(base, parsed);
          generatedBy = 'auto';
          model = result.model;
        } else {
          aiNote = 'AI 응답을 문구로 읽지 못해 입력한 내용 그대로 만들었습니다.';
        }
      } catch (caught) {
        aiNote = caught instanceof Error ? caught.message : '기본 AI 두뇌에 연결하지 못했습니다.';
      }
    }
  }

  const title = input.businessName || '내 가게 영업 사이트';
  const html = renderSalesSite(input, copy);
  return {
    title,
    html,
    text: salesPlainText(input, copy),
    copy,
    meta: salesMetaOf(input, generatedBy, copy),
    generatedBy,
    model,
    aiNote,
  };
}
