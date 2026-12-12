#!/usr/bin/env node
/** v5 영업 본부장 오프라인 테스트: 결정적 계산 + 서치 의도 게이트. */
const assert = require('node:assert');
const path = require('node:path');

const root = path.join(__dirname, '..', '.scratch');
const { calcMargin, splitVat, calcQuote, parseMarginNumbers } = require(
  path.join(root, 'calc.js')
);
const { classifyIntent } = require(path.join(root, 'intent.js'));

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok - ${name}`);
}

// 실기기 점검 케이스: 도매가 5000·배송비 3000·판매가 12900·수수료 10%
test('margin: 순수익 3610원, 마진율 28.0%', () => {
  const r = calcMargin({ cost: 5000, shipping: 3000, price: 12900, feeRatePct: 10 });
  assert.strictEqual(r.fee, 1290);
  assert.strictEqual(r.net, 3610);
  assert.ok(Math.abs(r.marginRatePct - 28.0) < 0.05, `rate=${r.marginRatePct}`);
});

test('margin numbers parse from sentence', () => {
  const n = parseMarginNumbers('도매가 5000원, 배송비 3000원, 판매가 12900원, 수수료 10%면 마진 얼마야?');
  assert.strictEqual(n.cost, 5000);
  assert.strictEqual(n.shipping, 3000);
  assert.strictEqual(n.price, 12900);
  assert.strictEqual(n.feeRatePct, 10);
});

test('vat split: 12900 -> 11727 + 1173', () => {
  const v = splitVat(12900);
  assert.strictEqual(v.supply, 11727);
  assert.strictEqual(v.vat, 1173);
  assert.strictEqual(v.total, 12900);
});

test('quote: 실리콘 찜기 10개 x 12900 = 129000', () => {
  const q = calcQuote([{ name: '실리콘 찜기', qty: 10, unitPrice: 12900 }], { vatIncluded: true });
  assert.strictEqual(q.total, 129000);
  assert.strictEqual(q.supply + q.vat, 129000);
});

test('search gate: 계산·글쓰기·견적은 검색 안 함', () => {
  assert.strictEqual(classifyIntent('도매가 5000원 판매가 12900원 마진 얼마야?').needsSearch, false);
  assert.strictEqual(classifyIntent('SNS 글 써줘').needsSearch, false);
  assert.strictEqual(classifyIntent('고객 답장 써줘').needsSearch, false);
  assert.strictEqual(classifyIntent('견적서 만들어줘').needsSearch, false);
  assert.strictEqual(classifyIntent('영업 사이트 만들어줘').needsSearch, false);
});

test('search gate: 외부 사실만 검색', () => {
  assert.strictEqual(classifyIntent('최신 동향 찾아줘').needsSearch, true);
  assert.strictEqual(classifyIntent('오늘 날씨 어때?').needsSearch, true);
});

test('folded guide: 전체 회의는 접힌 기능 안내', () => {
  assert.strictEqual(classifyIntent('전체 회의 열어줘').intent, 'folded');
});

console.log(`v5 tests: ${passed} passed`);
