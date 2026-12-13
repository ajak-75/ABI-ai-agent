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
  /** 디자인 토큰 (v5.5). 앱이 실어 보내고, 없으면 업종 낱말로 유도한다. */
  design: DesignTokens;
}

interface DesignTokens {
  theme: string;
  kicker: string;
  paper: string;
  outer: string;
  ink: string;
  muted: string;
  line: string;
  accent: string;
  accentInk: string;
  onAccent: string;
  heroBg: string;
  heroInk: string;
  heroMuted: string;
  heroMark: string;
  display: string;
  align: string;
  layout: string;
  radius: number;
  buttonRadius: number;
  nameWeight: number;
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


/**
 * 업종 테마 표 (v5.5). 앱 src/homepage/hero.ts와 같은 값이다 — 고치면 양쪽 다 고친다.
 * payload.design이 있으면 그 토큰으로, 없으면(옛 게시물) 가게 이름·소개·자랑할 점의
 * 업종 낱말로 테마를 유도해 앱 미리보기·로컬 HTML과 같은 페이지를 그린다.
 */
const THEMES: Record<string, DesignTokens> = {
  "oven": {
    "theme": "oven",
    "kicker": "빵 · 커피",
    "paper": "#FBF7EF",
    "outer": "#EFE5D5",
    "ink": "#2E2118",
    "muted": "#6F5D4E",
    "line": "#E4D6C1",
    "accent": "#8C4A2F",
    "accentInk": "#8C4A2F",
    "onAccent": "#FFF8F0",
    "heroBg": "#F3E7D3",
    "heroInk": "#2E2118",
    "heroMuted": "#6F5D4E",
    "heroMark": "#E7D3B4",
    "display": "serif",
    "align": "left",
    "layout": "editorial",
    "radius": 4,
    "buttonRadius": 4,
    "nameWeight": 700
  },
  "table": {
    "theme": "table",
    "kicker": "음식점",
    "paper": "#FFFCF6",
    "outer": "#F0E7DA",
    "ink": "#26221E",
    "muted": "#6E6257",
    "line": "#E7DAC8",
    "accent": "#9E3B26",
    "accentInk": "#9E3B26",
    "onAccent": "#FFF7F0",
    "heroBg": "#F8EEE1",
    "heroInk": "#26221E",
    "heroMuted": "#6E6257",
    "heroMark": "#ECDCC4",
    "display": "serif",
    "align": "center",
    "layout": "signboard",
    "radius": 2,
    "buttonRadius": 2,
    "nameWeight": 700
  },
  "auto": {
    "theme": "auto",
    "kicker": "세차 · 자동차",
    "paper": "#F7F8F6",
    "outer": "#E3E8E4",
    "ink": "#16211F",
    "muted": "#5A6B66",
    "line": "#D9E1DC",
    "accent": "#0E6B5C",
    "accentInk": "#0E6B5C",
    "onAccent": "#F2FAF7",
    "heroBg": "#14201E",
    "heroInk": "#F2F5F3",
    "heroMuted": "#B9C8C2",
    "heroMark": "#22332F",
    "display": "sans",
    "align": "left",
    "layout": "poster",
    "radius": 6,
    "buttonRadius": 6,
    "nameWeight": 800
  },
  "salon": {
    "theme": "salon",
    "kicker": "미용 · 뷰티",
    "paper": "#FDF9F6",
    "outer": "#F1E6DF",
    "ink": "#33272A",
    "muted": "#7A666B",
    "line": "#EBDCD4",
    "accent": "#8A5A5E",
    "accentInk": "#8A5A5E",
    "onAccent": "#FFF7F4",
    "heroBg": "#F6E9E2",
    "heroInk": "#33272A",
    "heroMuted": "#7A666B",
    "heroMark": "#ECD8CC",
    "display": "serif",
    "align": "center",
    "layout": "editorial",
    "radius": 18,
    "buttonRadius": 999,
    "nameWeight": 700
  },
  "study": {
    "theme": "study",
    "kicker": "학원 · 수업",
    "paper": "#FCFBF7",
    "outer": "#E8EAF0",
    "ink": "#1D2A44",
    "muted": "#5D6B84",
    "line": "#DCE1EC",
    "accent": "#27437A",
    "accentInk": "#27437A",
    "onAccent": "#F4F7FF",
    "heroBg": "#EEF1F7",
    "heroInk": "#1D2A44",
    "heroMuted": "#5D6B84",
    "heroMark": "#D8E0EE",
    "display": "sans",
    "align": "left",
    "layout": "index",
    "radius": 8,
    "buttonRadius": 8,
    "nameWeight": 800
  },
  "boutique": {
    "theme": "boutique",
    "kicker": "의류 · 패션",
    "paper": "#FFFFFF",
    "outer": "#E9E9E7",
    "ink": "#111111",
    "muted": "#5F5F5F",
    "line": "#E2E2E0",
    "accent": "#111111",
    "accentInk": "#111111",
    "onAccent": "#FFFFFF",
    "heroBg": "#111111",
    "heroInk": "#FFFFFF",
    "heroMuted": "#C9C9C9",
    "heroMark": "#2A2A2A",
    "display": "sans",
    "align": "left",
    "layout": "poster",
    "radius": 0,
    "buttonRadius": 0,
    "nameWeight": 800
  },
  "garden": {
    "theme": "garden",
    "kicker": "꽃 · 건강",
    "paper": "#F9FAF3",
    "outer": "#E6EBD8",
    "ink": "#22301F",
    "muted": "#5F7057",
    "line": "#DDE5CC",
    "accent": "#49663C",
    "accentInk": "#49663C",
    "onAccent": "#F6FAEF",
    "heroBg": "#EAF0DC",
    "heroInk": "#22301F",
    "heroMuted": "#5F7057",
    "heroMark": "#D5E0BE",
    "display": "serif",
    "align": "left",
    "layout": "editorial",
    "radius": 18,
    "buttonRadius": 999,
    "nameWeight": 700
  },
  "kids": {
    "theme": "kids",
    "kicker": "아이 · 가족",
    "paper": "#FFF9EC",
    "outer": "#F3E7CB",
    "ink": "#33302A",
    "muted": "#756A55",
    "line": "#EDDFBC",
    "accent": "#C75B26",
    "accentInk": "#C75B26",
    "onAccent": "#FFF6EA",
    "heroBg": "#FDEBC6",
    "heroInk": "#33302A",
    "heroMuted": "#756A55",
    "heroMark": "#F6D99B",
    "display": "sans",
    "align": "left",
    "layout": "editorial",
    "radius": 20,
    "buttonRadius": 999,
    "nameWeight": 800
  },
  "clinic": {
    "theme": "clinic",
    "kicker": "병원 · 약국",
    "paper": "#FFFFFF",
    "outer": "#E4EBEC",
    "ink": "#1B2B30",
    "muted": "#5B6F74",
    "line": "#D8E3E5",
    "accent": "#2E6B73",
    "accentInk": "#2E6B73",
    "onAccent": "#F2FAFA",
    "heroBg": "#EAF2F2",
    "heroInk": "#1B2B30",
    "heroMuted": "#5B6F74",
    "heroMark": "#CFE0E1",
    "display": "sans",
    "align": "left",
    "layout": "index",
    "radius": 12,
    "buttonRadius": 12,
    "nameWeight": 800
  },
  "office": {
    "theme": "office",
    "kicker": "전문직 · 상담",
    "paper": "#FFFFFF",
    "outer": "#E7EAEE",
    "ink": "#1C2530",
    "muted": "#5C6875",
    "line": "#DDE3EA",
    "accent": "#31556E",
    "accentInk": "#31556E",
    "onAccent": "#F3F8FB",
    "heroBg": "#EDF2F5",
    "heroInk": "#1C2530",
    "heroMuted": "#5C6875",
    "heroMark": "#D3DFE7",
    "display": "sans",
    "align": "left",
    "layout": "index",
    "radius": 4,
    "buttonRadius": 4,
    "nameWeight": 800
  },
  "clean": {
    "theme": "clean",
    "kicker": "청소 · 생활 서비스",
    "paper": "#FBFCFB",
    "outer": "#E2ECEA",
    "ink": "#1D2E2B",
    "muted": "#5A706B",
    "line": "#D9E6E2",
    "accent": "#177E70",
    "accentInk": "#177E70",
    "onAccent": "#F0FAF7",
    "heroBg": "#E7F2EF",
    "heroInk": "#1D2E2B",
    "heroMuted": "#5A706B",
    "heroMark": "#CBE3DC",
    "display": "sans",
    "align": "left",
    "layout": "editorial",
    "radius": 12,
    "buttonRadius": 999,
    "nameWeight": 800
  },
  "neighborhood": {
    "theme": "neighborhood",
    "kicker": "동네 가게",
    "paper": "#FBF9F3",
    "outer": "#ECE5D6",
    "ink": "#25221C",
    "muted": "#6B6455",
    "line": "#E3DAC7",
    "accent": "#3F5D4C",
    "accentInk": "#3F5D4C",
    "onAccent": "#F5FAF3",
    "heroBg": "#EFE9DA",
    "heroInk": "#25221C",
    "heroMuted": "#6B6455",
    "heroMark": "#DFD2B6",
    "display": "serif",
    "align": "left",
    "layout": "editorial",
    "radius": 10,
    "buttonRadius": 10,
    "nameWeight": 700
  }
};

const KEYWORD_RULES: Array<{ words: string[]; theme: string }> = [
  { words: ['병원', '치과', '의원', '약국', '안경', '한의원', '동물병원'], theme: 'clinic' },
  { words: ['옷', '의류', '패션', '신발', '가방', '주얼리', '향수', '드레스', '부티크', '편집샵', '사진관', '스튜디오'], theme: 'boutique' },
  { words: ['학원', '교육', '수업', '강의', '과외', '영어', '수학', '피아노', '독서실', '공부방', '미술교습', '태권도', '검도'], theme: 'study' },
  { words: ['세차', '자동차', '정비', '타이어', '카센터', '오토바이', '자전거'], theme: 'auto' },
  { words: ['미용', '헤어', '네일', '피부', '뷰티', '화장품', '메이크업', '속눈썹', '웨딩', '바버', '이발'], theme: 'salon' },
  { words: ['빵', '베이커리', '카페', '커피', '브런치', '디저트', '케이크', '떡집', '떡방', '도넛', '베이글'], theme: 'oven' },
  { words: ['음식', '식당', '국밥', '고기', '치킨', '피자', '분식', '반찬', '맛집', '요리', '한식', '양식', '중식', '일식', '초밥', '횟집', '포차', '술집', '김밥', '냉면', '삼겹살', '족발', '보쌈', '찌개', '면옥'], theme: 'table' },
  { words: ['꽃', '플라워', '채소', '과일', '건강', '요가', '필라테스', '헬스', '운동', '농장', '텃밭', '한약', '마사지', '펜션', '숙소', '반려', '펫'], theme: 'garden' },
  { words: ['아이', '키즈', '장난감', '문구', '어린이', '유치원', '놀이'], theme: 'kids' },
  { words: ['청소', '세탁', '이사', '수리', '설비', '인테리어', '가구', '목공', '전기공사', '배관'], theme: 'clean' },
  { words: ['상담', '법무', '세무', '회계', '부동산', '공인중개', '변호사', '노무'], theme: 'office' },
];

const TONE_FALLBACK: Record<string, string> = {
  store: 'neighborhood',
  teacher: 'study',
  b2b: 'office',
  pro: 'office',
};

function deriveTheme(haystack: string, tone: string): DesignTokens {
  const text = haystack.toLowerCase();
  for (const rule of KEYWORD_RULES) {
    if (rule.words.some((word) => text.includes(word))) return THEMES[rule.theme];
  }
  return THEMES[TONE_FALLBACK[tone] ?? 'neighborhood'];
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value)))
    : fallback;
}

/** 앱이 보낸 디자인 토큰을 검증한다. 색은 hex, 나머지는 허용 목록만 통과한다. */
function sanitizeDesign(raw: unknown, fallback: DesignTokens): DesignTokens {
  if (!raw || typeof raw !== 'object') return fallback;
  const data = raw as JsonRecord;
  const base = typeof data.theme === 'string' && THEMES[data.theme] ? THEMES[data.theme] : fallback;
  const pick = (key: string, allowed: string[], fallbackValue: string): string =>
    typeof data[key] === 'string' && allowed.includes(data[key] as string)
      ? (data[key] as string)
      : fallbackValue;
  return {
    theme: base.theme,
    kicker: clean(data.kicker, 30) || base.kicker,
    paper: heroColor(data.paper, base.paper),
    outer: heroColor(data.outer, base.outer),
    ink: heroColor(data.ink, base.ink),
    muted: heroColor(data.muted, base.muted),
    line: heroColor(data.line, base.line),
    accent: heroColor(data.accent, base.accent),
    accentInk: heroColor(data.accentInk, base.accentInk),
    onAccent: heroColor(data.onAccent, base.onAccent),
    heroBg: heroColor(data.heroBg, base.heroBg),
    heroInk: heroColor(data.heroInk, base.heroInk),
    heroMuted: heroColor(data.heroMuted, base.heroMuted),
    heroMark: heroColor(data.heroMark, base.heroMark),
    display: pick('display', ['serif', 'sans'], base.display),
    align: pick('align', ['left', 'center'], base.align),
    layout: pick('layout', ['editorial', 'signboard', 'poster', 'index'], base.layout),
    radius: clampNumber(data.radius, 0, 24, base.radius),
    buttonRadius: clampNumber(data.buttonRadius, 0, 999, base.buttonRadius),
    nameWeight: clampNumber(data.nameWeight, 400, 900, base.nameWeight),
  };
}

/**
 * 손님에게 나가는 문구에서 본부장 언급을 걷어낸다.
 * 손님을 맞는 건 아비 본부장이 아니라 가게다. 옛 저장 자료도 여기서 걸러진다.
 */
function customerText(value: string): string {
  const text = value.trim();
  if (!text.includes('본부장')) return text;
  return text
    .split(/(?<=[.!?…])\s+/)
    .filter((sentence) => !sentence.includes('본부장'))
    .join(' ')
    .trim();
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
      return {
        title: clean(customerText(clean(row.title, 80)), 60),
        body: clean(customerText(clean(row.body, 180)), 140),
      };
    })
    .filter((item) => item.title)
    .slice(0, 3);
  const tone = TONES.has(clean(data.tone, 20)) ? clean(data.tone, 20) : 'store';
  const tagline = clean(customerText(clean(data.tagline, 140)), 100);
  const fallbackTheme = deriveTheme(
    [businessName, tagline, ...strengths.map((item) => item.title)].join(' '),
    tone
  );
  const design = sanitizeDesign(data.design, fallbackTheme);
  return {
    businessName,
    headline: clean(customerText(clean(data.headline, 90)), 60) || businessName,
    tagline,
    intro: clean(customerText(clean(data.intro, 320)), 240),
    strengths,
    closing: clean(customerText(clean(data.closing, 160)), 120),
    phone: clean(data.phone, 30),
    kakao: clean(data.kakao, 160),
    naver: clean(data.naver, 200),
    tone,
    // 손님 화면에 본부장을 내세우지 않는다. 옛 자료의 이름도 버린다.
    directorName: '',
    heroAccent: design.accent,
    heroAccentInk: design.accentInk,
    heroSoft: design.heroBg,
    design,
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

const SERIF_FONT =
  "'Noto Serif KR', 'Nanum Myeongjo', 'AppleMyungjo', Batang, Georgia, serif";
const SANS_FONT =
  "'Pretendard', 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', system-ui, sans-serif";

/** 테마 토큰을 CSS 변수로. 앱 로컬 템플릿(salesTemplate)도 같은 변수 이름을 쓴다. */
function themeCssVars(theme: DesignTokens): string {
  const vars: Array<[string, string]> = [
    ['--paper', theme.paper],
    ['--outer', theme.outer],
    ['--ink', theme.ink],
    ['--muted', theme.muted],
    ['--line', theme.line],
    ['--accent', theme.accent],
    ['--accent-ink', theme.accentInk],
    ['--on-accent', theme.onAccent],
    ['--hero-bg', theme.heroBg],
    ['--hero-ink', theme.heroInk],
    ['--hero-muted', theme.heroMuted],
    ['--hero-mark', theme.heroMark],
    ['--radius', `${theme.radius}px`],
    ['--btn-radius', `${theme.buttonRadius}px`],
    ['--input-radius', `${Math.min(theme.radius, 12)}px`],
    ['--name-weight', String(theme.nameWeight)],
    ['--display-font', theme.display === 'serif' ? SERIF_FONT : SANS_FONT],
  ];
  return vars.map(([key, value]) => `${key}:${value}`).join(';');
}

/**
 * 페이지 CSS. 앱 로컬 템플릿의 SALES_PAGE_CSS와 같은 내용이다 — 고치면 양쪽 다 고친다.
 * 글씨는 본문 17px 이상, 가장 작은 표시도 14px 아래로 내려가지 않는다.
 */
const PAGE_CSS = `
  * { box-sizing: border-box; -webkit-text-size-adjust: 100%; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: 'Pretendard', 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', system-ui, sans-serif;
    background: var(--outer, #ECE5D6);
    color: var(--ink, #25221C);
    font-size: 17px;
    line-height: 1.7;
    -webkit-font-smoothing: antialiased;
  }
  ::selection { background: var(--accent); color: var(--on-accent); }
  .btn:focus-visible, .crow:focus-visible, .copy:focus-visible, .bar .call:focus-visible {
    outline: 2px solid var(--accent); outline-offset: 3px;
  }
  .page { background: var(--paper); max-width: 760px; margin: 0 auto; min-height: 100vh; }
  @media (min-width: 761px) {
    .page { margin: 36px auto; min-height: calc(100vh - 72px); box-shadow: 0 24px 60px rgba(30, 25, 18, 0.16); }
  }
  .photo { margin: 0; overflow: hidden; background: var(--hero-bg); }
  .photo img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .photo-full { aspect-ratio: 4 / 3; }
  .photo-frame { aspect-ratio: 4 / 3; margin: 0 36px; border-radius: var(--radius); outline: 1px solid var(--line); outline-offset: 10px; }
  @media (min-width: 641px) { .photo-full { aspect-ratio: 16 / 9; } }
  .hero { position: relative; overflow: hidden; padding: 72px 36px 60px; color: var(--ink); }
  .hero-auto, .hero-poster { background: var(--hero-bg); color: var(--hero-ink); }
  .hero-auto { padding: 84px 36px 72px; }
  .hero-poster { padding: 80px 36px 68px; }
  .hero-sign { margin: 22px 22px 0; border: 1px solid var(--line); padding: 52px 30px 46px; }
  .hero-sign:before { content: ''; position: absolute; inset: 7px; border: 1px solid var(--line); pointer-events: none; }
  .hero-sign.hero-auto { margin: 0; border: 0; padding: 88px 38px 76px; }
  .hero-auto:before, .hero-poster:before { content: ''; position: absolute; inset: 14px; border: 1px solid var(--hero-mark); pointer-events: none; }
  .mark {
    position: absolute; right: -14px; top: 50%; transform: translateY(-54%);
    font-family: var(--display-font); font-size: 244px; line-height: 1; font-weight: 700;
    color: var(--hero-mark); pointer-events: none; user-select: none;
  }
  .hero-inner { position: relative; z-index: 1; }
  .align-center .hero, .align-center section, .align-center .closing-block { text-align: center; }
  .kicker {
    display: flex; align-items: center; gap: 12px; margin: 0;
    font-size: 14px; letter-spacing: 3.4px; font-weight: 700; color: var(--accent-ink);
  }
  .kicker-rule { flex: none; width: 44px; height: 1px; background: var(--accent); }
  .align-center .kicker { justify-content: center; }
  .align-center .kicker:after { content: ''; flex: none; width: 44px; height: 1px; background: var(--accent); }
  .hero-poster .kicker { color: var(--hero-muted); }
  .hero-poster .kicker-rule, .align-center .hero-poster .kicker:after { background: var(--hero-ink); opacity: 0.55; }
  h1 {
    font-family: var(--display-font);
    font-size: clamp(40px, 9.5vw, 64px); line-height: 1.12;
    letter-spacing: -1px; font-weight: var(--name-weight);
    margin: 28px 0 20px; word-break: keep-all;
  }
  .display-serif h1 { letter-spacing: -0.5px; }
  [data-theme="boutique"] h1 { font-size: clamp(46px, 11.5vw, 76px); letter-spacing: -2.5px; }
  .tagline { font-size: 19px; line-height: 1.82; color: var(--muted); margin: 0; max-width: 26em; word-break: keep-all; }
  .hero-auto .tagline, .hero-poster .tagline { color: var(--hero-muted); }
  .align-center .tagline { margin-left: auto; margin-right: auto; }
  .actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 40px; }
  .align-center .actions { justify-content: center; }
  .btn {
    display: inline-flex; align-items: center; justify-content: center;
    min-height: 60px; padding: 0 34px; border-radius: var(--btn-radius); letter-spacing: 0.4px;
    background: var(--accent); color: var(--on-accent);
    font-size: 17px; font-weight: 700; text-decoration: none;
  }
  .btn.ghost { background: transparent; color: var(--ink); border: 1px solid var(--line); }
  .hero-auto .btn.ghost { color: var(--hero-ink); border-color: var(--hero-mark); }
  .hero-poster .btn { background: var(--hero-ink); color: var(--hero-bg); }
  .hero-poster .btn.ghost { background: transparent; color: var(--hero-ink); border-color: var(--hero-muted); }
  section { padding: 64px 36px; border-top: 1px solid var(--line); }
  .photo-frame + section, .hero-sign + .photo-frame { margin-top: 52px; }
  .label {
    display: flex; align-items: center; gap: 12px;
    font-size: 14px; letter-spacing: 3.2px; font-weight: 700;
    color: var(--accent-ink); margin-bottom: 32px;
  }
  .label:before { content: ''; flex: none; width: 32px; height: 1px; background: var(--accent); }
  .align-center .label { justify-content: center; }
  .align-center .label:after { content: ''; flex: none; width: 32px; height: 1px; background: var(--accent); }
  .intro { font-size: 19px; line-height: 1.92; color: var(--ink); margin: 0; max-width: 30em; word-break: keep-all; }
  .display-serif .intro { font-family: var(--display-font); font-size: 21px; }
  .align-center .intro { margin-left: auto; margin-right: auto; }
  .item { display: grid; grid-template-columns: 52px 1fr; gap: 18px; padding: 30px 0; border-top: 1px solid var(--line); text-align: left; }
  .item:first-child { border-top: 0; padding-top: 0; }
  .item:last-child { padding-bottom: 0; }
  .item .n { font-family: var(--display-font); font-size: 20px; font-weight: 700; color: var(--accent-ink); padding-top: 3px; }
  .layout-index .item { grid-template-columns: 58px 1fr; }
  .layout-index .item .n { font-size: 30px; line-height: 1.2; padding-top: 0; }
  .layout-signboard .item { display: block; text-align: center; }
  .layout-signboard .item .n { font-size: 14px; letter-spacing: 2px; padding: 0 0 8px; }
  .item h3 { margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.3px; line-height: 1.5; word-break: keep-all; }
  .item p { margin: 9px 0 0; font-size: 17px; line-height: 1.82; color: var(--muted); word-break: keep-all; }
  .reserve-wrap { border-top: 0; padding: 12px 36px 64px; }
  .reserve-panel { background: var(--hero-bg); color: var(--hero-ink); border: 1px solid var(--hero-mark); border-radius: var(--radius); padding: 44px 36px 38px; }
  .reserve-panel .label { color: var(--accent-ink); }
  .layout-poster .reserve-panel .label { color: var(--hero-muted); }
  .layout-poster .reserve-panel .label:before, .layout-poster .reserve-panel .label:after { background: var(--hero-ink); opacity: 0.55; }
  .reserve-lede { font-size: 17px; line-height: 1.72; color: var(--hero-muted); margin: 0 0 26px; word-break: keep-all; }
  #reserve-form { display: grid; gap: 18px; text-align: left; }
  #reserve-form label { display: grid; gap: 8px; font-size: 17px; font-weight: 700; color: var(--hero-ink); }
  #reserve-form input, #reserve-form textarea {
    width: 100%; min-height: 56px; border: 1px solid var(--line); border-radius: var(--input-radius);
    background: #FFFFFF; padding: 14px 16px; font: inherit; font-size: 17px; color: #1C1C1E;
  }
  #reserve-form input:focus, #reserve-form textarea:focus { outline: 2px solid var(--accent); outline-offset: 1px; border-color: var(--accent); }
  #reserve-form textarea { min-height: 96px; resize: vertical; }
  .reserve-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .reserve-button {
    min-height: 60px; border: 0; border-radius: var(--btn-radius);
    background: var(--accent); color: var(--on-accent);
    font: inherit; font-size: 18px; font-weight: 700; cursor: pointer;
  }
  .layout-poster .reserve-button { background: var(--hero-ink); color: var(--hero-bg); }
  .reserve-button:disabled { opacity: 0.45; }
  .reserve-status { min-height: 28px; margin: 0; font-size: 17px; font-weight: 700; color: var(--accent-ink); }
  .layout-poster .reserve-status { color: var(--hero-ink); }
  .reserve-status.error { color: #9B2C1F; }
  .layout-poster .reserve-status.error { color: #FFB4A2; }
  .hp { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0; }
  .crow { display: flex; align-items: center; gap: 14px; padding: 22px 0; border-top: 1px solid var(--line); text-decoration: none; color: inherit; text-align: left; }
  .crow:first-child { border-top: 0; padding-top: 0; }
  .crow:last-child { padding-bottom: 0; }
  .crow .k { flex: none; width: 84px; font-size: 14px; letter-spacing: 1.4px; font-weight: 700; color: var(--muted); }
  .crow .v { flex: 1; font-size: 17px; font-weight: 700; text-align: right; word-break: break-all; }
  .crow .arrow { flex: none; color: var(--muted); font-size: 17px; }
  .copy {
    flex: none; min-height: 46px; padding: 0 18px; border: 1px solid var(--line);
    background: transparent; color: var(--ink); font-family: inherit;
    font-size: 15px; font-weight: 700; border-radius: var(--btn-radius); cursor: pointer;
  }
  .closing-block { padding: 72px 36px; }
  .closing-rule { width: 48px; height: 1px; background: var(--accent); margin-bottom: 28px; }
  .align-center .closing-rule { margin-left: auto; margin-right: auto; }
  .closing { margin: 0; font-family: var(--display-font); font-size: 23px; line-height: 1.9; color: var(--ink); word-break: keep-all; }
  .foot {
    padding: 32px 36px 48px; border-top: 1px solid var(--line); letter-spacing: 0.6px;
    display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 16px;
    font-size: 14px; color: var(--muted);
  }
  .bar { display: none; }
  @media (max-width: 640px) {
    .hero { padding: 56px 26px 48px; }
    .hero-auto { padding: 68px 26px 60px; }
    .hero-poster { padding: 64px 26px 56px; }
    .hero-sign { margin: 16px 16px 0; padding: 44px 24px 40px; }
    .hero-sign.hero-auto { padding: 72px 28px 64px; }
    .photo-frame { margin-left: 26px; margin-right: 26px; }
    section { padding: 52px 26px; }
    .reserve-wrap { padding: 8px 26px 54px; }
    .reserve-panel { padding: 38px 26px 32px; }
    .reserve-row { grid-template-columns: 1fr; }
    .actions .btn { flex: 1 1 auto; }
    .foot { padding-bottom: 104px; }
    .bar {
      display: flex; position: fixed; left: 0; right: 0; bottom: 0; z-index: 5;
      align-items: center; justify-content: space-between; gap: 14px;
      padding: 12px 18px calc(12px + env(safe-area-inset-bottom));
      background: var(--paper); border-top: 1px solid var(--line);
    }
    .bar .who { font-size: 15px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bar .call {
      flex: none; display: inline-flex; align-items: center; min-height: 50px; padding: 0 24px;
      border-radius: var(--btn-radius); background: var(--accent); color: var(--on-accent);
      font-size: 17px; font-weight: 700; text-decoration: none;
    }
  }
  @media print {
    body { background: #FFFFFF; }
    .bar { display: none !important; }
    .page { max-width: none; margin: 0; box-shadow: none; }
    section { break-inside: avoid; }
  }
`;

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
    heroAccent: THEMES.neighborhood.accent,
    heroAccentInk: THEMES.neighborhood.accentInk,
    heroSoft: THEMES.neighborhood.heroBg,
    design: THEMES.neighborhood,
  };
  const theme = payload.design;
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
        ? `<a class="crow" href="${esc(phoneHref)}"><span class="k">전화</span><span class="v">${esc(payload.phone)}</span><span class="arrow" aria-hidden="true">↗</span></a>`
        : `<div class="crow"><span class="k">전화</span><span class="v">${esc(payload.phone)}</span></div>`
    );
  }
  if (payload.kakao) {
    contacts.push(
      kakaoHref
        ? `<a class="crow" href="${esc(kakaoHref)}" target="_blank" rel="noopener"><span class="k">카카오톡</span><span class="v">상담하기</span><span class="arrow" aria-hidden="true">↗</span></a>`
        : `<div class="crow"><span class="k">카카오톡</span><span class="v">${esc(payload.kakao)}</span><button type="button" class="copy" data-copy="${esc(payload.kakao)}">복사</button></div>`
    );
  }
  if (payload.naver) {
    contacts.push(
      naverHref
        ? `<a class="crow" href="${esc(naverHref)}" target="_blank" rel="noopener"><span class="k">네이버</span><span class="v">보기</span><span class="arrow" aria-hidden="true">↗</span></a>`
        : `<div class="crow"><span class="k">네이버</span><span class="v">${esc(payload.naver)}</span></div>`
    );
  }

  const actions = `<div class="actions">
        <a class="btn" href="#reserve">예약하기</a>
        ${phoneHref ? `<a class="btn ghost" href="${esc(phoneHref)}">전화하기</a>` : ''}
      </div>`;
  const mark = Array.from(payload.headline || payload.businessName || '가')[0] ?? '가';
  const heroInner = `<div class="hero-inner">
      <p class="kicker"><span class="kicker-rule" aria-hidden="true"></span>${esc(theme.kicker)}</p>
      <h1>${esc(payload.headline)}</h1>
      ${payload.tagline ? `<p class="tagline">${esc(payload.tagline)}</p>` : ''}
      ${actions}
    </div>`;
  const photoFigure = (framed: boolean) =>
    site.photo_url
      ? `<figure class="photo ${framed ? 'photo-frame' : 'photo-full'}"><img class="hero-photo" src="${esc(site.photo_url)}" alt="${esc(payload.businessName)} 대표 사진" /></figure>`
      : '';

  let heroBlock: string;
  if (!site.photo_url) {
    const sign = theme.layout === 'signboard' ? ' hero-sign' : '';
    const poster = theme.layout === 'poster' ? ' hero-poster' : '';
    heroBlock = `<header class="hero hero-auto${sign}${poster}"><span class="mark" aria-hidden="true">${esc(mark)}</span>${heroInner}</header>`;
  } else if (theme.layout === 'editorial') {
    heroBlock = `${photoFigure(false)}<header class="hero">${heroInner}</header>`;
  } else if (theme.layout === 'signboard') {
    heroBlock = `<header class="hero hero-sign">${heroInner}</header>${photoFigure(true)}`;
  } else if (theme.layout === 'poster') {
    heroBlock = `<header class="hero hero-poster">${heroInner}</header>${photoFigure(false)}`;
  } else {
    heroBlock = `<header class="hero">${heroInner}</header>${photoFigure(true)}`;
  }

  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="theme-color" content="${esc(theme.paper)}" />
<meta name="description" content="${esc(description)}" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:url" content="${esc(publicUrl)}" />
${ogImage ? `<meta property="og:image" content="${esc(ogImage)}" />\n<meta name="twitter:card" content="summary_large_image" />` : ''}
<title>${esc(title)}</title>
<style>${PAGE_CSS}</style></head>
<body style="${esc(themeCssVars(theme))}"><div class="page layout-${esc(theme.layout)} align-${esc(theme.align)} display-${esc(theme.display)}" data-theme="${esc(theme.theme)}">
  ${heroBlock}
  ${payload.intro ? `<section><div class="label">소개</div><p class="intro">${esc(payload.intro)}</p></section>` : ''}
  ${strengths}
  <section id="reserve" class="reserve-wrap">
    <div class="reserve-panel">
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
    </div>
  </section>
  ${contacts.length ? `<section><div class="label">연락처</div><div class="contact">${contacts.join('')}</div></section>` : ''}
  ${payload.closing ? `<section class="closing-block"><div class="closing-rule" aria-hidden="true"></div><p class="closing">${esc(payload.closing)}</p></section>` : ''}
  <div class="foot"><span>© ${new Date().getFullYear()} ${esc(payload.businessName)}</span></div>
  <div class="bar"><span class="who">${esc(payload.businessName)}</span><a class="call" href="#reserve">예약하기</a></div>
</div>
<script>
  (function () {
    function copyText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text);
      }
      return new Promise(function (resolve, reject) {
        try {
          var area = document.createElement('textarea');
          area.value = text;
          area.setAttribute('readonly', 'readonly');
          area.style.position = 'fixed';
          area.style.opacity = '0';
          document.body.appendChild(area);
          area.select();
          var ok = document.execCommand('copy');
          document.body.removeChild(area);
          ok ? resolve() : reject(new Error('copy failed'));
        } catch (error) {
          reject(error);
        }
      });
    }
    document.addEventListener('click', function (event) {
      var button = event.target && event.target.closest ? event.target.closest('.copy') : null;
      if (!button) return;
      copyText(button.getAttribute('data-copy') || '').then(function () {
        button.textContent = '복사했어요';
        setTimeout(function () { button.textContent = '복사'; }, 1800);
      }).catch(function () {
        button.textContent = '길게 눌러 복사';
      });
    });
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
