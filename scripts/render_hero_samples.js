#!/usr/bin/env node
/** 네 업종의 사진 없는 히어로를 실제 HTML로 렌더한다 (디자인 검수용). */
const path = require('path');
const fs = require('fs');
const root = path.join(__dirname, '..', '.scratch');
const { renderSalesSite, localSalesCopy } = require(path.join(root, 'docs/salesTemplate.js'));

const out = process.argv[2] || path.join(__dirname, '..', '.scratch', 'hero');
fs.mkdirSync(out, { recursive: true });

const samples = [
  {
    file: 'store.html',
    input: {
      businessName: '모모네 빵집', tagline: '매일 아침 굽는 무첨가 빵',
      strengths: ['매일 아침 직접 굽습니다', '주차와 포장이 편합니다', '예약 손님은 기다리지 않습니다'],
      phone: '010-4024-5785', kakao: '', naver: '',
      booking: 'https://booking.naver.com/booking/13/bizes/123456', tone: 'store',
    },
  },
  {
    file: 'pro.html',
    input: {
      businessName: '오브제 헤어', tagline: '결을 살리는 조용한 미용실',
      strengths: ['1:1 담당 디자이너', '차분한 프라이빗 룸', '두피를 생각한 약제'],
      phone: '02-555-0199', kakao: '', naver: '',
      booking: 'https://booking.naver.com/booking/13/bizes/654321', tone: 'pro',
    },
  },
  {
    file: 'teacher.html',
    input: {
      businessName: '다정 요가', tagline: '주 2회, 처음 시작하는 사람을 위한 수업',
      strengths: ['인원 6명 소수정예', '초보자 전용 시간표', '매주 자세 피드백'],
      phone: '010-2233-4455', kakao: '', naver: '',
      booking: 'https://booking.naver.com/booking/13/bizes/111222', tone: 'teacher',
    },
  },
  {
    file: 'b2b.html',
    input: {
      businessName: '단짠살림 유통', tagline: '중국 직소싱부터 국내 판매까지',
      strengths: ['공장 직계약 소싱', '소량 첫 발주 가능', '통관·배송 일괄 진행'],
      phone: '010-7788-9900', kakao: '', naver: '',
      booking: '', tone: 'b2b',
    },
  },
];

for (const sample of samples) {
  const html = renderSalesSite(sample.input, localSalesCopy(sample.input));
  fs.writeFileSync(path.join(out, sample.file), html);
  console.log('rendered', sample.file);
}
