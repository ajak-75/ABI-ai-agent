import { askAutoFree, cleanModelMarkdown } from '../brain/llm';
import { loadBrain } from '../store';
import type {
  CompanyProfile,
  CsReplySituation,
  DocumentKind,
  DocumentMeta,
  SnsPostKind,
} from '../store/types';
import { DOCUMENT_KIND_LABELS } from '../store/types';
import {
  renderCardNews,
  renderDeck,
  renderDetailPage,
  renderOfficeDocument,
  won,
} from './templates';
import type { CardNewsCard, Slide } from './templates';

/**
 * Document generator (v4.0).
 *
 * Numbers, dates, document numbers and layout are built locally so a document
 * is always complete and printable. The keyless AI brain writes the Korean
 * prose inside that structure (clauses, sections, notes, slides, cards). If the
 * AI cannot answer, the local editorial copy is used instead and the caller is
 * told which one it got.
 */

export interface GenerateDocumentInput {
  kind: DocumentKind;
  topic: string;
  client?: string;
  amount?: number | null;
  quantity?: number | null;
  taxIncluded?: boolean;
  /** 견적·발주·명세 표의 규격 칸. 없으면 '기본 사양'. */
  spec?: string;
  contractType?: 'nda' | 'service';
  audience?: string;
  notes?: string;
  slides?: number;
  cards?: number;
  staffId?: string | null;
  staffName?: string | null;
}

export interface GeneratedDocument {
  kind: DocumentKind;
  title: string;
  text: string;
  html: string;
  meta: DocumentMeta;
  generatedBy: 'local' | 'auto';
  model: string | null;
  aiNote: string | null;
}

const VENDOR_PREFIX: Record<DocumentKind, string> = {
  quote: 'QT',
  purchase_order: 'PO',
  statement: 'TS',
  contract: 'CT',
  business_plan: 'BP',
  minutes: 'MN',
  proposal: 'PR',
  detail_page: 'DP',
  card_news: 'CN',
  deck: 'DK',
  // The 1-page sales site is built by src/docs/salesSite.ts, not here; the
  // prefix keeps this map total.
  sales_page: 'SS',
  sns_post: 'SN',
  cs_reply: 'CS',
};

const MONEY_PATTERN = /([0-9][0-9,]{2,})\s*원/g;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Korean particle after a word: 은/는, 을/를, 이/가, 과/와. */
function josa(word: string, withBatchim: string, withoutBatchim: string): string {
  const trimmed = word.trim();
  const last = trimmed.slice(-1);
  const code = last.charCodeAt(0);
  if (!last || code < 0xac00 || code > 0xd7a3) return withoutBatchim;
  return (code - 0xac00) % 28 === 0 ? withoutBatchim : withBatchim;
}

function today(): string {
  const date = new Date();
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function koreanDate(): string {
  const date = new Date();
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;
}

function documentNumber(kind: DocumentKind): string {
  const date = new Date();
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
  const seq = String((Date.now() % 900) + 100);
  return `${VENDOR_PREFIX[kind]}-${stamp}-${seq}`;
}

/** Pulls the first "19,900원" the owner typed; never invents a price. */
export function extractAmount(text: string): number | null {
  let found: number | null = null;
  for (const match of text.matchAll(MONEY_PATTERN)) {
    const value = Number((match[1] ?? '').replace(/,/g, ''));
    if (!Number.isNaN(value) && value > 0) {
      found = value;
      break;
    }
  }
  return found;
}

/* ------------------------------------------------------------------ *
 * 견적 지시문 파서 + 구조화 견적 (발견 10).
 *
 * "견적서, 주제 "실리콘 찜기", 판매가 12900원, 수량 10개로 만들어 봐" 같은
 * 문장에서 품목명·수량·단가·거래처·부가세 포함 여부를 뽑는다. 지시문 전체가
 * 품목명이 되던 문제를 막고, 구조화 폼(UI)이 칸을 채우는 데도 쓴다.
 * 숫자는 여기서 확정하고 AI는 문구만 맡는다.
 * ------------------------------------------------------------------ */

export interface QuoteTotals {
  quantity: number;
  unitPrice: number | null;
  /** 수량 × 단가 (부가세 분리 전). */
  subtotal: number | null;
  supplyAmount: number | null;
  vatAmount: number | null;
  /** 최종 합계. 부가세 포함이면 subtotal과 같다. */
  totalAmount: number | null;
  taxIncluded: boolean;
}

/** 견적 합계 계산 — 폼의 즉시 미리보기와 문서 생성이 같은 식을 쓴다. */
export function quoteTotals(
  quantity: number | null | undefined,
  unitPrice: number | null | undefined,
  taxIncluded: boolean
): QuoteTotals {
  const qty = Math.max(1, Math.round(quantity ?? 1));
  const unit = unitPrice && unitPrice > 0 ? Math.round(unitPrice) : null;
  if (unit === null) {
    return {
      quantity: qty,
      unitPrice: null,
      subtotal: null,
      supplyAmount: null,
      vatAmount: null,
      totalAmount: null,
      taxIncluded,
    };
  }
  const subtotal = unit * qty;
  if (taxIncluded) {
    const supplyAmount = Math.round(subtotal / 1.1);
    return {
      quantity: qty,
      unitPrice: unit,
      subtotal,
      supplyAmount,
      vatAmount: subtotal - supplyAmount,
      totalAmount: subtotal,
      taxIncluded,
    };
  }
  const vatAmount = Math.round(subtotal * 0.1);
  return {
    quantity: qty,
    unitPrice: unit,
    subtotal,
    supplyAmount: subtotal,
    vatAmount,
    totalAmount: subtotal + vatAmount,
    taxIncluded,
  };
}

export interface ParsedQuoteInstruction {
  /** 뽑아낸 품목명. 못 뽑으면 빈 문자열 (호출 쪽에서 칸을 비워 확인받는다). */
  itemName: string;
  quantity: number | null;
  unitPrice: number | null;
  client: string | null;
  /** 문장에 부가세 포함/별도가 없으면 null. */
  taxIncluded: boolean | null;
  /** 수량·단가가 다 있을 때의 합계 (부가세 미언급이면 포함으로 계산). */
  totals: QuoteTotals;
}

const KOREAN_NUMBERS: Record<string, number> = {
  한: 1,
  두: 2,
  세: 3,
  네: 4,
  다섯: 5,
  여섯: 6,
  일곱: 7,
  여덟: 8,
  아홉: 9,
  열: 10,
};

function parseWonAmount(raw: string): number | null {
  const cleaned = raw.replace(/[,\s]/g, '');
  // 12900 / 1만2900 / 1만5천 / 1.5만 / 5천
  const man = cleaned.match(/^(\d+(?:\.\d+)?)만(?:(\d+)천)?(\d+)?$/);
  if (man) {
    const value =
      Math.round(Number(man[1]) * 10000) +
      Number(man[2] ?? 0) * 1000 +
      Number(man[3] ?? 0);
    return value > 0 ? value : null;
  }
  const cheon = cleaned.match(/^(\d+(?:\.\d+)?)천(\d+)?$/);
  if (cheon) {
    const value = Math.round(Number(cheon[1]) * 1000) + Number(cheon[2] ?? 0);
    return value > 0 ? value : null;
  }
  const value = Number(cleaned);
  return Number.isFinite(value) && value > 0 ? Math.round(value) : null;
}

function extractUnitPrice(text: string): number | null {
  const labeled = text.match(
    /(?:판매가|단가|가격|개당|1\s*개당|ea당|금액)\s*[:：]?\s*([0-9][0-9,]*(?:\.[0-9]+)?\s*(?:만\s*(?:[0-9]+\s*천)?\s*[0-9,]*|천\s*[0-9,]*)|[0-9][0-9,]*)\s*원?/i
  );
  if (labeled?.[1]) {
    const value = parseWonAmount(labeled[1]);
    if (value !== null) return value;
  }
  const manWon = text.match(
    /([0-9]+(?:\.[0-9]+)?\s*(?:만\s*(?:[0-9]+\s*천)?\s*[0-9,]*|천\s*[0-9,]*))\s*원/
  );
  if (manWon?.[1]) {
    const value = parseWonAmount(manWon[1]);
    if (value !== null) return value;
  }
  return extractAmount(text);
}

function extractQuantity(text: string): number | null {
  const labeled = text.match(
    /수량\s*[:：]?\s*([0-9][0-9,]*)\s*(?:개|세트|박스|장|병|팩|묶음|ea)?/i
  );
  if (labeled?.[1]) {
    const value = Number(labeled[1].replace(/,/g, ''));
    if (value > 0) return Math.round(value);
  }
  const counted = text.match(/([0-9][0-9,]*)\s*(?:개|세트|박스|장|병|팩|묶음|ea)(?![0-9])/i);
  if (counted?.[1]) {
    const value = Number(counted[1].replace(/,/g, ''));
    if (value > 0) return Math.round(value);
  }
  const korean = text.match(
    /(다섯|여섯|일곱|여덟|아홉|한|두|세|네|열)\s*(?:개|세트|박스|장|병|팩|묶음)/
  );
  if (korean?.[1]) return KOREAN_NUMBERS[korean[1]] ?? null;
  return null;
}

function extractTaxIncluded(text: string): boolean | null {
  if (/(?:부가세|vat|세금)\s*(?:미포함|별도)/i.test(text) || /세\s*별도/.test(text)) {
    return false;
  }
  if (/(?:부가세|vat|세금)\s*포함/i.test(text) || /세\s*포함/.test(text)) return true;
  return null;
}

function cleanQuoteSegment(raw: string): string {
  return raw
    .replace(/^["'“”‘’「『\s]+|["'“”‘’」』\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
}

function extractClient(text: string): string | null {
  const labeled = text.match(
    /(?:거래처|수요자|납품처|받는\s*분|고객사|고객)\s*[:：]?\s*([^,，\n]+)/
  );
  if (labeled?.[1]) {
    const value = cleanQuoteSegment(
      labeled[1].replace(/(?:으로|로|에게|께|앞으로|귀중).*$/, '')
    );
    if (value && !/^(견적|품목|수량|판매가|단가)/.test(value)) return value;
  }
  const dear = text.match(/([^\s,，]{2,20}(?:\s[^\s,，]{1,20})?)\s*귀중/);
  if (dear?.[1]) {
    const value = cleanQuoteSegment(dear[1].replace(/^.*?(?:견적서|견적)\s*/, ''));
    if (value) return value;
  }
  return null;
}

function extractItemName(text: string, client: string | null): string {
  // 1) 따옴표 안이 가장 확실하다: 주제 "실리콘 찜기"
  const quoted = text.match(/["“「『]([^"”」』]{1,40})["”」』]/) ??
    text.match(/'([^']{1,40})'/);
  if (quoted?.[1]) {
    const value = cleanQuoteSegment(quoted[1]);
    if (value) return value;
  }
  // 2) 품목/주제/상품명 라벨
  const labeled = text.match(
    /(?:품목명|품목|상품명|제품명|주제)\s*(?:은|는|이|가)?\s*[:：]?\s*([^,，\n]+)/
  );
  if (labeled?.[1]) {
    const value = cleanQuoteSegment(
      labeled[1]
        .replace(/(?:판매가|단가|가격|수량|거래처|부가세).*$/, '')
        .replace(/(?:으로|로)\s*(?:견적.*)?$/, '')
    );
    if (value && value !== '견적서' && value !== '견적') return value;
  }
  // 3) 지시문에서 견적 단어·금액·수량·요청 표현을 걷어낸 나머지
  const withoutClient = client
    ? text.replace(`${client} 귀중`, ' ').replace(client, ' ')
    : text;
  const cleaned = withoutClient
    .replace(/\S+\s*귀중/g, ' ')
    .replace(/(?:거래처|수요자|납품처|받는\s*분|고객사|고객)\s*[:：]?\s*[^,，\n]+/g, ' ')
    .replace(/(?:판매가|단가|가격|개당|금액)\s*[:：]?\s*[0-9][0-9,.]*\s*(?:만\s*(?:[0-9]+\s*천)?\s*[0-9,]*|천\s*[0-9,]*)?\s*원?(?:씩|짜리)?/gi, ' ')
    .replace(/[0-9][0-9,.]*\s*(?:만\s*(?:[0-9]+\s*천)?\s*[0-9,]*|천\s*[0-9,]*)\s*원/g, ' ')
    .replace(/[0-9][0-9,]*\s*원(?:씩|짜리)?/g, ' ')
    .replace(/수량\s*[:：]?\s*[0-9][0-9,]*\s*(?:개|세트|박스|장|병|팩|묶음|ea)?/gi, ' ')
    .replace(/[0-9][0-9,]*\s*(?:개|세트|박스|장|병|팩|묶음|ea)/gi, ' ')
    .replace(/(?:다섯|여섯|일곱|여덟|아홉|한|두|세|네|열)\s*(?:개|세트|박스|장|병|팩|묶음)/g, ' ')
    .replace(/(?:부가세|vat|세금)\s*(?:포함|미포함|별도)/gi, ' ')
    .replace(/견적서|견적\s*서|견적/g, ' ')
    .replace(
      /(?:하나|한\s*장|한\s*개|좀)?\s*(?:만들어\s*봐|만들어\s*줘|만들어|작성해\s*줘|작성해|써\s*줘|써줘|뽑아\s*줘|뽑아줘|생성해\s*줘|생성해|준비해\s*줘|내\s*줘|내줘|부탁해|부탁드려요|해\s*줘|해줘)/g,
      ' '
    )
    .replace(/[,，:：·/|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/(?:으로|로|를|을|은|는|이|가|좀)\s*$/g, '')
    .trim();
  if (cleaned.length < 2) return '';
  return cleanQuoteSegment(cleaned);
}

/**
 * 문장 지시문 → 견적 칸 값. 예:
 * '견적서, 주제 "실리콘 찜기", 판매가 12900원, 수량 10개로 만들어 봐'
 * → { itemName: '실리콘 찜기', quantity: 10, unitPrice: 12900, totals.totalAmount: 129000 }
 */
export function parseQuoteInstruction(text: string): ParsedQuoteInstruction {
  const quantity = extractQuantity(text);
  const unitPrice = extractUnitPrice(text);
  const taxIncluded = extractTaxIncluded(text);
  const client = extractClient(text);
  return {
    itemName: extractItemName(text, client),
    quantity,
    unitPrice,
    client,
    taxIncluded,
    totals: quoteTotals(quantity, unitPrice, taxIncluded ?? true),
  };
}

export interface QuoteInput {
  itemName: string;
  quantity?: number | null;
  unitPrice?: number | null;
  client?: string | null;
  /** 기본값 true (기존 작성기 기본값과 같음). 합계 = 수량 × 단가. */
  taxIncluded?: boolean;
  spec?: string;
  notes?: string;
  staffId?: string | null;
  staffName?: string | null;
}

/**
 * 구조화 입력으로 견적서를 만든다 (UI 폼용). 제목은 "품목명 견적서"로 고정.
 * 숫자는 로컬 계산, 문구만 기존 generateDocument 경로(AI 가능)를 탄다.
 */
export async function generateQuote(
  input: QuoteInput,
  profile: CompanyProfile
): Promise<GeneratedDocument> {
  const itemName =
    input.itemName.replace(/\s+/g, ' ').trim().replace(/\s*견적서$/, '') || '품목';
  return generateDocument(
    {
      kind: 'quote',
      topic: itemName,
      client: input.client?.trim() || undefined,
      amount: input.unitPrice ?? null,
      quantity: input.quantity ?? 1,
      taxIncluded: input.taxIncluded ?? true,
      spec: input.spec,
      notes: input.notes,
      staffId: input.staffId,
      staffName: input.staffName,
    },
    profile
  );
}

/** 문장 지시문 한 줄로 견적서까지 (대화에서 시킬 때). */
export async function generateQuoteFromInstruction(
  text: string,
  profile: CompanyProfile
): Promise<{ parsed: ParsedQuoteInstruction; document: GeneratedDocument }> {
  const parsed = parseQuoteInstruction(text);
  const document = await generateQuote(
    {
      itemName: parsed.itemName || '품목',
      quantity: parsed.quantity,
      unitPrice: parsed.unitPrice,
      client: parsed.client,
      taxIncluded: parsed.taxIncluded ?? true,
    },
    profile
  );
  return { parsed, document };
}

interface Money {
  quantity: number;
  unit: number | null;
  supply: number | null;
  vat: number | null;
  total: number | null;
  taxIncluded: boolean;
}

function moneyOf(input: GenerateDocumentInput): Money {
  const quantity = Math.max(1, Math.round(input.quantity ?? 1));
  const unit = input.amount && input.amount > 0 ? Math.round(input.amount) : null;
  const taxIncluded = Boolean(input.taxIncluded);
  if (unit === null) {
    return { quantity, unit: null, supply: null, vat: null, total: null, taxIncluded };
  }
  const gross = unit * quantity;
  if (taxIncluded) {
    const supply = Math.round(gross / 1.1);
    return { quantity, unit, supply, vat: gross - supply, total: gross, taxIncluded };
  }
  const vat = Math.round(gross * 0.1);
  return { quantity, unit, supply: gross, vat, total: gross + vat, taxIncluded };
}

function supplier(profile: CompanyProfile): { name: string; owner: string; industry: string } {
  return {
    name: profile.companyName.trim() || profile.brandTitle,
    owner: profile.ownerName.trim() || '[미입력]',
    industry: profile.industry.trim() || '[미확인]',
  };
}

function kindTitle(kind: DocumentKind, topic: string, contractType?: 'nda' | 'service'): string {
  if (kind === 'contract') {
    return `${topic} ${contractType === 'nda' ? '비밀유지계약서' : '용역계약서'}`;
  }
  // Marketing pieces already carry a kind badge in the vault, so the title is
  // the topic itself and stays readable in the header.
  if (kind === 'detail_page' || kind === 'card_news' || kind === 'deck') return topic;
  return `${topic} ${DOCUMENT_KIND_LABELS[kind]}`;
}

/* ------------------------------------------------------------------ *
 * Local editorial copy — complete, honest, no invented figures.
 * ------------------------------------------------------------------ */

interface Draft {
  headline?: string;
  summary?: string;
  sections: Array<{ title: string; body: string[] }>;
  notes: string[];
  benefits: Array<{ title: string; body: string }>;
  specs: Array<{ label: string; value: string }>;
  faqs: Array<{ q: string; a: string }>;
  story: string[];
  slides: Slide[];
  cards: CardNewsCard[];
  tagline: string;
  cta: string;
  items: Array<{ name: string; spec: string; qty: number; unit: number | null }>;
}

function emptyDraft(): Draft {
  return {
    sections: [],
    notes: [],
    benefits: [],
    specs: [],
    faqs: [],
    story: [],
    slides: [],
    cards: [],
    tagline: '',
    cta: '',
    items: [],
  };
}

function localDraft(input: GenerateDocumentInput, profile: CompanyProfile, money: Money): Draft {
  const draft = emptyDraft();
  const topic = input.topic.trim();
  const client = input.client?.trim() || '거래처';
  const company = supplier(profile).name;
  const qtyText = `${money.quantity}개`;
  const unitText = money.unit === null ? '단가 협의' : won(money.unit);

  switch (input.kind) {
    case 'quote':
      draft.summary = `${client} 귀중 — ${topic}에 대한 견적을 아래와 같이 제출합니다.`;
      draft.sections = [
        {
          title: '견적 개요',
          body: [
            `${company}${josa(company, '은', '는')} ${topic}에 대해 아래 품목과 조건으로 견적을 제출합니다.`,
            `수량 ${qtyText}, 단가 ${unitText} 기준이며, 부가세는 ${
              money.taxIncluded ? '금액에 포함되어 있습니다' : '별도입니다'
            }.`,
          ],
        },
      ];
      draft.notes = [
        '본 견적의 유효기간은 발행일로부터 14일입니다.',
        money.taxIncluded ? '표시 금액에 부가세가 포함되어 있습니다.' : '표시 금액은 부가세 별도입니다.',
        '배송비와 설치비는 수량·지역에 따라 달라질 수 있어 별도 협의합니다.',
        '납품 일정은 발주 확정 후 다시 확인합니다.',
      ];
      break;

    case 'purchase_order':
      draft.summary = `${topic} 발주 건을 아래와 같이 확정합니다.`;
      draft.sections = [
        {
          title: '발주 내용',
          body: [
            `${company}${josa(company, '은', '는')} ${client}에 ${topic}${josa(topic, '을', '를')} 아래 조건으로 발주합니다.`,
            `수량 ${qtyText}, 단가 ${unitText}.`,
          ],
        },
      ];
      draft.notes = [
        '납기일과 납품 장소는 발주 확정 후 협의합니다.',
        '검수 기준은 입고 후 3일 이내 수량·파손 여부로 확인합니다.',
        '대금 지급 조건은 계약 또는 거래 조건에 따릅니다.',
      ];
      break;

    case 'statement':
      draft.summary = `${client} 귀중 — ${topic} 거래 내역을 확인해 주세요.`;
      draft.sections = [
        {
          title: '거래 내역',
          body: [`${company}${josa(company, '과', '와')} ${client} 사이의 ${topic} 거래 내역입니다.`],
        },
      ];
      draft.notes = [
        '위 금액을 청구합니다.',
        '세금계산서 발행 여부와 지급 일자는 거래 조건에 따릅니다.',
      ];
      break;

    case 'contract':
      draft.sections =
        input.contractType === 'nda'
          ? [
              {
                title: '제1조 (목적)',
                body: [
                  `본 계약은 ${company}${josa(company, '과', '와')} ${client}${josa(client, '이', '가')} ${topic} 논의 과정에서 교환하는 비밀정보의 보호 범위와 의무를 정하는 것을 목적으로 합니다.`,
                ],
              },
              {
                title: '제2조 (비밀정보의 정의)',
                body: [
                  '비밀정보란 서면·전자문서·구두 등 형태와 관계없이 제공자가 비밀로 표시하거나 성질상 비밀로 인식될 수 있는 기술·영업·가격·고객 정보 일체를 말합니다.',
                ],
              },
              {
                title: '제3조 (비밀유지 의무)',
                body: [
                  '수령자는 비밀정보를 본 목적 외로 사용하지 않고, 제공자의 사전 서면 동의 없이 제3자에게 공개·누설하지 않습니다.',
                  '수령자는 비밀정보를 업무상 필요한 임직원에게만 최소한으로 제공하고, 해당 임직원에게 동일한 의무를 부과합니다.',
                ],
              },
              {
                title: '제4조 (예외)',
                body: [
                  '공개된 정보, 수령자가 정당하게 보유한 정보, 법령·법원의 요구로 공개하는 정보는 비밀정보에서 제외합니다.',
                ],
              },
              {
                title: '제5조 (기간)',
                body: ['본 계약의 비밀유지 의무는 계약 체결일로부터 2년간 유지됩니다.'],
              },
            ]
          : [
              {
                title: '제1조 (목적)',
                body: [
                  `${company}${josa(company, '은', '는')} ${client}에게 ${topic} 용역을 제공하고, ${client}${josa(client, '은', '는')} 그 대가를 지급합니다.`,
                ],
              },
              {
                title: '제2조 (업무 범위)',
                body: [
                  `업무 범위는 ${topic}의 기획·제작·납품까지로 하며, 구체적인 산출물과 일정은 별첨 합의로 정합니다.`,
                ],
              },
              {
                title: '제3조 (대금 및 지급)',
                body: [
                  money.total === null
                    ? '용역 대금은 별도 합의로 정하며, 지급 일정은 계약 체결 후 협의합니다.'
                    : `용역 대금은 총 ${won(money.total)}으로 하며, 계약금 30%와 잔금 70%로 지급합니다.`,
                ],
              },
              {
                title: '제4조 (검수)',
                body: ['발주자는 산출물을 받은 날로부터 7일 이내에 검수하고, 흠결이 있으면 보완을 요청할 수 있습니다.'],
              },
              {
                title: '제5조 (지식재산권)',
                body: ['대금 지급 완료 후 최종 산출물의 사용권은 발주자에게 귀속됩니다.'],
              },
              {
                title: '제6조 (해지)',
                body: ['당사자는 상대방의 중대한 계약 위반 시 서면 통지로 계약을 해지할 수 있습니다.'],
              },
            ];
      draft.notes = [
        '본 계약서는 표준 초안입니다. 실제 서명 전 법률 검토를 권장합니다.',
        '당사자 정보, 대금, 일정은 실제 조건에 맞게 수정하세요.',
      ];
      break;

    case 'business_plan':
      draft.summary = `${topic} 사업을 시작하기 위한 실행 중심 사업계획서입니다.`;
      draft.sections = [
        {
          title: '1. 사업 개요',
          body: [
            `${company}${josa(company, '은', '는')} ${topic}${josa(topic, '을', '를')} 중심으로 ${profile.industry || '생활·유통'} 분야의 사업을 운영합니다.`,
            '고객이 반복해서 겪는 불편을 찾아, 실제로 쓸 수 있는 제품과 콘텐츠로 해결하는 것을 목표로 합니다.',
          ],
        },
        {
          title: '2. 문제 정의',
          body: [
            '저가 상품이 넘치는 시장에서 구매자는 가격을 비교하는 데 지치고, 오래 쓸 수 있는 기준을 찾기 어렵습니다.',
            '판매자는 상세한 정보와 신뢰를 보여주지 못하면 가격 경쟁으로 내몰립니다.',
          ],
        },
        {
          title: '3. 해결 방안',
          body: [
            `${topic}의 소재·내구성·사용 장면을 구체적으로 보여주고, 구매 전에 확인해야 할 기준을 함께 제공합니다.`,
            '콘텐츠·상세페이지·고객 응대를 하나의 흐름으로 묶어 재구매와 입소문을 만듭니다.',
          ],
        },
        {
          title: '4. 시장과 고객',
          body: [
            '주 고객은 30~50대 생활 구매자와 소규모 사업자입니다. 가격보다 반복 사용과 관리 편의를 중시합니다.',
            '시장 규모·경쟁사 매출은 [미확인]이며, 진입 전에 공개 자료로 확인해야 합니다.',
          ],
        },
        {
          title: '5. 수익 모델',
          body: [
            '제품 판매 마진과 콘텐츠 제휴 수익을 기본으로 하고, 반복 구매 상품과 묶음 구성을 확장합니다.',
            '구체적인 원가·판매가·수수료는 소싱 검수표에서 확인된 값으로 별도 계산합니다.',
          ],
        },
        {
          title: '6. 실행 계획',
          body: [
            '1개월: 소싱 후보 검증과 샘플 확인, 상세페이지 제작.',
            '2~3개월: 판매 채널 오픈과 첫 고객 확보, 반품·문의 데이터 수집.',
            '4~6개월: 재구매 상품 확장과 광고 효율 점검.',
          ],
        },
        {
          title: '7. 비용과 매출',
          body: ['초기 비용, 월 고정비, 예상 매출은 [미확인]입니다. 실제 견적과 판매 데이터를 받은 뒤 확정합니다.'],
        },
        {
          title: '8. 리스크와 대응',
          body: [
            '재고·반품·배송 지연이 핵심 리스크입니다. 소량 테스트 후 데이터를 보고 발주량을 늘립니다.',
            '표시·광고 문구는 확인된 사실만 사용하고, 과장 표현을 쓰지 않습니다.',
          ],
        },
      ];
      draft.notes = ['수치가 필요한 항목은 실제 견적·판매 데이터를 받은 뒤 채우세요.'];
      break;

    case 'minutes':
      draft.summary = `${topic} 안건에 대한 회의 결과를 정리했습니다.`;
      draft.sections = [
        {
          title: '1. 안건',
          body: [`${topic} 진행 현황과 다음 단계 확정.`],
        },
        {
          title: '2. 논의 내용',
          body: [
            '현재까지 확인된 진행 상황을 공유하고, 막힌 지점과 필요한 자료를 정리했습니다.',
            '확인되지 않은 수치·일정은 [미확인]으로 표시하고 담당자 확인 후 반영하기로 했습니다.',
          ],
        },
        {
          title: '3. 결정 사항',
          body: ['이번 회의에서 확정된 사항을 아래 후속 할 일로 정리했습니다.'],
        },
        {
          title: '4. 후속 할 일',
          body: ['담당자별 할 일은 ABI 할일 탭에 등록해 진행 상태를 확인합니다.'],
        },
        {
          title: '5. 다음 회의',
          body: ['다음 회의 일정은 참석자 일정을 확인한 뒤 정합니다.'],
        },
      ];
      draft.notes = ['회의에서 나온 수치·결정은 실제 발언 기준으로 확인 후 확정하세요.'];
      break;

    case 'proposal':
      draft.summary = `${client}께 ${topic} 제안을 드립니다.`;
      draft.sections = [
        {
          title: '1. 제안 배경',
          body: [
            `${client}의 현재 상황에서 ${topic}${josa(topic, '이', '가')} 필요한 이유를 정리했습니다.`,
            '확인되지 않은 시장 수치는 [미확인]으로 두고, 확인된 사실만 근거로 사용합니다.',
          ],
        },
        {
          title: '2. 제안 내용',
          body: [
            `${company}${josa(company, '은', '는')} ${topic}의 기획부터 제작·납품까지 한 흐름으로 진행할 것을 제안합니다.`,
            '중간 점검을 두어 방향을 일찍 맞추고, 완성도와 일정을 함께 관리합니다.',
          ],
        },
        {
          title: '3. 기대 효과',
          body: [
            '고객이 이해하기 쉬운 메시지와 실제 사용 장면을 보여주어 구매 전 망설임을 줄입니다.',
            '문의·반품 대응 기준을 함께 정리해 운영 부담을 낮춥니다.',
          ],
        },
        {
          title: '4. 수행 계획',
          body: ['1주: 요구사항 정리 · 2~3주: 제작 · 4주: 검수와 수정 · 이후: 납품 및 운영 지원.'],
        },
        {
          title: '5. 비용',
          body: [money.total === null ? '비용은 업무 범위와 일정을 확인한 뒤 견적으로 제출합니다.' : `제안 금액은 ${won(money.total)}입니다.`],
        },
        {
          title: '6. 다음 단계',
          body: ['제안 내용 확인 후 30분 미팅으로 범위와 일정을 확정합니다.'],
        },
      ];
      draft.notes = ['비용·일정은 실제 견적 확정 후 조정될 수 있습니다.'];
      break;

    case 'detail_page':
      draft.tagline = `${topic}, 매일 쓰는 물건일수록 기본이 좋아야 합니다.`;
      draft.benefits = [
        {
          title: '매일 닿는 소재부터 다르게',
          body: '손이 자주 가는 부분은 자극이 적고 관리가 쉬운 소재로 만들었습니다. 매일 써도 부담이 적습니다.',
        },
        {
          title: '보관과 청소가 간단하게',
          body: '쓰고 나서 바로 정리할 수 있는 구조라 주방과 수납 공간이 좁아도 부담이 없습니다.',
        },
        {
          title: '가격보다 오래 쓰는 기준',
          body: '한 번 사서 오래 쓰는 데 필요한 기본을 갖췄습니다. 필요한 정보는 아래 제품 정보에서 확인하세요.',
        },
      ];
      draft.specs = [
        { label: '품명', value: topic },
        { label: '구성', value: '본품 · 사용 설명서' },
        { label: '소재', value: '[미확인] — 공급처 확인 필요' },
        { label: '크기·무게', value: '[미확인] — 공급처 확인 필요' },
        { label: '제조·유통', value: company },
        { label: '배송', value: '결제 후 순차 발송 · 도서산간 추가비 있음' },
      ];
      draft.faqs = [
        { q: '세척은 어떻게 하나요?', a: '미지근한 물과 중성 세제로 씻은 뒤 완전히 말려 주세요. 세부 기준은 동봉된 사용 설명서를 확인하세요.' },
        { q: '배송은 얼마나 걸리나요?', a: '결제 확인 후 순차 발송됩니다. 정확한 출고일은 판매처의 배송 안내를 확인하세요.' },
        { q: '교환·반품이 가능한가요?', a: '수령 후 7일 이내 미사용 상태라면 교환·반품이 가능합니다. 자세한 조건은 판매처 정책을 따릅니다.' },
      ];
      draft.story = [
        `${company}${josa(company, '은', '는')} 살림에서 반복해서 겪는 불편을 하나씩 줄이는 물건을 만듭니다.`,
        '보기 좋은 것보다 매일 손이 가는 물건, 사고 나서 후회가 적은 물건을 먼저 봅니다. 그래서 이 페이지에는 좋은 말보다 실제로 확인해야 할 정보를 먼저 적었습니다.',
      ];
      draft.cta = '오늘 바로 써보기';
      break;

    case 'card_news':
      draft.cards = [
        { title: '매일 쓰는 물건, 왜 자꾸 바꾸게 될까요?', body: `${topic}, 고를 때 우리는 대개 가격부터 봅니다. 그런데 정작 오래 쓰는 기준은 따로 있습니다.`, kicker: 'CARD NEWS' },
        { title: '문제는 가격이 아니라 반복 비용', body: '싸게 사서 자주 바꾸는 것보다, 한 번 제대로 고르는 편이 결국 덜 듭니다.', kicker: 'POINT 01' },
        { title: '기준 1. 매일 닿는 소재', body: '손과 입에 닿는 부분일수록 자극이 적고 관리가 쉬운 소재인지 확인하세요.', kicker: 'POINT 02' },
        { title: '기준 2. 보관과 청소의 편함', body: '쓰고 나서 바로 정리할 수 있는 구조인지가 실제 사용 만족도를 바꿉니다.', kicker: 'POINT 03' },
        { title: '기준 3. 정보를 숨기지 않는 상품', body: '소재·크기·관리법을 먼저 보여주는 상품이 믿고 고를 수 있습니다.', kicker: 'POINT 04' },
        { title: '오늘, 하나만 바꿔보세요', body: `${topic} — 매일 쓰는 물건의 기준을 바꾸면 생활이 조금 가벼워집니다. 자세한 정보는 상세페이지에서 확인하세요.`, kicker: 'SAVE THIS' },
      ];
      break;

    case 'deck':
      draft.slides = [
        { title: topic, kicker: company, bullets: ['1인 사업자를 위한 실행 제안', today()], note: 'ABI · 발표자료' },
        { title: '목차', kicker: 'CONTENTS', bullets: ['현황과 문제', '기회', '해결 방안', '실행 계획', '기대 효과', '다음 단계'] },
        { title: '지금의 문제', kicker: '01 · PROBLEM', bullets: ['가격 경쟁만 남아 브랜드를 설명할 시간이 없습니다.', '확인되지 않은 수치가 그대로 광고에 쓰입니다.', '문의·반품 대응이 개인 역량에 묶여 있습니다.'] },
        { title: '기회', kicker: '02 · OPPORTUNITY', bullets: ['구매자는 싼 것보다 오래 쓰는 기준을 찾고 있습니다.', '콘텐츠와 상세페이지가 신뢰를 만드는 채널이 됩니다.', '확인된 정보만 보여줘도 차별화됩니다.'] },
        { title: `해결 방안 — ${topic}`, kicker: '03 · SOLUTION', bullets: ['소재·사용 장면·관리법을 먼저 보여줍니다.', '확인된 수치만 표시하고 [미확인]은 숨기지 않습니다.', '문의·반품 기준을 문서로 남겨 대응을 표준화합니다.'] },
        { title: '실행 계획', kicker: '04 · PLAN', bullets: ['1개월: 소싱 검증 · 샘플 확인', '2~3개월: 상세페이지·판매 채널 오픈', '4~6개월: 재구매 상품 확장 · 광고 효율 점검'] },
        { title: '기대 효과', kicker: '05 · EFFECT', bullets: ['구매 전 망설임 감소', '반복 문의·반품 대응 시간 감소', '가격이 아닌 기준으로 비교되는 브랜드'] },
        { title: '다음 단계', kicker: '06 · NEXT', bullets: ['오늘: 확인할 자료 3가지를 정합니다.', '이번 주: 샘플과 원가를 확인합니다.', '다음 주: 첫 상세페이지를 완성합니다.'] },
      ];
      break;
  }

  return draft;
}

/* ------------------------------------------------------------------ *
 * AI prose. The model is asked for JSON; anything malformed is ignored.
 * ------------------------------------------------------------------ */

function factsOf(input: GenerateDocumentInput, profile: CompanyProfile, money: Money): string {
  const vendor = supplier(profile);
  const lines = [
    `회사명: ${vendor.name}`,
    `대표: ${vendor.owner}`,
    `업종: ${vendor.industry}`,
    `문서 종류: ${DOCUMENT_KIND_LABELS[input.kind]}`,
    `주제/품목: ${input.topic}`,
    `거래처/수요자: ${input.client?.trim() || '미정'}`,
    `수량: ${money.quantity}`,
    `단가: ${money.unit === null ? '미입력' : `${money.unit.toLocaleString('ko-KR')}원`}`,
    `공급가액: ${money.supply === null ? '미입력' : `${money.supply.toLocaleString('ko-KR')}원`}`,
    `부가세: ${money.vat === null ? '미입력' : `${money.vat.toLocaleString('ko-KR')}원`} (${money.taxIncluded ? '포함' : '별도'})`,
    `합계: ${money.total === null ? '미입력' : `${money.total.toLocaleString('ko-KR')}원`}`,
    `오늘 날짜: ${today()}`,
    `추가 요청: ${input.notes?.trim() || '없음'}`,
    `대상 고객: ${input.audience?.trim() || '일반 소비자'}`,
  ];
  return lines.join('\n');
}

const AI_RULES = [
  '너는 한국 1인 사업자 회사의 문서 담당 직원이다.',
  '주어진 사실만 사용하고, 확인되지 않은 가격·날짜·매출·법령 수치는 반드시 [미확인]으로 표시한다.',
  '숫자를 새로 만들지 않는다. 주어진 수량·단가·합계는 그대로 쓴다.',
  '과장 광고 표현(최고, 100%, 완벽)을 쓰지 않는다.',
  '한국어로, 실제 회사에서 바로 쓸 수 있는 전문적인 문체로 쓴다.',
  '반드시 JSON 객체 하나만 출력한다. 코드블록·설명·인사말을 붙이지 않는다.',
].join('\n');

function parseJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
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

function stringValue(value: unknown): string {
  return typeof value === 'string' ? cleanModelMarkdown(value) : '';
}

function stringList(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? cleanModelMarkdown(item) : ''))
    .filter(Boolean)
    .slice(0, max);
}

function mergeAiDraft(kind: DocumentKind, base: Draft, raw: Record<string, unknown>): Draft {
  const next: Draft = {
    ...base,
    sections: [...base.sections],
    notes: [...base.notes],
    benefits: [...base.benefits],
    specs: [...base.specs],
    faqs: [...base.faqs],
    story: [...base.story],
    slides: [...base.slides],
    cards: [...base.cards],
  };

  const summary = stringValue(raw.summary);
  if (summary) next.summary = summary;
  const tagline = stringValue(raw.tagline);
  if (tagline) next.tagline = tagline;
  const cta = stringValue(raw.cta);
  if (cta) next.cta = cta;

  const sections = Array.isArray(raw.sections) ? raw.sections : [];
  const cleanSections = sections
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const record = item as Record<string, unknown>;
      const title = stringValue(record.title);
      const body = stringList(record.body, 6);
      if (!title || body.length === 0) return null;
      return { title, body };
    })
    .filter((item): item is { title: string; body: string[] } => item !== null)
    .slice(0, 8);
  if (cleanSections.length > 0) next.sections = cleanSections;

  const notes = stringList(raw.notes, 6);
  if (notes.length > 0) next.notes = notes;

  const benefits = (Array.isArray(raw.benefits) ? raw.benefits : [])
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const record = item as Record<string, unknown>;
      const title = stringValue(record.title);
      const body = stringValue(record.body);
      return title && body ? { title, body } : null;
    })
    .filter((item): item is { title: string; body: string } => item !== null)
    .slice(0, 4);
  if (benefits.length > 0) next.benefits = benefits;

  const specs = (Array.isArray(raw.specs) ? raw.specs : [])
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const record = item as Record<string, unknown>;
      const label = stringValue(record.label);
      const value = stringValue(record.value);
      return label && value ? { label, value } : null;
    })
    .filter((item): item is { label: string; value: string } => item !== null)
    .slice(0, 8);
  if (specs.length > 0) next.specs = specs;

  const faqs = (Array.isArray(raw.faqs) ? raw.faqs : [])
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const record = item as Record<string, unknown>;
      const q = stringValue(record.q) || stringValue(record.question);
      const a = stringValue(record.a) || stringValue(record.answer);
      return q && a ? { q, a } : null;
    })
    .filter((item): item is { q: string; a: string } => item !== null)
    .slice(0, 6);
  if (faqs.length > 0) next.faqs = faqs;

  const story = stringList(raw.story, 4);
  if (story.length > 0) next.story = story;

  const slides: Slide[] = [];
  if (Array.isArray(raw.slides)) {
    for (const item of raw.slides) {
      if (!item || typeof item !== 'object') continue;
      const record = item as Record<string, unknown>;
      const title = stringValue(record.title);
      const bullets = stringList(record.bullets, 5);
      if (!title || bullets.length === 0) continue;
      const slide: Slide = { title, bullets };
      const kicker = stringValue(record.kicker);
      const note = stringValue(record.note);
      if (kicker) slide.kicker = kicker;
      if (note) slide.note = note;
      slides.push(slide);
      if (slides.length >= 10) break;
    }
  }
  if (kind === 'deck' && slides.length >= 5) next.slides = slides;

  const cards: CardNewsCard[] = [];
  if (Array.isArray(raw.cards)) {
    for (const item of raw.cards) {
      if (!item || typeof item !== 'object') continue;
      const record = item as Record<string, unknown>;
      const title = stringValue(record.title);
      const body = stringValue(record.body);
      if (!title || !body) continue;
      const card: CardNewsCard = { title, body };
      const kicker = stringValue(record.kicker);
      if (kicker) card.kicker = kicker;
      cards.push(card);
      if (cards.length >= 8) break;
    }
  }
  if (kind === 'card_news' && cards.length >= 4) next.cards = cards;

  return next;
}

const AI_SHAPE: Record<string, string> = {
  office:
    '{"summary":"한 문단 요약","sections":[{"title":"항목 제목","body":["문단1","문단2"]}],"notes":["안내·특약"]}',
  business:
    '{"summary":"한 문단 요약","sections":[{"title":"1. 항목","body":["문단1","문단2"]}],"notes":["주의"]}',
  detail:
    '{"tagline":"한 줄 카피","story":["문단1","문단2"],"benefits":[{"title":"혜택 제목","body":"설명"}],"specs":[{"label":"품명","value":"내용"}],"faqs":[{"q":"질문","a":"답"}],"cta":"버튼 문구"}',
  deck: '{"slides":[{"title":"슬라이드 제목","kicker":"구분","bullets":["핵심 1","핵심 2"],"note":"각주"}]}',
  cards: '{"cards":[{"title":"카드 제목","body":"두 문장 이내 설명","kicker":"POINT 01"}]}',
};

function aiShapeFor(kind: DocumentKind): string {
  if (kind === 'detail_page') return AI_SHAPE.detail;
  if (kind === 'deck') return AI_SHAPE.deck;
  if (kind === 'card_news') return AI_SHAPE.cards;
  if (kind === 'business_plan' || kind === 'proposal' || kind === 'minutes' || kind === 'contract') {
    return AI_SHAPE.business;
  }
  return AI_SHAPE.office;
}

function aiInstruction(kind: DocumentKind): string {
  switch (kind) {
    case 'detail_page':
      return '모바일 쇼핑몰 상세페이지에 들어갈 카피를 쓴다. 혜택 3개, 제품 정보 6개, FAQ 3개, 스토리 2문단, CTA 1개.';
    case 'deck':
      return '발표용 PPT 8장 분량을 만든다. 1장 표지, 2장 목차, 3~7장 핵심, 마지막 장 결론·다음 단계. 각 장 불릿 3개. 주어진 수치만 사용.';
    case 'card_news':
      return '인스타그램 카드뉴스 6장을 만든다. 1장 훅, 2~5장 핵심 포인트, 마지막 장 저장 유도. 각 장 제목과 두 문장 이내 본문.';
    case 'contract':
      return '계약서 조항을 6~8개 쓴다. 각 조항은 제목과 본문 문단. 표준 초안이며 법률 검토가 필요하다는 안내를 notes에 넣는다.';
    case 'business_plan':
      return '사업계획서 목차 8개를 쓴다. 개요, 문제, 해결, 시장, 수익모델, 실행계획, 비용·매출, 리스크. 확인되지 않은 수치는 [미확인].';
    case 'minutes':
      return '회의록을 쓴다. 안건, 논의, 결정, 후속 할 일, 다음 회의 순서로 5개 항목.';
    case 'proposal':
      return '제안서를 쓴다. 제안 배경, 제안 내용, 기대 효과, 수행 계획, 비용, 다음 단계 6개 항목.';
    case 'quote':
      return '견적서의 요약과 안내·특약을 쓴다. 수량·단가·합계는 주어진 값을 그대로 쓰고 새 숫자를 만들지 않는다.';
    case 'purchase_order':
      return '발주서의 요약과 안내·특약을 쓴다. 납기·검수·지급 조건을 포함하되 확인되지 않은 날짜는 [미확인].';
    case 'statement':
      return '거래명세표의 요약과 안내 문구를 쓴다. 청구 금액은 주어진 값을 그대로 쓴다.';
    default:
      return '문서 본문을 쓴다.';
  }
}

async function aiDraft(
  input: GenerateDocumentInput,
  profile: CompanyProfile,
  money: Money
): Promise<{ draft: Record<string, unknown>; model: string }> {
  const facts = factsOf(input, profile, money);
  const user = [
    facts,
    '',
    aiInstruction(input.kind),
    '',
    `출력 JSON 형식: ${aiShapeFor(input.kind)}`,
    'JSON 외의 문자를 출력하지 마세요.',
  ].join('\n');
  const result = await askAutoFree(AI_RULES, user, {
    maxTokens: input.kind === 'deck' || input.kind === 'detail_page' ? 1700 : 1400,
    temperature: 0.5,
    json: true,
  });
  const parsed = parseJsonObject(result.text);
  if (!parsed) throw new Error('AI 응답을 문서 구조로 읽지 못했습니다.');
  return { draft: parsed, model: result.model };
}

/* ------------------------------------------------------------------ *
 * Render
 * ------------------------------------------------------------------ */

function officeTable(
  input: GenerateDocumentInput,
  money: Money
): {
  head: string[];
  rows: string[][];
  numericColumns: number[];
  titleColumn: number;
  hideOnMobileColumns: number[];
} {
  const name = input.topic.trim();
  const spec = input.spec?.trim() || '기본 사양';
  return {
    head: ['No', '품목', '규격', '수량', '단가', '공급가액', '세액'],
    rows: [
      [
        '1',
        name,
        spec,
        `${money.quantity}`,
        money.unit === null ? '협의' : money.unit.toLocaleString('ko-KR'),
        money.supply === null ? '협의' : money.supply.toLocaleString('ko-KR'),
        money.vat === null ? '협의' : money.vat.toLocaleString('ko-KR'),
      ],
    ],
    numericColumns: [3, 4, 5, 6],
    // 모바일 미리보기: 품목은 전체 폭 제목, No·규격은 숨긴다 (인쇄는 표 유지).
    titleColumn: 1,
    hideOnMobileColumns: [0, 2],
  };
}

function factRows(
  input: GenerateDocumentInput,
  profile: CompanyProfile,
  money: Money,
  docNo: string
): Array<[string, string]> {
  const vendor = supplier(profile);

  if (input.kind === 'minutes') {
    return [
      ['안건', input.topic],
      ['작성일', today()],
      ['작성', input.staffName?.trim() || vendor.name],
      ['참석', '[미확인] — 실제 참석자로 수정하세요'],
      ['문서번호', docNo],
    ];
  }

  if (input.kind === 'business_plan') {
    return [
      ['회사', vendor.name],
      ['대표', vendor.owner],
      ['업종', vendor.industry],
      ['작성일', today()],
      ['문서번호', docNo],
      ['담당', input.staffName?.trim() || vendor.name],
    ];
  }

  const rows: Array<[string, string]> = [
    ['공급자', vendor.name],
    ['대표', vendor.owner],
    ['업종', vendor.industry],
  ];
  if (input.kind === 'purchase_order') {
    rows.unshift(['발주자', vendor.name]);
    rows.push(['공급처', input.client?.trim() || '미정']);
  } else {
    rows.push(['수요자', input.client?.trim() || '미정']);
  }
  rows.push(['문서번호', docNo]);
  rows.push(['작성일', today()]);
  if (input.kind === 'quote') rows.push(['유효기간', '발행일로부터 14일']);
  if (input.staffName) rows.push(['담당', input.staffName]);
  if (money.total !== null) rows.push(['합계', won(money.total)]);
  return rows;
}

function plainTextOf(
  title: string,
  input: GenerateDocumentInput,
  profile: CompanyProfile,
  money: Money,
  draft: Draft,
  docNo: string
): string {
  const vendor = supplier(profile);
  const lines: string[] = [title, '', `${DOCUMENT_KIND_LABELS[input.kind]} · ${docNo} · ${today()}`, ''];
  lines.push(`공급자: ${vendor.name} (대표 ${vendor.owner})`);
  lines.push(`수요자: ${input.client?.trim() || '미정'}`);
  lines.push(`주제: ${input.topic}`);
  if (money.unit !== null) {
    lines.push(`수량: ${money.quantity} · 단가: ${won(money.unit)} · 공급가액: ${won(money.supply)} · 부가세: ${won(money.vat)} · 합계: ${won(money.total)}`);
  }
  lines.push('');
  if (draft.summary) lines.push(draft.summary, '');
  for (const section of draft.sections) {
    lines.push(`[${section.title}]`);
    for (const paragraph of section.body) lines.push(paragraph);
    lines.push('');
  }
  if (draft.benefits.length > 0) {
    lines.push('[핵심 혜택]');
    draft.benefits.forEach((benefit, index) => lines.push(`${index + 1}. ${benefit.title} — ${benefit.body}`));
    lines.push('');
  }
  if (draft.story.length > 0) {
    lines.push('[스토리]');
    draft.story.forEach((paragraph) => lines.push(paragraph));
    lines.push('');
  }
  if (draft.specs.length > 0) {
    lines.push('[제품 정보]');
    draft.specs.forEach((spec) => lines.push(`${spec.label}: ${spec.value}`));
    lines.push('');
  }
  if (draft.faqs.length > 0) {
    lines.push('[FAQ]');
    draft.faqs.forEach((faq) => lines.push(`Q. ${faq.q}\nA. ${faq.a}`));
    lines.push('');
  }
  if (draft.cards.length > 0) {
    lines.push('[카드뉴스]');
    draft.cards.forEach((card, index) => lines.push(`${index + 1}. ${card.title}\n${card.body}`));
    lines.push('');
  }
  if (draft.slides.length > 0) {
    lines.push('[발표자료]');
    draft.slides.forEach((slide, index) => {
      lines.push(`${index + 1}. ${slide.title}`);
      slide.bullets.forEach((bullet) => lines.push(`  · ${bullet}`));
    });
    lines.push('');
  }
  if (draft.notes.length > 0) {
    lines.push('[안내]');
    draft.notes.forEach((note) => lines.push(`· ${note}`));
  }
  lines.push('', 'ABI 문서 스튜디오에서 생성했습니다.');
  return lines.join('\n');
}

function buildHtml(
  input: GenerateDocumentInput,
  profile: CompanyProfile,
  money: Money,
  draft: Draft,
  title: string,
  docNo: string
): string {
  const brand = profile.brandTitle;
  if (input.kind === 'detail_page') {
    return renderDetailPage({
      brand,
      productName: input.topic,
      tagline: draft.tagline || `${input.topic}, 매일 쓰는 물건일수록 기본이 좋아야 합니다.`,
      category: profile.industry.trim() || '생활용품',
      priceText: money.total === null ? '가격 문의' : won(money.total),
      priceNote: money.total === null ? '판매가 미정 · 상담 후 안내' : money.taxIncluded ? '부가세 포함' : '부가세 별도',
      benefits: draft.benefits,
      specs: draft.specs,
      faqs: draft.faqs,
      story: draft.story,
      cta: draft.cta || '오늘 바로 써보기',
    });
  }

  if (input.kind === 'deck') {
    return renderDeck(brand, input.topic, draft.slides);
  }

  if (input.kind === 'card_news') {
    return renderCardNews(brand, input.topic, draft.cards);
  }

  const vendor = supplier(profile);
  const isNumeric = input.kind === 'quote' || input.kind === 'purchase_order' || input.kind === 'statement';
  const table = isNumeric ? officeTable(input, money) : null;
  const totals =
    isNumeric && money.total !== null
      ? [
          { label: '공급가액', value: won(money.supply) },
          { label: '부가세', value: won(money.vat) },
          { label: '합계금액', value: won(money.total), grand: true },
        ]
      : isNumeric
        ? [{ label: '합계금액', value: '협의', grand: true }]
        : [];

  return renderOfficeDocument({
    brand,
    docLabel: DOCUMENT_KIND_LABELS[input.kind],
    docNo,
    dateText: koreanDate(),
    title,
    subtitle: draft.summary,
    meta: factRows(input, profile, money, docNo),
    blocks: draft.sections.map((section) => ({ title: section.title, paragraphs: section.body })),
    table,
    totals,
    notes: draft.notes,
    signatures:
      input.kind === 'minutes'
        ? [
            { label: '작성자', name: input.staffName?.trim() || vendor.name, role: '서명' },
            { label: '확인자', name: '미정', role: '서명 · 날인' },
          ]
        : input.kind === 'business_plan'
          ? [
              { label: '작성', name: vendor.name, role: `대표 ${vendor.owner}` },
              { label: '확인', name: '미정', role: '서명 · 날인' },
            ]
          : [
              {
                label: input.kind === 'purchase_order' ? '발주자' : '공급자',
                name: vendor.name,
                role: `대표 ${vendor.owner}`,
              },
              {
                label: input.kind === 'purchase_order' ? '공급처' : '수요자',
                name: input.client?.trim() || '미정',
                role: '서명 · 날인',
              },
            ],
    footer: `${brand} · ABI 문서 스튜디오 · ${today()}`,
  });
}

export async function generateDocument(
  input: GenerateDocumentInput,
  profile: CompanyProfile
): Promise<GeneratedDocument> {
  // 견적 주제 칸에 지시문 전체가 들어오면(대화 경로 등) 품목·수량·단가를
  // 뽑아 칸 값으로 바꾼다. 이미 구조화 입력이면 건드리지 않는다.
  if (
    input.kind === 'quote' &&
    /(?:견적|판매가|단가|수량|주제\s*[:：]|품목)/.test(input.topic)
  ) {
    const parsed = parseQuoteInstruction(input.topic);
    if (parsed.itemName) {
      input = {
        ...input,
        topic: parsed.itemName,
        amount: input.amount ?? parsed.unitPrice,
        quantity: input.quantity ?? parsed.quantity,
        client: input.client ?? parsed.client ?? undefined,
        taxIncluded: input.taxIncluded ?? parsed.taxIncluded ?? true,
      };
    }
  }
  const cleanTopic = input.topic.trim() || DOCUMENT_KIND_LABELS[input.kind];
  const normalized: GenerateDocumentInput = { ...input, topic: cleanTopic };
  const money = moneyOf({
    ...normalized,
    amount: normalized.amount ?? extractAmount(`${normalized.topic} ${normalized.notes ?? ''}`),
  });

  let draft = localDraft(normalized, profile, money);
  let generatedBy: 'local' | 'auto' = 'local';
  let model: string | null = null;
  let aiNote: string | null = null;

  // "내장 로컬 엔진" chosen in settings must stay offline and instant.
  const brain = await loadBrain();
  if (brain.provider !== 'local') {
    try {
      const ai = await aiDraft(normalized, profile, money);
      draft = mergeAiDraft(normalized.kind, draft, ai.draft);
      generatedBy = 'auto';
      model = ai.model;
    } catch (caught) {
      aiNote = caught instanceof Error ? caught.message : '기본 AI 두뇌에 연결하지 못했습니다.';
    }
  }

  // Even when the model labels its opening slide “표지”, the cover carries the
  // actual topic and company so the deck always opens on the real subject.
  if (normalized.kind === 'deck' && draft.slides.length > 0) {
    const cover = draft.slides[0];
    const nextCover: Slide = {
      title: cleanTopic,
      kicker: profile.brandTitle,
      bullets:
        cover.bullets.length > 0
          ? cover.bullets
          : [`회사명: ${supplier(profile).name}`, `작성일: ${today()}`],
    };
    if (cover.note) nextCover.note = cover.note;
    draft.slides[0] = nextCover;
  }

  const title = kindTitle(normalized.kind, cleanTopic, normalized.contractType);
  const docNo = documentNumber(normalized.kind);
  const html = buildHtml(normalized, profile, money, draft, title, docNo);
  const text = plainTextOf(title, normalized, profile, money, draft, docNo);

  return {
    kind: normalized.kind,
    title,
    text,
    html,
    meta: {
      topic: cleanTopic,
      client: normalized.client?.trim() || undefined,
      amount: money.unit,
      quantity: money.quantity,
      taxIncluded: money.taxIncluded,
      contractType: normalized.contractType,
      audience: normalized.audience?.trim() || undefined,
      notes: normalized.notes?.trim() || undefined,
      slides: normalized.kind === 'deck' ? draft.slides.length : undefined,
      cards: normalized.kind === 'card_news' ? draft.cards.length : undefined,
      generatedBy,
    },
    generatedBy,
    model,
    aiNote,
  };
}

/* ------------------------------------------------------------------ *
 * SNS 글 · 고객 답장 (로컬 생성).
 *
 * 보관함 documents에 kind 'sns_post' / 'cs_reply'로 그대로 저장할 수 있는
 * GeneratedDocument를 돌려준다 (meta에 snsKind/csSituation/inquiry 포함).
 *
 * 로컬 템플릿이라 연락처를 AI 게이트웨이로 보내지 않고, 모르는 가격·날짜는
 * 지어내지 않고 [확인 후 안내] 자리표시로 남긴다.
 * ------------------------------------------------------------------ */

export type SalesTextKind = 'sns_post' | 'cs_reply';

/** generateSnsPost/generateCsReply 결과 — GeneratedDocument와 같은 모양. */
export type GeneratedSalesText = GeneratedDocument;

/** store/types의 SnsPostKind와 같은 값 ('new_product' | 'event' | 'daily' | 'review'). */
export type SnsPostCategory = SnsPostKind;

export interface SnsPostInput {
  /** 무엇을 알릴까요? 한 칸 입력. */
  topic: string;
  category?: SnsPostCategory;
  businessName?: string;
  tagline?: string;
  strengths?: string[];
  /** 글 끝에 붙일 연락처 한 줄 (기기 안에서만 붙인다). */
  contact?: string;
}

/** store/types의 CsReplySituation + 자동 분류용 'other'. */
export type CsReplyCategory = CsReplySituation | 'other';

export interface CsReplyInput {
  /** 고객 문의 원문. */
  inquiry: string;
  category?: CsReplyCategory;
  businessName?: string;
  /** 사장이 아는 사실(가격·날짜 등). 없으면 자리표시로 남긴다. */
  knownInfo?: string;
  contact?: string;
}

function salesTextHtml(
  brand: string,
  docLabel: string,
  title: string,
  paragraphs: string[]
): string {
  return renderOfficeDocument({
    brand,
    docLabel,
    docNo: today(),
    dateText: koreanDate(),
    title,
    meta: [['작성일', today()]],
    blocks: [{ title: docLabel, paragraphs }],
    footer: `${brand} · ABI 영업 본부장 · ${today()}`,
  });
}

function hashtagOf(value: string): string {
  const cleaned = value.replace(/[^0-9a-zA-Z가-힣]/g, '');
  return cleaned.length >= 2 ? `#${cleaned.slice(0, 20)}` : '';
}

const SNS_OPENERS: Record<SnsPostCategory, (topic: string) => string> = {
  new_product: (topic) => `새로 준비했어요. ${topic}`,
  event: (topic) => `놓치면 아쉬운 소식이에요. ${topic}`,
  daily: (topic) => `오늘의 가게 이야기예요. ${topic}`,
  review: (topic) => `찾아주신 분들의 이야기로 전합니다. ${topic}`,
};

export function generateSnsPost(
  input: SnsPostInput,
  profile?: CompanyProfile
): GeneratedSalesText {
  const topic = input.topic.replace(/\s+/g, ' ').trim() || '오늘의 소식';
  const businessName =
    input.businessName?.trim() || profile?.companyName.trim() || profile?.brandTitle || '';
  const category = input.category ?? 'daily';
  const strengths = (input.strengths ?? []).map((item) => item.trim()).filter(Boolean).slice(0, 3);

  const lines: string[] = [SNS_OPENERS[category](topic), ''];
  if (input.tagline?.trim()) lines.push(input.tagline.trim(), '');
  for (const strength of strengths) lines.push(`· ${strength}`);
  if (strengths.length > 0) lines.push('');
  lines.push(
    businessName
      ? `${businessName}에서 정성껏 준비하고 있어요. 궁금한 점은 편하게 문의해 주세요.`
      : '궁금한 점은 편하게 문의해 주세요.'
  );
  if (input.contact?.trim()) lines.push('', `문의: ${input.contact.trim()}`);

  const tags = [hashtagOf(businessName), hashtagOf(topic), '#동네가게', '#소상공인']
    .filter((tag, index, all) => tag && all.indexOf(tag) === index)
    .slice(0, 5);
  lines.push('', tags.join(' '));

  const text = lines.join('\n');
  const title = topic.length > 30 ? `${topic.slice(0, 30)}…` : topic;
  return {
    kind: 'sns_post',
    title,
    text,
    html: salesTextHtml(businessName || 'ABI', 'SNS 글', title, text.split('\n').filter(Boolean)),
    meta: {
      topic,
      businessName: businessName || undefined,
      tagline: input.tagline?.trim() || undefined,
      strengths: strengths.length > 0 ? strengths : undefined,
      snsKind: category,
      generatedBy: 'local',
    },
    generatedBy: 'local',
    model: null,
    aiNote: null,
  };
}

const CS_BODIES: Record<CsReplyCategory, string[]> = {
  delivery: [
    '배송 일정은 주문 내역을 확인한 뒤 정확히 안내드리겠습니다.',
    '확인되는 대로 [확인 후 안내]에 맞춰 다시 연락드리겠습니다.',
  ],
  exchange_refund: [
    '교환·환불 가능 여부와 절차를 확인해 안내드리겠습니다.',
    '상품 상태와 주문 정보를 확인한 뒤 [확인 후 안내]로 다시 연락드리겠습니다.',
  ],
  price: ['문의하신 가격은 [확인 후 안내]입니다.', '정확한 금액을 확인해 바로 알려드리겠습니다.'],
  booking: [
    '예약 가능 여부를 확인해 안내드리겠습니다.',
    '가능한 시간은 [확인 후 안내]이며, 확인되는 대로 다시 연락드리겠습니다.',
  ],
  other: ['문의하신 내용을 확인해 안내드리겠습니다.', '확인 후 [확인 후 안내]로 다시 연락드리겠습니다.'],
};

export function detectCsCategory(inquiry: string): CsReplyCategory {
  if (/배송|택배|도착|언제\s*(?:와|오|받)/.test(inquiry)) return 'delivery';
  if (/교환|환불|반품|취소/.test(inquiry)) return 'exchange_refund';
  if (/가격|얼마|비용|견적/.test(inquiry)) return 'price';
  if (/예약|자리|시간\s*(?:되|가능)/.test(inquiry)) return 'booking';
  return 'other';
}

export function generateCsReply(
  input: CsReplyInput,
  profile?: CompanyProfile
): GeneratedSalesText {
  const inquiry = input.inquiry.replace(/\s+/g, ' ').trim();
  const businessName =
    input.businessName?.trim() || profile?.companyName.trim() || profile?.brandTitle || '';
  const category = input.category ?? detectCsCategory(inquiry);

  const lines: string[] = [
    businessName
      ? `안녕하세요, ${businessName}입니다. 문의해 주셔서 감사합니다.`
      : '안녕하세요. 문의해 주셔서 감사합니다.',
    '',
  ];
  if (input.knownInfo?.trim()) {
    lines.push(input.knownInfo.trim(), '');
  } else {
    lines.push(...CS_BODIES[category], '');
  }
  lines.push('불편을 드리지 않도록 꼼꼼히 챙기겠습니다. 감사합니다.');
  if (input.contact?.trim()) lines.push('', `문의: ${input.contact.trim()}`);

  const text = lines.join('\n');
  const snippet = inquiry.length > 24 ? `${inquiry.slice(0, 24)}…` : inquiry;
  const title = snippet ? `고객 답장 · ${snippet}` : '고객 답장';
  return {
    kind: 'cs_reply',
    title,
    text,
    html: salesTextHtml(businessName || 'ABI', '고객 답장', title, text.split('\n').filter(Boolean)),
    meta: {
      topic: inquiry || '고객 문의',
      businessName: businessName || undefined,
      csSituation: category === 'other' ? undefined : category,
      inquiry: inquiry || undefined,
      generatedBy: 'local',
    },
    generatedBy: 'local',
    model: null,
    aiNote: null,
  };
}
