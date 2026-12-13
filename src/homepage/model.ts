import type { SalesCopy, SalesSiteInput } from '../docs/salesTemplate';
import { designTokensOf, heroPaletteFor, isHomepageTheme } from './hero';
import type { HomepageDesignTokens, HomepageTheme } from './hero';

export { heroPaletteFor, homepageThemeFor } from './hero';
export type {
  HeroMode,
  HeroPalette,
  HomepageDesignTokens,
  HomepageTheme,
} from './hero';

/** 링크 홈페이지 서버의 공개 주소. 비밀키는 앱에 넣지 않는다. */
export const ABI_HOME_FUNCTION_URL =
  'https://uueoscrzsypdgljelghf.supabase.co/functions/v1/abi-home';

export interface HomepagePayload {
  businessName: string;
  headline: string;
  tagline: string;
  intro: string;
  strengths: Array<{ title: string; body: string }>;
  closing: string;
  phone: string;
  kakao: string;
  naver: string;
  tone: SalesSiteInput['tone'];
  directorName: string;
  /**
   * 구서버용 히어로 색. 구서버는 design을 모르므로 이 세 색으로 그린다.
   * 테마 강조색·히어로 바탕색을 실어 구서버에서도 업종 결이 산다.
   */
  heroAccent: string;
  heroAccentInk: string;
  heroSoft: string;
  /**
   * 디자인 토큰 전체 (v5.5). 신서버는 이 값으로 앱 미리보기·로컬 HTML과
   * 똑같은 페이지를 그린다. 구서버는 모르는 필드를 무시하므로 깨지지 않는다.
   */
  design: HomepageDesignTokens;
}

export interface PublishedHomepage {
  slug: string;
  url: string;
  photoUrl: string | null;
  ogImageUrl: string | null;
  reservationEndpoint: string;
}

export type ReservationStatus = 'new' | 'confirmed' | 'cancelled';

export interface HomepageReservation {
  id: string;
  customerName: string;
  phone: string;
  date: string;
  time: string;
  note: string;
  status: ReservationStatus;
  createdAt: string;
}

function clean(value: string, limit: number): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, limit);
}

/** 옛 기본 이름은 홈페이지와 카톡 인사말에서도 아비로 보낸다. */
function cleanDirectorName(value: string): string {
  const name = clean(value, 20);
  return name === '민수' ? '아비' : name;
}

/** 앱에서 만든 문구를 서버가 그대로 렌더링할 수 있는 작은 꾸러미로 바꾼다. */
export function buildHomepagePayload(
  input: SalesSiteInput,
  copy: SalesCopy,
  directorName: string,
  palette: HomepageTheme = heroPaletteFor({
    businessName: input.businessName,
    tagline: copy.tagline || input.tagline,
    strengths: input.strengths,
    tone: input.tone,
  })
): HomepagePayload {
  const theme = isHomepageTheme(palette)
    ? palette
    : heroPaletteFor({
        businessName: input.businessName,
        tagline: copy.tagline || input.tagline,
        strengths: input.strengths,
        tone: input.tone,
      });
  return {
    businessName: clean(input.businessName, 40),
    headline: clean(copy.headline || input.businessName, 60),
    tagline: clean(copy.tagline || input.tagline, 100),
    intro: clean(copy.intro, 240),
    strengths: copy.strengths
      .map((item) => ({ title: clean(item.title, 60), body: clean(item.body, 140) }))
      .filter((item) => item.title)
      .slice(0, 3),
    closing: clean(copy.closing, 120),
    phone: clean(input.phone, 30),
    kakao: clean(input.kakao, 160),
    naver: clean(input.naver, 200),
    tone: input.tone,
    directorName: cleanDirectorName(directorName),
    heroAccent: theme.accent,
    heroAccentInk: theme.accentInk,
    heroSoft: theme.heroBg,
    design: designTokensOf(theme),
  };
}

/** 카카오톡에 링크와 함께 보낼 짧은 인사말. 미리보기 카드는 링크가 만든다. */
export function homepageShareMessage(args: {
  businessName: string;
  tagline?: string;
  directorName?: string;
  url: string;
}): string {
  const shop = clean(args.businessName, 40) || '내 가게';
  const director = cleanDirectorName(args.directorName ?? '');
  const intro = director
    ? `안녕하세요, ${shop} ${director} 본부장입니다.`
    : `안녕하세요, ${shop}입니다.`;
  const lines = [intro];
  const tagline = clean(args.tagline ?? '', 100);
  if (tagline) lines.push(tagline);
  lines.push('홈페이지에서 소개를 보고 예약하실 수 있습니다.', args.url);
  return lines.join('\n');
}

export function reservationEndpointForSlug(slug: string): string {
  return `${ABI_HOME_FUNCTION_URL}/api/reservations?slug=${encodeURIComponent(slug)}`;
}

export function formatReservationWhen(date: string, time: string): string {
  const dateMatch = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const timeMatch = time.match(/^(\d{2}):(\d{2})/);
  if (!dateMatch) return `${date} ${time}`.trim();
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const clock = timeMatch ? `${timeMatch[1]}:${timeMatch[2]}` : time;
  return `${month}월 ${day}일 ${clock}`.trim();
}

export function reservationStatusLabel(status: ReservationStatus): string {
  if (status === 'confirmed') return '확인했어요';
  if (status === 'cancelled') return '취소';
  return '새 예약';
}
