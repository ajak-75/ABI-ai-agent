#!/usr/bin/env node
/**
 * v5.9.7 — 옛 호스팅 주소 자동 정리 + 같은 상호 매장 찾기 테스트.
 *
 * 대표님 폰에 남은 죽은 `*.workers.dev` 매장이 첫 화면에 다시 뜨면 안 되고,
 * 지금 쓰는 `pages.dev` 링크·아직 발급 전인 매장·다른 서류는 절대 지우면 안 된다.
 * 실행: npm test (scripts/run-tests.sh 11/11)
 */
const assert = require('assert');
const path = require('path');

const root = path.join(__dirname, '..', '.scratch');
const { isLegacyHostedUrl, isLegacySalesPage, splitLegacySalesPages, purgeLegacySalesPages } =
  require(path.join(root, 'docs/legacySites.js'));
const { normalizeShopName, findSameShopName } = require(path.join(root, 'docs/shopIndex.js'));

const results = [];
function check(name, run) {
  try {
    run();
    results.push([name, true]);
    console.log('OK  ', name);
  } catch (error) {
    results.push([name, false]);
    console.log('FAIL', name, '-', error && error.message);
  }
}

async function checkAsync(name, run) {
  try {
    await run();
    results.push([name, true]);
    console.log('OK  ', name);
  } catch (error) {
    results.push([name, false]);
    console.log('FAIL', name, '-', error && error.message);
  }
}

function site(overrides) {
  return {
    id: overrides.id ?? 'doc-1',
    kind: overrides.kind ?? 'sales_page',
    title: overrides.title ?? '모모네 빵집',
    text: '',
    html: '<html></html>',
    staffId: null,
    staffName: null,
    meta: overrides.meta ?? {},
    favorite: false,
    createdAt: overrides.updatedAt ?? 1,
    updatedAt: overrides.updatedAt ?? 1,
  };
}

/** 최소 저장소 — 문서 목록/삭제/감사만 흉내 낸다. */
function fakeStore(documents, options = {}) {
  const state = { documents: [...documents], deleted: [], audits: [] };
  return {
    state,
    async listDocuments() {
      if (options.failList) throw new Error('storage locked');
      return state.documents;
    },
    async deleteDocument(id) {
      state.deleted.push(id);
      state.documents = state.documents.filter((document) => document.id !== id);
    },
    async recordAudit(action, detail) {
      state.audits.push([action, detail]);
    },
  };
}

check('옛 workers.dev 주소를 알아본다', () => {
  assert.strictEqual(isLegacyHostedUrl('https://abi-sites.abcd1234.workers.dev/gu5eup34'), true);
  assert.strictEqual(isLegacyHostedUrl('  HTTPS://ABI-SITES.ABCD1234.WORKERS.DEV/xyz '), true);
  assert.strictEqual(isLegacyHostedUrl('https://abi-biz.pages.dev/k7m2p9qd'), false);
  assert.strictEqual(isLegacyHostedUrl('https://blog.naver.com/momobakery'), false);
  assert.strictEqual(isLegacyHostedUrl(''), false);
  assert.strictEqual(isLegacyHostedUrl(null), false);
  assert.strictEqual(isLegacyHostedUrl(undefined), false);
});

check('옛 주소가 남은 영업 사이트만 지울 대상이다', () => {
  const legacy = site({ id: 'old', meta: { siteUrl: 'https://abi-sites.abcd1234.workers.dev/gu5eup34' } });
  const published = site({ id: 'new', meta: { siteUrl: 'https://abi-biz.pages.dev/k7m2p9qd' } });
  const draft = site({ id: 'draft', meta: { businessName: '모모네 빵집' } });
  const quote = site({
    id: 'quote',
    kind: 'quote',
    meta: { siteUrl: 'https://abi-sites.abcd1234.workers.dev/zzz' },
  });
  assert.strictEqual(isLegacySalesPage(legacy), true);
  assert.strictEqual(isLegacySalesPage(published), false);
  assert.strictEqual(isLegacySalesPage(draft), false);
  assert.strictEqual(isLegacySalesPage(quote), false, '다른 서류는 건드리지 않는다');

  const { kept, removed } = splitLegacySalesPages([legacy, published, draft, quote]);
  assert.deepStrictEqual(removed.map((document) => document.id), ['old']);
  assert.deepStrictEqual(kept.map((document) => document.id), ['new', 'draft', 'quote']);
});

check('옛 이름(hostUrl·publishedUrl)로 저장된 매장도 지운다', () => {
  const oldField = site({ id: 'h', meta: { hostUrl: 'https://abi-sites.abcd1234.workers.dev/h' } });
  const olderField = site({ id: 'p', meta: { publishedUrl: 'https://abi-sites.abcd1234.workers.dev/p' } });
  const { removed } = splitLegacySalesPages([oldField, olderField]);
  assert.strictEqual(removed.length, 2);
});

(async () => {
  await checkAsync('켤 때 옛 매장만 지우고 감사 기록을 남긴다', async () => {
    const store = fakeStore([
      site({ id: 'old', meta: { siteUrl: 'https://abi-sites.abcd1234.workers.dev/gu5eup34' } }),
      site({ id: 'new', meta: { siteUrl: 'https://abi-biz.pages.dev/k7m2p9qd' } }),
      site({ id: 'draft', meta: {} }),
    ]);
    const removed = await purgeLegacySalesPages(store);
    assert.deepStrictEqual(removed.map((document) => document.id), ['old']);
    assert.deepStrictEqual(store.state.deleted, ['old']);
    assert.deepStrictEqual(
      store.state.documents.map((document) => document.id),
      ['new', 'draft'],
      '지금 링크와 초안은 그대로'
    );
    assert.strictEqual(store.state.audits.length, 1);
    assert.ok(store.state.audits[0][0].includes('legacy'));
  });

  await checkAsync('저장소가 막혀 있어도 앱 시작을 막지 않는다', async () => {
    const store = fakeStore([], { failList: true });
    const removed = await purgeLegacySalesPages(store);
    assert.deepStrictEqual(removed, []);
  });

  await checkAsync('상호가 같으면 공백·대소문자와 상관없이 찾는다', async () => {
    assert.strictEqual(normalizeShopName('  Momo  Bakery '), 'momobakery');
    const store = fakeStore([
      site({ id: 'a', title: '모모네 빵집', updatedAt: 10, meta: { businessName: '모모네 빵집' } }),
      site({ id: 'b', title: '모모네빵집', updatedAt: 99, meta: { businessName: '모모네 빵집' } }),
      site({ id: 'c', title: '다정 요가', updatedAt: 50, meta: { businessName: '다정 요가' } }),
    ]);
    const found = await findSameShopName(store, '모모네  빵집');
    assert.ok(found, '같은 상호를 찾아야 한다');
    assert.strictEqual(found.id, 'b', '가장 최근에 고친 매장');
    assert.strictEqual(await findSameShopName(store, '없는 가게'), null);
    assert.strictEqual(await findSameShopName(store, '   '), null);
  });

  await checkAsync('다른 업종 톤이어도 상호가 같으면 같은 매장으로 본다', async () => {
    const store = fakeStore([
      site({ id: 's', title: '단짠살림 유통', meta: { businessName: '단짠살림 유통', tone: 'b2b' } }),
    ]);
    const found = await findSameShopName(store, '단짠살림유통');
    assert.strictEqual(found && found.id, 's');
  });

  const failed = results.filter(([, ok]) => !ok);
  if (failed.length > 0) {
    console.log(`\n${failed.length} check(s) failed`);
    process.exit(1);
  }
  console.log(`\nlegacy cleanup: ${results.length} checks passed`);
})();
