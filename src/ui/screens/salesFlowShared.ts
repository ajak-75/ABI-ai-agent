/**
 * ABI v6.0 3단계 흐름이 함께 쓰는 값과 변환 (01 → 02 → 로딩 → 03).
 *
 * 02 화면의 입력칸(가게 이름 · 전화번호 · 한 줄 소개 · 더 적기: 업종·주소·영업시간·대표 메뉴·사진)을
 * 기존 사이트 빌더의 필드(SalesSiteInput)로 그대로 옮긴다. 새 필드를 따로 만들지 않고
 * 기존 생성기·호스팅·SNS·고객 답장이 읽는 값과 같은 모양으로 맞추는 것이 원칙이다.
 */

import type { SalesCopy, SalesSiteInput } from '../../docs/salesTemplate';
import type { DocumentMeta, SalesTone, VaultDocument } from '../../store/types';

export interface StoreFormValues {
  name: string;
  phone: string;
  intro: string;
  kind: string;
  addr: string;
  hours: string;
  menu: string;
  photo: string | null;
}

export const EMPTY_FORM: StoreFormValues = {
  name: '',
  phone: '',
  intro: '',
  kind: '',
  addr: '',
  hours: '',
  menu: '',
  photo: null,
};

export type LinkState =
  | { status: 'publishing' }
  | { status: 'live'; url: string }
  | { status: 'failed'; message: string };

/**
 * 업종 글에서 생성 홈페이지의 4가지 톤을 고른다.
 *
 *   pro     전문직·서비스 / 뷰티·살롱 (로즈)   — 법률·세무·병원·미용·상담 …
 *   teacher 강사·클래스 / 공방·부티크 (아이보리) — 요가·수업·강사·공방 …
 *   b2b     영업·B2B / 시공·자동차 (블랙)      — 도매·유통·시공·부동산 …
 *   store   매장·음식점 / 베이커리·카페 (크림)   — 그 밖(기본)
 */
export function toneFromKind(kind: string): SalesTone {
  const k = kind.trim();
  if (!k) return 'store';
  if (/법률|변호|법무|세무|회계|노무|병원|의원|치과|한의원|약국|클리닉|미용|헤어|네일|피부|에스테|살롱|뷰티|상담|사진관|스튜디오/.test(k)) {
    return 'pro';
  }
  if (/요가|필라테스|수업|강사|클래스|과외|레슨|학원|공방|교습|피아노|미술|체육|교육/.test(k)) {
    return 'teacher';
  }
  if (/유통|도매|소매|제조|건설|시공|자동차|정비|부동산|물류|b2b|기업|영업|컨설팅|광고|세차/.test(k.toLowerCase())) {
    return 'b2b';
  }
  return 'store';
}

/** 02 화면 입력값 → 기존 사이트 빌더 입력. 강점은 v6 폼에 없으므로 빈 목록. */
export function salesInputFromForm(form: StoreFormValues): SalesSiteInput {
  return {
    businessName: form.name.trim(),
    tagline: form.intro.trim(),
    strengths: [],
    phone: form.phone.trim(),
    hours: form.hours.trim() || undefined,
    kind: form.kind.trim() || undefined,
    address: form.addr.trim() || undefined,
    menu: form.menu.trim() || undefined,
    kakao: '',
    naver: '',
    booking: '',
    tone: toneFromKind(form.kind),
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
    photo: meta.photo ?? null,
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
