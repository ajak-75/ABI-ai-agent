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
const korean = require(path.join(root, 'docs/korean.js'));
const snsDrafts = require(path.join(root, 'docs/snsDrafts.js'));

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
  url: 'https://abi-biz.pages.dev/abcd1234',
};

const base = { topic: '오늘 구운 소금빵 1+1 이벤트', shop };

check('four channels in the owner’s order', () => {
  assert.deepStrictEqual(sns.SNS_CHANNELS, ['thread', 'instagram', 'danggeun', 'naver']);
  assert.strictEqual(sns.SNS_CHANNEL_LABELS.thread, '스레드');
  assert.strictEqual(sns.SNS_CHANNEL_LABELS.instagram, '인스타그램');
  assert.strictEqual(sns.SNS_CHANNEL_LABELS.danggeun, '당근 동네소식');
  assert.strictEqual(sns.SNS_CHANNEL_LABELS.naver, '네이버 소식');
});

check('thread: banmal, no hashtags, owner’s words first', () => {
  const text = sns.localSnsPost({ ...base, channel: 'thread' });
  assert.ok(text.startsWith('오늘 구운 소금빵 1+1 이벤트야.'), text);
  assert.ok(text.includes('모모네 빵집이야.'), text);
  assert.ok(!text.includes('#'), text);
  assert.ok(korean.isBanmal(text), text);
  // 스레드 본문에는 전화번호도 링크도 없다 — 첫 댓글에 따로 단다 (v5.9.6).
  assert.ok(!text.includes('010-0000-0000'), text);
  assert.ok(!text.includes('http'), text);
  assert.ok(text.split('\n').length <= 6, text);
});

check('thread: a sentence the owner typed is spoken in banmal', () => {
  const text = sns.localSnsPost({ ...base, channel: 'thread', topic: '이번 주 토요일도 정상 영업합니다' });
  assert.ok(text.startsWith('이번 주 토요일도 정상 영업해.'), text);
  assert.ok(korean.isBanmal(text), text);
});

check('instagram: polite tone + exactly 2~3 hashtags at the end', () => {
  const text = sns.localSnsPost({ ...base, channel: 'instagram' });
  assert.ok(text.startsWith('오늘 구운 소금빵 1+1 이벤트예요.'), text);
  assert.ok(text.includes('매일 아침 직접 굽고'), text);
  // 인스타그램도 본문은 글과 해시태그만 (전화·링크는 첫 댓글).
  assert.ok(!text.includes('010-0000-0000'), text);
  assert.ok(!text.includes('http'), text);
  const tags = (text.match(/#[^\s#]+/g) || []);
  assert.ok(tags.length >= 2 && tags.length <= 3, tags.join(' '));
  assert.ok(text.trim().endsWith(tags[tags.length - 1]), 'tags on the last line');
  assert.ok(!korean.isBanmal(text), text);
});

check('danggeun: greets the neighbours, keeps the benefit', () => {
  const text = sns.localSnsPost({ ...base, channel: 'danggeun' });
  assert.ok(text.startsWith('이웃님들, 모모네 빵집이에요.'), text);
  assert.ok(text.includes('1+1'), text);
  assert.ok(text.includes('가까우시면 편하게 들러 주세요'), text);
  assert.ok(!text.includes('#'), text);
});

check('naver: notice headline, calm visit guide, no hashtags', () => {
  const text = sns.localSnsPost({ ...base, channel: 'naver' });
  assert.ok(text.startsWith('[모모네 빵집] 오늘 구운 소금빵 1+1 이벤트'), text);
  assert.ok(text.includes('안녕하세요, 모모네 빵집입니다.'), text);
  assert.ok(text.includes('방문·문의 010-0000-0000'), text);
  assert.ok(text.includes('자세한 안내는 '), text);
  assert.ok(!text.includes('#'), text);
});

check('every channel reads natural — no bullets, no translation-ese', () => {
  sns.SNS_CHANNELS.forEach((channel) => {
    const text = sns.localSnsPost({ ...base, channel });
    assert.ok(!text.includes('· '), `${channel}: ${text}`);
    assert.deepStrictEqual(korean.awkwardPhrases(text), [], `${channel}: ${text}`);
  });
});

check('no shop yet: still a sendable post, nothing invented', () => {
  const text = sns.localSnsPost({ channel: 'instagram', topic: '이번 주 새 메뉴', shop: null });
  assert.ok(text.includes('이번 주 새 메뉴'), text);
  assert.ok(!/undefined|null|NaN/.test(text), text);
  assert.ok(!/무료|할인|1위|최고/.test(text), text);
});

check('empty topic falls back to the shop’s own words', () => {
  const text = sns.localSnsPost({ channel: 'thread', topic: '', shop: { ...shop, strengths: [] } });
  assert.ok(text.includes('매일 아침 굽는 무첨가 빵'), text);
});

check('hashtags: only instagram, shop name + topic words, at most three', () => {
  const tags = sns.hashtagsFor({ ...base, channel: 'instagram' });
  assert.ok(tags.includes('#모모네빵집'), tags.join(' '));
  assert.ok(tags.length <= 3, tags.join(' '));
  assert.strictEqual(new Set(tags).size, tags.length);
  assert.deepStrictEqual(sns.hashtagsFor({ ...base, channel: 'thread' }), []);
  assert.deepStrictEqual(sns.hashtagsFor({ ...base, channel: 'naver' }), []);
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
    phone: '010-0000-0000',
  });
  assert.ok(text.startsWith('안녕하세요, 모모네 빵집입니다.'), text);
  assert.ok(text.includes('매장 일정을 확인한 뒤 바로 알려 드릴게요'), text);
  assert.ok(text.includes('010-0000-0000'), text);
  assert.ok(!text.includes('가능합니다'), text);
  assert.deepStrictEqual(korean.awkwardPhrases(text), []);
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

check('reply guard: model text must greet, stay short, carry no link, sound Korean', () => {
  const input = { situation: 'booking', message: '주차 되나요?', shopName: '모모네 빵집', phone: '' };
  assert.ok(reply.looksLikeReply('안녕하세요, 모모네 빵집입니다.\n확인 후 안내드리겠습니다.', input));
  assert.ok(!reply.looksLikeReply('네 가능합니다.', input));
  assert.ok(!reply.looksLikeReply('안녕하세요, 모모네 빵집입니다. https://x.yz', input));
  assert.ok(!reply.looksLikeReply('안녕하세요.', input));
  // 번역체 답장은 내보내지 않는다.
  assert.ok(!reply.looksLikeReply('안녕하세요, 모모네 빵집입니다. 빵을 만났어요. 오셔서 함께 만나요.', input));
});

check('situation chips carry real customer examples', () => {
  reply.REPLY_SITUATIONS.forEach((situation) => {
    assert.ok(reply.REPLY_SITUATION_LABELS[situation], situation);
    assert.ok(reply.REPLY_SITUATION_EXAMPLES[situation].length > 8, situation);
  });
});

/* ── v7.1: 3페이지 SNS 초안 3종 — 1페이지 5문답 답만 그대로 ─────────── */

check('v7.1 SNS 초안 3종: 당근 · 인스타그램 · 네이버 플레이스/블로그', () => {
  const facts = {
    businessName: '지니네 뼈해장국',
    tagline: '',
    strengths: ['매일 아침 직접 우려낸 국물', '국내산 뼈다귀만'],
    phone: '010-0000-0000',
    url: 'https://abi-biz.pages.dev/abc123',
    hours: '매일 09:00 – 21:00 · 연중무휴',
    tone: 'store',
    products: ['뼈 해장국 10,000원', '우거지 해장국 10,000원'],
  };
  const drafts = snsDrafts.buildSnsDrafts(facts, '');
  assert.deepStrictEqual(drafts.map((d) => d.channel), ['danggeun', 'instagram', 'naver']);
  assert.deepStrictEqual(drafts.map((d) => d.label), ['당근 동네소식', '인스타그램', '네이버 플레이스·블로그']);
  const [danggeun, insta, naver] = drafts;

  // 사장님 답(상호·강점·대표 상품·링크)이 그대로 들어간다
  for (const d of drafts) {
    assert.ok(d.text.includes('지니네 뼈해장국'), `${d.channel}: 상호`);
    assert.ok(d.text.includes('매일 아침 직접 우려낸 국물'), `${d.channel}: 강점`);
    assert.ok(d.text.includes('뼈 해장국 10,000원'), `${d.channel}: 대표 상품`);
  }
  assert.ok(danggeun.text.includes('https://abi-biz.pages.dev/abc123'), '당근: 링크 포함');
  assert.ok(danggeun.text.includes('010-0000-0000'), '당근: 전화 포함');
  assert.ok(naver.text.startsWith('[지니네 뼈해장국]'), '네이버: [상호] 제목');
  assert.ok(naver.text.includes('https://abi-biz.pages.dev/abc123'));
  // 인스타그램은 본문에 전화·링크 없이 해시태그 2~3개
  assert.ok(!insta.text.includes('010-0000-0000') && !insta.text.includes('https://'), '인스타: 연락처 없음');
  assert.ok((insta.text.match(/#/g) || []).length >= 2, '인스타: 해시태그 2개 이상');
});

check('v7.1 SNS 초안: 건너뛴 항목·없는 답은 지어내지 않는다', () => {
  const sparse = {
    businessName: '종로 세탁소',
    tagline: '',
    strengths: [],
    phone: '010-0000-0000',
    url: null,
    hours: '',
    tone: 'store',
  };
  const drafts = snsDrafts.buildSnsDrafts(sparse, '');
  const all = drafts.map((d) => d.text).join('\n');
  assert.ok(!all.includes('대표 메뉴는'), '대표 상품 없으면 메뉴 줄 없음');
  assert.ok(!/\d{1,3},\d{3}원/.test(all), '가격 지어내기 0');
  assert.ok(!/영업시간|연중무휴|휴무/.test(all), '영업시간 지어내기 0');
  assert.ok(drafts.every((d) => d.text.includes('종로 세탁소')), '상호만으로 초안이 나온다');
  // '오늘 알릴 내용'은 첫 문장으로 살아난다
  const withTopic = snsDrafts.buildSnsDrafts(sparse, '이번 주 토요일 새벽 배송 쉽니다');
  assert.ok(withTopic[0].text.includes('이번 주 토요일 새벽 배송') || withTopic[0].text.includes('새벽 배송'), '오늘 알릴 내용 반영');
  // 광고페이지가 아직 없으면 빈 배열
  assert.deepStrictEqual(snsDrafts.buildSnsDrafts(null, ''), []);
});

const passed = results.filter(([, ok]) => ok).length;
console.log(`\nsocial copy: ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);
