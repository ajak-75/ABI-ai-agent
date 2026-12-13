/**
 * 같은 상호 매장 찾기 (v5.9.7).
 *
 * 대표님이 01번을 여러 번 누르면 같은 상호의 매장이 여러 개 쌓여 첫 화면
 * `지금 보는 매장`이 지저분해진다. 새로 만들기 전에 같은 상호가 이미 있는지
 * 보고, 있으면 "그 매장을 고칠지" 대표님께 물어보는 데 쓴다.
 */

import type { DataStore, VaultDocument } from '../store/types';

/** 상호 비교용 — 앞뒤·중간 공백과 영문 대소문자 차이를 없앤다. */
export function normalizeShopName(name: string | null | undefined): string {
  if (typeof name !== 'string') return '';
  return name.toLowerCase().replace(/\s+/g, '');
}

/**
 * 저장된 영업 사이트 중 같은 상호를 가진 매장 하나(가장 최근에 고친 것).
 * 상호가 비어 있으면 아무것도 찾지 않는다.
 */
export async function findSameShopName(
  store: DataStore,
  businessName: string
): Promise<VaultDocument | null> {
  const key = normalizeShopName(businessName);
  if (!key) return null;
  const documents = await store.listDocuments('sales_page');
  const matches = documents.filter(
    (document) => normalizeShopName(document.meta?.businessName ?? document.title) === key
  );
  if (matches.length === 0) return null;
  return matches.sort((a, b) => b.updatedAt - a.updatedAt)[0];
}
