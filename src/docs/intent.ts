import type { DocumentKind } from '../store/types';
import { extractAmount, parseQuoteInstruction } from './generator';

export interface DocumentIntent {
  kind: DocumentKind;
  contractType?: 'nda' | 'service';
  topic: string;
  amount: number | null;
  /** 견적 지시문에서 뽑은 값 (발견 10). 견적이 아니면 비어 있다. */
  quantity?: number | null;
  client?: string | null;
  taxIncluded?: boolean | null;
}

const PATTERNS: Array<{ kind: DocumentKind; label: string; pattern: RegExp; contractType?: 'nda' | 'service' }> = [
  { kind: 'contract', label: '비밀유지계약서', pattern: /비밀유지|NDA|엔디에이/i, contractType: 'nda' },
  { kind: 'detail_page', label: '상세페이지', pattern: /상세\s*페이지|상세페이지|쇼핑몰\s*상세/ },
  { kind: 'card_news', label: '카드뉴스', pattern: /카드\s*뉴스|카드뉴스/ },
  { kind: 'deck', label: 'PPT', pattern: /PPT|피피티|발표\s*자료|프레젠테이션|슬라이드/ },
  { kind: 'business_plan', label: '사업계획서', pattern: /사업\s*계획서|사업계획서/ },
  { kind: 'minutes', label: '회의록', pattern: /회의록|회의\s*정리/ },
  { kind: 'purchase_order', label: '발주서', pattern: /발주서|발주\s*서/ },
  { kind: 'statement', label: '거래명세표', pattern: /거래\s*명세표|거래명세표|명세표/ },
  { kind: 'quote', label: '견적서', pattern: /견적서|견적\s*서|견적\s*내줘|견적\s*내/ },
  { kind: 'contract', label: '용역계약서', pattern: /계약서|용역\s*계약/, contractType: 'service' },
  { kind: 'proposal', label: '제안서', pattern: /제안서|제안\s*서/ },
];

/** Removes the request verb so the remaining words can become the title. */
function cleanTopic(text: string, label: string): string {
  let cleaned = text;
  for (const item of PATTERNS) cleaned = cleaned.replace(item.pattern, ' ');
  cleaned = cleaned
    .replace(/(하나|한\s*장|한\s*개|좀)?\s*(만들어\s*줘|만들어|작성해\s*줘|작성해|써\s*줘|써줘|뽑아\s*줘|뽑아줘|생성해\s*줘|생성해|준비해\s*줘|부탁해|부탁드려요)/g, ' ')
    .replace(/(으로|로|를|을|좀|해\s*줘|해줘)\s*$/g, ' ')
    .replace(/^(주제는|주제\s*:|주제)\s*/g, ' ')
    .replace(/^[—–-]\s*/g, ' ')
    .replace(/[.!?~]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length < 2) return label;
  return cleaned.length > 30 ? `${cleaned.slice(0, 30)}…` : cleaned;
}

/**
 * "실리콘 찜기 견적서 만들어줘" → a quote for that product. Only explicit
 * document words trigger it, so normal conversation never becomes a document.
 */
export function detectDocumentIntent(text: string): DocumentIntent | null {
  for (const item of PATTERNS) {
    if (!item.pattern.test(text)) continue;
    if (item.kind === 'quote') {
      // 지시문 전체가 품목명이 되지 않게 품목·수량·단가를 뽑는다.
      const parsed = parseQuoteInstruction(text);
      return {
        kind: item.kind,
        contractType: item.contractType,
        topic: parsed.itemName || cleanTopic(text, item.label),
        amount: parsed.unitPrice ?? extractAmount(text),
        quantity: parsed.quantity,
        client: parsed.client,
        taxIncluded: parsed.taxIncluded,
      };
    }
    return {
      kind: item.kind,
      contractType: item.contractType,
      topic: cleanTopic(text, item.label),
      amount: extractAmount(text),
    };
  }
  return null;
}

/** "마진 계산기 만들어줘" → a mini-app, not a document. */
export function detectMiniAppIntent(text: string): boolean {
  if (detectDocumentIntent(text)) return false;
  const tool = /(계산기|장부|기록장|체크\s*리스트|체크리스트|검수표|보드|미니\s*앱|미니앱)/;
  const request = /(만들|생성|추가|열어|띄워)/;
  return tool.test(text) && request.test(text);
}
