// ABI 한장 홈페이지 + 예약 서버
// 공개 홈페이지와 예약 접수는 누구나 열 수 있고, 수정·예약 확인은
// 앱이 보관한 주인 열쇠(owner token)가 맞아야만 됩니다.

import { withSupabase } from 'npm:@supabase/server@^1';

type JsonRecord = Record<string, unknown>;

interface HomepagePayload {
  businessName: string;
  headline: string;
  tagline: string;
  intro: string;
  strengths: Array<{ title: string; body: string }>;
  closing: string;
  phone: string;
  kakao: string;
  naver: string;
  tone: string;
  directorName: string;
  heroAccent: string;
  heroAccentInk: string;
  heroSoft: string;
}

interface SiteRow {
  id: string;
  slug: string;
  owner_token_hash: string;
  payload: HomepagePayload;
  photo_url: string | null;
  og_image_url: string | null;
}

const MAX_BODY_BYTES = 8_500_000;
const MAX_IMAGE_BYTES = 5_242_880;
const TONES = new Set(['store', 'teacher', 'b2b', 'pro']);

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status });
}

function fail(message: string, status = 400): Response {
  return json({ error: message }, status);
}

function clean(value: unknown, limit: number): string {
  return typeof value === 'string'
    ? value.replace(/\s+/g, ' ').trim().slice(0, limit)
    : '';
}

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeLink(raw: string): string | null {
  const value = raw.trim();
  if (!value || /\s/.test(value)) return null;
  if (/^https:\/\//i.test(value)) return value;
  if (/^www\.[a-z0-9-]+(\.[a-z0-9-]+)+/i.test(value)) return `https://${value}`;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(value)) return `https://${value}`;
  return null;
}

function telHref(raw: string): string | null {
  const digits = raw.replace(/[^0-9+]/g, '');
  return digits.replace(/\+/g, '').length >= 7 ? `tel:${digits}` : null;
}

function randomText(length: number, alphabet: string): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
}

function newSlug(): string {
  return randomText(9, 'abcdefghjkmnpqrstuvwxyz23456789');
}

function newOwnerToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function heroColor(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value) ? value : fallback;
}

function sanitizePayload(raw: unknown): HomepagePayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as JsonRecord;
  const businessName = clean(data.businessName, 40);
  if (!businessName) return null;
  const strengthsRaw = Array.isArray(data.strengths) ? data.strengths : [];
  const strengths = strengthsRaw
    .map((item) => {
      if (!item || typeof item !== 'object') return { title: '', body: '' };
      const row = item as JsonRecord;
      return { title: clean(row.title, 60), body: clean(row.body, 140) };
    })
    .filter((item) => item.title)
    .slice(0, 3);
  const tone = clean(data.tone, 20);
  return {
    businessName,
    headline: clean(data.headline, 60) || businessName,
    tagline: clean(data.tagline, 100),
    intro: clean(data.intro, 240),
    strengths,
    closing: clean(data.closing, 120),
    phone: clean(data.phone, 30),
    kakao: clean(data.kakao, 160),
    naver: clean(data.naver, 200),
    tone: TONES.has(tone) ? tone : 'store',
    directorName: clean(data.directorName, 20),
    heroAccent: heroColor(data.heroAccent, '#F0C4B8'),
    heroAccentInk: heroColor(data.heroAccentInk, '#7A3B2E'),
    heroSoft: heroColor(data.heroSoft, '#FDF1EC'),
  };
}

function decodeImageDataUrl(value: unknown): { bytes: Uint8Array; mime: string; ext: string } | null {
  if (typeof value !== 'string' || !value) return null;
  const match = value.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) throw new Error('사진 형식이 맞지 않습니다.');
  const binary = atob(match[2]);
  if (binary.length > MAX_IMAGE_BYTES) throw new Error('사진이 너무 큽니다.');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const mime = match[1];
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  return { bytes, mime, ext };
}

// deno-lint-ignore no-explicit-any
async function uploadImage(admin: any, slug: string, kind: string, image: { bytes: Uint8Array; mime: string; ext: string }): Promise<string> {
  const path = `${slug}/${kind}-${Date.now()}.${image.ext}`;
  const { error } = await admin.storage.from('abi-home-images').upload(path, image.bytes, {
    contentType: image.mime,
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) throw new Error('사진을 올리지 못했습니다.');
  const { data } = admin.storage.from('abi-home-images').getPublicUrl(path);
  return data.publicUrl as string;
}

function functionBase(req: Request): string {
  const url = new URL(req.url);
  const marker = '/abi-home';
  const index = url.pathname.indexOf(marker);
  const basePath = index >= 0 ? url.pathname.slice(0, index + marker.length) : marker;
  return `${url.origin}${basePath}`;
}

function routePath(req: Request): string {
  const url = new URL(req.url);
  const marker = '/abi-home';
  const index = url.pathname.indexOf(marker);
  return index >= 0 ? url.pathname.slice(index + marker.length) || '/' : url.pathname;
}

// deno-lint-ignore no-explicit-any
async function findSite(admin: any, slug: string): Promise<SiteRow | null> {
  const { data, error } = await admin
    .from('abi_sites')
    .select('id, slug, owner_token_hash, payload, photo_url, og_image_url')
    .eq('slug', slug)
    .maybeSingle();
  if (error) throw new Error('홈페이지를 찾지 못했습니다.');
  return (data as SiteRow | null) ?? null;
}

async function ownerSite(req: Request, admin: any, slug: string): Promise<SiteRow | null> {
  const header = req.headers.get('authorization') ?? '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  if (!token || !slug) return null;
  const site = await findSite(admin, slug);
  if (!site) return null;
  return (await sha256Hex(token)) === site.owner_token_hash ? site : null;
}

function renderHomepage(site: SiteRow, base: string): string {
  const payload = sanitizePayload(site.payload) ?? {
    businessName: '내 가게',
    headline: '내 가게',
    tagline: '',
    intro: '',
    strengths: [],
    closing: '',
    phone: '',
    kakao: '',
    naver: '',
    tone: 'store',
    directorName: '',
    heroAccent: '#F0C4B8',
    heroAccentInk: '#7A3B2E',
    heroSoft: '#FDF1EC',
  };
  const title = payload.tagline
    ? `${payload.businessName} — ${payload.tagline}`
    : payload.businessName;
  const description = payload.tagline || payload.intro || payload.businessName;
  const publicUrl = `${base}/s/${site.slug}`;
  const ogImage = site.photo_url || site.og_image_url || '';
  const reservationEndpoint = `${base}/api/reservations?slug=${encodeURIComponent(site.slug)}`;
  const phoneHref = telHref(payload.phone);
  const kakaoHref = normalizeLink(payload.kakao);
  const naverHref = normalizeLink(payload.naver);

  const strengths = payload.strengths.length
    ? `<section><div class="label">자랑할 점</div><div class="strong">${payload.strengths
        .map(
          (item, index) => `<div class="item"><div class="n">0${index + 1}</div><div><h3>${esc(item.title)}</h3>${
            item.body ? `<p>${esc(item.body)}</p>` : ''
          }</div></div>`
        )
        .join('')}</div></section>`
    : '';

  const contacts: string[] = [];
  if (payload.phone) {
    contacts.push(
      phoneHref
        ? `<a class="crow" href="${esc(phoneHref)}"><span class="k">전화</span><span class="v">${esc(payload.phone)}</span><span>↗</span></a>`
        : `<div class="crow"><span class="k">전화</span><span class="v">${esc(payload.phone)}</span></div>`
    );
  }
  if (payload.kakao) {
    contacts.push(
      kakaoHref
        ? `<a class="crow" href="${esc(kakaoHref)}" target="_blank" rel="noopener"><span class="k">카카오톡</span><span class="v">상담하기</span><span>↗</span></a>`
        : `<div class="crow"><span class="k">카카오톡</span><span class="v">${esc(payload.kakao)}</span></div>`
    );
  }
  if (payload.naver) {
    contacts.push(
      naverHref
        ? `<a class="crow" href="${esc(naverHref)}" target="_blank" rel="noopener"><span class="k">네이버</span><span class="v">보기</span><span>↗</span></a>`
        : `<div class="crow"><span class="k">네이버</span><span class="v">${esc(payload.naver)}</span></div>`
    );
  }

  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="theme-color" content="#FFFFFF" />
<meta name="description" content="${esc(description)}" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:url" content="${esc(publicUrl)}" />
${ogImage ? `<meta property="og:image" content="${esc(ogImage)}" />\n<meta name="twitter:card" content="summary_large_image" />` : ''}
<title>${esc(title)}</title>
<style>
  * { box-sizing: border-box; -webkit-text-size-adjust: 100%; }
  html, body { margin: 0; padding: 0; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif; background: #F4F3F0; color: #111111; font-size: 16px; line-height: 1.7; }
  .page { background: #FFFFFF; max-width: 760px; margin: 0 auto; min-height: 100vh; }
  .hero-photo { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; background: #F4F3F0; }
  .hero { padding: 54px 26px 42px; }
  .hero-auto { background: ${payload.heroSoft}; border-top: 10px solid ${payload.heroAccent}; }
  .hero-auto .kicker { color: ${payload.heroAccentInk}; }
  .kicker { font-size: 14px; letter-spacing: 1.6px; font-weight: 700; color: #71717A; }
  h1 { font-size: clamp(34px, 8vw, 54px); line-height: 1.14; letter-spacing: -1.4px; margin: 18px 0 14px; word-break: keep-all; }
  .tagline { font-size: 18px; line-height: 1.65; color: #3A3A40; margin: 0; word-break: keep-all; }
  .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 30px; }
  .btn { display: inline-flex; align-items: center; justify-content: center; min-height: 54px; padding: 0 26px; border-radius: 12px; background: #111111; color: #FFFFFF; font-size: 17px; font-weight: 700; text-decoration: none; }
  .btn.ghost { background: #FFFFFF; color: #111111; border: 1px solid #DCDCD6; }
  section { padding: 40px 26px; border-top: 1px solid #EFEFEB; }
  .label { font-size: 14px; letter-spacing: 1.6px; font-weight: 700; color: #71717A; margin-bottom: 22px; }
  .intro { font-size: 17px; line-height: 1.85; color: #2C2C32; margin: 0; word-break: keep-all; }
  .item { display: grid; grid-template-columns: 38px 1fr; gap: 12px; padding: 20px 0; border-top: 1px solid #F2F1EE; }
  .item:first-child { border-top: 0; padding-top: 0; }
  .item .n { font-size: 14px; font-weight: 700; color: #A1A1AA; padding-top: 5px; }
  .item h3 { margin: 0; font-size: 18px; line-height: 1.45; word-break: keep-all; }
  .item p { margin: 6px 0 0; font-size: 15px; line-height: 1.75; color: #71717A; word-break: keep-all; }
  .reserve-lede { font-size: 16px; line-height: 1.7; color: #3A3A40; margin: 0 0 22px; word-break: keep-all; }
  #reserve-form { display: grid; gap: 16px; }
  #reserve-form label { display: grid; gap: 7px; font-size: 15px; font-weight: 700; }
  #reserve-form input, #reserve-form textarea { width: 100%; min-height: 54px; border: 1px solid #DCDCD6; border-radius: 12px; background: #F7F7F5; padding: 13px 15px; font: inherit; font-size: 17px; color: #111111; }
  #reserve-form textarea { min-height: 92px; resize: vertical; }
  .reserve-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .reserve-button { min-height: 58px; border: 0; border-radius: 12px; background: #111111; color: #FFFFFF; font: inherit; font-size: 18px; font-weight: 700; cursor: pointer; }
  .reserve-button:disabled { opacity: 0.45; }
  .reserve-status { min-height: 26px; margin: 0; font-size: 16px; font-weight: 700; color: #15803D; }
  .reserve-status.error { color: #9B2C1F; }
  .hp { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0; }
  .crow { display: flex; align-items: center; gap: 14px; padding: 16px 0; border-top: 1px solid #F2F1EE; text-decoration: none; color: inherit; }
  .crow:first-child { border-top: 0; }
  .crow .k { flex: none; width: 76px; font-size: 14px; color: #71717A; }
  .crow .v { flex: 1; font-size: 16px; font-weight: 700; text-align: right; word-break: break-all; }
  .closing { margin: 0; font-size: 16px; line-height: 1.8; color: #2C2C32; word-break: keep-all; }
  .foot { padding: 26px 26px 96px; border-top: 1px solid #EFEFEB; display: flex; justify-content: space-between; gap: 12px; font-size: 14px; color: #A1A1AA; }
  .bar { display: none; }
  @media (max-width: 640px) {
    .hero { padding: 42px 22px 34px; }
    section { padding: 34px 22px; }
    .actions .btn { flex: 1 1 auto; }
    .reserve-row { grid-template-columns: 1fr; }
    .bar { display: flex; position: fixed; left: 0; right: 0; bottom: 0; align-items: center; justify-content: space-between; gap: 14px; padding: 10px 18px calc(10px + env(safe-area-inset-bottom)); background: rgba(255,255,255,0.97); border-top: 1px solid #EFEFEB; }
    .bar .who { font-size: 14px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bar .call { flex: none; display: inline-flex; align-items: center; min-height: 46px; padding: 0 22px; border-radius: 10px; background: #111111; color: #FFFFFF; font-size: 16px; font-weight: 700; text-decoration: none; }
  }
</style></head>
<body><div class="page">
  ${site.photo_url ? `<img class="hero-photo" src="${esc(site.photo_url)}" alt="${esc(payload.businessName)} 대표 사진" />` : ''}
  <div class="hero${site.photo_url ? '' : ' hero-auto'}">
    <div class="kicker">${payload.directorName ? `${esc(payload.directorName)} 본부장` : 'ABI 홈페이지'}</div>
    <h1>${esc(payload.headline)}</h1>
    ${payload.tagline ? `<p class="tagline">${esc(payload.tagline)}</p>` : ''}
    <div class="actions">
      <a class="btn" href="#reserve">예약하기</a>
      ${phoneHref ? `<a class="btn ghost" href="${esc(phoneHref)}">전화하기</a>` : ''}
    </div>
  </div>
  ${payload.intro ? `<section><div class="label">소개</div><p class="intro">${esc(payload.intro)}</p></section>` : ''}
  ${strengths}
  <section id="reserve">
    <div class="label">예약하기</div>
    <p class="reserve-lede">이름과 연락처, 오실 날짜와 시간만 적어주세요. 가게에서 확인 후 연락드리겠습니다.</p>
    <form id="reserve-form" data-endpoint="${esc(reservationEndpoint)}">
      <label>이름<input name="customerName" autocomplete="name" required maxlength="40" placeholder="이름을 적어주세요" /></label>
      <label>연락처<input name="phone" autocomplete="tel" inputmode="tel" required maxlength="30" placeholder="010-0000-0000" /></label>
      <div class="reserve-row">
        <label>날짜<input name="date" type="date" required /></label>
        <label>시간<input name="time" type="time" required /></label>
      </div>
      <label>요청사항 (선택)<textarea name="note" rows="3" maxlength="500" placeholder="미리 알려주실 내용이 있으면 적어주세요"></textarea></label>
      <input class="hp" name="company" tabindex="-1" autocomplete="off" aria-hidden="true" />
      <button class="reserve-button" type="submit">예약 보내기</button>
      <p class="reserve-status" role="status" aria-live="polite"></p>
    </form>
  </section>
  ${contacts.length ? `<section><div class="label">연락처</div>${contacts.join('')}</section>` : ''}
  ${payload.closing ? `<section><p class="closing">${esc(payload.closing)}</p></section>` : ''}
  <div class="foot"><span>© ${new Date().getFullYear()} ${esc(payload.businessName)}</span><span>${payload.directorName ? `${esc(payload.directorName)} 본부장이 만들었습니다` : 'ABI 홈페이지'}</span></div>
  <div class="bar"><span class="who">${esc(payload.businessName)}</span><a class="call" href="#reserve">예약하기</a></div>
</div>
<script>
  (function () {
    var form = document.getElementById('reserve-form');
    var dateInput = form.querySelector('input[name="date"]');
    var today = new Date();
    var local = new Date(today.getTime() - today.getTimezoneOffset() * 60000);
    dateInput.min = local.toISOString().slice(0, 10);
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var button = form.querySelector('.reserve-button');
      var status = form.querySelector('.reserve-status');
      var data = new FormData(form);
      button.disabled = true;
      button.textContent = '보내는 중입니다…';
      status.className = 'reserve-status';
      status.textContent = '';
      fetch(form.getAttribute('data-endpoint'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: data.get('customerName'),
          phone: data.get('phone'),
          date: data.get('date'),
          time: data.get('time'),
          note: data.get('note'),
          company: data.get('company')
        })
      }).then(function (response) {
        if (!response.ok) throw new Error('failed');
        form.reset();
        status.textContent = '예약이 접수됐습니다. 가게에서 확인 후 연락드리겠습니다.';
        button.textContent = '예약 보냈습니다';
      }).catch(function () {
        status.className = 'reserve-status error';
        status.textContent = '예약을 보내지 못했습니다. 전화로 연락해 주세요.';
        button.disabled = false;
        button.textContent = '예약 보내기';
      });
    });
  })();
</script>
</body></html>`;
}

async function readJson(req: Request): Promise<JsonRecord> {
  const length = Number(req.headers.get('content-length') ?? 0);
  if (length > MAX_BODY_BYTES) throw new Error('보낸 내용이 너무 큽니다.');
  const body = (await req.json()) as unknown;
  if (!body || typeof body !== 'object') throw new Error('내용을 읽지 못했습니다.');
  return body as JsonRecord;
}

export default {
  // deno-lint-ignore no-explicit-any
  fetch: withSupabase({ auth: 'none' }, async (req: Request, ctx: any) => {
    const admin = ctx.supabaseAdmin;
    const base = functionBase(req);
    const path = routePath(req);
    const url = new URL(req.url);

    try {
      if (req.method === 'GET' && path.startsWith('/s/')) {
        const slug = decodeURIComponent(path.slice(3)).split('/')[0];
        const site = await findSite(admin, slug);
        if (!site) return fail('홈페이지를 찾지 못했습니다.', 404);
        return new Response(renderHomepage(site, base), {
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'public, max-age=60',
            'X-Content-Type-Options': 'nosniff',
            'Referrer-Policy': 'strict-origin-when-cross-origin',
            'Content-Security-Policy':
              "default-src 'none'; img-src https: data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; base-uri 'none'",
          },
        });
      }

      if (req.method === 'POST' && path === '/api/publish') {
        const body = await readJson(req);
        const payload = sanitizePayload(body.payload);
        if (!payload) return fail('가게 이름을 적어주세요.');

        const requestedSlug = clean(body.slug, 40);
        const suppliedToken = clean(body.ownerToken, 200);
        let site: SiteRow | null = null;
        let ownerToken: string | undefined;

        if (requestedSlug) {
          site = await findSite(admin, requestedSlug);
          if (!site) return fail('홈페이지를 찾지 못했습니다.', 404);
          if (!suppliedToken || (await sha256Hex(suppliedToken)) !== site.owner_token_hash) {
            return fail('주인 확인이 안 됩니다.', 403);
          }
        } else {
          ownerToken = suppliedToken || newOwnerToken();
          const ownerTokenHash = await sha256Hex(ownerToken);
          for (let attempt = 0; attempt < 5 && !site; attempt += 1) {
            const slug = newSlug();
            const { data, error } = await admin
              .from('abi_sites')
              .insert({ slug, owner_token_hash: ownerTokenHash, payload })
              .select('id, slug, owner_token_hash, payload, photo_url, og_image_url')
              .single();
            if (!error && data) site = data as SiteRow;
          }
          if (!site) return fail('링크를 만들지 못했습니다.', 500);
        }

        const photo = decodeImageDataUrl(body.photoDataUrl);
        const ogImage = decodeImageDataUrl(body.ogImageDataUrl);
        const photoUrl = photo
          ? await uploadImage(admin, site.slug, 'photo', photo)
          : body.clearPhoto === true
            ? null
            : site.photo_url;
        const ogImageUrl = ogImage
          ? await uploadImage(admin, site.slug, 'card', ogImage)
          : site.og_image_url;

        const { data: updated, error: updateError } = await admin
          .from('abi_sites')
          .update({
            payload,
            photo_url: photoUrl,
            og_image_url: ogImageUrl,
            updated_at: new Date().toISOString(),
          })
          .eq('id', site.id)
          .select('id, slug, owner_token_hash, payload, photo_url, og_image_url')
          .single();
        if (updateError || !updated) return fail('홈페이지를 저장하지 못했습니다.', 500);

        const saved = updated as SiteRow;
        return json({
          slug: saved.slug,
          url: `${base}/s/${saved.slug}?v=${Date.now().toString(36)}`,
          photoUrl: saved.photo_url,
          ogImageUrl: saved.og_image_url,
          reservationEndpoint: `${base}/api/reservations?slug=${encodeURIComponent(saved.slug)}`,
          ...(ownerToken && !suppliedToken ? { ownerToken } : {}),
        });
      }

      if (req.method === 'POST' && path === '/api/reservations') {
        const body = await readJson(req);
        if (clean(body.company, 100)) return json({ ok: true }, 201);
        const slug = clean(url.searchParams.get('slug') ?? body.slug, 40);
        const site = await findSite(admin, slug);
        if (!site) return fail('홈페이지를 찾지 못했습니다.', 404);

        const customerName = clean(body.customerName, 40);
        const phone = clean(body.phone, 30);
        const date = clean(body.date, 10);
        const time = clean(body.time, 5);
        const note = clean(body.note, 500);
        if (!customerName || phone.replace(/[^0-9]/g, '').length < 7) {
          return fail('이름과 연락처를 적어주세요.');
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
          return fail('날짜와 시간을 골라주세요.');
        }
        const reservationAt = new Date(`${date}T${time}:00+09:00`);
        const now = Date.now();
        if (
          Number.isNaN(reservationAt.getTime()) ||
          reservationAt.getTime() < now - 24 * 60 * 60 * 1000 ||
          reservationAt.getTime() > now + 366 * 24 * 60 * 60 * 1000
        ) {
          return fail('예약 날짜를 다시 확인해 주세요.');
        }

        const since = new Date(now - 60 * 60 * 1000).toISOString();
        const { count } = await admin
          .from('abi_reservations')
          .select('id', { count: 'exact', head: true })
          .eq('site_id', site.id)
          .gte('created_at', since);
        if ((count ?? 0) >= 30) return fail('예약이 몰렸습니다. 전화로 연락해 주세요.', 429);

        const { error } = await admin.from('abi_reservations').insert({
          site_id: site.id,
          customer_name: customerName,
          phone,
          reservation_date: date,
          reservation_time: time,
          note,
        });
        if (error) return fail('예약을 접수하지 못했습니다.', 500);
        return json({ ok: true }, 201);
      }

      if (req.method === 'GET' && path === '/api/reservations') {
        const slug = clean(url.searchParams.get('slug'), 40);
        const site = await ownerSite(req, admin, slug);
        if (!site) return fail('주인 확인이 안 됩니다.', 403);
        const { data, error } = await admin
          .from('abi_reservations')
          .select('id, customer_name, phone, reservation_date, reservation_time, note, status, created_at')
          .eq('site_id', site.id)
          .order('created_at', { ascending: false })
          .limit(200);
        if (error) return fail('예약을 불러오지 못했습니다.', 500);
        const reservations = (data ?? [])
          .map((row: JsonRecord) => ({
            id: String(row.id),
            customerName: String(row.customer_name ?? ''),
            phone: String(row.phone ?? ''),
            date: String(row.reservation_date ?? ''),
            time: String(row.reservation_time ?? '').slice(0, 5),
            note: String(row.note ?? ''),
            status: String(row.status ?? 'new'),
            createdAt: String(row.created_at ?? ''),
          }))
          .sort((a: JsonRecord, b: JsonRecord) => {
            const rank = (status: unknown) => (status === 'new' ? 0 : status === 'confirmed' ? 1 : 2);
            return rank(a.status) - rank(b.status) || String(a.date).localeCompare(String(b.date));
          });
        return json({ reservations });
      }

      const patchMatch = path.match(/^\/api\/reservations\/([0-9a-f-]{36})$/i);
      if (req.method === 'PATCH' && patchMatch) {
        const body = await readJson(req);
        const slug = clean(body.slug, 40);
        const status = clean(body.status, 20);
        if (!['new', 'confirmed', 'cancelled'].includes(status)) {
          return fail('예약 상태가 맞지 않습니다.');
        }
        const site = await ownerSite(req, admin, slug);
        if (!site) return fail('주인 확인이 안 됩니다.', 403);
        const { data, error } = await admin
          .from('abi_reservations')
          .update({ status, updated_at: new Date().toISOString() })
          .eq('id', patchMatch[1])
          .eq('site_id', site.id)
          .select('id, customer_name, phone, reservation_date, reservation_time, note, status, created_at')
          .single();
        if (error || !data) return fail('예약을 찾지 못했습니다.', 404);
        return json({
          reservation: {
            id: data.id,
            customerName: data.customer_name,
            phone: data.phone,
            date: data.reservation_date,
            time: String(data.reservation_time).slice(0, 5),
            note: data.note,
            status: data.status,
            createdAt: data.created_at,
          },
        });
      }

      return fail('찾는 주소가 없습니다.', 404);
    } catch (caught) {
      return fail(caught instanceof Error ? caught.message : '서버에서 문제가 생겼습니다.', 500);
    }
  }),
};
