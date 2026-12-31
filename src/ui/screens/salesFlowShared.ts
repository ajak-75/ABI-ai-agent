/**
 * ABI v6.0 3단계 흐름이 함께 쓰는 값과 변환 (01 → 02 → 로딩 → 03).
 *
 * 02 화면의 입력칸(가게 이름 · 전화번호 · 한 줄 소개 · 더 적기: 업종·주소·영업시간·대표 메뉴·사진)을
 * 기존 사이트 빌더의 필드(SalesSiteInput)로 그대로 옮긴다. 새 필드를 따로 만들지 않고
 * 기존 생성기·호스팅·SNS·고객 답장이 읽는 값과 같은 모양으로 맞추는 것이 원칙이다.
 */

import { parseMenuItems } from '../../docs/salesTemplate';
import type { ParkingChoice, ReserveChoice, SalesCopy, SalesSiteInput } from '../../docs/salesTemplate';
import { normalizePhotoMode } from '../../store/types';
import type { DocumentMeta, SalesPhotoMode, SalesTone, VaultDocument } from '../../store/types';

/** v7.1 — 2/5 대표 상품/서비스 한 줄(이름 · 가격 · 한 줄 특징). */
export interface StoreProduct {
  name: string;
  price: string;
  note: string;
}

/** v7.1 — 5/5 자주 묻는 질문 한 칸. */
export interface StoreFaqDraft {
  q: string;
  a: string;
}

/** v7.1 — 5문답에서 '건너뛰기'를 누른 항목 — 지어내지 않고 숨긴다. */
export interface StoreSkip {
  products: boolean;
  strengths: boolean;
  faq: boolean;
}

export interface StoreFormValues {
  name: string;
  phone: string;
  intro: string;
  kind: string;
  addr: string;
  hours: string;
  menu: string;
  /** v6.2.1 — 가게 강점 3줄(빈 줄은 업종 기본 문구로 채운다) */
  strengths: string[];
  /** v6.2.1 — 예약 가능? '' = 미선택(안내 숨김) */
  reserve: ReserveChoice | '';
  /** v6.2.1 — 주차 가능? '' = 미선택(안내 숨김) */
  parking: ParkingChoice | '';
  /** v6.2.1 — 사장님이 직접 적는 한 줄 자주 묻는 안내 */
  extraFaq: string;
  photo: string | null;
  /** v7.0 — 대표 사진 모드: 'upload'(사장님 사진 올리기) · 'none'(글자형, 기본값) */
  photoMode: SalesPhotoMode;
  /** v7.1 — 2/5 대표 상품/서비스 (최대 6줄, 빈 줄은 버린다) */
  products: StoreProduct[];
  /** v7.1 — 4/5 휴무 (예: '연중무휴' · '월요일 휴무') — 영업시간 뒤에 붙인다 */
  closed: string;
  /** v7.1 — 5/5 사장님이 직접 적은 FAQ (3칸) */
  faqItems: StoreFaqDraft[];
  /** v7.1 — 건너뛴 항목 */
  skip: StoreSkip;
}

export const EMPTY_PRODUCTS: StoreProduct[] = [
  { name: '', price: '', note: '' },
  { name: '', price: '', note: '' },
  { name: '', price: '', note: '' },
];

export const EMPTY_FAQS: StoreFaqDraft[] = [
  { q: '', a: '' },
  { q: '', a: '' },
  { q: '', a: '' },
];

export const EMPTY_FORM: StoreFormValues = {
  name: '',
  phone: '',
  intro: '',
  kind: '',
  addr: '',
  hours: '',
  menu: '',
  strengths: ['', '', ''],
  reserve: '',
  parking: '',
  extraFaq: '',
  photo: null,
  photoMode: 'none',
  products: EMPTY_PRODUCTS,
  closed: '',
  faqItems: EMPTY_FAQS,
  skip: { products: false, strengths: false, faq: false },
};

export type LinkState =
  | { status: 'publishing' }
  | { status: 'live'; url: string }
  | { status: 'failed'; message: string };

/**
 * 업종 글에서 광고페이지의 4가지 디자인 계열을 고른다 (v6.1 · v7.0).
 *
 *   store   베이커리·음식   → bakery(02) / soup(01)   베이커리·빵·카페·커피·디저트·식당·음식·맛집
 *                                           + v6.2.2 한식·해장국·국밥·찌개·분식·치킨·호프·국수 등
 *   pro     뷰티·살롱      → beauty(03)   뷰티·네일·헤어·미용·피부·에스테틱·왁싱·속눈썹·살롱·메이크업
 *   teacher 부티크·공방   → soup(01)     공방·플라워·꽃·도자기·세라믹·부티크·소품·의류·편집샵·클래스·스튜디오·선생·레슨
 *   b2b     서비스·전문직 → service(04)  청소·수리·홈케어·에어컨·배관·방역·이사·인테리어·세무·법무·노무·보험·학원·케어·시공·설치·업체·B2B
 */
export function toneFromKind(kind: string): SalesTone {
  const k = kind.trim();
  if (!k) return 'store';
  if (/베이커리|빵|카페|커피|디저트|식당|음식|맛집|제과|베이글|와플|분식|한식|해장국|국밥|감자탕|순대국|설렁탕|곰탕|갈비탕|삼계탕|육개장|찌개|치킨|호프|포차|국수|냉면|고깃집|고기|구이|보쌈|족발|백반|덮밥|초밥|라멘|우동|횟집|중국집|짬뽕|떡볶이|김밥/.test(k)) {
    return 'store';
  }
  if (/뷰티|네일|헤어|미용|피부|에스테|왁싱|속눈썹|살롱|메이크업|반영구|바버|렛시/.test(k)) {
    return 'pro';
  }
  if (/공방|플라워|꽃|도자기|세라믹|부티크|소품|의류|편집샵|클래스|스튜디오|선생|레슨|요가|필라테스|수업|강사|과외|교습/.test(k)) {
    return 'teacher';
  }
  if (/청소|수리|홈케어|에어컨|배관|방역|이사|인테리어|세무|법무|노무|보험|학원|케어|시공|설치|업체|b2b/i.test(k)) {
    return 'b2b';
  }
  return 'store';
}

/** v7.1 — 5문답 대표 상품 줄 → 템플릿 menu 글자('이름 가격 (한 줄 특징) · …'). 빈 이름은 버린다. */
export function menuFromProducts(products: StoreProduct[] | undefined): string {
  return (products ?? [])
    .map((item) => {
      const name = (item.name ?? '').trim().slice(0, 24);
      if (!name) return '';
      const price = (item.price ?? '').trim().slice(0, 16);
      const note = (item.note ?? '').replace(/[()（）]/g, '').trim().slice(0, 20);
      return [name, price, note ? `(${note})` : ''].filter(Boolean).join(' ');
    })
    .filter(Boolean)
    .slice(0, 6)
    .join(' · ');
}

/** v7.1 — 5문답 자주 묻는 질문 → 질문·답이 다 있는 것만 최대 3개. */
export function faqsFromForm(faqItems: StoreFaqDraft[] | undefined): Array<{ q: string; a: string }> {
  return (faqItems ?? [])
    .map((item) => ({ q: (item.q ?? '').trim().slice(0, 80), a: (item.a ?? '').trim().slice(0, 300) }))
    .filter((item) => item.q && item.a)
    .slice(0, 3);
}

/** 5문답 입력값 → 광고페이지 생성 입력. 건너뛴 항목은 지어내지 않도록 표시한다(v7.1). */
export function salesInputFromForm(form: StoreFormValues): SalesSiteInput {
  const skip = form.skip ?? { products: false, strengths: false, faq: false };
  const productMenu = menuFromProducts(form.products);
  const menu = form.skip?.products
    ? ''
    : productMenu || form.menu.trim();
  const hoursParts = [form.hours.trim(), form.closed.trim()].filter(Boolean);
  const strengths = skip.strengths
    ? []
    : (form.strengths ?? []).map((line) => line.trim()).filter(Boolean).slice(0, 3);
  const faqs = skip.faq ? [] : faqsFromForm(form.faqItems);
  const hasProducts = menu.length > 0;
  return {
    businessName: form.name.trim(),
    tagline: form.intro.trim(),
    strengths,
    phone: form.phone.trim(),
    hours: hoursParts.join(' · ') || undefined,
    kind: form.kind.trim() || undefined,
    address: form.addr.trim() || undefined,
    menu: hasProducts ? menu : undefined,
    kakao: '',
    naver: '',
    booking: '',
    tone: toneFromKind(form.kind),
    photoMode: form.photoMode,
    reserve: form.reserve || undefined,
    parking: form.parking || undefined,
    extraFaq: form.extraFaq.trim() || undefined,
    faqItems: faqs.length > 0 ? faqs : undefined,
    skipMenu: !hasProducts,
    skipStrengths: skip.strengths,
    skipFaq: skip.faq || faqs.length === 0,
  };
}

/** 저장된 매장 문서 → 02 화면 입력값 (저장된 가게 '고치기'를 누를 때 채운다). */
export function formFromDoc(doc: VaultDocument): StoreFormValues {
  const meta = doc.meta;
  return {
    name: meta.businessName ?? doc.title,
    phone: meta.phone ?? '',
    intro: meta.tagline ?? '',
    kind: meta.kind ?? '',
    addr: meta.address ?? '',
    hours: meta.hours ?? '',
    menu: meta.menu ?? '',
    strengths: [meta.strengths?.[0] ?? '', meta.strengths?.[1] ?? '', meta.strengths?.[2] ?? ''],
    reserve: meta.reserve ?? '',
    parking: meta.parking ?? '',
    extraFaq: meta.extraFaq ?? '',
    photo: meta.photo ?? null,
    photoMode: meta.photo ? normalizePhotoMode(meta.photoMode) : 'none',
    products: productsFromMenu(meta.menu),
    closed: '',
    faqItems: faqsFromMeta(meta.faqItems),
    skip: {
      products: meta.skipMenu === true,
      strengths: meta.skipStrengths === true,
      faq: meta.skipFaq === true,
    },
  };
}

/** 저장된 가게의 menu 글자 → 5문답 대표 상품 줄 3칸(빈 칸은 채운다). */
export function productsFromMenu(menu: string | undefined): StoreProduct[] {
  const parsed = parseMenuItems(menu ?? '').map((item) => ({
    name: item.name.slice(0, 24),
    price: (item.price ?? '').slice(0, 16),
    note: (item.dur ?? '').slice(0, 20),
  }));
  const rows = parsed.slice(0, 6);
  while (rows.length < 3) rows.push({ name: '', price: '', note: '' });
  return rows;
}

export function faqsFromMeta(items: Array<{ q: string; a: string }> | undefined): StoreFaqDraft[] {
  const rows: StoreFaqDraft[] = (items ?? []).slice(0, 3).map((item) => ({ q: item.q ?? '', a: item.a ?? '' }));
  while (rows.length < 3) rows.push({ q: '', a: '' });
  return rows;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** 저장된 매장 문서의 meta → 사이트 빌더 입력 (인사말·카드 다시 만들기용). */
export function inputFromDoc(meta: DocumentMeta, title: string): SalesSiteInput {
  return {
    businessName: meta.businessName ?? title,
    tagline: meta.tagline ?? '',
    strengths: meta.strengths ?? [],
    phone: meta.phone ?? '',
    hours: meta.hours ?? '',
    kind: meta.kind,
    address: meta.address,
    menu: meta.menu,
    kakao: meta.kakao ?? '',
    naver: meta.naver ?? '',
    booking: meta.booking ?? '',
    tone: meta.tone ?? 'store',
    photoMode: meta.photo ? normalizePhotoMode(meta.photoMode) : 'none',
    reserve: meta.reserve,
    parking: meta.parking,
    extraFaq: meta.extraFaq,
    faqItems: meta.faqItems,
    skipMenu: meta.skipMenu,
    skipStrengths: meta.skipStrengths,
    skipFaq: meta.skipFaq,
  };
}

/** 저장된 매장 문서의 meta → 페이지 문구. */
export function copyFromDoc(meta: DocumentMeta, title: string): SalesCopy {
  if (meta.salesCopy) return meta.salesCopy;
  return {
    headline: meta.businessName ?? title,
    tagline: meta.tagline ?? '',
    intro: '',
    strengths: (meta.strengths ?? []).map((item) => ({ title: item, body: '' })),
    closing: '',
  };
}
