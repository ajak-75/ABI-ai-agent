import { customerText } from '../docs/salesTemplate';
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
  /** 손님 화면에 본부장을 내세우지 않는다. 구서버 호환용으로 빈 값만 보낸다. */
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

/** 앱에서 만든 문구를 서버가 그대로 렌더링할 수 있는 작은 꾸러미로 바꾼다. */
export function buildHomepagePayload(
  input: SalesSiteInput,
  copy: SalesCopy,
  // 옛 호출 호환용. 손님 화면에는 본부장을 내세우지 않아 쓰지 않는다.
  _directorName: string,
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
    headline: clean(customerText(copy.headline) || input.businessName, 60),
    tagline: clean(customerText(copy.tagline) || customerText(input.tagline), 100),
    intro: clean(customerText(copy.intro), 240),
    strengths: copy.strengths
      .map((item) => ({
        title: clean(customerText(item.title), 60),
        body: clean(customerText(item.body), 140),
      }))
      .filter((item) => item.title)
      .slice(0, 3),
    closing: clean(customerText(copy.closing), 120),
    phone: clean(input.phone, 30),
    kakao: clean(input.kakao, 160),
    naver: clean(input.naver, 200),
    tone: input.tone,
    // 구서버도 본부장 줄을 그리지 않게 비워 보낸다. 손님을 맞는 건 가게다.
    directorName: '',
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
  // 손님에게 보내는 인사말이다. 본부장이 아니라 가게가 인사한다.
  const lines = [`안녕하세요, ${shop}입니다.`];
  const tagline = clean(customerText(args.tagline ?? ''), 100);
  if (tagline) lines.push(tagline);
  lines.push('홈페이지에서 소개를 보고 예약하실 수 있습니다.', args.url);
  return lines.join('\n');
}

/**
 * 손님에게 보내는 문자 본문. 사진이 붙으면 사진 문자(MMS)가 되고,
 * 사진이 안 붙어도 이 본문의 링크만으로 홈페이지를 열 수 있다.
 * 손님을 맞는 건 가게다 — 본부장 이야기는 넣지 않는다.
 */
export function homepageSmsMessage(args: {
  businessName: string;
  url: string;
  /** 예약 손님에게 보낼 때 true — 예약 확인 한 줄이 들어간다. */
  reservation?: boolean;
}): string {
  const shop = clean(args.businessName, 40) || '내 가게';
  const lines = args.reservation
    ? [`안녕하세요, ${shop}입니다. 예약 확인했어요.`]
    : [`안녕하세요, ${shop}입니다.`, '홈페이지에서 소개를 보고 예약하실 수 있습니다.'];
  lines.push(args.url);
  return lines.join('\n');
}

/**
 * 카톡은 복사 기능이다 (사용자 결정 2026-12-13).
 * "홈페이지 링크 카카오톡으로 보내기"를 누르면 인사말+홈페이지 링크가 복사되고
 * 이 안내가 뜬다. 공유창은 열지 않는다.
 */
export const KAKAO_COPY_NOTICE = '복사했어요. 카톡에 붙여넣어주세요.';

/**
 * 문자 바로 보내기가 안 됐을 때 사장님께 보여줄 쉬운 말.
 * 이유는 알리고, 이어서 문자 화면 방식으로 보낼 수 있게 한다.
 */
export function directSmsFailureMessage(code: string): string {
  switch (code) {
    case 'sms_permission_denied':
      return '문자 허용이 안 됐어요.';
    case 'sms_no_service':
      return '전파가 안 잡혀 문자를 바로 못 보냈어요.';
    case 'sms_radio_off':
      return '비행기 모드라 문자를 바로 못 보냈어요.';
    case 'sms_limit_exceeded':
      return '문자를 너무 많이 보내 잠시 막혔어요.';
    case 'sms_timeout':
      return '문자 발송 확인이 늦어지고 있어요.';
    case 'sms_unavailable':
      return '이 폰에서는 문자를 바로 보낼 수 없어요.';
    default:
      return '문자를 바로 보내지 못했어요.';
  }
}

/** 문자 보낼 번호만 남긴다. 하이픈·공백은 지운다. */
export function normalizeSmsPhone(phone: string): string {
  return phone.replace(/[^0-9+]/g, '');
}

/**
 * 사진 첨부가 안 될 때 쓰는 예비 길 — 문자 화면을 열고 본문(링크 포함)만 채운다.
 * Android와 iOS 모두 sms: 주소의 body를 읽는다.
 */
export function smsComposeUrl(phone: string, body: string): string {
  const number = normalizeSmsPhone(phone);
  return `sms:${number}?body=${encodeURIComponent(body)}`;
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
