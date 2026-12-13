import { Platform } from 'react-native';

import { DIRECTOR_ROLE, SALES_DIRECTOR, SUGGESTED_DIRECTOR_NAME } from './seed';
import type {
  BrainProvider,
  BrainSettings,
  CompanyProfile,
  DataStore,
  SalesTone,
  Staff,
  StaffSkill,
  StartMode,
} from './types';
import {
  DEFAULT_BRAIN,
  DEFAULT_BRAND_TITLE,
  DEFAULT_COMPANY_PROFILE,
  LEGACY_BRAND_TITLE,
  SETTING_KEYS,
} from './types';

export * from './types';
export {
  STARTER_STAFF,
  SALES_DIRECTOR,
  SUGGESTED_DIRECTOR_NAME,
  DIRECTOR_ROLE,
  STAFF_COLORS,
  STAFF_EMOJIS,
} from './seed';
export { newId, now, formatTimestamp, formatRelativeTime } from './id';

let storePromise: Promise<DataStore> | null = null;

async function createStore(): Promise<DataStore> {
  let store: DataStore;
  if (Platform.OS === 'web') {
    const { WebStore } = await import('./webStore');
    store = new WebStore();
  } else {
    const { SqliteStore } = await import('./sqliteStore');
    store = new SqliteStore();
  }

  await store.init();
  await migrateDirector(store);
  await seedIfNeeded(store);
  await ensureDefaults(store);
  await importProfileFromSalesSiteInStore(store);
  return store;
}

/** Single shared store, opened and migrated on first use. */
export function getStore(): Promise<DataStore> {
  if (!storePromise) {
    storePromise = createStore();
  }
  return storePromise;
}

const ALL_SKILLS: StaffSkill[] = [
  'margin_calc',
  'sns_copy',
  'phone_action',
  'cs_reply',
  'checklist',
  'web_search',
];

/* ------------------------------------------------------------------ *
 * 영업 본부장 시드 · 마이그레이션
 *
 * 신규 설치는 본부장 한 명만 시드한다. 이름은 온보딩에서 사장님이
 * 정하고, 제안 이름은 그때만 보여준다. 기존 DB에서는 행을 지우지 않고
 * 이름이 정확히 옛 기본값인 행 하나만 영업 본부장으로 갱신한다.
 * 사용자가 바꾼 이름은 건드리지 않는다.
 * ------------------------------------------------------------------ */

/**
 * 옛 스타터 기본 이름. 마이그레이션 대조 전용이며 화면에 표시하지 않는다.
 * 이 문자열이 store에 남아 있는 유일한 이유는 기존 DB의 기본값 행을
 * 정확히 찾기 위해서다.
 */
const LEGACY_DIRECTOR_NAME = '단짠 소싱';

/**
 * v5.6부터 본부장 기본 이름은 아비다. 옛 기본 이름이 그대로 남아 있는
 * 설치만 아비로 바꾼다. 사장님이 직접 지은 다른 이름은 건드리지 않는다.
 */
const LEGACY_SUGGESTED_DIRECTOR_NAME = '민수';

function normalizeDirectorName(name?: string | null): string {
  const trimmed = name?.trim() ?? '';
  if (!trimmed || trimmed === LEGACY_SUGGESTED_DIRECTOR_NAME) {
    return SUGGESTED_DIRECTOR_NAME;
  }
  return trimmed;
}

/** 옛 기본 업무 문구. 그대로일 때만 본부장 업무로 넓힌다 (사용자 수정 보존). */
const LEGACY_DIRECTOR_DUTIES =
  '도매가·배송비·수수료를 넣어 순수익과 마진율을 계산하고 진행/보류/패스로 판정한다. 최저가 마진, 부피·무게, 반품률, AS 가능성까지 점검한다.';

/** Hires the sales director — the only seed a new install gets. */
async function seedDirector(store: DataStore, chosenName?: string): Promise<Staff> {
  const savedName = await store.getSetting(SETTING_KEYS.directorName);
  const name = normalizeDirectorName(chosenName?.trim() || savedName);
  const director = await store.createStaff({
    ...SALES_DIRECTOR,
    name,
    skills: (SALES_DIRECTOR.skills ?? []).filter((skill): skill is StaffSkill =>
      ALL_SKILLS.includes(skill)
    ),
  });
  await store.setSetting(SETTING_KEYS.directorStaffId, director.id);
  await store.setSetting(SETTING_KEYS.directorMigrated, '1');
  await store.setSetting(SETTING_KEYS.seeded, new Date().toISOString());
  await store.setSetting(SETTING_KEYS.directorName, name);
  await store.recordAudit('staff.seeded', `영업 본부장 ${name} 출근`);
  return director;
}

/**
 * Who is the director, without changing any row?
 * 1) the remembered staff id, 2) a row whose role is 영업 본부장,
 * 3) the earliest hired active employee (the renamed legacy starter is
 *    normally the first row, so a user-renamed director is still found).
 */
async function resolveDirector(store: DataStore, staff?: Staff[]): Promise<Staff | null> {
  const roster = staff ?? (await store.listStaff());
  if (roster.length === 0) return null;

  const rememberedId = await store.getSetting(SETTING_KEYS.directorStaffId);
  const remembered = rememberedId ? roster.find((member) => member.id === rememberedId) : undefined;
  if (remembered) return remembered;

  const byHireDate = [...roster].sort((a, b) => a.createdAt - b.createdAt);
  const byRole = byHireDate.find((member) => member.role === DIRECTOR_ROLE);
  if (byRole) return byRole;

  return byHireDate.find((member) => member.isActive) ?? byHireDate[0];
}

async function rememberDirector(store: DataStore, director: Staff | null): Promise<Staff | null> {
  if (!director) return null;
  const rememberedId = await store.getSetting(SETTING_KEYS.directorStaffId);
  if (rememberedId !== director.id) {
    await store.setSetting(SETTING_KEYS.directorStaffId, director.id);
  }
  return director;
}

/**
 * One-time legacy rename + director id resolution. Runs on every boot but
 * only ever touches the single row still carrying the exact legacy default
 * name, and only before the migrated flag is set — so a name the owner
 * chose (including renaming back later) is never overwritten. No row is
 * deleted; every other employee and record is preserved as-is.
 */
async function migrateDirector(store: DataStore): Promise<Staff | null> {
  const roster = await store.listStaff();
  if (roster.length === 0) return null;

  const migrated = await store.getSetting(SETTING_KEYS.directorMigrated);
  if (migrated !== '1') {
    const legacy = [...roster]
      .sort((a, b) => a.createdAt - b.createdAt)
      .find((member) => member.name === LEGACY_DIRECTOR_NAME);
    if (legacy) {
      const skills = [...legacy.skills];
      for (const skill of SALES_DIRECTOR.skills ?? []) {
        if (!skills.includes(skill)) skills.push(skill);
      }
      await store.updateStaff(legacy.id, {
        name: SUGGESTED_DIRECTOR_NAME,
        role: DIRECTOR_ROLE,
        skills,
        // 업무 문구는 옛 기본값 그대로일 때만 넓힌다. 말투·이모지·색상은 유지.
        ...(legacy.duties === LEGACY_DIRECTOR_DUTIES ? { duties: SALES_DIRECTOR.duties } : {}),
      });
      await store.setSetting(SETTING_KEYS.directorName, SUGGESTED_DIRECTOR_NAME);
      await store.recordAudit('staff.director_migrated', `${SUGGESTED_DIRECTOR_NAME} · ${DIRECTOR_ROLE}`);
    }
    await store.setSetting(SETTING_KEYS.directorMigrated, '1');
  }

  let director = await resolveDirector(store);
  if (director?.name === LEGACY_SUGGESTED_DIRECTOR_NAME) {
    director =
      (await store.updateStaff(director.id, { name: SUGGESTED_DIRECTOR_NAME })) ?? director;
    await store.setSetting(SETTING_KEYS.directorName, SUGGESTED_DIRECTOR_NAME);
    await store.recordAudit(
      'staff.director_renamed',
      `${SUGGESTED_DIRECTOR_NAME} · ${DIRECTOR_ROLE}`
    );
  } else if (
    (await store.getSetting(SETTING_KEYS.directorName))?.trim() ===
    LEGACY_SUGGESTED_DIRECTOR_NAME
  ) {
    await store.setSetting(SETTING_KEYS.directorName, SUGGESTED_DIRECTOR_NAME);
  }

  return rememberDirector(store, director);
}

/**
 * The director is hired after onboarding, not before it. Once onboarding is
 * done the app always has a director: an existing install that chose the
 * old empty desk (or deleted every employee) gets the director seeded on
 * upgrade instead of an empty home. Existing employees are never touched.
 */
async function seedIfNeeded(store: DataStore): Promise<void> {
  const count = await store.countStaff();
  if (count > 0) return;

  const onboardingDone = await store.getSetting(SETTING_KEYS.onboardingDone);
  if (onboardingDone !== '1') return;

  await seedDirector(store);
}

/** The current sales director, or null before onboarding seeds one. */
export async function loadDirector(): Promise<Staff | null> {
  const store = await getStore();
  return rememberDirector(store, await resolveDirector(store));
}

/**
 * The sales director, seeding one if the roster is empty. UI calls this
 * when the home screen needs a director no matter how the install started.
 */
export async function ensureDirector(): Promise<Staff> {
  const store = await getStore();
  const existing = await migrateDirector(store);
  if (existing) return existing;
  return seedDirector(store);
}

async function ensureDefaults(store: DataStore): Promise<void> {
  const brand = await store.getSetting(SETTING_KEYS.brandTitle);
  if (!brand || !brand.trim()) {
    await store.setSetting(SETTING_KEYS.brandTitle, DEFAULT_BRAND_TITLE);
  } else if (brand.trim() === LEGACY_BRAND_TITLE) {
    // v3.1 renamed the app: an untouched old default becomes the new one.
    // A title the owner typed themselves is never overwritten.
    await store.setSetting(SETTING_KEYS.brandTitle, DEFAULT_BRAND_TITLE);
  }
  const provider = await store.getSetting(SETTING_KEYS.brainProvider);
  if (!provider) {
    await store.setSetting(SETTING_KEYS.brainProvider, DEFAULT_BRAIN.provider);
  }
  const grounding = await store.getSetting(SETTING_KEYS.searchGrounding);
  if (grounding === null) {
    await store.setSetting(SETTING_KEYS.searchGrounding, DEFAULT_BRAIN.searchGrounding ? 'true' : 'false');
  }

  // v4.0: the keyless AI brain is the default. An install that still has the
  // old 'local' default is moved to it once; a provider the owner picked after
  // v4.0 is never touched.
  const autoMigrated = await store.getSetting(SETTING_KEYS.brainAutoMigrated);
  if (autoMigrated !== '1') {
    const current = await store.getSetting(SETTING_KEYS.brainProvider);
    if (!current || current === 'local') {
      await store.setSetting(SETTING_KEYS.brainProvider, DEFAULT_BRAIN.provider);
    }
    await store.setSetting(SETTING_KEYS.brainAutoMigrated, '1');
  }
}

/** Normalises whatever the user typed into a short, usable brand title. */
export function normalizeBrandTitle(raw: string): string {
  const trimmed = raw.replace(/\s+/g, ' ').trim();
  if (!trimmed) return DEFAULT_BRAND_TITLE;
  return trimmed.slice(0, 20);
}

/* ------------------------------------------------------------------ *
 * 가게 정보 (CompanyProfile) — settings key-value에 키만 추가
 * ------------------------------------------------------------------ */

const SALES_TONES: SalesTone[] = ['store', 'teacher', 'b2b', 'pro'];

function isSalesTone(value: string | null | undefined): value is SalesTone {
  return SALES_TONES.includes(value as SalesTone);
}

/** Trims, drops blanks and duplicates; keeps the owner's order. */
export function normalizeStrengths(input: readonly string[]): string[] {
  const seen = new Set<string>();
  const strengths: string[] = [];
  for (const item of input) {
    const trimmed = typeof item === 'string' ? item.trim() : '';
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    strengths.push(trimmed);
    if (strengths.length >= 10) break;
  }
  return strengths;
}

function parseStrengths(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? normalizeStrengths(parsed as string[]) : [];
  } catch {
    return [];
  }
}

async function loadProfileFromStore(store: DataStore): Promise<CompanyProfile> {
  const [
    brandTitle,
    companyName,
    ownerName,
    industry,
    rules,
    tagline,
    strengths,
    phone,
    kakao,
    naver,
    booking,
    photoUri,
    tone,
  ] = await Promise.all([
    store.getSetting(SETTING_KEYS.brandTitle),
    store.getSetting(SETTING_KEYS.companyName),
    store.getSetting(SETTING_KEYS.ownerName),
    store.getSetting(SETTING_KEYS.industry),
    store.getSetting(SETTING_KEYS.rules),
    store.getSetting(SETTING_KEYS.tagline),
    store.getSetting(SETTING_KEYS.strengths),
    store.getSetting(SETTING_KEYS.phone),
    store.getSetting(SETTING_KEYS.kakao),
    store.getSetting(SETTING_KEYS.naver),
    store.getSetting(SETTING_KEYS.booking),
    store.getSetting(SETTING_KEYS.photoUri),
    store.getSetting(SETTING_KEYS.tone),
  ]);

  return {
    brandTitle: brandTitle?.trim() || DEFAULT_COMPANY_PROFILE.brandTitle,
    companyName: companyName ?? '',
    ownerName: ownerName ?? '',
    industry: industry ?? '',
    rules: rules ?? '',
    tagline: tagline ?? '',
    strengths: parseStrengths(strengths),
    phone: phone ?? '',
    kakao: kakao ?? '',
    naver: naver ?? '',
    booking: booking ?? '',
    photoUri: photoUri ?? '',
    tone: isSalesTone(tone) ? tone : DEFAULT_COMPANY_PROFILE.tone,
  };
}

export async function loadProfile(): Promise<CompanyProfile> {
  const store = await getStore();
  return loadProfileFromStore(store);
}

async function saveProfileToStore(
  store: DataStore,
  patch: Partial<CompanyProfile>
): Promise<CompanyProfile> {
  if (patch.brandTitle !== undefined) {
    await store.setSetting(SETTING_KEYS.brandTitle, normalizeBrandTitle(patch.brandTitle));
  }
  if (patch.companyName !== undefined) {
    await store.setSetting(SETTING_KEYS.companyName, patch.companyName.trim());
  }
  if (patch.ownerName !== undefined) {
    await store.setSetting(SETTING_KEYS.ownerName, patch.ownerName.trim());
  }
  if (patch.industry !== undefined) {
    await store.setSetting(SETTING_KEYS.industry, patch.industry.trim());
  }
  if (patch.rules !== undefined) {
    await store.setSetting(SETTING_KEYS.rules, patch.rules.trim());
  }
  if (patch.tagline !== undefined) {
    await store.setSetting(SETTING_KEYS.tagline, patch.tagline.trim());
  }
  if (patch.strengths !== undefined) {
    await store.setSetting(
      SETTING_KEYS.strengths,
      JSON.stringify(normalizeStrengths(patch.strengths))
    );
  }
  if (patch.phone !== undefined) {
    await store.setSetting(SETTING_KEYS.phone, patch.phone.trim());
  }
  if (patch.kakao !== undefined) {
    await store.setSetting(SETTING_KEYS.kakao, patch.kakao.trim());
  }
  if (patch.naver !== undefined) {
    await store.setSetting(SETTING_KEYS.naver, patch.naver.trim());
  }
  if (patch.booking !== undefined) {
    await store.setSetting(SETTING_KEYS.booking, patch.booking.trim());
  }
  if (patch.photoUri !== undefined) {
    await store.setSetting(SETTING_KEYS.photoUri, patch.photoUri.trim());
  }
  if (patch.tone !== undefined && isSalesTone(patch.tone)) {
    await store.setSetting(SETTING_KEYS.tone, patch.tone);
  }
  return loadProfileFromStore(store);
}

export async function saveProfile(patch: Partial<CompanyProfile>): Promise<CompanyProfile> {
  const store = await getStore();
  return saveProfileToStore(store, patch);
}

/**
 * 영업 사이트 meta → 가게 정보 자동 채우기 (빈 항목만, 1회).
 *
 * 가장 최근 영업 사이트의 4칸 입력(상호·소개·강점·연락처·톤)을 가게
 * 정보의 빈 항목에만 복사한다. 이미 입력한 값은 덮지 않는다. 부팅 시
 * createStore가 자동으로 한 번 수행하고, UI가 직접 불러도 된다.
 * 영업 사이트가 아직 없으면 완료로 표시하지 않아, 사이트를 만든 뒤
 * 다음 부팅/호출에서 채워진다. force를 주면 완료 표시를 무시하고
 * 다시 빈 항목만 채운다.
 */
async function importProfileFromSalesSiteInStore(
  store: DataStore,
  force = false
): Promise<CompanyProfile> {
  if (!force) {
    const imported = await store.getSetting(SETTING_KEYS.profileSalesMetaImported);
    if (imported === '1') return loadProfileFromStore(store);
  }

  const sites = await store.listDocuments('sales_page');
  if (sites.length === 0) return loadProfileFromStore(store);

  const latest = [...sites].sort(
    (a, b) => b.createdAt - a.createdAt || b.updatedAt - a.updatedAt
  )[0];
  const meta = latest.meta;
  const profile = await loadProfileFromStore(store);
  const patch: Partial<CompanyProfile> = {};

  const fillText = (
    key: 'companyName' | 'tagline' | 'phone' | 'kakao' | 'naver' | 'booking',
    value: string | undefined
  ) => {
    if (!profile[key].trim() && value?.trim()) patch[key] = value.trim();
  };
  fillText('companyName', meta.businessName);
  fillText('tagline', meta.tagline);
  fillText('phone', meta.phone);
  fillText('kakao', meta.kakao);
  fillText('naver', meta.naver);
  fillText('booking', meta.booking);

  if (profile.strengths.length === 0 && meta.strengths) {
    const strengths = normalizeStrengths(meta.strengths);
    if (strengths.length > 0) patch.strengths = strengths;
  }

  // 톤은 기본값('store')과 사용자가 고른 값을 구분할 수 없어,
  // 저장된 톤 키가 아예 없을 때만 사이트 톤을 가져온다.
  const storedTone = await store.getSetting(SETTING_KEYS.tone);
  if (storedTone === null && isSalesTone(meta.tone)) {
    patch.tone = meta.tone;
  }

  if (Object.keys(patch).length > 0) {
    await saveProfileToStore(store, patch);
    await store.recordAudit('profile.sales_meta_imported', latest.id);
  }
  await store.setSetting(SETTING_KEYS.profileSalesMetaImported, '1');
  return loadProfileFromStore(store);
}

export async function importProfileFromSalesSite(options?: {
  force?: boolean;
}): Promise<CompanyProfile> {
  const store = await getStore();
  return importProfileFromSalesSiteInStore(store, options?.force ?? false);
}

export async function loadBrain(): Promise<BrainSettings> {
  const store = await getStore();
  const [provider, grounding] = await Promise.all([
    store.getSetting(SETTING_KEYS.brainProvider),
    store.getSetting(SETTING_KEYS.searchGrounding),
  ]);
  const allowed: BrainProvider[] = ['auto', 'local', 'groq', 'gemini'];
  return {
    provider: allowed.includes((provider ?? '') as BrainProvider)
      ? ((provider ?? 'auto') as BrainProvider)
      : 'auto',
    searchGrounding: grounding === null ? true : grounding === 'true',
  };
}

export async function saveBrain(next: BrainSettings): Promise<void> {
  const store = await getStore();
  await store.setSetting(SETTING_KEYS.brainProvider, next.provider);
  await store.setSetting(SETTING_KEYS.searchGrounding, next.searchGrounding ? 'true' : 'false');
}

/** Has the owner already been through the welcome screen? */
export async function hasFinishedOnboarding(): Promise<boolean> {
  const store = await getStore();
  return (await store.getSetting(SETTING_KEYS.onboardingDone)) === '1';
}

/**
 * The welcome screen's start: saves the shop title and the director name
 * the owner chose, makes sure that director is on duty, and closes
 * onboarding. `mode` is accepted for call-site compatibility and ignored.
 */
export async function completeOnboarding(
  rawTitle: string,
  mode: StartMode,
  chosenDirectorName?: string
): Promise<void> {
  void mode;
  const store = await getStore();
  const brand = normalizeBrandTitle(rawTitle);
  await store.setSetting(SETTING_KEYS.brandTitle, brand);

  const name = normalizeDirectorName(chosenDirectorName?.trim().slice(0, 20));
  await store.setSetting(SETTING_KEYS.directorName, name);
  let director = await migrateDirector(store);
  if (director) {
    if (director.name !== name) {
      director = (await store.updateStaff(director.id, { name })) ?? director;
    }
  } else {
    director = await seedDirector(store, name);
  }

  await store.setSetting(SETTING_KEYS.onboardingDone, '1');
  await store.recordAudit(
    'onboarding.completed',
    `${brand} · 영업 본부장 ${director.name} 시작`
  );
}

/**
 * "초기 화면(신규 회원)으로 리셋": wipes every row (가게 정보·본부장 id 등
 * settings 키도 함께), clears the onboarding flag and returns to the
 * welcome screen so the first-run flow can be walked again.
 */
export async function resetToOnboarding(): Promise<void> {
  const store = await getStore();
  await store.resetAll();
  await ensureDefaults(store);
  await store.setSetting(SETTING_KEYS.onboardingDone, '0');
  await store.recordAudit('onboarding.reset', '초기 화면(신규 회원)으로 리셋');
}

/** Full reset: wipes every row, then re-seeds the same-named director. */
export async function factoryReset(): Promise<void> {
  const store = await getStore();
  const director = await loadDirector();
  const chosenName =
    director?.name?.trim() ||
    (await store.getSetting(SETTING_KEYS.directorName))?.trim() ||
    SUGGESTED_DIRECTOR_NAME;
  await store.resetAll();
  await ensureDefaults(store);
  await seedDirector(store, chosenName);
  await store.setSetting(SETTING_KEYS.onboardingDone, '1');
}
