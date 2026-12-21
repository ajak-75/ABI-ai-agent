#!/usr/bin/env node
/**
 * v5.9.8 원터치 상황 버튼 8종 · 14일 무료 체험 오프라인 테스트.
 *
 * 3번 SNS 글(x4) · 4번 고객 답장(x4)이 기기·네트워크·AI 없이도
 * 사람이 쓴 듯 자연스럽고, 채널 말투·규칙(스레드 반말·무해시태그·전화/링크 금지)을
 * 지키는지 검사한다. 14일 체험 계산(D-14 … D-0)도 함께 본다.
 */
const assert = require('assert');
const path = require('path');

const root = path.join(__dirname, '..', '.scratch');
const quick = require(path.join(root, 'docs/quickCopy.js'));
const sns = require(path.join(root, 'docs/snsCopy.js'));
const korean = require(path.join(root, 'docs/korean.js'));
const trial = require(path.join(root, 'docs/trial.js'));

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

const shop = {
  businessName: '모모네 빵집',
  tagline: '매일 아침 굽는 무첨가 빵',
  strengths: ['매일 아침 직접 굽습니다', '주차와 포장이 편합니다', '예약 손님은 기다리지 않습니다'],
  phone: '010-0000-0000',
  url: 'https://abi-biz.pages.dev/k7m2p9qd',
  hours: '매일 08:00–20:00 · 월요일 휴무',
};

check('원터치 버튼 8종 — 대표님이 정한 이름과 순서 그대로', () => {
  assert.deepStrictEqual(quick.SNS_QUICKS, ['open', 'closed', 'deal', 'thanks']);
  assert.deepStrictEqual(
    quick.SNS_QUICKS.map((item) => quick.SNS_QUICK_LABELS[item]),
    ['오늘 영업 안내', '오늘 휴무 안내', '신메뉴·할인', '단골 감사 인사']
  );
  assert.deepStrictEqual(quick.REPLY_QUICKS, ['price_booking', 'hours_location', 'review5', 'apology']);
  assert.deepStrictEqual(
    quick.REPLY_QUICKS.map((item) => quick.REPLY_QUICK_LABELS[item]),
    ['가격·예약 문의', '위치·영업시간', '별점 5점 감사', '불만 정중 사과']
  );
  // 라인 아이콘 8종이 모두 있다(빈 값 없음).
  [...quick.SNS_QUICKS, ...quick.REPLY_QUICKS].forEach((item) => {
    const icon = quick.SNS_QUICK_ICONS[item] || quick.REPLY_QUICK_ICONS[item];
    assert.ok(icon && icon.endsWith('-outline'), item);
  });
});

check('SNS 상황 버튼 16가지 조합 — 모두 완성된 글이 나온다', () => {
  const channels = sns.SNS_CHANNELS;
  quick.SNS_QUICKS.forEach((item) => {
    channels.forEach((channel) => {
      const text = quick.localQuickSns(item, channel, shop);
      assert.ok(text.length >= 30, `${item}/${channel}: ${text}`);
      assert.ok(text.length <= 420, `${item}/${channel} too long: ${text.length}`);
      assert.deepStrictEqual(korean.awkwardPhrases(text), [], `${item}/${channel}: ${text}`);
      assert.ok(text.includes('모모네 빵집'), `${item}/${channel}: shop name missing`);
    });
  });
});

check('스레드: 반말 · 해시태그 0 · 전화/링크 0 · 6줄 이하', () => {
  quick.SNS_QUICKS.forEach((item) => {
    const text = quick.localQuickSns(item, 'thread', shop);
    assert.ok(!text.includes('#'), `${item}: ${text}`);
    assert.ok(korean.isBanmal(text), `${item}: not banmal: ${text}`);
    assert.ok(!text.includes('010-0000-0000'), `${item}: phone in thread`);
    assert.ok(!text.includes('http'), `${item}: url in thread`);
    assert.ok(text.split('\n').length <= 6, `${item}: ${text}`);
  });
});

check('인스타그램: 해시태그 2~3개 · 전화/링크 0 · 해요체', () => {
  quick.SNS_QUICKS.forEach((item) => {
    const text = quick.localQuickSns(item, 'instagram', shop);
    const tags = korean.hashtagsIn(text);
    assert.ok(tags.length >= 2 && tags.length <= 3, `${item}: tags ${tags.join(' ')}`);
    assert.ok(!text.includes('010-0000-0000'), `${item}: phone in instagram`);
    assert.ok(!text.includes('http'), `${item}: url in instagram`);
    assert.ok(!korean.isBanmal(text), `${item}: should be polite: ${text}`);
  });
});

check('당근·네이버: 전화·링크를 안내하고 해시태그는 없다', () => {
  quick.SNS_QUICKS.forEach((item) => {
    ['danggeun', 'naver'].forEach((channel) => {
      const text = quick.localQuickSns(item, channel, shop);
      assert.ok(text.includes('010-0000-0000'), `${item}/${channel}: phone missing`);
      assert.ok(text.includes('https://abi-biz.pages.dev/k7m2p9qd'), `${item}/${channel}: url missing`);
      assert.ok(!text.includes('#'), `${item}/${channel}: hashtag`);
    });
  });
  // 네이버는 [상호] 제목으로 시작하는 공지 톤.
  quick.SNS_QUICKS.forEach((item) => {
    assert.ok(quick.localQuickSns(item, 'naver', shop).startsWith('[모모네 빵집]'), item);
  });
});

check('영업시간은 사장님이 적었을 때만 말한다 — 오늘 영업·휴무에 반영', () => {
  const withHours = quick.localQuickSns('open', 'thread', shop);
  assert.ok(withHours.includes('매일 08:00–20:00 · 월요일 휴무야'), withHours);
  const withoutHours = quick.localQuickSns('open', 'thread', { ...shop, hours: '' });
  assert.ok(!withoutHours.includes('영업시간은'), withoutHours);
  assert.ok(withoutHours.includes('평소처럼 정상 영업해'), withoutHours);
  const closed = quick.localQuickSns('closed', 'danggeun', shop);
  assert.ok(closed.includes('하루 쉬어요'), closed);
});

check('가게 정보가 없어도 빈칸 없이 보낼 수 있는 글이 나온다', () => {
  quick.SNS_QUICKS.forEach((item) => {
    sns.SNS_CHANNELS.forEach((channel) => {
      const text = quick.localQuickSns(item, channel, null);
      assert.ok(text.length >= 20, `${item}/${channel}: ${text}`);
      assert.ok(!/\n{2,}\s*$/.test(text), `${item}/${channel} trailing blank`);
      assert.ok(!text.includes('undefined') && !text.includes('null'), `${item}/${channel}`);
    });
  });
});

check('SNS 상황 버튼: 가격·할인율 같은 없는 숫자를 만들지 않는다', () => {
  quick.SNS_QUICKS.forEach((item) => {
    sns.SNS_CHANNELS.forEach((channel) => {
      const text = quick.localQuickSns(item, channel, { ...shop, hours: '' });
      assert.ok(!/\d+원|\d+%/.test(text), `${item}/${channel}: invented number: ${text}`);
    });
  });
});

check('고객 답장 4종: 인사로 시작 · 매장 이름 · 정중한 존댓말 · 번역체 0', () => {
  quick.REPLY_QUICKS.forEach((item) => {
    const text = quick.localQuickReply(item, shop);
    assert.ok(text.startsWith('안녕하세요, 모모네 빵집입니다.'), `${item}: ${text}`);
    assert.ok(text.length >= 60 && text.length <= 320, `${item}: length ${text.length}`);
    assert.deepStrictEqual(korean.awkwardPhrases(text), [], `${item}: ${text}`);
    assert.ok(!text.includes('http'), `${item}: url`);
    assert.ok(!text.includes('#'), `${item}: hashtag`);
  });
});

check('답장 상황별 핵심 — 가격·예약은 확인 후 안내, 위치·영업시간은 적어 둔 시간만', () => {
  const price = quick.localQuickReply('price_booking', shop);
  assert.ok(price.includes('확인한 뒤 바로 알려'), price);
  const hours = quick.localQuickReply('hours_location', shop);
  assert.ok(hours.includes('매일 08:00–20:00 · 월요일 휴무예요'), hours);
  assert.ok(hours.includes("'모모네 빵집'을 검색"), hours);
  const noHours = quick.localQuickReply('hours_location', { ...shop, hours: '' });
  assert.ok(noHours.includes('영업시간은 확인한 뒤 바로 알려'), noHours);
  const review = quick.localQuickReply('review5', shop);
  assert.ok(review.includes('별점 5점') && review.includes('감사'), review);
  const apology = quick.localQuickReply('apology', shop);
  assert.ok(apology.includes('죄송'), apology);
  assert.ok(apology.includes('다시 생기지 않도록'), apology);
});

check('답장: 상호·전화가 없어도 자연스러운 문장', () => {
  const text = quick.localQuickReply('price_booking', { businessName: '', phone: '' });
  assert.ok(text.startsWith('안녕하세요, 문의 주셔서 감사합니다.'), text);
  assert.ok(!text.includes('010-'), text);
});

check('손님이 보낸 말로 상황을 고른다 (자유 입력 흐름)', () => {
  assert.strictEqual(quick.detectReplyQuick('소금빵 가격이 어떻게 되나요?'), 'price_booking');
  assert.strictEqual(quick.detectReplyQuick('오늘 저녁 7시에 두 명 예약할 수 있나요?'), 'price_booking');
  assert.strictEqual(quick.detectReplyQuick('주차 어디에 하나요?'), 'hours_location');
  assert.strictEqual(quick.detectReplyQuick('영업시간 몇 시까지예요?'), 'hours_location');
  assert.strictEqual(quick.detectReplyQuick('빵이 정말 맛있었어요. 다음에 또 갈게요!'), 'review5');
  assert.strictEqual(quick.detectReplyQuick('주문한 빵이 조금 늦게 도착했어요. 불편했어요.'), 'apology');
  assert.strictEqual(quick.detectReplyQuick(''), 'price_booking');
});

check('14일 무료 체험: D-14 에서 시작해 14일 뒤 D-0', () => {
  const day = 24 * 60 * 60 * 1000;
  const start = 1_800_000_000_000;
  assert.strictEqual(trial.TRIAL_DAYS, 14);
  assert.strictEqual(trial.daysLeftInTrial(start, start), 14);
  assert.strictEqual(trial.daysLeftInTrial(start, start + day), 13);
  assert.strictEqual(trial.daysLeftInTrial(start, start + 13 * day), 1);
  assert.strictEqual(trial.daysLeftInTrial(start, start + 13.5 * day), 1);
  assert.strictEqual(trial.daysLeftInTrial(start, start + 14 * day), 0);
  assert.strictEqual(trial.daysLeftInTrial(start, start + 40 * day), 0);
  assert.strictEqual(trial.daysLeftInTrial(0, start), 14);
  assert.strictEqual(trial.trialBadgeLabel(14), '무료 체험 D-14');
  assert.strictEqual(trial.trialBadgeLabel(1), '무료 체험 D-1');
  assert.strictEqual(trial.trialBadgeLabel(0), '무료 체험 종료');
  // 안내 시트 문구 — 카드 등록 없음·14일·광고페이지 1장 유지·월 9,900원·결제 버튼 없음.
  assert.ok(trial.TRIAL_COPY.title.includes('14일') && trial.TRIAL_COPY.title.includes('카드 등록 없이'));
  assert.ok(trial.TRIAL_COPY.keepBody.includes('광고페이지 1장'));
  assert.strictEqual(trial.TRIAL_COPY.planPrice, '월 9,900원');
  assert.ok(trial.TRIAL_COPY.note.includes('결제 화면이 없습니다'));
});

const failed = results.filter(([, ok]) => !ok);
console.log(`\nquick copy & trial: ${results.length - failed.length}/${results.length} checks passed`);
if (failed.length > 0) process.exit(1);
