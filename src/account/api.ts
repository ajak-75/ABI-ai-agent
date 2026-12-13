import { Linking, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

import { readHomepageOwnerToken, saveHomepageOwnerToken } from '../homepage/api';
import { getStore, loadDirector, loadProfile, saveProfile } from '../store';
import { SETTING_KEYS } from '../store/types';
import type { DocumentMeta } from '../store/types';
import {
  AUTH_REDIRECT_URL,
  SUPABASE_URL,
  buildAccountBackup,
  googleAuthorizeUrl,
  parseAccountBackup,
  parseAuthRedirect,
  profilePatchFromBackup,
} from './model';
import type { AccountBackup, AuthTokens } from './model';

export * from './model';

/**
 * 공개용 anon 키. 비밀키가 아니다 — 실제 접근은 로그인한 본인 JWT와
 * 서버 RLS(본인 행만)가 막는다. KOMI-Diary 웹에도 같은 키가 실려 있다.
 */
const SUPABASE_ANON_KEY = 'sb_publishable_GgciQwoh1RT6W0DRZk3MMQ__3T3tFTv';

const SESSION_KEY = 'abi.account.session';

export class AccountError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AccountError';
  }
}

interface Session extends AuthTokens {
  email: string;
}

function webStorage(): Storage | null {
  try {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

async function readSession(): Promise<Session | null> {
  const web = webStorage();
  const raw = web
    ? web.getItem(SESSION_KEY)
    : (await SecureStore.isAvailableAsync().catch(() => false))
      ? await SecureStore.getItemAsync(SESSION_KEY).catch(() => null)
      : null;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Session;
    return parsed.accessToken && parsed.refreshToken ? parsed : null;
  } catch {
    return null;
  }
}

async function saveSession(session: Session | null): Promise<void> {
  const web = webStorage();
  if (web) {
    if (session) web.setItem(SESSION_KEY, JSON.stringify(session));
    else web.removeItem(SESSION_KEY);
    return;
  }
  try {
    if (!(await SecureStore.isAvailableAsync())) return;
    if (session) {
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session), {
        keychainAccessible: SecureStore.WHEN_UNLOCKED,
      });
    } else {
      await SecureStore.deleteItemAsync(SESSION_KEY);
    }
  } catch {
    // 세션 저장 실패로 앱 사용을 막지 않는다. 다음에 다시 묶으면 된다.
  }
}

export async function linkedAccountEmail(): Promise<string | null> {
  const session = await readSession();
  return session?.email || null;
}

async function fetchJson(path: string, init: RequestInit, timeoutMs = 20_000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${SUPABASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
    const text = await response.text();
    let json: unknown = null;
    try {
      json = text ? (JSON.parse(text) as unknown) : null;
    } catch {
      json = null;
    }
    if (!response.ok) {
      throw new AccountError(`서버 응답 ${response.status}`);
    }
    return json;
  } catch (caught) {
    if (caught instanceof AccountError) throw caught;
    throw new AccountError('인터넷 연결을 확인해주세요.');
  } finally {
    clearTimeout(timer);
  }
}

/** 만료됐으면 새로 고친 세션을 돌려준다. 실패하면 null(앱은 그대로 쓴다). */
async function freshSession(): Promise<Session | null> {
  const session = await readSession();
  if (!session) return null;
  if (session.expiresAt > Date.now() + 60_000) return session;
  try {
    const json = (await fetchJson('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: session.refreshToken }),
    })) as { access_token?: string; refresh_token?: string; expires_in?: number };
    if (!json.access_token || !json.refresh_token) return null;
    const next: Session = {
      accessToken: json.access_token,
      refreshToken: json.refresh_token,
      expiresAt: Date.now() + (json.expires_in ?? 3600) * 1000,
      email: session.email,
    };
    await saveSession(next);
    return next;
  } catch {
    return null;
  }
}

async function fetchUser(session: Session): Promise<{ id: string; email: string }> {
  const json = (await fetchJson('/auth/v1/user', {
    method: 'GET',
    headers: { Authorization: `Bearer ${session.accessToken}` },
  })) as { id?: string; email?: string };
  if (!json.id) throw new AccountError('계정 확인이 안 됐어요.');
  return { id: json.id, email: json.email ?? '' };
}

/**
 * 구글 로그인 — 브라우저로 나가고 딥링크로 돌아온다.
 * 취소하면 조용히 null을 돌려주고 앱 사용은 막지 않는다.
 */
export async function signInWithGoogle(): Promise<Session | null> {
  const tokens = await new Promise<AuthTokens | null>((resolve) => {
    let settled = false;
    const finish = (value: AuthTokens | null) => {
      if (settled) return;
      settled = true;
      subscription.remove();
      clearTimeout(timer);
      resolve(value);
    };
    const subscription = Linking.addEventListener('url', ({ url }) => {
      if (!url.startsWith(AUTH_REDIRECT_URL)) return;
      const parsed = parseAuthRedirect(url);
      finish('tokens' in parsed ? parsed.tokens : null);
    });
    const timer = setTimeout(() => finish(null), 5 * 60_000);
    Linking.openURL(googleAuthorizeUrl()).catch(() => finish(null));
  });
  if (!tokens) return null;
  const session: Session = { ...tokens, email: '' };
  const user = await fetchUser(session);
  session.email = user.email;
  await saveSession(session);
  const store = await getStore();
  await store.setSetting(SETTING_KEYS.accountLinkedEmail, user.email);
  return session;
}

async function collectBackup(): Promise<AccountBackup> {
  const store = await getStore();
  const profile = await loadProfile();
  const director = await loadDirector();
  const docs = await store.listDocuments('sales_page');
  const published = docs.find((doc) => doc.meta.publishedSlug);
  const ownerToken = await readHomepageOwnerToken();
  return buildAccountBackup({
    profile,
    directorName: director?.name ?? '',
    homepage:
      published?.meta.publishedSlug && ownerToken
        ? {
            slug: published.meta.publishedSlug,
            url: published.meta.publishedUrl ?? '',
            ownerToken,
          }
        : null,
  });
}

async function upsertBackup(session: Session, userId: string, backup: AccountBackup): Promise<void> {
  await fetchJson('/rest/v1/abi_account_backups', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify({
      user_id: userId,
      payload: backup,
      updated_at: new Date().toISOString(),
    }),
  });
}

async function fetchBackup(session: Session): Promise<AccountBackup | null> {
  const json = (await fetchJson('/rest/v1/abi_account_backups?select=payload&limit=1', {
    method: 'GET',
    headers: { Authorization: `Bearer ${session.accessToken}` },
  })) as Array<{ payload?: unknown }>;
  if (!Array.isArray(json) || json.length === 0) return null;
  return parseAccountBackup(json[0]?.payload);
}

/**
 * 묶기: 로그인 → 지금 자료를 본인 행에 보관.
 * 서버에 이미 보관된 자료가 있고 이 폰이 비어 있으면 복구가 먼저다.
 */
export async function linkGoogleAccount(): Promise<
  | { status: 'linked'; email: string }
  | { status: 'cancelled' }
  | { status: 'restored'; email: string }
> {
  const session = await signInWithGoogle();
  if (!session) return { status: 'cancelled' };
  const user = await fetchUser(session);
  const existing = await fetchBackup(session).catch(() => null);
  const profile = await loadProfile();
  const localEmpty = !profile.companyName.trim();
  if (existing && localEmpty) {
    await applyBackup(existing);
    return { status: 'restored', email: user.email };
  }
  await upsertBackup(session, user.id, await collectBackup());
  return { status: 'linked', email: user.email };
}

/** 이미 묶인 상태면 최신 자료로 다시 보관한다. 실패해도 조용히 넘어간다. */
export async function syncAccountBackup(): Promise<void> {
  try {
    const session = await freshSession();
    if (!session) return;
    const user = await fetchUser(session);
    await upsertBackup(session, user.id, await collectBackup());
  } catch {
    // 백업 실패로 홈페이지 만들기를 막지 않는다.
  }
}

async function applyBackup(backup: AccountBackup): Promise<void> {
  await saveProfile(profilePatchFromBackup(backup));
  const store = await getStore();
  if (backup.directorName) {
    await store.setSetting(SETTING_KEYS.directorName, backup.directorName);
    const director = await loadDirector();
    if (director && director.name !== backup.directorName) {
      await store.updateStaff(director.id, { name: backup.directorName });
    }
  }
  if (backup.homepage) {
    await saveHomepageOwnerToken(backup.homepage.ownerToken);
    const docs = await store.listDocuments('sales_page');
    const existing = docs.find((doc) => doc.meta.publishedSlug === backup.homepage?.slug);
    const meta: DocumentMeta = {
      topic: backup.profile.companyName || '내 가게',
      businessName: backup.profile.companyName,
      tagline: backup.profile.tagline,
      strengths: backup.profile.strengths,
      phone: backup.profile.phone,
      kakao: backup.profile.kakao,
      naver: backup.profile.naver,
      booking: backup.profile.booking,
      tone: backup.profile.tone,
      heroMode: 'auto',
      publishedSlug: backup.homepage.slug,
      publishedUrl: backup.homepage.url,
      publishedAt: backup.savedAt || Date.now(),
    };
    if (existing) {
      await store.updateDocument(existing.id, { meta: { ...existing.meta, ...meta } });
    } else {
      await store.createDocument({
        kind: 'sales_page',
        title: backup.profile.companyName || '내 가게 홈페이지',
        text: '',
        html: '',
        staffId: null,
        staffName: backup.directorName || null,
        meta,
      });
    }
  }
}

/** 새 폰 복구: 로그인하면 보관된 자료를 이 폰으로 되돌린다. */
export async function restoreFromGoogleAccount(): Promise<
  | { status: 'restored'; email: string }
  | { status: 'empty'; email: string }
  | { status: 'cancelled' }
> {
  const session = (await freshSession()) ?? (await signInWithGoogle());
  if (!session) return { status: 'cancelled' };
  const user = await fetchUser(session);
  const backup = await fetchBackup(session);
  if (!backup) {
    // 보관된 게 없으면 지금 자료를 묶어둔다.
    await upsertBackup(session, user.id, await collectBackup());
    return { status: 'empty', email: user.email };
  }
  await applyBackup(backup);
  return { status: 'restored', email: user.email };
}

export async function isLinkPromptDismissed(): Promise<boolean> {
  const store = await getStore();
  return (await store.getSetting(SETTING_KEYS.accountLinkDismissed)) === '1';
}

export async function dismissLinkPrompt(): Promise<void> {
  const store = await getStore();
  await store.setSetting(SETTING_KEYS.accountLinkDismissed, '1');
}
