#!/usr/bin/env node
/**
 * v5.9.2 SNS 글 · 고객 답장 오프라인 테스트.
 *
 * 네 채널의 결(스레드·인스타그램·당근 동네소식·네이버 소식)과 상황별 답장이
 * 기기·네트워크·AI 없이도 올바르게 만들어지는지 검사한다.
 */
const assert = require('assert');
const path = require('path');

const root = path.join(__dirname, '..', '.scratch');
const sns = require(path.join(root, 'docs/snsCopy.js'));
const reply = require(path.join(root, 'docs/replyCopy.js'));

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
  phone: '010-4024-5785',
  url: 'https://abi-sites.songa5785.workers.dev/abcd1234',
};

const base = { topic: '오늘 구운 소금빵 1+1 이벤트', shop };

check('four channels in the owner’s order', () => {
  assert.deepStrictEqual(sns.SNS_CHANNELS, ['thread', 'instagram', 'danggeun', 'naver']);
  assert.strictEqual(sns.SNS_CHANNEL_LABELS.thread, '스레드');
  assert.strictEqual(sns.SNS_CHANNEL_LABELS.instagram, '인스타그램');
  assert.strictEqual(sns.SNS_CHANNEL_LABELS.danggeun, '당근 동네소식');
  assert.strictEqual(sns.SNS_CHANNEL_LABELS.naver, '네이버 소식');
});

check('thread: short conversational post, keeps the owner’s words', () => {
  const text = sns.localSnsPost({ ...base, channel: 'thread' });
  assert.ok(text.startsWith('오늘 구운 소금빵 1+1 이벤트'), text);
  assert.ok(text.includes('모모네 빵집입니다.'), text);
  assert.ok(text.split('\n').length <= 5, text);
  assert.ok(/#/.test(text), text);
});

check('instagram: emotional first line + strengths + hashtags', () => {
  const text = sns.localSnsPost({ ...base, channel: 'instagram' });
  assert.ok(text.startsWith('오늘 구운 소금빵 1+1 이벤트'), text);
  assert.ok(text.includes('· 매일 아침 직접 굽습니다'), text);
  assert.ok(text.includes('예약·문의 010-4024-5785'), text);
  assert.ok(text.includes(shop.url), text);
  const tags = text.split('\n').pop();
  assert.ok((tags.match(/#/g) || []).length >= 2, tags);
});

check('danggeun: speaks to neighbours, shows the benefit', () => {
  const text = sns.localSnsPost({ ...base, channel: 'danggeun' });
  assert.ok(text.startsWith('이웃님들, 모모네 빵집 소식이에요.'), text);
  assert.ok(text.includes('1+1'), text);
  assert.ok(text.includes('당근동네소식') || text.includes('동네가게'), text);
});

check('naver: notice headline, polite visit guide', () => {
  const text = sns.localSnsPost({ ...base, channel: 'naver' });
  assert.ok(text.startsWith('[모모네 빵집] 오늘 구운 소금빵 1+1 이벤트'), text);
  assert.ok(text.includes('안녕하세요, 모모네 빵집입니다.'), text);
  assert.ok(text.includes('방문·문의 010-4024-5785'), text);
  assert.ok(text.includes('자세한 안내: '), text);
});

check('no shop yet: still a sendable post, nothing invented', () => {
  const text = sns.localSnsPost({ channel: 'instagram', topic: '이번 주 새 메뉴', shop: null });
  assert.ok(text.includes('이번 주 새 메뉴'), text);
  assert.ok(!/undefined|null|NaN/.test(text), text);
  assert.ok(!/무료|할인|1위|최고/.test(text), text);
});

check('empty topic falls back to the shop’s own tagline', () => {
  const text = sns.localSnsPost({ channel: 'thread', topic: '', shop });
  assert.ok(text.includes('매일 아침 굽는 무첨가 빵'), text);
});

check('hashtags: shop name + topic words, at most five, no duplicates', () => {
  const tags = sns.hashtagsFor({ ...base, channel: 'instagram' });
  assert.ok(tags.includes('#모모네빵집'), tags.join(' '));
  assert.ok(tags.length <= 4, tags.join(' '));
  assert.strictEqual(new Set(tags).size, tags.length);
});

check('hashtags: weak words like 오늘 are skipped for real nouns', () => {
  const tags = sns.hashtagsFor({ channel: 'instagram', topic: '오늘 구운 소금빵 1+1 이벤트', shop });
  assert.ok(tags.includes('#소금빵'), tags.join(' '));
  assert.ok(tags.includes('#이벤트'), tags.join(' '));
  assert.ok(!tags.includes('#오늘'), tags.join(' '));
});

check('no invented facts: prices and hours only appear if the owner typed them', () => {
  const text = sns.localSnsPost({ channel: 'naver', topic: '새로운 소식', shop });
  assert.ok(!text.includes('9,000원'), text);
  assert.ok(!text.includes('10:00'), text);
});

check('reply: booking never promises an unconfirmed slot', () => {
  const text = reply.localReply({
    situation: 'booking',
    message: '오늘 저녁 7시에 두 명 예약할 수 있나요?',
    shopName: '모모네 빵집',
    phone: '010-4024-5785',
  });
  assert.ok(text.startsWith('안녕하세요, 모모네 빵집입니다.'), text);
  assert.ok(text.includes('확인한 뒤 바로 안내드리겠습니다'), text);
  assert.ok(text.includes('010-4024-5785'), text);
  assert.ok(!text.includes('가능합니다'), text);
});

check('reply: review thanks, complaint apology', () => {
  const thanks = reply.localReply({
    situation: 'review',
    message: '빵이 정말 맛있었어요.',
    shopName: '모모네 빵집',
    phone: '',
  });
  assert.ok(thanks.includes('감사합니다'), thanks);
  const sorry = reply.localReply({
    situation: 'complaint',
    message: '늦게 도착했어요.',
    shopName: '모모네 빵집',
    phone: '',
  });
  assert.ok(sorry.includes('죄송합니다'), sorry);
});

check('reply: empty message still answers the situation', () => {
  const text = reply.localReply({ situation: 'price', message: '', shopName: '', phone: '' });
  assert.ok(text.startsWith('안녕하세요'), text);
  assert.ok(!/undefined|null/.test(text), text);
});

check('reply guard: model text must greet, stay short, carry no link', () => {
  const input = { situation: 'booking', message: '주차 되나요?', shopName: '모모네 빵집', phone: '' };
  assert.ok(reply.looksLikeReply('안녕하세요, 모모네 빵집입니다.\n확인 후 안내드리겠습니다.', input));
  assert.ok(!reply.looksLikeReply('네 가능합니다.', input));
  assert.ok(!reply.looksLikeReply('안녕하세요, 모모네 빵집입니다. https://x.yz', input));
  assert.ok(!reply.looksLikeReply('안녕하세요.', input));
});

check('situation chips carry real customer examples', () => {
  reply.REPLY_SITUATIONS.forEach((situation) => {
    assert.ok(reply.REPLY_SITUATION_LABELS[situation], situation);
    assert.ok(reply.REPLY_SITUATION_EXAMPLES[situation].length > 8, situation);
  });
});

const passed = results.filter(([, ok]) => ok).length;
console.log(`\nsocial copy: ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);
