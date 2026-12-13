import type { SalesCopy, SalesSiteInput } from '../docs/salesTemplate';
import { heroPaletteFor } from './hero';
import type { HeroPalette } from './hero';

export { heroPaletteFor } from './hero';
export type { HeroMode, HeroPalette } from './hero';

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
  /** 자동 히어로 디자인 카드 색. 사진이 없을 때 서버가 이 색으로 히어로를 그린다. */
  heroAccent: string;
  heroAccentInk: string;
  heroSoft: string;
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

/** 앱에서 만든 문구를 서버가 그대로 렌더링할 수 있는 작은 꾸러미로 바꾼다. */
export function buildHomepagePayload(
  input: SalesSiteInput,
  copy: SalesCopy,
  directorName: string,
  palette: HeroPalette = heroPaletteFor({
    businessName: input.businessName,
    tagline: copy.tagline || input.tagline,
    strengths: input.strengths,
    tone: input.tone,
  })
): HomepagePayload {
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
    directorName: clean(directorName, 20),
    heroAccent: palette.accent,
    heroAccentInk: palette.accentInk,
    heroSoft: palette.soft,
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
  const director = clean(args.directorName ?? '', 20);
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
