import { parseMarginNumbers, parseQuoteLines } from './calc';

/**
 * 의도 분류 — 검색 게이트의 기준.
 *
 * 예전에는 모든 답변 전에 무조건 검색해서, 마진 계산이나 글쓰기처럼
 * 검색이 필요 없는 답변에도 "실시간 서치 불가" 경고가 붙었다.
 * 이제는 외부 사실(최신 동향·법령·시세 등)이 필요할 때만 검색한다.
 * 계산·글쓰기(SNS/답장)·견적·영업 사이트는 검색 자체를 하지 않는다.
 */

export type BrainIntent =
  | 'calc' // 마진 등 숫자 계산 — 코드로 확정, 검색 없음
  | 'sns' // SNS 글 쓰기 — 검색 없음 (최신 동향을 명시하면 예외)
  | 'cs_reply' // 고객 답장 쓰기 — 검색 없음
  | 'quote' // 견적서 — 합계는 코드로 확정, 검색 없음
  | 'sales_site' // 영업 사이트 — 빌더로 안내, 검색 없음
  | 'folded' // 접힌 기능(전체 회의·미니앱 등) — 네 가지 영업 일로 안내
  | 'external_fact' // 외부 사실 필요 — 이때만 검색
  | 'general'; // 그 밖의 대화·질문 — 검색 없음

export interface IntentResult {
  intent: BrainIntent;
  /** true일 때만 실제로 웹 검색을 한다. */
  needsSearch: boolean;
}

/** 접힌 기능: 진입점이 숨겨진 옛 기능들. */
const FOLDED_PATTERN =
  /(전체\s*회의|회의\s*(열|소집|시작|해)|직원\s*(채용|뽑|추가|고용)|새\s*직원|미니\s*앱|미니앱|카드\s*뉴스|상세\s*페이지|제안서|사업\s*계획서|계약서|발주서|거래\s*명세서|회의록|PPT|피피티|할\s*일\s*(탭|목록|추가))/i;

/** 외부 사실을 명시적으로 요구하는 표현. */
const EXPLICIT_EXTERNAL_PATTERN =
  /(최신|찾아\s*(줘|봐|보|주세요)|검색\s*(해|해줘|해봐|해주세요)|동향|트렌드|유행|뉴스|시세|가격\s*비교|최저가|경쟁\s*(가격|업체|상품)|법령|법률|법\s*개정|규정|정책\s*(변경|확인)|지원금|보조금|공고|환율|주가|날씨|수수료율?\s*(이|가)?\s*(얼마|몇)|플랫폼\s*수수료|부가세율|세율|최소\s*임금|인건비\s*시세)/;

/** 계산 의도. */
const CALC_PATTERN =
  /(마진|순수익|손익|수익률|원가\s*계산|계산\s*(해|해줘|해주세요|좀)|얼마\s*(남|벌|이득)|남는\s*(돈|금액)|도매가|매입가|사입가)/;

/** 글쓰기·제작 의도 (검색 불필요). */
const SNS_PATTERN = /(SNS|sns|인스타|릴스|쇼츠|틱톡|유튜브|블로그\s*글|홍보\s*글|게시글|포스팅|해시태그|캡션)/;
const CS_PATTERN =
  /(고객\s*답장|답장\s*(써|작성|문구|초안)|문의\s*(답|응대)|CS\s*(답|문구)|교환\s*안내|환불\s*안내|배송\s*지연\s*안내|거래처\s*(문자|답장|회신))/i;
const QUOTE_PATTERN = /(견적서|견적\s*(뽑|내|작성|만들|합계|금액))/;
const SALES_SITE_PATTERN = /(영업\s*사이트|가게\s*페이지|판매\s*페이지|홈페이지\s*만들|사이트\s*만들)/;

/**
 * 자유 지시를 분류한다.
 * meeting=true면 이미 회의 화면 안이라 접힌 기능 안내를 하지 않는다
 * (보관함 이전 자료에서 옛 회의를 여는 경우).
 */
export function classifyIntent(
  text: string,
  options: { meeting?: boolean } = {}
): IntentResult {
  const trimmed = text.trim();
  const explicitExternal = EXPLICIT_EXTERNAL_PATTERN.test(trimmed);

  if (!options.meeting && FOLDED_PATTERN.test(trimmed)) {
    return { intent: 'folded', needsSearch: false };
  }

  if (QUOTE_PATTERN.test(trimmed) || parseQuoteLines(trimmed).length > 0) {
    return { intent: 'quote', needsSearch: false };
  }

  if (SALES_SITE_PATTERN.test(trimmed)) {
    return { intent: 'sales_site', needsSearch: false };
  }

  // 숫자가 다 들어온 계산은 외부 사실이 끼어 있어도 코드로 확정한다.
  const margin = parseMarginNumbers(trimmed);
  const marginComplete = margin.cost !== null && margin.price !== null;
  if (CALC_PATTERN.test(trimmed) || marginComplete) {
    // 숫자가 비어 있고 최신 수수료율·시세를 묻는 경우에만 검색한다.
    return { intent: 'calc', needsSearch: explicitExternal && !marginComplete };
  }

  if (CS_PATTERN.test(trimmed)) {
    return { intent: 'cs_reply', needsSearch: false };
  }

  if (SNS_PATTERN.test(trimmed)) {
    // "최신 동향 반영해서 SNS 글 써줘"처럼 명시하면 그때만 검색한다.
    return { intent: 'sns', needsSearch: explicitExternal };
  }

  if (explicitExternal) {
    return { intent: 'external_fact', needsSearch: true };
  }

  return { intent: 'general', needsSearch: false };
}

/** 접힌 기능을 시킬 때의 안내 문구. */
export const FOLDED_GUIDE =
  '지금은 영업 일 네 가지(영업 사이트·SNS 글·고객 답장·견적서)를 먼저 해드려요. ' +
  '홈 화면 큰 버튼으로 바로 시작할 수 있고, 옛 자료는 보관함의 이전 자료에서 볼 수 있어요.';
