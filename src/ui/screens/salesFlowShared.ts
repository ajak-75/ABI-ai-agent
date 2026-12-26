/**
 * ABI v6.0 3단계 흐름이 함께 쓰는 값과 변환 (01 → 02 → 로딩 → 03).
 *
 * 02 화면의 입력칸(가게 이름 · 전화번호 · 한 줄 소개 · 더 적기: 업종·주소·영업시간·대표 메뉴·사진)을
 * 기존 사이트 빌더의 필드(SalesSiteInput)로 그대로 옮긴다. 새 필드를 따로 만들지 않고
 * 기존 생성기·호스팅·SNS·고객 답장이 읽는 값과 같은 모양으로 맞추는 것이 원칙이다.
 */

import type { ParkingChoice, ReserveChoice, SalesCopy, SalesSiteInput } from '../../docs/salesTemplate';
import type { DocumentMeta, SalesPhotoMode, SalesTone, VaultDocument } from '../../store/types';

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
  /** v6.2.2 — 대표 사진 모드: 'custom'(내 사진 올리기) · 'none'(사진 없이 글자로만, 기본값) */
  photoMode: SalesPhotoMode;
}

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
};

export type LinkState =
  | { status: 'publishing' }
  | { status: 'live'; url: string }
  | { status: 'failed'; message: string };

/**
 * 업종 글에서 생성 홈페이지의 4가지 아키텍처를 고른다 (v6.1 · v6.2.2).
 *
 *   store   베이커리·음식   → 01 bakery    베이커리·빵·카페·커피·디저트·식당·음식·맛집
 *                                           + v6.2.2 한식·해장국·국밥·찌개·분식·치킨·호프·국수 등
 *   pro     뷰티·살롱      → 02 beauty    뷰티·네일·헤어·미용·피부·에스테틱·왁싱·속눈썹·살롱·메이크업
 *   teacher 부티크·공방   → 03 boutique  공방·플라워·꽃·도자기·세라믹·부티크·소품·의류·편집샵·클래스·스튜디오·선생·레슨
 *   b2b     서비스·전문직 → 04 service   청소·수리·홈케어·에어컨·배관·방역·이사·인테리어·세무·법무·노무·보험·학원·케어·시공·설치·업체·B2B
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

/** 02 화면 입력값 → 기존 사이트 빌더 입력. 강점은 v6 폼에 없으므로 빈 목록. */
export function salesInputFromForm(form: StoreFormValues): SalesSiteInput {
  return {
    businessName: form.name.trim(),
    tagline: form.intro.trim(),
    strengths: (form.strengths ?? []).map((line) => line.trim()).filter(Boolean).slice(0, 3),
    phone: form.phone.trim(),
    hours: form.hours.trim() || undefined,
    kind: form.kind.trim() || undefined,
    address: form.addr.trim() || undefined,
    menu: form.menu.trim() || undefined,
    kakao: '',
    naver: '',
    booking: '',
    tone: toneFromKind(form.kind),
    photoMode: form.photoMode,
    reserve: form.reserve || undefined,
    parking: form.parking || undefined,
    extraFaq: form.extraFaq.trim() || undefined,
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
    photoMode: meta.photo && meta.photoMode !== 'none' && meta.photoMode !== 'stock' ? 'custom' : 'none',
  };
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
    photoMode: meta.photo && meta.photoMode !== 'none' && meta.photoMode !== 'stock' ? 'custom' : 'none',
    reserve: meta.reserve,
    parking: meta.parking,
    extraFaq: meta.extraFaq,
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
