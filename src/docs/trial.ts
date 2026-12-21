/**
 * 14일 무료 체험 계산 (순수 모듈, v5.9.8).
 *
 * 카드 등록·로그인 없이 이 폰에만 남는 첫 실행 시각(`trial_start_at`)으로
 * 남은 날수를 센다. 서버로 보내는 개인정보는 없다.
 *
 *   첫 실행 → D-14 … 14일 뒤 → D-0(종료)
 */

export const TRIAL_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 정식 유료 플랜 문구 — 아직 결제 화면은 없다(출시 예정). */
export const PRO_PLAN_PRICE = '월 9,900원';

/** 남은 일수 — 시작한 날 D-14, 14일이 지나면 0. */
export function daysLeftInTrial(startAt: number, now: number = Date.now()): number {
  if (!Number.isFinite(startAt) || startAt <= 0) return TRIAL_DAYS;
  const left = startAt + TRIAL_DAYS * DAY_MS - now;
  if (left <= 0) return 0;
  return Math.min(TRIAL_DAYS, Math.ceil(left / DAY_MS));
}

/** 첫 화면의 한 줄 배지 — "무료 체험 D-14" / 다 쓰면 "무료 체험 종료". */
export function trialBadgeLabel(daysLeft: number): string {
  return daysLeft > 0 ? `무료 체험 D-${daysLeft}` : '무료 체험 종료';
}

/** 안내 시트에 쓰는 문장 — 화면과 검증이 같은 말을 쓰도록 한 곳에 둔다. */
export const TRIAL_COPY = {
  eyebrow: 'ABI · 이용 안내',
  title: '카드 등록 없이\n14일 전체 무료 체험 중',
  lead: '지금은 카드 등록도 로그인도 없이 14일 전체를 무료로 써 볼 수 있어요. 적은 가게 정보는 이 폰에만 저장됩니다.',
  keepTitle: '14일 후에도',
  keepBody: '만든 광고페이지 1장은 그대로 유지됩니다.',
  keepNote: '맨 아래에 작은 “Powered by A·BI” 한 줄이 붙습니다.',
  planTitle: '정식 유료 플랜 · 출시 예정',
  planPrice: PRO_PLAN_PRICE,
  planItems: [
    '3·4번 SNS 글 · 고객 답장 무제한',
    '광고페이지의 “Powered by A·BI” 표기 제거',
    '광고페이지 추가 수정 · 매장 확장',
  ],
  note: '지금은 결제 화면이 없습니다. 정식 오픈하는 날 이 화면에서 먼저 알려 드릴게요.',
  close: '닫기',
} as const;
