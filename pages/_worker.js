/**
 * ABI 영업 사이트 호스팅 — Cloudflare Pages Functions (Advanced Mode).
 *
 * `_worker.js`는 Pages 프로젝트의 정적 루트에 두면 모든 요청을 이 모듈이 받는다.
 * (v5.9.6 — 계정 서브도메인 `…workers.dev`에 사용자 핸들이 노출되지 않도록
 *  Worker에서 Pages(`https://abi-biz.pages.dev`)로 옮겼다. KV 바인딩 이름은 `SITES`.)
 *
 *   POST /api/site          { html, cover? }            → { ok, id, url, key }
 *   PUT  /api/site/{id}     { html, cover?, key }       → { ok, id, url }
 *   GET  /api/site/{id}                                 → { ok, id, url, updatedAt, title }
 *   GET  /health                                        → { ok, kv }
 *   GET  /{id}                                          → 손님에게 보이는 가게 광고페이지
 *   GET  /{id}/cover                                    → 카톡·문자 미리보기 이미지 (1200×630)
 *   GET  /stock/{bakery|beauty|boutique|service}.webp   → v6.1 업종별 기본 사진 (정적 자산 — v6.2.2부터 새 페이지에는 쓰지 않음, 예전 페이지 호환용)
 *   GET  /stock/…gallery….webp / {subtype}.jpg / {subtype}.webp → v6.2.2 이전 버전 페이지 호환용 (더 이상 새 페이지에 넣지 않는다)
 *   GET  /                                              → 안내 페이지
 */
const MAX_HTML_BYTES = 900 * 1024;
const MAX_COVER_BYTES = 1_500 * 1024;
const DAILY_PUBLISH_LIMIT = 120;

/** v6.1 — 업종별 기본 사진 4종 + v6.2 갤러리 8종. v6.2.2 페이지에는 더 이상 쓰지 않지만(v6.2.2 = 본인 사진 + 글자형)
 * 예전에 발급된 KV 페이지들이 /stock/* 를 가리키므로 계속 서빙한다. */
const STOCK_TONES = ['bakery', 'beauty', 'boutique', 'service'];
const STOCK_FILES = new Set([
  ...STOCK_TONES.map((tone) => `${tone}.webp`),
  ...STOCK_TONES.map((tone) => `${tone}.jpg`),
  ...STOCK_TONES.flatMap((tone) => [`${tone}-gallery-1.webp`, `${tone}-gallery-2.webp`]),
]);

/**
 * 업종별 기본 사진을 돌려준다. 1순위는 같은 배포의 정적 자산(pages/stock/*.webp),
 * 없으면 KV `stock:<file>`(base64) 백업, 둘 다 없으면 null(→ 404).
 */
async function serveStock(request, env, path) {
  const match = path.match(/^\/stock\/([a-z0-9-]+\.(?:webp|jpg))$/);
  if (!match || !STOCK_FILES.has(match[1])) return null;
  const headers = {
    'content-type': match[1].endsWith('.jpg') ? 'image/jpeg' : 'image/webp',
    'cache-control': 'public, max-age=86400',
    'access-control-allow-origin': '*',
    'x-content-type-options': 'nosniff',
  };
  if (env.ASSETS && typeof env.ASSETS.fetch === 'function') {
    try {
      const asset = await env.ASSETS.fetch(request);
      if (asset && asset.ok) {
        return new Response(asset.body, { status: 200, headers });
      }
    } catch (error) {
      // 정적 자산 조회 실패 → KV 백업으로.
    }
  }
  try {
    const base64 = await env.SITES.get(`stock:${match[1]}`);
    if (base64) {
      const binary = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      return new Response(binary, { status: 200, headers });
    }
  } catch (error) {
    // KV 오류 → 404
  }
  return null;
}

const ID_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';
const ID_LENGTH = 8;

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
      'access-control-allow-headers': 'content-type',
      'cache-control': 'no-store',
      ...extra,
    },
  });
}

function fail(code, message, status = 400) {
  return json({ ok: false, code, message }, status);
}

function randomId() {
  const bytes = crypto.getRandomValues(new Uint8Array(ID_LENGTH));
  let out = '';
  for (const byte of bytes) out += ID_ALPHABET[byte % ID_ALPHABET.length];
  return out;
}

function randomKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function originOf(request) {
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

function titleOf(html, fallback) {
  const match = html.match(/<title[^>]*>([\s\S]{0,200}?)<\/title>/i);
  const title = match ? match[1].replace(/\s+/g, ' ').trim() : '';
  return title || fallback;
}

/** A cover data URL ("data:image/jpeg;base64,...") → { base64, mime, extension }. */
function parseDataUrl(value) {
  if (typeof value !== 'string') return null;
  const match = value.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) return null;
  const mime = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const base64 = match[2].replace(/\s+/g, '');
  return { mime, base64, extension: mime.split('/')[1] === 'jpeg' ? 'jpg' : mime.split('/')[1] };
}

/**
 * The shop page the owner already produced, plus the tags a link preview needs.
 * Only og:url / og:image / twitter:* are added; nothing the owner wrote is edited.
 */
function decorate(html, id, origin, hasCover, coverExtension, updatedAt) {
  const pageUrl = `${origin}/${id}`;
  const coverSuffix = coverExtension || 'jpg';
  // 그림이 바뀌면 카톡도 새로 읽도록 판올림 값을 주소에 붙인다.
  const coverUrl = `${pageUrl}/cover.${coverSuffix}${updatedAt ? `?v=${updatedAt}` : ''}`;
  // v6.1.1 — og:image는 언제나 딱 한 장.
  //   1) 페이지에 이미 og:image가 있으면(기본 사진 페이지의 stock/*.jpg) 그대로 대표로 둔다.
  //   2) 없으면(내 사진·글자만) 커버(있으면, 1200×630 JPEG) → 없으면 업종 기본 사진 JPEG.
  const hasOgImage = /<meta[^>]+property=["']og:image["']/i.test(html);
  // v6.2.2 — 본인 사진 + 텍스트만.
  //   1) 페이지에 이미 og:image가 있으면(예전 버전 페이지) 그대로 둔다.
  //   2) 사장님이 올린 사진이 있으면 그 커버(coverUrl, 1200×630 JPEG)를 쓴다.
  //   3) 올린 사진이 없으면 og:image 를 넣지 않는다 — 빵·국 같은 업종 기본 사진을 절대 끼워 넣지 않는다.
  const imageUrl = hasOgImage ? '' : hasCover ? coverUrl : '';
  const extra = [
    `<meta property="og:url" content="${pageUrl}" />`,
    imageUrl ? `<meta property="og:image" content="${imageUrl}" />` : '',
    // 1200×630 — 카카오톡 링크 미리보기 표준 비율(1.91:1).
    imageUrl ? '<meta property="og:image:width" content="1200" />' : '',
    imageUrl ? '<meta property="og:image:height" content="630" />' : '',
    imageUrl ? '<meta property="og:image:type" content="image/jpeg" />' : '',
    imageUrl ? `<meta property="og:image:alt" content="${titleOf(html, '가게 소개')} 대표 이미지" />` : '',
    imageUrl ? '<meta name="twitter:card" content="summary_large_image" />' : '',
    imageUrl ? `<meta name="twitter:image" content="${imageUrl}" />` : '',
    `<link rel="canonical" href="${pageUrl}" />`,
  ]
    .filter(Boolean)
    .join('\n');

  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, `${extra}\n</head>`);
  if (/<body[^>]*>/i.test(html)) return html.replace(/<body[^>]*>/i, (tag) => `${extra}\n${tag}`);
  return `${extra}\n${html}`;
}

async function readRecord(env, id) {
  const raw = await env.SITES.get(`site:${id}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function writeRecord(env, id, record) {
  // A shop page never changes on its own; 5 years is effectively permanent.
  await env.SITES.put(`site:${id}`, JSON.stringify(record), {
    metadata: { title: record.title, updatedAt: record.updatedAt },
  });
}

function todayKey(date) {
  return date.toISOString().slice(0, 10);
}

/** Coarse guard so one client cannot fill the free KV quota in an afternoon. */
async function withinDailyLimit(env, request, ctx) {
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const key = `rl:${ip}:${todayKey(new Date())}`;
  const current = Number((await env.SITES.get(key)) || '0');
  if (current >= DAILY_PUBLISH_LIMIT) return false;
  ctx.waitUntil(env.SITES.put(key, String(current + 1), { expirationTtl: 60 * 60 * 24 * 2 }));
  return true;
}

function landingPage(origin) {
  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>ABI — 1페이지 영업 사이트</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #F7F7F5;
    color: #111; font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif; }
  .card { background: #fff; border: 1px solid #EAEAE4; border-radius: 18px; padding: 40px 34px; max-width: 460px; margin: 24px; }
  .kicker { font-size: 9.5px; letter-spacing: 2.2px; font-weight: 700; color: #9A9AA0; }
  h1 { font-size: 26px; letter-spacing: -0.6px; margin: 14px 0 10px; }
  p { font-size: 14px; line-height: 1.8; color: #55555C; margin: 0; word-break: keep-all; }
  .line { height: 1px; background: #EFEFEB; margin: 22px 0; }
  code { font-size: 12px; color: #71717A; }
</style></head>
<body><div class="card">
  <div class="kicker">ABI · SALES SITE</div>
  <h1>가게 광고페이지 호스팅</h1>
  <p>ABI 앱의 영업본부장이 만든 1페이지 가게 광고페이지가 이 주소에서 열립니다.<br />
     손님께 보낸 링크는 이 화면이 아니라 <code>${origin}/{id}</code> 형태의 가게 페이지입니다.</p>
  <div class="line"></div>
  <p>문의: ABI 앱 → 영업사이트</p>
</div></body></html>`;
}

async function handlePublish(request, env, ctx, id, isUpdate) {
  if (!(await withinDailyLimit(env, request, ctx))) {
    return fail('rate_limited', '오늘 발급 가능한 링크 수를 넘었습니다. 내일 다시 시도해 주세요.', 429);
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return fail('bad_json', '요청을 읽지 못했습니다.');
  }

  const html = typeof payload?.html === 'string' ? payload.html : '';
  if (!html || html.length < 80 || !/<html|<body/i.test(html)) {
    return fail('bad_html', '광고페이지 내용이 비어 있습니다.');
  }
  if (new TextEncoder().encode(html).length > MAX_HTML_BYTES) {
    return fail('too_large', '광고페이지가 너무 큽니다. 사진을 줄여 다시 시도해 주세요.');
  }

  const cover = payload?.cover ? parseDataUrl(payload.cover) : null;
  if (payload?.cover && !cover) {
    return fail('bad_cover', '대표 이미지 형식을 읽지 못했습니다.');
  }
  if (cover && Math.ceil((cover.base64.length * 3) / 4) > MAX_COVER_BYTES) {
    return fail('cover_too_large', '대표 이미지가 너무 큽니다.');
  }

  const origin = originOf(request);
  const now = Date.now();
  const title = titleOf(html, 'ABI 영업 사이트');

  if (isUpdate) {
    const record = await readRecord(env, id);
    if (!record) return fail('not_found', '이미지를 찾지 못했습니다.', 404);
    const key = typeof payload?.key === 'string' ? payload.key : '';
    if (!key || (await sha256(key)) !== record.keyHash) {
      return fail('forbidden', '이 링크를 고칠 권한이 없습니다.', 403);
    }
    const next = {
      ...record,
      html,
      title,
      updatedAt: now,
      hasCover: cover ? true : record.hasCover,
      coverMime: cover ? cover.mime : record.coverMime,
      coverExtension: cover ? cover.extension : record.coverExtension,
    };
    await writeRecord(env, id, next);
    if (cover) await env.SITES.put(`cover:${id}`, cover.base64);
    return json({ ok: true, id, url: `${origin}/${id}`, title, updatedAt: now });
  }

  let newId = randomId();
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (!(await readRecord(env, newId))) break;
    newId = randomId();
  }
  const key = randomKey();
  const record = {
    html,
    title,
    createdAt: now,
    updatedAt: now,
    keyHash: await sha256(key),
    hasCover: Boolean(cover),
    coverMime: cover ? cover.mime : null,
    coverExtension: cover ? cover.extension : null,
  };
  await writeRecord(env, newId, record);
  if (cover) await env.SITES.put(`cover:${newId}`, cover.base64, { metadata: { mime: cover.mime } });

  return json({ ok: true, id: newId, url: `${origin}/${newId}`, key, title, createdAt: now });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
          'access-control-allow-headers': 'content-type',
          'access-control-max-age': '86400',
        },
      });
    }

    try {
      if (path === '/') {
        return new Response(landingPage(originOf(request)), {
          headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' },
        });
      }

      if (path === '/health') {
        // 모니터링용 — KV 바인딩이 붙었는지까지 확인한다.
        const probe = await env.SITES.get('health:probe');
        return json({ ok: true, service: 'abi-sites', kv: true, probe: probe ?? null, now: Date.now() });
      }

      if (path === '/robots.txt') {
        return new Response('User-agent: *\nAllow: /\n', {
          headers: { 'content-type': 'text/plain; charset=utf-8' },
        });
      }

      if (path.startsWith('/stock/')) {
        const stock = await serveStock(request, env, path);
        if (stock) return stock;
        return fail('not_found', '사진을 찾지 못했습니다.', 404);
      }

      if (path === '/api/site') {
        if (request.method !== 'POST') return fail('method', 'POST만 받습니다.', 405);
        return await handlePublish(request, env, ctx, null, false);
      }

      const apiMatch = path.match(/^\/api\/site\/([a-z0-9]{6,16})$/);
      if (apiMatch) {
        const id = apiMatch[1];
        if (request.method === 'PUT') return await handlePublish(request, env, ctx, id, true);
        if (request.method !== 'GET') return fail('method', '지원하지 않는 요청입니다.', 405);
        const record = await readRecord(env, id);
        if (!record) return json({ ok: false, code: 'not_found' }, 404);
        return json({
          ok: true,
          id,
          url: `${originOf(request)}/${id}`,
          title: record.title,
          hasCover: Boolean(record.hasCover),
          updatedAt: record.updatedAt,
        });
      }

      const coverMatch = path.match(/^\/([a-z0-9]{6,16})\/cover(?:\.(?:jpg|png|webp))?$/);
      if (coverMatch) {
        const id = coverMatch[1];
        const base64 = await env.SITES.get(`cover:${id}`);
        const record = await readRecord(env, id);
        if (!base64 || !record) return new Response('not found', { status: 404 });
        const binary = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
        return new Response(binary, {
          headers: {
            'content-type': record.coverMime || 'image/jpeg',
            'cache-control': 'public, max-age=86400, immutable',
            'x-content-type-options': 'nosniff',
          },
        });
      }

      const pageMatch = path.match(/^\/([a-z0-9]{6,16})$/);
      if (pageMatch) {
        const id = pageMatch[1];
        const record = await readRecord(env, id);
        if (!record) {
          return new Response(
            '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8" /><title>페이지를 찾을 수 없습니다</title></head><body style="font-family:sans-serif;padding:40px;text-align:center;color:#111"><h1 style="font-size:18px">페이지를 찾을 수 없습니다</h1><p style="color:#777;font-size:14px">주소가 바뀌었거나 삭제된 광고페이지입니다.</p></body></html>',
            { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } }
          );
        }
        const html = decorate(record.html, id, originOf(request), record.hasCover, record.coverExtension || 'jpg', record.updatedAt);
        return new Response(html, {
          headers: {
            'content-type': 'text/html; charset=utf-8',
            'cache-control': 'public, max-age=120, s-maxage=300',
            'x-content-type-options': 'nosniff',
          },
        });
      }

      return fail('not_found', '주소를 찾지 못했습니다.', 404);
    } catch (error) {
      return fail('server', error instanceof Error ? error.message : '호스팅 오류', 500);
    }
  },
};
