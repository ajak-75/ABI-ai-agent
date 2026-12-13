import type { CompanyProfile } from '../store/types';

/**
 * 구글 계정에 묶기 — 순수 모델.
 *
 * 처음엔 로그인 없이 쓰고, 홈페이지 링크를 처음 만든 뒤 한 번만 묻는다.
 * 묶으면 가게 정보와 홈페이지 주인 열쇠를 본인 계정 행에만 보관해,
 * 폰을 바꾸거나 앱을 지워도 되찾을 수 있게 한다.
 */

/** 기존 komi-diary 프로젝트 재사용. 공개 주소라 앱에 넣어도 된다. */
export const SUPABASE_URL = 'https://uueoscrzsypdgljelghf.supabase.co';

/** 구글 로그인 후 앱으로 돌아오는 주소. Supabase 허용 목록에 넣어야 한다. */
export const AUTH_REDIRECT_URL = 'ajakagent://auth-callback';

export type AccountLinkState = 'unlinked' | 'linking' | 'linked' | 'dismissed';

/**
 * 홈페이지 링크를 처음 만든 뒤 묻는 카드의 표시 여부.
 * 이미 묶었거나 "나중에"를 눌렀으면 다시 조르지 않는다.
 */
export function shouldShowLinkPrompt(args: {
  linked: boolean;
  dismissed: boolean;
  hasPublishedHomepage: boolean;
}): boolean {
  return args.hasPublishedHomepage && !args.linked && !args.dismissed;
}

export interface AccountBackup {
  version: 1;
  savedAt: number;
  directorName: string;
  profile: {
    companyName: string;
    ownerName: string;
    industry: string;
    rules: string;
    tagline: string;
    strengths: string[];
    phone: string;
    kakao: string;
    naver: string;
    booking: string;
    tone: CompanyProfile['tone'];
  };
  homepage: {
    slug: string;
    url: string;
    /** 홈페이지 수정·예약 확인 열쇠. 본인 행에만 보관한다. */
    ownerToken: string;
  } | null;
}

function clean(value: unknown, limit: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, limit) : '';
}

/** 옛 기본 이름이 보관 자료에 남아 있으면 아비로 되찾는다. */
function cleanDirectorName(value: unknown): string {
  const name = clean(value, 20);
  return name === '민수' ? '아비' : name;
}

export function buildAccountBackup(args: {
  profile: CompanyProfile;
  directorName: string;
  homepage: { slug: string; url: string; ownerToken: string } | null;
  now?: number;
}): AccountBackup {
  const { profile } = args;
  return {
    version: 1,
    savedAt: args.now ?? Date.now(),
    directorName: cleanDirectorName(args.directorName),
    profile: {
      companyName: clean(profile.companyName, 60),
      ownerName: clean(profile.ownerName, 40),
      industry: clean(profile.industry, 60),
      rules: typeof profile.rules === 'string' ? profile.rules.slice(0, 2000) : '',
      tagline: clean(profile.tagline, 120),
      strengths: (profile.strengths ?? []).map((item) => clean(item, 80)).filter(Boolean).slice(0, 5),
      phone: clean(profile.phone, 30),
      kakao: clean(profile.kakao, 200),
      naver: clean(profile.naver, 200),
      booking: clean(profile.booking, 200),
      tone: profile.tone,
    },
    homepage:
      args.homepage && args.homepage.slug && args.homepage.ownerToken
        ? {
            slug: clean(args.homepage.slug, 80),
            url: clean(args.homepage.url, 300),
            ownerToken: args.homepage.ownerToken,
          }
        : null,
  };
}

const TONES: Array<CompanyProfile['tone']> = ['store', 'teacher', 'b2b', 'pro'];

/** 서버에서 받은 꾸러미를 믿지 않고 모양을 확인한 뒤에만 쓴다. */
export function parseAccountBackup(raw: unknown): AccountBackup | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  if (data.version !== 1) return null;
  const profile = (data.profile ?? {}) as Record<string, unknown>;
  const homepageRaw = data.homepage as Record<string, unknown> | null | undefined;
  const tone = TONES.includes(profile.tone as CompanyProfile['tone'])
    ? (profile.tone as CompanyProfile['tone'])
    : 'store';
  return {
    version: 1,
    savedAt: typeof data.savedAt === 'number' ? data.savedAt : 0,
    directorName: cleanDirectorName(data.directorName),
    profile: {
      companyName: clean(profile.companyName, 60),
      ownerName: clean(profile.ownerName, 40),
      industry: clean(profile.industry, 60),
      rules: typeof profile.rules === 'string' ? profile.rules.slice(0, 2000) : '',
      tagline: clean(profile.tagline, 120),
      strengths: Array.isArray(profile.strengths)
        ? profile.strengths.map((item) => clean(item, 80)).filter(Boolean).slice(0, 5)
        : [],
      phone: clean(profile.phone, 30),
      kakao: clean(profile.kakao, 200),
      naver: clean(profile.naver, 200),
      booking: clean(profile.booking, 200),
      tone,
    },
    homepage:
      homepageRaw && typeof homepageRaw.slug === 'string' && typeof homepageRaw.ownerToken === 'string'
        ? {
            slug: clean(homepageRaw.slug, 80),
            url: clean(homepageRaw.url, 300),
            ownerToken: homepageRaw.ownerToken,
          }
        : null,
  };
}

/** 복구할 때 가게 정보에 덮어쓸 값. 기기 안 사진 주소는 복구 대상이 아니다. */
export function profilePatchFromBackup(backup: AccountBackup): Partial<CompanyProfile> {
  return { ...backup.profile };
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

/** 딥링크로 돌아온 주소에서 토큰을 꺼낸다. 취소·오류면 이유를 돌려준다. */
export function parseAuthRedirect(
  url: string,
  now: number = Date.now()
): { tokens: AuthTokens } | { error: string } {
  const hashIndex = url.indexOf('#');
  const queryIndex = url.indexOf('?');
  const params = new URLSearchParams(
    hashIndex >= 0 ? url.slice(hashIndex + 1) : queryIndex >= 0 ? url.slice(queryIndex + 1) : ''
  );
  const error = params.get('error_description') || params.get('error');
  if (error) return { error };
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (!accessToken || !refreshToken) return { error: 'no_tokens' };
  const expiresIn = Number(params.get('expires_in') ?? '3600');
  return {
    tokens: {
      accessToken,
      refreshToken,
      expiresAt: now + (Number.isFinite(expiresIn) ? expiresIn : 3600) * 1000,
    },
  };
}

export function googleAuthorizeUrl(): string {
  const params = new URLSearchParams({
    provider: 'google',
    redirect_to: AUTH_REDIRECT_URL,
  });
  return `${SUPABASE_URL}/auth/v1/authorize?${params.toString()}`;
}
