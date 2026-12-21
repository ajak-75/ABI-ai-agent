/**
 * ABI 영업 사이트 호스팅 클라이언트 (v4.2).
 *
 * 앱이 만든 1페이지 가게 광고페이지를 실제 https 주소로 띄운다. 호스팅은
 * Cloudflare Pages + KV 하나로 돌아가고(pages/ 폴더의 `_worker.js`), 이 파일은
 * 그 API만 부른다. 서버가 응답하지 않으면 링크를 지어내지 않고 실패를 그대로 돌려주어
 * 화면이 [링크 발급(다시 시도)]를 띄울 수 있게 한다.
 */

/** 배포된 호스팅 주소. pages/ 폴더의 `_worker.js`가 이 주소로 뜬다. */
export const SALES_SITE_HOST = 'https://abi-biz.pages.dev';

export interface HostedSite {
  ok: true;
  /** 짧은 주소 키 — https://…/{id} */
  id: string;
  url: string;
  /** 첫 발급 때만 온다. 같은 주소를 고칠 때 쓴다. */
  key: string | null;
  updatedAt: number;
}

export interface HostingFailure {
  ok: false;
  message: string;
  /** false면 같은 요청을 그대로 다시 보내도 결과가 같다(입력이 잘못됨). */
  retriable: boolean;
  code: string;
}

export type HostingOutcome = HostedSite | HostingFailure;

export interface PublishInput {
  html: string;
  /** 카톡·문자 미리보기 이미지 (data:image/jpeg;base64,…) */
  cover?: string | null;
  /** 이미 발급받은 링크를 고칠 때 */
  hostId?: string | null;
  hostKey?: string | null;
}

const PUBLISH_TIMEOUT_MS = 25000;

const MESSAGES: Record<string, string> = {
  rate_limited: '오늘 발급할 수 있는 링크 수를 넘었습니다. 내일 다시 시도해 주세요.',
  too_large: '광고페이지가 너무 큽니다. 대표 사진을 줄인 뒤 다시 시도해 주세요.',
  cover_too_large: '대표 이미지가 너무 큽니다. 다른 사진으로 다시 시도해 주세요.',
  bad_html: '광고페이지 내용이 비어 있어 링크를 만들지 못했습니다.',
  bad_cover: '대표 이미지 형식을 읽지 못했습니다.',
  bad_json: '요청을 보내지 못했습니다. 다시 시도해 주세요.',
  forbidden: '이 링크를 고칠 권한이 없습니다. 새 링크로 다시 발급해 주세요.',
  not_found: '링크를 찾지 못했습니다. 새 링크로 다시 발급해 주세요.',
};

/** "https://abi-biz.pages.dev/k7m2p9qd" → "abi-biz.pages.dev/k7m2p9qd" (화면 표시용). */
export function prettyUrl(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/+$/, '');
}

export function isHostedUrl(url: string | undefined | null): boolean {
  return typeof url === 'string' && /^https:\/\/[^\s]+\.[^\s]+/.test(url);
}

/**
 * Publishes (or updates) one shop page. Never throws: a network failure comes
 * back as `retriable: true` so the screen can offer the retry button.
 */
export async function publishSalesSite(input: PublishInput): Promise<HostingOutcome> {
  const isUpdate = Boolean(input.hostId && input.hostKey);
  const endpoint = isUpdate
    ? `${SALES_SITE_HOST}/api/site/${input.hostId}`
    : `${SALES_SITE_HOST}/api/site`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PUBLISH_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: isUpdate ? 'PUT' : 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        html: input.html,
        cover: input.cover ?? undefined,
        ...(isUpdate ? { key: input.hostKey } : {}),
      }),
      signal: controller.signal,
    });

    const text = await response.text();
    let body: Record<string, unknown> | null = null;
    try {
      body = JSON.parse(text) as Record<string, unknown>;
    } catch {
      body = null;
    }

    if (response.ok && body && body.ok === true && typeof body.url === 'string') {
      return {
        ok: true,
        id: String(body.id ?? ''),
        url: body.url,
        key: typeof body.key === 'string' ? body.key : null,
        updatedAt: typeof body.updatedAt === 'number' ? body.updatedAt : Date.now(),
      };
    }

    const code = typeof body?.code === 'string' ? body.code : `http_${response.status}`;
    return {
      ok: false,
      code,
      message:
        MESSAGES[code] ??
        (typeof body?.message === 'string' && body.message.length > 0
          ? body.message
          : '링크를 발급하지 못했습니다. 잠시 뒤 다시 시도해 주세요.'),
      retriable: code !== 'forbidden' && code !== 'not_found' && code !== 'bad_html',
    };
  } catch {
    return {
      ok: false,
      code: 'offline',
      message: '인터넷에 연결되지 않아 링크를 발급하지 못했습니다. 연결되면 다시 시도해 주세요.',
      retriable: true,
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Is this published link still live? Used by the “열어보기” hint. */
export async function checkHostedSite(
  hostId: string
): Promise<{ ok: boolean; url?: string; updatedAt?: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(`${SALES_SITE_HOST}/api/site/${hostId}`, {
      signal: controller.signal,
    });
    if (!response.ok) return { ok: false };
    const body = (await response.json()) as Record<string, unknown>;
    return {
      ok: body?.ok === true,
      url: typeof body?.url === 'string' ? body.url : undefined,
      updatedAt: typeof body?.updatedAt === 'number' ? body.updatedAt : undefined,
    };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}
