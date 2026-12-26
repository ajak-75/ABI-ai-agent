#!/usr/bin/env node
/**
 * v5.9.5 한국어 문장 다듬기 테스트.
 *
 * 사장님이 적은 짧은 말을 손님에게 보낼 문장으로 잇는 규칙(조사·어미·이어 붙이기)과
 * 번역체 필터가 기기·네트워크·AI 없이도 맞게 도는지 검사한다.
 */
const assert = require('assert');
const path = require('path');

const root = path.join(__dirname, '..', '.scratch');
const korean = require(path.join(root, 'docs/korean.js'));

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

check('particles follow the final consonant', () => {
  assert.strictEqual(korean.withParticle('빵', '을/를'), '빵을');
  assert.strictEqual(korean.withParticle('케이크', '을/를'), '케이크를');
  assert.strictEqual(korean.withParticle('모모네 빵집', '이/야'), '모모네 빵집이야');
  assert.strictEqual(korean.withParticle('카페', '이/야'), '카페야');
  assert.strictEqual(korean.withParticle('010-0000-0000', '으로/로'), '010-0000-0000로');
  assert.strictEqual(korean.withParticle('빵', '으로/로'), '빵으로');
  assert.strictEqual(korean.withParticle('서울', '으로/로'), '서울로');
});

check('습니다 → 해요체/반말, ㅂ불규칙까지', () => {
  assert.strictEqual(korean.toSpeech('매일 아침 직접 굽습니다', 'haeyo'), '매일 아침 직접 구워요');
  assert.strictEqual(korean.toSpeech('매일 아침 직접 굽습니다', 'banmal'), '매일 아침 직접 구워');
  assert.strictEqual(korean.toSpeech('주차가 편합니다', 'haeyo'), '주차가 편해요');
  assert.strictEqual(korean.toSpeech('자리가 있습니다', 'banmal'), '자리가 있어');
  assert.strictEqual(korean.toSpeech('모모네 빵집입니다', 'banmal'), '모모네 빵집이야');
  assert.strictEqual(korean.toSpeech('카페입니다', 'haeyo'), '카페예요');
  assert.strictEqual(korean.toSpeech('구워요', 'banmal'), '구워');
  assert.strictEqual(korean.toSpeech('자리를 드립니다', 'haeyo'), '자리를 드려요');
});

check('unknown endings are left alone (no broken grammar)', () => {
  assert.strictEqual(korean.toSpeech('주차 편리', 'banmal'), '주차 편리');
  assert.strictEqual(korean.toSpeech('예약 손님은 대기 없이', 'haeyo'), '예약 손님은 대기 없이');
});

check('three strengths become one flowing sentence', () => {
  const text = korean.stitch(
    ['매일 아침 직접 굽습니다', '주차와 포장이 편합니다', '예약 손님은 기다리지 않습니다'],
    'haeyo'
  );
  assert.strictEqual(
    text,
    '매일 아침 직접 굽고, 주차와 포장이 편하고, 예약 손님은 기다리지 않아요.',
    text
  );
  const plain = korean.stitch(['굽습니다', '편합니다', '기다리지 않습니다'], 'banmal');
  assert.strictEqual(plain, '굽고, 편하고, 기다리지 않아.', plain);
});

check('sentences that cannot be joined stay separate', () => {
  const text = korean.stitch(['구워요', '주차 편리'], 'haeyo');
  assert.ok(text.includes('구워요.'), text);
  assert.ok(text.includes('주차 편리'), text);
});

check('translation-ese is caught, natural copy passes', () => {
  assert.ok(korean.awkwardPhrases('오늘 구운 빵을 만났어요').length > 0);
  assert.ok(korean.awkwardPhrases('함께 만나요').length > 0);
  assert.ok(korean.awkwardPhrases('새로운 맛을 경험하세요').length > 0);
  assert.ok(korean.awkwardPhrases('정성을 선사합니다').length > 0);
  assert.ok(korean.awkwardPhrases('최상의 서비스').length > 0);
  assert.deepStrictEqual(
    korean.awkwardPhrases('매일 아침 직접 굽고, 주차와 포장이 편하고, 예약 손님은 기다리지 않아요.'),
    []
  );
  // v6.1.1 — AI 인사말이 내던 엉성한 약속·말끝.
  assert.ok(korean.awkwardPhrases('오늘도 맛있는 빵을 만들어놨어요').length > 0);
  assert.ok(korean.awkwardPhrases('매일 아침에 꼭 한 번 찾아주시면 더 맛있게 만들어드릴게요').length > 0);
  assert.ok(korean.awkwardPhrases('꼭 한 번 찾아주세요').length > 0);
  assert.ok(korean.awkwardPhrases('더 맛있게 만들어드릴게요').length > 0);
  assert.deepStrictEqual(
    korean.awkwardPhrases('오늘도 갓 구운 빵 준비해 두었어요. 편하실 때 아래에서 메뉴와 영업시간 확인해 보세요.'),
    []
  );
});

check('banmal check separates thread writing from polite copy', () => {
  assert.ok(korean.isBanmal('오늘도 문 열었어. 근처면 들러 봐.'));
  assert.ok(!korean.isBanmal('오늘도 문 열었어요. 근처면 들러 주세요.'));
  assert.ok(!korean.isBanmal('매일 아침 직접 굽습니다.'));
  // 링크·전화번호 줄은 말투 검사에서 뺀다.
  assert.ok(korean.isBanmal('문 열었어.\nhttps://abi-sites.example/abc\n010-0000-0000'));
});

check('tagline that repeats a strength is folded away', () => {
  assert.strictEqual(
    korean.keepsTagline('매일 아침 굽는 무첨가 빵', ['매일 아침 직접 굽습니다']),
    false
  );
  assert.strictEqual(
    korean.keepsTagline('매일 아침 굽는 무첨가 빵', ['주차와 포장이 편합니다']),
    true
  );
});

check('polish keeps hashtags but drops markdown and emoji', () => {
  const text = korean.polishCopy('**오늘** 소식 🥐\n# 소제목\n#모모네빵집 #소금빵');
  assert.ok(!text.includes('**'), text);
  assert.ok(!/🥐/.test(text), text);
  assert.ok(text.includes('#모모네빵집'), text);
  assert.ok(!text.includes('# 소제목'), text);
});

const passed = results.filter(([, ok]) => ok).length;
console.log(`\nkorean copy: ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);
