/**
 * 옛 호스팅 주소 정리 (v5.9.7).
 *
 * v5.9.6 전까지 앱은 매장 광고페이지를 `*.workers.dev` 주소로 발급했다. 그 주소는
 * 지금 서버에서 지워져 **죽은 링크**인데, 덮어 설치한 폰에는 그 매장 기록이 그대로
 * 남아 첫 화면 아래 `지금 보는 매장`에 뜬다. 대표님이 죽은 링크를 다시 보지 않도록
 * 앱이 켜질 때 한 번씩 스스로 지운다.
 *
 * 지우는 대상은 **옛 호스팅 주소를 가진 영업 사이트 문서뿐**이다. 지금 쓰는
 * 주소(pages.dev)를 가진 매장, 링크를 아직 발급하지 않은 매장, 사업 서류·PPT 같은
 * 다른 문서는 건드리지 않는다.
 */

import type { DataStore, VaultDocument } from '../store/types';

/**
 * 옛 호스팅 주소의 표식. 계정 이름 같은 개인 문자열은 코드에 두지 않고,
 * 호스팅 서비스의 일반 도메인(`workers.dev`)만 본다.
 */
export const LEGACY_HOST_MARKER = 'workers.dev';

/** 이 문자열이 옛 호스팅 주소인가. */
export function isLegacyHostedUrl(url: string | null | undefined): boolean {
  if (typeof url !== 'string') return false;
  const value = url.trim().toLowerCase();
  if (!value) return false;
  return value.includes(LEGACY_HOST_MARKER);
}

/** 매장 문서 어딘가에 옛 호스팅 주소가 남아 있는가 (siteUrl · publishedUrl · hostUrl). */
export function hasLegacyHost(document: VaultDocument): boolean {
  const meta = (document.meta ?? {}) as unknown as Record<string, unknown>;
  return [meta.siteUrl, meta.publishedUrl, meta.hostUrl].some((value) =>
    isLegacyHostedUrl(typeof value === 'string' ? value : null)
  );
}

/** 자동으로 지워야 하는 매장인가 — 영업 사이트 문서이면서 옛 주소를 가진 것. */
export function isLegacySalesPage(document: VaultDocument): boolean {
  return document.kind === 'sales_page' && hasLegacyHost(document);
}

/**
 * 문서 목록을 `남길 것`과 `지울 것`으로 가른다. 화면은 이 결과만 보고 그리면 되고,
 * 저장소를 건드리지 않는 순수 함수라 테스트하기 쉽다.
 */
export function splitLegacySalesPages(documents: VaultDocument[]): {
  kept: VaultDocument[];
  removed: VaultDocument[];
} {
  const kept: VaultDocument[] = [];
  const removed: VaultDocument[] = [];
  for (const document of documents) {
    if (isLegacySalesPage(document)) removed.push(document);
    else kept.push(document);
  }
  return { kept, removed };
}

/**
 * 앱을 켤 때 한 번 — 저장된 매장 중 옛 주소를 가진 것을 지운다.
 *
 * 실패해도 앱 시작을 막지 않는다(저장소가 잠깐 막혀도 첫 화면은 떠야 한다).
 * 지운 개수는 감사 기록에 남긴다.
 */
export async function purgeLegacySalesPages(store: DataStore): Promise<VaultDocument[]> {
  try {
    const documents = await store.listDocuments();
    const { removed } = splitLegacySalesPages(documents);
    for (const document of removed) {
      await store.deleteDocument(document.id);
    }
    if (removed.length > 0) {
      await store.recordAudit(
        'sales_site.legacy_removed',
        `옛 호스팅 주소 매장 ${removed.length}개 자동 정리`
      );
    }
    return removed;
  } catch {
    return [];
  }
}
