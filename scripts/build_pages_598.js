#!/usr/bin/env node
/**
 * v5.9.8 — 생성 광고페이지 4종(크림·로즈·아이보리·블랙) 샘플 HTML을 만든다.
 * 스크린샷(`scripts/shot_pages_598.py`)과 눈 검수용. 모든 값은 가상이다.
 *
 * 사용: node scripts/build_pages_598.js   (앞서 .scratch/docs/salesTemplate.js 컴파일 필요)
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const t = require(path.join(root, '.scratch/docs/salesTemplate.js'));
const OUT = path.join(root, '.scratch/pages598');
fs.mkdirSync(OUT, { recursive: true });

const samples = {
  // 크림 · 베이커리/카페 — Gowun Batang + Noto Serif KR / Cormorant Garamond
  store: {
    businessName: '모모네 빵집',
    tagline: '매일 아침 굽는 무첨가 빵',
    strengths: ['매일 아침 직접 굽습니다', '주차와 포장이 편합니다', '예약 손님은 기다리지 않습니다'],
    phone: '010-0000-0000',
    hours: '매일 08:00–20:00 · 월요일 휴무',
    kakao: '@momobakery',
    naver: 'blog.naver.com/momobakery',
    booking: '',
    tone: 'store',
    copy: {
      headline: '모모네 빵집',
      tagline: '매일 아침 굽는 무첨가 빵',
      intro:
        '작은 동네 빵집이에요. 매일 아침 직접 반죽하고 그날 구운 빵만 팝니다. 예약해 두시면 기다리지 않고 받아 가실 수 있어요.',
      strengths: [
        { title: '매일 아침 직접 굽습니다', body: '그날 팔 양만 반죽해서 아침마다 갓 구워 내요.' },
        { title: '주차와 포장이 편합니다', body: '가게 앞에 주차할 자리가 있고 포장도 빠르게 드려요.' },
        { title: '예약 손님은 기다리지 않습니다', body: '전날 예약하시면 시간 맞춰 미리 준비해 둬요.' },
      ],
      closing: '오늘 구운 빵은 오늘 다 드셔야 해요. 편하게 들러 주세요.',
    },
  },
  // 아이보리 · 공방/부티크/라이프 — Pretendard / Noto Sans KR + Montserrat
  teacher: {
    businessName: '다정 요가 클래스',
    tagline: '주 2회, 처음 시작하는 사람을 위한 수업',
    strengths: ['작은 반으로 한 명씩 봐 드립니다', '처음 해도 따라올 수 있게 알려 드립니다', '주말 오전 반이 있어요'],
    phone: '010-0000-0000',
    hours: '화·목 오전 10시 · 토 오전 11시',
    kakao: '@dadjeongyoga',
    naver: 'blog.naver.com/dadjeongyoga',
    booking: 'https://booking.example.com/yoga',
    tone: 'teacher',
    copy: {
      headline: '다정 요가 클래스',
      tagline: '주 2회, 처음 시작하는 사람을 위한 수업',
      intro: '운동을 한 번도 해 본 적 없는 분들을 위한 작은 요가 반이에요. 숨 쉬는 것부터 천천히 같이 해요.',
      strengths: [
        { title: '작은 반으로 한 명씩 봐 드립니다', body: '한 반에 여섯 명까지만 받아요.' },
        { title: '처음 해도 따라올 수 있게 알려 드립니다', body: '동작을 쉬운 것부터 하나씩 풀어 드려요.' },
        { title: '주말 오전 반이 있어요', body: '직장인도 무리 없이 오실 수 있어요.' },
      ],
      closing: '한 번 와 보시고 결정하셔도 돼요.',
    },
  },
  // 블랙 · 시공/자동차/B2B/프리미엄 — Pretendard / Noto Sans KR 900 + Cinzel
  b2b: {
    businessName: '한결 무역',
    tagline: '중국 직소싱부터 국내 판매까지 한 번에',
    strengths: ['공장 직접 검품', '소량 발주도 가능', '통관·배송 일괄 처리'],
    phone: '010-0000-0000',
    hours: '평일 09:00–18:00',
    kakao: '@hangyeoltrade',
    naver: '',
    booking: '',
    tone: 'b2b',
    copy: {
      headline: '한결 무역',
      tagline: '중국 직소싱부터 국내 판매까지 한 번에',
      intro:
        '중국 공장에서 물건을 찾아 검품하고 국내까지 들여오는 일을 합니다. 소량 발주와 정산까지 한 창구에서 처리해 드려요.',
      strengths: [
        { title: '공장 직접 검품', body: '출고 전에 현장에서 직접 확인합니다.' },
        { title: '소량 발주도 가능', body: '처음 거래라도 부담 없는 수량부터 시작하실 수 있어요.' },
        { title: '통관·배송 일괄 처리', body: '서류와 배송을 한 번에 맡아 드립니다.' },
      ],
      closing: '원하시는 품목과 수량을 알려 주시면 견적을 드립니다.',
    },
  },
  // 로즈 · 뷰티/살롱/네일 — Hahmlet / Noto Serif KR + Playfair Display
  pro: {
    businessName: '온새미 스튜디오',
    tagline: '상담으로 시작하는 맞춤 인테리어',
    strengths: ['현장을 직접 보고 도면을 그립니다', '자재·일정을 투명하게 공유합니다', '시공 후에도 책임지고 챙깁니다'],
    phone: '010-0000-0000',
    hours: '화–토 10:00–19:00 · 일·월 휴무',
    kakao: '@onsaemistudio',
    naver: 'blog.naver.com/onsaemi',
    booking: 'https://booking.example.com/onsaemi',
    tone: 'pro',
    copy: {
      headline: '온새미 스튜디오',
      tagline: '상담으로 시작하는 맞춤 인테리어',
      intro:
        '살고 계신 집을 직접 보고, 생활에 맞는 도면을 그립니다. 공사 기간 내내 자재와 일정을 투명하게 공유합니다.',
      strengths: [
        { title: '현장을 직접 보고 도면을 그립니다', body: '가족이 사는 방식부터 충분히 듣고 시작해요.' },
        { title: '자재·일정을 투명하게 공유합니다', body: '매주 진행 상황을 사진으로 정리해 드려요.' },
        { title: '시공 후에도 책임지고 챙깁니다', body: '입주 후 점검까지 도와드려요.' },
      ],
      closing: '궁금한 점은 편하게 상담 신청해 주세요.',
    },
  },
};

/** 테마 이름(크림·로즈·아이보리·블랙) — 스크린샷 파일 이름에 쓴다. */
const THEME_NAME = { store: 'cream', pro: 'rose', teacher: 'ivory', b2b: 'black' };

for (const [tone, sample] of Object.entries(samples)) {
  const input = { ...sample };
  delete input.copy;
  const html = t.renderSalesSite(input, sample.copy, null);
  fs.writeFileSync(path.join(OUT, `after-${tone}.html`), html);
  console.log(tone, THEME_NAME[tone], html.length);
}
fs.writeFileSync(path.join(OUT, 'theme-map.json'), JSON.stringify(THEME_NAME));
