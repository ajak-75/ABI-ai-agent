/**
 * ABI — app theme tokens (v6.0 · Hanji Editorial).
 *
 * Single source of truth for colors, spacing, radius and typography.
 *
 * v6.0 (2026-12-26) — 승인된 v6 프리뷰의 따뜻한 한지 에디토리얼 팔레트로 통일한다:
 *   한지 바탕 #FCF9F2 · 베이지 띠 #F3E9DD · 먹빛 제목 #322A22 · 보조 #655C53 ·
 *   조용한 링크 #8C8173 · 헤어라인 #D8D1C7 · 입력칸 #FDFCF7 / 테두리 #A39C90 ·
 *   기본 버튼과 아이콘 바탕 #1D608B (통일 CTA).
 */

export const colors = {
  /** Warm hanji ivory — the base of every screen. */
  background: '#FCF9F2',
  surface: '#FFFFFF',
  /** Warm beige band / filled blocks (v6: 01·03 화면의 아래 띠). */
  surfaceMuted: '#F3E9DD',
  band: '#F3E9DD',
  surfaceSunken: '#EFE5D6',
  /** 입력칸 속 (FDFCF7) — 한지 바탕보다 살짝 밝다. */
  field: '#FDFCF7',

  /** 1px hairline rules and borders (v6: #D8D1C7). */
  border: '#D8D1C7',
  borderStrong: '#A39C90',
  divider: '#E2DACE',
  /** 외곽선 버튼 테두리. */
  outline: '#8F887C',

  /** 먹빛 잉크 — 제목·본문. */
  text: '#322A22',
  /** 부제·도움말. */
  textMuted: '#655C53',
  /** 조용한 두 번째 링크. */
  textFaint: '#8C8173',
  /**
   * v5.9.7 — 입력칸 예시(placeholder) 글자.
   * 실제 입력값(`text`)과 한눈에 구분되도록 연한 회색 하나만 쓴다.
   */
  placeholder: '#9CA3AF',

  /** v6.0 통일 CTA — 슬레이트 블루 #1D608B (A·BI 아이콘 바탕과 같은 색). */
  accent: '#1D608B',
  accentPressed: '#184F73',
  accentSoft: '#E9F1F6',
  onAccent: '#FBF8F2',
  /** A·BI 앱 아이콘의 샴페인 골드. */
  gold: '#C7B089',

  /** Restrained status points — a dot or a word, never a filled banner. */
  success: '#2F6B4F',
  successSoft: '#EDF4EE',
  warning: '#8A5A1E',
  warningSoft: '#F8EFE3',
  danger: '#A04B36',
  dangerSoft: '#FBEFEA',

  bubbleUser: '#1D608B',
  bubbleUserText: '#FBF8F2',
  bubbleAi: '#FFFFFF',
  bubbleAiText: '#322A22',

  tabInactive: '#8C8173',
} as const;

/**
 * v6.0 글꼴 이름 — App.tsx의 useFonts()가 같은 이름으로 번들 .ttf를 등록한다.
 * (Noto Sans KR Regular/Bold · Libre Baskerville Bold — OFL)
 *
 * v6.1.2 — 앱 화면 제목(Gowun Batang Bold)을 Noto Sans KR Bold로 바꿨다.
 * Gowun Batang은 손님에게 보여 주는 광고페이지(salesTemplate.ts · 크림 톤)에서만 쓴다.
 */
export const fonts = {
  /** 제목 — Noto Sans KR Bold (v6.1.2: Gowun Batang Bold → Noto Sans KR Bold). */
  heading: 'NotoSansKRBold',
  /** A·BI 워드마크 — Libre Baskerville Bold (브랜드 워드마크 전용). */
  serifLat: 'LibreBaskervilleBold',
  /** 본문 — Noto Sans KR Regular. */
  sans: 'NotoSansKR',
  /** 굵은 본문·버튼 — Noto Sans KR Bold. */
  sansBold: 'NotoSansKRBold',
} as const;

/** v6.0 화면 전용 타이포 스케일 (v6.1.2: 제목 = Noto Sans KR Bold). */
export const v6Type = {
  /** 01 제목 — 40 / 51 (폭에 맞춰 24–40 사이로 계산해 쓴다 · fitHeadlineSize) */
  display: { fontFamily: fonts.heading, fontSize: 40, lineHeight: 51, letterSpacing: -1.1, color: colors.text },
  /** 02·03 제목 — 42 / 51 */
  headline: { fontFamily: fonts.heading, fontSize: 42, lineHeight: 51, letterSpacing: -0.75, color: colors.text },
  /** 03 제목 — 40 / 49 */
  headlineSm: { fontFamily: fonts.heading, fontSize: 40, lineHeight: 49, letterSpacing: -0.7, color: colors.text },
  /** 부제 — 21 / 30 */
  subtitle: { fontFamily: fonts.sans, fontSize: 21, lineHeight: 30, letterSpacing: -0.3, color: colors.textMuted },
  /** 워드마크 — Libre Baskerville Bold 21 */
  wordmark: { fontFamily: fonts.serifLat, fontSize: 21, lineHeight: 26, letterSpacing: 0.2, color: '#463B2E' },
  /** 단계 표시 — 13 / 500 */
  step: { fontFamily: fonts.sans, fontSize: 13, letterSpacing: 1.0, color: '#6B6156' },
  /** 기본 버튼 글자 — 20 Bold */
  button: { fontFamily: fonts.sansBold, fontSize: 20, letterSpacing: -0.3 },
  /** 외곽선 버튼 글자 — 20 Bold */
  outlineButton: { fontFamily: fonts.sansBold, fontSize: 20, letterSpacing: -0.3, color: '#3F372D' },
  /** 입력칸 라벨 — 20.5 Bold */
  label: { fontFamily: fonts.sansBold, fontSize: 20.5, lineHeight: 28, letterSpacing: -0.2, color: colors.text },
  /** 조용한 링크 — 13 */
  quiet: { fontFamily: fonts.sans, fontSize: 13, letterSpacing: -0.05, color: colors.textFaint },
} as const;

/**
 * v6.1.2 — 제목이 좁은 폰(320·360dp)이나 큰 글씨 설정에서도 한 줄에 들어오게 계산한다.
 *
 *  · HEADLINE_MAX_SCALE — 제목에만 거는 시스템 글씨 확대 상한(1.25×).
 *  · HEADLINE_EM — 가장 긴 줄의 실측 폭(Noto Sans KR Bold, 1em 기준) + 여유.
 *     01 '한 번에 완성해요' 6.89em − 자간(−0.026em×9자) ≈ 6.66 → 6.9
 *     02 '기본 정보만' · '알려 주세요' 4.83em → 5.0
 *     03 '광고페이지가' 5.52em → 5.65
 *     (01 부제 13.6 · 02 부제 8.0 · 로딩 문구 11.5 — 각 화면에서 fitHeadlineSize(…, em, …) 로 직접 넘긴다)
 */
export const HEADLINE_MAX_SCALE = 1.25;

/** 좌우 여백 — SalesHomeScreen 01(stepOneBody)·SalesFlowStepTwo content·SalesFlowStepThree body 모두 28. */
export const STEP_PADDING_X = 28;

export const HEADLINE_EM = {
  stepOne: 6.9,
  stepTwo: 5.0,
  stepThree: 5.65,
} as const;

export function fitHeadlineSize(
  windowWidth: number,
  fontScale: number,
  em: number,
  maxSize: number,
  minSize = 24,
  reserve = 0
): number {
  const contentWidth = Math.max(160, windowWidth - STEP_PADDING_X * 2 - reserve);
  // 시스템 글씨 배율은 0.85–1.25 사이로만 반영한다(작게 설정해도 더 줄이지 않는다).
  const scale = Math.min(Math.max(fontScale || 1, 0.85), HEADLINE_MAX_SCALE);
  const fit = Math.floor(contentWidth / (scale * em));
  return Math.max(minSize, Math.min(maxSize, fit));
}


/**
 * Monogram tones — v4.0 pastel harmony six.
 *
 * Six soft tokens of the same lightness (peach, sky, mint, lavender, butter,
 * charcoal). Each carries its own deep ink so the first letter stays readable;
 * charcoal is the one that flips to white.
 */
export interface MonogramTone {
  id: string;
  label: string;
  background: string;
  ink: string;
}

export const monogramTones: ReadonlyArray<MonogramTone> = [
  { id: 'peach', label: '피치 코랄', background: '#FADCD9', ink: '#5C2B29' },
  { id: 'sky', label: '스카이 블루', background: '#D6E8FA', ink: '#1E3F5E' },
  { id: 'mint', label: '세이지 민트', background: '#D5EFE3', ink: '#1B4D3E' },
  { id: 'lavender', label: '소프트 라벤더', background: '#E6DDF7', ink: '#3D2C5E' },
  { id: 'butter', label: '버터 레몬', background: '#FAF0CA', ink: '#594A1E' },
  { id: 'charcoal', label: '차콜 블랙', background: '#1A1A1A', ink: '#FFFFFF' },
];

/** The tone used when a record has no colour of its own. */
export const DEFAULT_MONOGRAM_TONE = monogramTones[0];

/**
 * Colours written by earlier versions. A staff row saved then keeps its hex,
 * so it is read back as the closest v4 pastel tone instead of a random one.
 */
export const LEGACY_MONOGRAM_TONES: Record<string, string> = {
  // v3 / v3.2 paper tones
  '#efebe3': 'peach',
  '#e9ebee': 'sky',
  '#ebefe7': 'mint',
  '#f0eaea': 'lavender',
  '#faf0ca': 'butter',
  '#1a1a1a': 'charcoal',
  // v3.1 deep tones
  '#1e3a5f': 'sky',
  '#1b5e4a': 'mint',
  '#8b2635': 'peach',
  '#b45309': 'butter',
  '#5b3765': 'lavender',
};

/** Order used when assigning a colour to a brand-new employee. */
export const STAFF_COLOR_ROTATION = monogramTones.map((tone) => tone.background);

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 40,
} as const;

export const radius = {
  sm: 10,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

/**
 * v5.9 큰 글씨 스케일.
 *
 * 390×844 폰에서 50대 대표님이 안경 없이 한눈에 읽는 크기다. 화면 코드가
 * 이 값을 그대로 쓰므로, 크기를 다시 손볼 때는 여기 한 곳만 고친다.
 */
export const typeScale = {
  /** 화면 제목 — "아비 영업본부장" */
  hero: { fontSize: 29, lineHeight: 38, fontWeight: '700' as const, letterSpacing: -0.7 },
  /** 섹션 제목 — "01 광고페이지 링크" */
  section: { fontSize: 19, lineHeight: 27, fontWeight: '700' as const, letterSpacing: -0.2 },
  /** 본문 · 입력창 · 생성된 인사말 */
  body: { fontSize: 17.5, lineHeight: 26 },
  /** 설명문 — 15px 아래로 내려가지 않는다 */
  helper: { fontSize: 15.5, lineHeight: 23 },
  /** 버튼 글자 */
  button: { fontSize: 18, fontWeight: '700' as const, letterSpacing: -0.2 },
  /** 업종 칩 */
  chip: { fontSize: 16, fontWeight: '700' as const },
  /** 맨 위 작은 워드마크 */
  wordmark: { fontSize: 12.5, fontWeight: '700' as const, letterSpacing: 2.4 },
} as const;

export const typography = {
  /** Small caps wordmark line: "ABI". */
  brand: { fontSize: 11, fontWeight: '600' as const, letterSpacing: 2.4, color: colors.textMuted },
  /** Onboarding display line. */
  display: { fontSize: 30, fontWeight: '600' as const, letterSpacing: -0.9, color: colors.text },
  title: { fontSize: 26, fontWeight: '600' as const, letterSpacing: -0.7, color: colors.text },
  section: { fontSize: 12.5, fontWeight: '600' as const, letterSpacing: 0.8, color: colors.text },
  body: { fontSize: 15, lineHeight: 23, color: colors.text },
  label: { fontSize: 11.5, fontWeight: '600' as const, letterSpacing: 0.5, color: colors.textMuted },
  caption: { fontSize: 11.5, color: colors.textFaint },
} as const;
