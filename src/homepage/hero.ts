import type { SalesTone } from '../store/types';

/**
 * 홈페이지 업종 테마 (v5.5 디자인 개편).
 *
 * 색만 바꾸는 파스텔 카드가 아니다. 업종마다 종이색·잉크·강조색뿐 아니라
 * 제목 서체(명조/고딕), 정렬, 모서리, 히어로 구성이 함께 달라진다.
 * 빵집은 크림 종이에 명조 간판처럼, 세차장은 어두운 작업장 간판처럼,
 * 옷 가게는 흑백 포스터처럼 보인다. 보라 그라데이션·카드 세 장 나열·
 * 이모지 불릿 같은 흔한 AI 스타일은 쓰지 않는다.
 *
 * 이 토큰이 세 곳에서 같은 디자인을 만든다.
 *  1. 앱 미리보기 (SalesSiteBuilderScreen)
 *  2. 로컬 HTML (docs/salesTemplate.renderSalesSite)
 *  3. 서버 템플릿 (supabase/functions/abi-home) — payload.design으로 실어 보내고,
 *     구서버는 모르는 필드를 무시하므로 깨지지 않는다. 구서버가 쓰는
 *     heroAccent/heroAccentInk/heroSoft에도 테마 색을 실어 그쪽도 결이 산다.
 *
 * 서버 파일은 이 모듈을 import할 수 없어 같은 표를 복사해 둔다.
 * 테마를 고치면 supabase/functions/abi-home/index.ts의 THEMES도 함께 고친다.
 */

export interface HeroPalette {
  /** 강조색. 구서버에서는 히어로 위쪽 띠 색으로 쓰인다. */
  accent: string;
  /** 작은 글씨(업종 표시) 색. */
  accentInk: string;
  /** 사진 없을 때 히어로 바탕색. */
  soft: string;
}

export type HeroMode = 'auto' | 'photo';
export type HomepageDisplay = 'serif' | 'sans';
export type HomepageAlign = 'left' | 'center';
/**
 * 히어로 구성.
 * editorial: 사진이 맨 위 전폭, 글은 종이 위에.
 * signboard: 가운데 정렬 간판, 사진은 여백을 둔 액자처럼.
 * poster: 어두운 간판 띠가 먼저, 사진은 그 아래 전폭.
 * index: 글 먼저, 사진은 아래 액자, 자랑할 점은 큰 번호 목록.
 */
export type HomepageLayout = 'editorial' | 'signboard' | 'poster' | 'index';

export interface HomepageTheme extends HeroPalette {
  id: string;
  /** 히어로 작은 표시. 업종을 넓게만 말한다 (없는 사실을 만들지 않는다). */
  kicker: string;
  paper: string;
  outer: string;
  ink: string;
  muted: string;
  line: string;
  heroBg: string;
  heroInk: string;
  heroMuted: string;
  /** 자동 히어로의 큰 첫 글자 색 (바탕보다 한 단계 진한 단색). */
  heroMark: string;
  onAccent: string;
  display: HomepageDisplay;
  align: HomepageAlign;
  layout: HomepageLayout;
  /** 사진·예약 칸 모서리 반경(px). */
  radius: number;
  buttonRadius: number;
  /** 제목 굵기. 명조는 700, 포스터형 고딕은 800. */
  nameWeight: number;
}

/** payload에 실어 보내는 디자인 토큰. 구서버는 이 필드를 무시한다. */
export interface HomepageDesignTokens {
  theme: string;
  kicker: string;
  paper: string;
  outer: string;
  ink: string;
  muted: string;
  line: string;
  accent: string;
  accentInk: string;
  onAccent: string;
  heroBg: string;
  heroInk: string;
  heroMuted: string;
  heroMark: string;
  display: HomepageDisplay;
  align: HomepageAlign;
  layout: HomepageLayout;
  radius: number;
  buttonRadius: number;
  nameWeight: number;
}

type ThemeSeed = Omit<HomepageTheme, 'accentInk' | 'soft'> & {
  accentInk?: string;
};

function theme(seed: ThemeSeed): HomepageTheme {
  return {
    ...seed,
    accentInk: seed.accentInk ?? seed.accent,
    soft: seed.heroBg,
  };
}

export const HOMEPAGE_THEMES: Record<string, HomepageTheme> = {
  oven: theme({
    id: 'oven', kicker: '빵 · 커피',
    paper: '#FBF7EF', outer: '#EFE5D5', ink: '#2E2118', muted: '#6F5D4E',
    line: '#E4D6C1', accent: '#8C4A2F', onAccent: '#FFF8F0',
    heroBg: '#F3E7D3', heroInk: '#2E2118', heroMuted: '#6F5D4E', heroMark: '#E7D3B4',
    display: 'serif', align: 'left', layout: 'editorial',
    radius: 4, buttonRadius: 4, nameWeight: 700,
  }),
  table: theme({
    id: 'table', kicker: '음식점',
    paper: '#FFFCF6', outer: '#F0E7DA', ink: '#26221E', muted: '#6E6257',
    line: '#E7DAC8', accent: '#9E3B26', onAccent: '#FFF7F0',
    heroBg: '#F8EEE1', heroInk: '#26221E', heroMuted: '#6E6257', heroMark: '#ECDCC4',
    display: 'serif', align: 'center', layout: 'signboard',
    radius: 2, buttonRadius: 2, nameWeight: 700,
  }),
  auto: theme({
    id: 'auto', kicker: '세차 · 자동차',
    paper: '#F7F8F6', outer: '#E3E8E4', ink: '#16211F', muted: '#5A6B66',
    line: '#D9E1DC', accent: '#0E6B5C', onAccent: '#F2FAF7',
    heroBg: '#14201E', heroInk: '#F2F5F3', heroMuted: '#B9C8C2', heroMark: '#22332F',
    display: 'sans', align: 'left', layout: 'poster',
    radius: 6, buttonRadius: 6, nameWeight: 800,
  }),
  salon: theme({
    id: 'salon', kicker: '미용 · 뷰티',
    paper: '#FDF9F6', outer: '#F1E6DF', ink: '#33272A', muted: '#7A666B',
    line: '#EBDCD4', accent: '#8A5A5E', onAccent: '#FFF7F4',
    heroBg: '#F6E9E2', heroInk: '#33272A', heroMuted: '#7A666B', heroMark: '#ECD8CC',
    display: 'serif', align: 'center', layout: 'editorial',
    radius: 18, buttonRadius: 999, nameWeight: 700,
  }),
  study: theme({
    id: 'study', kicker: '학원 · 수업',
    paper: '#FCFBF7', outer: '#E8EAF0', ink: '#1D2A44', muted: '#5D6B84',
    line: '#DCE1EC', accent: '#27437A', onAccent: '#F4F7FF',
    heroBg: '#EEF1F7', heroInk: '#1D2A44', heroMuted: '#5D6B84', heroMark: '#D8E0EE',
    display: 'sans', align: 'left', layout: 'index',
    radius: 8, buttonRadius: 8, nameWeight: 800,
  }),
  boutique: theme({
    id: 'boutique', kicker: '의류 · 패션',
    paper: '#FFFFFF', outer: '#E9E9E7', ink: '#111111', muted: '#5F5F5F',
    line: '#E2E2E0', accent: '#111111', onAccent: '#FFFFFF',
    heroBg: '#111111', heroInk: '#FFFFFF', heroMuted: '#C9C9C9', heroMark: '#2A2A2A',
    display: 'sans', align: 'left', layout: 'poster',
    radius: 0, buttonRadius: 0, nameWeight: 800,
  }),
  garden: theme({
    id: 'garden', kicker: '꽃 · 건강',
    paper: '#F9FAF3', outer: '#E6EBD8', ink: '#22301F', muted: '#5F7057',
    line: '#DDE5CC', accent: '#49663C', onAccent: '#F6FAEF',
    heroBg: '#EAF0DC', heroInk: '#22301F', heroMuted: '#5F7057', heroMark: '#D5E0BE',
    display: 'serif', align: 'left', layout: 'editorial',
    radius: 18, buttonRadius: 999, nameWeight: 700,
  }),
  kids: theme({
    id: 'kids', kicker: '아이 · 가족',
    paper: '#FFF9EC', outer: '#F3E7CB', ink: '#33302A', muted: '#756A55',
    line: '#EDDFBC', accent: '#C75B26', onAccent: '#FFF6EA',
    heroBg: '#FDEBC6', heroInk: '#33302A', heroMuted: '#756A55', heroMark: '#F6D99B',
    display: 'sans', align: 'left', layout: 'editorial',
    radius: 20, buttonRadius: 999, nameWeight: 800,
  }),
  clinic: theme({
    id: 'clinic', kicker: '병원 · 약국',
    paper: '#FFFFFF', outer: '#E4EBEC', ink: '#1B2B30', muted: '#5B6F74',
    line: '#D8E3E5', accent: '#2E6B73', onAccent: '#F2FAFA',
    heroBg: '#EAF2F2', heroInk: '#1B2B30', heroMuted: '#5B6F74', heroMark: '#CFE0E1',
    display: 'sans', align: 'left', layout: 'index',
    radius: 12, buttonRadius: 12, nameWeight: 800,
  }),
  office: theme({
    id: 'office', kicker: '전문직 · 상담',
    paper: '#FFFFFF', outer: '#E7EAEE', ink: '#1C2530', muted: '#5C6875',
    line: '#DDE3EA', accent: '#31556E', onAccent: '#F3F8FB',
    heroBg: '#EDF2F5', heroInk: '#1C2530', heroMuted: '#5C6875', heroMark: '#D3DFE7',
    display: 'sans', align: 'left', layout: 'index',
    radius: 4, buttonRadius: 4, nameWeight: 800,
  }),
  clean: theme({
    id: 'clean', kicker: '청소 · 생활 서비스',
    paper: '#FBFCFB', outer: '#E2ECEA', ink: '#1D2E2B', muted: '#5A706B',
    line: '#D9E6E2', accent: '#177E70', onAccent: '#F0FAF7',
    heroBg: '#E7F2EF', heroInk: '#1D2E2B', heroMuted: '#5A706B', heroMark: '#CBE3DC',
    display: 'sans', align: 'left', layout: 'editorial',
    radius: 12, buttonRadius: 999, nameWeight: 800,
  }),
  neighborhood: theme({
    id: 'neighborhood', kicker: '동네 가게',
    paper: '#FBF9F3', outer: '#ECE5D6', ink: '#25221C', muted: '#6B6455',
    line: '#E3DAC7', accent: '#3F5D4C', onAccent: '#F5FAF3',
    heroBg: '#EFE9DA', heroInk: '#25221C', heroMuted: '#6B6455', heroMark: '#DFD2B6',
    display: 'serif', align: 'left', layout: 'editorial',
    radius: 10, buttonRadius: 10, nameWeight: 700,
  }),
};

/**
 * 업종 낱말 → 테마. 먼저 맞는 것을 쓴다.
 * 겹치는 낱말은 더 구체적인 업종을 앞에 둔다
 * (피부과=clinic이 피부=salon보다 먼저, 향수=boutique가 뷰티=salon보다 먼저).
 */
const KEYWORD_RULES: Array<{ words: string[]; theme: string }> = [
  { words: ['병원', '치과', '의원', '약국', '안경', '한의원', '동물병원'], theme: 'clinic' },
  { words: ['옷', '의류', '패션', '신발', '가방', '주얼리', '향수', '드레스', '부티크', '편집샵', '사진관', '스튜디오'], theme: 'boutique' },
  { words: ['학원', '교육', '수업', '강의', '과외', '영어', '수학', '피아노', '독서실', '공부방', '미술교습', '태권도', '검도'], theme: 'study' },
  { words: ['세차', '자동차', '정비', '타이어', '카센터', '오토바이', '자전거'], theme: 'auto' },
  { words: ['미용', '헤어', '네일', '피부', '뷰티', '화장품', '메이크업', '속눈썹', '웨딩', '바버', '이발'], theme: 'salon' },
  { words: ['빵', '베이커리', '카페', '커피', '브런치', '디저트', '케이크', '떡집', '떡방', '도넛', '베이글'], theme: 'oven' },
  { words: ['음식', '식당', '국밥', '고기', '치킨', '피자', '분식', '반찬', '맛집', '요리', '한식', '양식', '중식', '일식', '초밥', '횟집', '포차', '술집', '김밥', '냉면', '삼겹살', '족발', '보쌈', '찌개', '면옥'], theme: 'table' },
  { words: ['꽃', '플라워', '채소', '과일', '건강', '요가', '필라테스', '헬스', '운동', '농장', '텃밭', '한약', '마사지', '펜션', '숙소', '반려', '펫'], theme: 'garden' },
  { words: ['아이', '키즈', '장난감', '문구', '어린이', '유치원', '놀이'], theme: 'kids' },
  { words: ['청소', '세탁', '이사', '수리', '설비', '인테리어', '가구', '목공', '전기공사', '배관'], theme: 'clean' },
  { words: ['상담', '법무', '세무', '회계', '부동산', '공인중개', '변호사', '노무'], theme: 'office' },
];

const TONE_FALLBACK: Record<SalesTone, string> = {
  store: 'neighborhood',
  teacher: 'study',
  b2b: 'office',
  pro: 'office',
};

export function homepageThemeFor(args: {
  businessName: string;
  tagline?: string;
  strengths?: string[];
  tone: SalesTone;
}): HomepageTheme {
  const haystack = [args.businessName, args.tagline ?? '', ...(args.strengths ?? [])]
    .join(' ')
    .toLowerCase();
  for (const rule of KEYWORD_RULES) {
    if (rule.words.some((word) => haystack.includes(word))) {
      return HOMEPAGE_THEMES[rule.theme];
    }
  }
  return HOMEPAGE_THEMES[TONE_FALLBACK[args.tone] ?? 'neighborhood'];
}

/** 옛 이름. 이제 색만이 아니라 테마 전체를 돌려준다. */
export function heroPaletteFor(args: {
  businessName: string;
  tagline?: string;
  strengths?: string[];
  tone: SalesTone;
}): HomepageTheme {
  return homepageThemeFor(args);
}

/** 테마를 payload용 토큰으로. 서버가 이 값만으로 같은 페이지를 그린다. */
export function designTokensOf(themeValue: HomepageTheme): HomepageDesignTokens {
  return {
    theme: themeValue.id,
    kicker: themeValue.kicker,
    paper: themeValue.paper,
    outer: themeValue.outer,
    ink: themeValue.ink,
    muted: themeValue.muted,
    line: themeValue.line,
    accent: themeValue.accent,
    accentInk: themeValue.accentInk,
    onAccent: themeValue.onAccent,
    heroBg: themeValue.heroBg,
    heroInk: themeValue.heroInk,
    heroMuted: themeValue.heroMuted,
    heroMark: themeValue.heroMark,
    display: themeValue.display,
    align: themeValue.align,
    layout: themeValue.layout,
    radius: themeValue.radius,
    buttonRadius: themeValue.buttonRadius,
    nameWeight: themeValue.nameWeight,
  };
}

/** 넘어온 값이 테마 전체인지 (옛 팔레트 세 색만으로는 부족하다). */
export function isHomepageTheme(value: unknown): value is HomepageTheme {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<HomepageTheme>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id in HOMEPAGE_THEMES &&
    typeof candidate.paper === 'string' &&
    typeof candidate.heroBg === 'string' &&
    typeof candidate.display === 'string'
  );
}

/** 서버가 색 값을 그대로 CSS에 넣어도 되는지 확인한다. */
export function isHeroColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value);
}
