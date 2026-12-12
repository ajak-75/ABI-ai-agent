/**
 * 결정적 계산 모듈.
 *
 * 숫자가 들어온 계산(마진·견적 합계·부가세 분리)은 LLM에게 맡기지 않고
 * 여기서 코드로 확정한다. LLM은 설명만 쓰고, 숫자는 이 모듈이 정한다.
 * 견적서 폼(docs)도 같은 함수를 써서 화면 합계와 문서 합계가 어긋나지 않게 한다.
 */

/** 12,900원 형태. 소수점은 원 단위로 반올림한다. */
export function formatWon(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}${Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',')}원`;
}

/** 28.0% 형태 (소수 첫째 자리). */
export function formatPct(value: number): string {
  return `${value.toFixed(1)}%`;
}

/* ------------------------------------------------------------------ */
/* 마진 계산                                                            */
/* ------------------------------------------------------------------ */

export interface MarginInput {
  /** 도매가·매입가·원가 (원) */
  cost: number;
  /** 배송비 (원). 없으면 0 */
  shipping?: number;
  /** 판매가 (원) */
  price: number;
  /** 수수료율 (%). 수수료 금액 = 판매가 × 수수료율 */
  feeRatePct: number;
}

export interface MarginResult {
  cost: number;
  shipping: number;
  price: number;
  feeRatePct: number;
  /** 수수료 금액 = 판매가 × 수수료율 (원 단위 반올림) */
  fee: number;
  /** 순수익 = 판매가 − 도매가 − 배송비 − 수수료 */
  net: number;
  /** 마진율 = 순수익 ÷ 판매가 × 100 */
  marginRatePct: number;
  /** 이 아래로 팔면 손실인 판매가 (100원 단위 올림) */
  breakEvenPrice: number;
}

export function calcMargin(input: MarginInput): MarginResult {
  const shipping = input.shipping ?? 0;
  const fee = Math.round(input.price * (input.feeRatePct / 100));
  const net = input.price - input.cost - shipping - fee;
  const marginRatePct = input.price > 0 ? (net / input.price) * 100 : 0;
  const denom = 1 - input.feeRatePct / 100;
  const breakEvenPrice =
    denom > 0 ? Math.ceil((input.cost + shipping) / denom / 100) * 100 : 0;
  return {
    cost: input.cost,
    shipping,
    price: input.price,
    feeRatePct: input.feeRatePct,
    fee,
    net,
    marginRatePct,
    breakEvenPrice,
  };
}

/** 목표 마진율을 남기는 권장 판매가 (100원 단위 올림). 불가능하면 null. */
export function calcRecommendedPrice(input: {
  cost: number;
  shipping?: number;
  feeRatePct: number;
  targetMarginPct: number;
}): number | null {
  const base = input.cost + (input.shipping ?? 0);
  const denom = 1 - input.feeRatePct / 100 - input.targetMarginPct / 100;
  if (denom <= 0) return null;
  return Math.ceil(base / denom / 100) * 100;
}

/* ------------------------------------------------------------------ */
/* 부가세 분리 · 견적 합계                                               */
/* ------------------------------------------------------------------ */

export interface VatSplit {
  /** 공급가액 */
  supply: number;
  /** 부가세 */
  vat: number;
  /** 합계 (부가세 포함) */
  total: number;
}

/**
 * 부가세 포함 합계를 공급가액과 부가세로 나눈다.
 * 예: 합계 12,900원 → 공급가액 11,727원, 부가세 1,173원.
 */
export function splitVat(totalInclVat: number, vatRatePct = 10): VatSplit {
  const total = Math.round(totalInclVat);
  const supply = Math.round(total / (1 + vatRatePct / 100));
  return { supply, vat: total - supply, total };
}

/** 공급가액에서 부가세를 더한 합계. */
export function addVat(supplyAmount: number, vatRatePct = 10): VatSplit {
  const supply = Math.round(supplyAmount);
  const vat = Math.round(supply * (vatRatePct / 100));
  return { supply, vat, total: supply + vat };
}

export interface QuoteLineInput {
  name?: string;
  qty: number;
  unitPrice: number;
}

export interface QuoteLineResult extends QuoteLineInput {
  /** 수량 × 단가 */
  amount: number;
}

export interface QuoteResult {
  lines: QuoteLineResult[];
  /** 품목 금액 합 (입력 단가 기준) */
  subtotal: number;
  supply: number;
  vat: number;
  total: number;
  vatIncluded: boolean;
}

/**
 * 견적 합계. vatIncluded=true(기본)면 단가가 부가세 포함 가격이라
 * 합계를 공급가액/부가세로 분리하고, false면 공급가액에 부가세를 더한다.
 */
export function calcQuote(
  lines: QuoteLineInput[],
  options: { vatIncluded?: boolean; vatRatePct?: number } = {}
): QuoteResult {
  const vatIncluded = options.vatIncluded ?? true;
  const vatRatePct = options.vatRatePct ?? 10;
  const computed = lines.map((line) => ({
    ...line,
    amount: Math.round(line.qty * line.unitPrice),
  }));
  const subtotal = computed.reduce((sum, line) => sum + line.amount, 0);
  const split = vatIncluded ? splitVat(subtotal, vatRatePct) : addVat(subtotal, vatRatePct);
  return { lines: computed, subtotal, ...split, vatIncluded };
}

/* ------------------------------------------------------------------ */
/* 문장에서 숫자 뽑기                                                    */
/* ------------------------------------------------------------------ */

function parseAmount(raw: string, unit: string | undefined): number {
  const value = Number(raw.replace(/,/g, ''));
  if (!Number.isFinite(value)) return 0;
  if (unit === '만원' || unit === '만') return value * 10_000;
  if (unit === '천원') return value * 1_000;
  return value;
}

export interface MarginNumbers {
  cost: number | null;
  shipping: number | null;
  price: number | null;
  feeRatePct: number | null;
  product: string | null;
}

/** "도매가 5000, 배송비 3000, 판매가 12900, 수수료 10%" 에서 숫자를 뽑는다. */
export function parseMarginNumbers(text: string): MarginNumbers {
  const pick = (pattern: RegExp): number | null => {
    const match = text.match(pattern);
    if (!match) return null;
    const value = parseAmount(match[2], match[3]);
    return value > 0 ? value : null;
  };

  const cost = pick(/(도매가|매입가|사입가|원가|공급가)[^\d]{0,10}([\d,]+)\s*(만원|천원|원)?/);
  const shipping = pick(/(배송비|택배비|배송)[^\d]{0,10}([\d,]+)\s*(만원|천원|원)?/);
  const price = pick(/(판매가|판매단가|소비자가|정가|판매\s*가격)[^\d]{0,10}([\d,]+)\s*(만원|천원|원)?/);
  const feeMatch = text.match(/수수료[^\d]{0,8}([\d.]+)\s*%/);
  const productMatch = text.match(
    /([가-힣A-Za-z0-9]+(?:\s+[가-힣A-Za-z0-9]+){0,3})\s*(?:도매|매입|판매|마진|소싱)/
  );

  return {
    cost,
    shipping,
    price,
    feeRatePct: feeMatch ? Number(feeMatch[1]) : null,
    product: productMatch?.[1]?.trim() ?? null,
  };
}

/**
 * 견적 문장에서 품목을 뽑는다.
 *  · "실리콘 찜기 10개 12,900원" / "찜기 10개에 12900원씩"
 *  · 라벨형 한 품목: "품목 실리콘 찜기, 수량 10, 단가 12,900원"
 * 못 뽑으면 빈 배열 — 호출 쪽이 품목·수량·단가를 다시 묻는다.
 */
export function parseQuoteLines(text: string): QuoteLineInput[] {
  const lines: QuoteLineInput[] = [];
  const pattern =
    /([가-힣A-Za-z0-9][가-힣A-Za-z0-9\s·-]{0,24}?)\s*(\d[\d,]*)\s*개\s*(?:에|당|씩)?\s*([\d,]+)\s*(만원|천원|원)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const name = match[1]
      .replace(/^((견적서?|품목|상품|그리고|또|및|만들어줘|작성해줘|뽑아줘|해줘)\s+)+/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    const qty = Number(match[2].replace(/,/g, ''));
    const unitPrice = parseAmount(match[3], match[4]);
    if (qty > 0 && unitPrice > 0) {
      lines.push({ name: name || undefined, qty, unitPrice });
    }
    if (lines.length >= 20) break;
  }
  if (lines.length > 0) return lines;

  const qtyMatch = text.match(/수량[^\d]{0,6}([\d,]+)/);
  const priceMatch = text.match(/(?:단가|가격)[^\d]{0,6}([\d,]+)\s*(만원|천원|원)?/);
  if (qtyMatch && priceMatch) {
    const nameMatch = text.match(/품목(?:명)?\s*[:：]?\s*([가-힣A-Za-z0-9][^,\n]{0,24})/);
    const qty = Number(qtyMatch[1].replace(/,/g, ''));
    const unitPrice = parseAmount(priceMatch[1], priceMatch[2]);
    if (qty > 0 && unitPrice > 0) {
      return [{ name: nameMatch?.[1]?.trim() || undefined, qty, unitPrice }];
    }
  }
  return [];
}
