import type { SalesTone } from '../store/types';

/**
 * 자동 히어로 디자인 카드 (v5.2).
 *
 * 사장님이 사진을 안 넣어도 본부장이 먼저 히어로를 만들어 보여준다.
 * 실제 가게 사진 흉내가 아니라 가게 이름과 한 줄 소개가 들어간
 * 디자인 카드다. 색은 가게 이름·소개에 담긴 업종 낱말로 자동 선택하고,
 * 사장님이 고르는 단계는 만들지 않는다.
 */

export interface HeroPalette {
  /** 카드 위쪽 띠와 작은 표시 색. */
  accent: string;
  /** 작은 글씨(업종·본부장 이름) 색. */
  accentInk: string;
  /** 히어로 바탕의 옅은 색. */
  soft: string;
}

export type HeroMode = 'auto' | 'photo';

const PALETTES = {
  warm: { accent: '#F0C4B8', accentInk: '#7A3B2E', soft: '#FDF1EC' },
  fresh: { accent: '#BFE3CF', accentInk: '#1B4D3E', soft: '#EEF7F1' },
  clean: { accent: '#BFD9F2', accentInk: '#1E3F5E', soft: '#EEF4FB' },
  calm: { accent: '#D3C6EF', accentInk: '#3D2C5E', soft: '#F3EFFB' },
  bright: { accent: '#F2DF9E', accentInk: '#594A1E', soft: '#FBF6E0' },
  rose: { accent: '#F2C4D5', accentInk: '#6E2440', soft: '#FBF0F4' },
} as const satisfies Record<string, HeroPalette>;

type PaletteKey = keyof typeof PALETTES;

/** 업종 낱말 → 색. 먼저 맞는 것을 쓴다. */
const KEYWORD_RULES: Array<{ words: string[]; palette: PaletteKey }> = [
  {
    words: ['빵', '베이커리', '카페', '커피', '음식', '식당', '국밥', '고기', '치킨', '피자', '분식', '떡', '반찬', '맛집', '요리', '디저트', '케이크'],
    palette: 'warm',
  },
  {
    words: ['꽃', '플라워', '채소', '과일', '건강', '요가', '필라테스', '헬스', '운동', '농장', '텃밭', '한약', '마사지'],
    palette: 'fresh',
  },
  {
    words: ['세차', '청소', '미용', '헤어', '네일', '피부', '병원', '치과', '의원', '약국', '안경', '자동차', '정비', '세탁'],
    palette: 'clean',
  },
  {
    words: ['학원', '교육', '수업', '강의', '상담', '법무', '세무', '회계', '부동산', '과외', '영어', '수학', '피아노'],
    palette: 'calm',
  },
  {
    words: ['아이', '키즈', '장난감', '문구', '어린이', '유치원', '놀이'],
    palette: 'bright',
  },
  {
    words: ['뷰티', '화장품', '메이크업', '속눈썹', '웨딩', '드레스', '주얼리', '향수'],
    palette: 'rose',
  },
];

const TONE_FALLBACK: Record<SalesTone, PaletteKey> = {
  store: 'warm',
  teacher: 'calm',
  b2b: 'fresh',
  pro: 'clean',
};

export function heroPaletteFor(args: {
  businessName: string;
  tagline?: string;
  strengths?: string[];
  tone: SalesTone;
}): HeroPalette {
  const haystack = [args.businessName, args.tagline ?? '', ...(args.strengths ?? [])]
    .join(' ')
    .toLowerCase();
  for (const rule of KEYWORD_RULES) {
    if (rule.words.some((word) => haystack.includes(word))) {
      return PALETTES[rule.palette];
    }
  }
  return PALETTES[TONE_FALLBACK[args.tone] ?? 'warm'];
}

/** 서버가 색 값을 그대로 CSS에 넣어도 되는지 확인한다. */
export function isHeroColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value);
}
