import { Platform } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as SecureStore from 'expo-secure-store';

import {
  ABI_HOME_FUNCTION_URL,
  KAKAO_COPY_NOTICE,
  homepageShareMessage,
  reservationEndpointForSlug,
} from './model';
import type {
  HomepagePayload,
  HomepageReservation,
  PublishedHomepage,
  ReservationStatus,
} from './model';

export * from './model';

const OWNER_TOKEN_KEY = 'abi.home.ownerToken';

export class HomepageError extends Error {
  readonly status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'HomepageError';
    this.status = status;
  }
}

function webStorage(): Storage | null {
  try {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

async function readOwnerToken(): Promise<string | null> {
  const web = webStorage();
  if (web) return web.getItem(OWNER_TOKEN_KEY);
  try {
    if (!(await SecureStore.isAvailableAsync())) return null;
    return await SecureStore.getItemAsync(OWNER_TOKEN_KEY);
  } catch {
    return null;
  }
}

async function saveOwnerToken(token: string): Promise<void> {
  const web = webStorage();
  if (web) {
    web.setItem(OWNER_TOKEN_KEY, token);
    return;
  }
  try {
    if (await SecureStore.isAvailableAsync()) {
      await SecureStore.setItemAsync(OWNER_TOKEN_KEY, token, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED,
      });
    }
  } catch {
    // 링크는 이미 만들어졌으므로 저장 실패로 흐름을 막지 않는다.
  }
}

/** 구글 계정에 묶을 때 주인 열쇠를 보관·복구하기 위한 통로. */
export async function readHomepageOwnerToken(): Promise<string | null> {
  return readOwnerToken();
}

export async function saveHomepageOwnerToken(token: string): Promise<void> {
  await saveOwnerToken(token);
}

async function requestJson<T>(
  path: string,
  init: RequestInit,
  timeoutMs = 45_000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${ABI_HOME_FUNCTION_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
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
      const serverMessage =
        json && typeof json === 'object' && 'error' in json
          ? String((json as { error?: unknown }).error ?? '')
          : '';
      if (response.status === 404 || response.status === 501) {
        throw new HomepageError(
          '홈페이지 주소 준비가 아직 안 끝났어요. 준비가 끝나면 이 버튼 하나로 바로 보낼 수 있어요.',
          response.status
        );
      }
      if (response.status === 401 || response.status === 403) {
        throw new HomepageError(
          '이 홈페이지의 주인 확인이 안 돼요. 처음 만든 폰에서 다시 열어주세요.',
          response.status
        );
      }
      throw new HomepageError(
        serverMessage || '홈페이지 주소를 만들지 못했어요. 잠시 후 다시 눌러주세요.',
        response.status
      );
    }
    return json as T;
  } catch (caught) {
    if (caught instanceof HomepageError) throw caught;
    throw new HomepageError('인터넷 연결을 확인하고 다시 눌러주세요.');
  } finally {
    clearTimeout(timer);
  }
}

interface PublishResponse extends PublishedHomepage {
  ownerToken?: string;
}

export async function publishHomepage(args: {
  slug?: string;
  payload: HomepagePayload;
  photoDataUrl?: string | null;
  ogImageDataUrl?: string | null;
  /** 자동 카드로 되돌릴 때 서버에 올라간 대표 사진을 내린다. */
  clearPhoto?: boolean;
}): Promise<PublishedHomepage> {
  const ownerToken = await readOwnerToken();
  const result = await requestJson<PublishResponse>('/api/publish', {
    method: 'POST',
    body: JSON.stringify({
      slug: args.slug || undefined,
      ownerToken: ownerToken || undefined,
      payload: args.payload,
      photoDataUrl: args.photoDataUrl || undefined,
      ogImageDataUrl: args.ogImageDataUrl || undefined,
      clearPhoto: args.clearPhoto || undefined,
    }),
  });
  if (result.ownerToken) await saveOwnerToken(result.ownerToken);
  return {
    slug: result.slug,
    url: result.url,
    photoUrl: result.photoUrl ?? null,
    ogImageUrl: result.ogImageUrl ?? null,
    reservationEndpoint: result.reservationEndpoint || reservationEndpointForSlug(result.slug),
  };
}

async function ownerHeaders(): Promise<Record<string, string>> {
  const ownerToken = await readOwnerToken();
  if (!ownerToken) {
    throw new HomepageError('예약 확인 열쇠가 이 폰에 없어요. 처음 만든 폰에서 열어주세요.');
  }
  return { Authorization: `Bearer ${ownerToken}` };
}

export async function listHomepageReservations(
  slug: string
): Promise<HomepageReservation[]> {
  const result = await requestJson<{ reservations: HomepageReservation[] }>(
    `/api/reservations?slug=${encodeURIComponent(slug)}`,
    { method: 'GET', headers: await ownerHeaders() },
    20_000
  );
  return Array.isArray(result.reservations) ? result.reservations : [];
}

export async function updateHomepageReservationStatus(args: {
  slug: string;
  reservationId: string;
  status: ReservationStatus;
}): Promise<HomepageReservation> {
  const result = await requestJson<{ reservation: HomepageReservation }>(
    `/api/reservations/${encodeURIComponent(args.reservationId)}`,
    {
      method: 'PATCH',
      headers: await ownerHeaders(),
      body: JSON.stringify({ slug: args.slug, status: args.status }),
    },
    20_000
  );
  return result.reservation;
}

/**
 * 카톡은 복사 기능이다 (사용자 결정 2026-12-13).
 * 인사말+홈페이지 링크를 복사하고 안내 문구를 돌려준다. 공유창은 열지 않는다.
 */
export async function copyHomepageLinkForKakao(args: {
  businessName: string;
  tagline?: string;
  directorName?: string;
  url: string;
}): Promise<string> {
  await Clipboard.setStringAsync(homepageShareMessage(args));
  return KAKAO_COPY_NOTICE;
}
