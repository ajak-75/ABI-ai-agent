import { Platform } from 'react-native';

import { STARTER_STAFF } from './seed';
import type {
  BrainProvider,
  BrainSettings,
  CompanyProfile,
  DataStore,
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
export { STARTER_STAFF, STAFF_COLORS, STAFF_EMOJIS } from './seed';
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
  await seedIfNeeded(store);
  await ensureDefaults(store);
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

/** Hires the four starter employees. Callers decide *when* that is right. */
async function seedStarterTeam(store: DataStore): Promise<void> {
  for (const starter of STARTER_STAFF) {
    await store.createStaff({
      ...starter,
      skills: (starter.skills ?? []).filter((skill): skill is StaffSkill =>
        ALL_SKILLS.includes(skill)
      ),
    });
  }
  await store.setSetting(SETTING_KEYS.seeded, new Date().toISOString());
  await store.recordAudit('staff.seeded', `스타터 직원 ${STARTER_STAFF.length}명 자동 채용`);
}

/**
 * Starter staff are hired after onboarding, not before it: the welcome screen
 * lets a new owner choose an empty desk. Until then the roster stays empty.
 */
async function seedIfNeeded(store: DataStore): Promise<void> {
  const count = await store.countStaff();
  if (count > 0) return;

  const onboardingDone = await store.getSetting(SETTING_KEYS.onboardingDone);
  if (onboardingDone !== '1') return;

  const seededAt = await store.getSetting(SETTING_KEYS.seeded);
  if (seededAt) return;

  await seedStarterTeam(store);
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

export async function loadProfile(): Promise<CompanyProfile> {
  const store = await getStore();
  const [brandTitle, companyName, ownerName, industry, rules] = await Promise.all([
    store.getSetting(SETTING_KEYS.brandTitle),
    store.getSetting(SETTING_KEYS.companyName),
    store.getSetting(SETTING_KEYS.ownerName),
    store.getSetting(SETTING_KEYS.industry),
    store.getSetting(SETTING_KEYS.rules),
  ]);

  return {
    brandTitle: brandTitle?.trim() || DEFAULT_COMPANY_PROFILE.brandTitle,
    companyName: companyName ?? '',
    ownerName: ownerName ?? '',
    industry: industry ?? '',
    rules: rules ?? '',
  };
}

export async function saveProfile(patch: Partial<CompanyProfile>): Promise<CompanyProfile> {
  const store = await getStore();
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
  return loadProfile();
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

/**
 * 14일 무료 체험의 시작 시각(ms). 처음 한 번만 이 기기에 기록하고, 그 뒤엔
 * 같은 값을 읽는다 — 서버·계정·개인정보 없음(v5.9.8).
 */
export async function loadTrialStart(): Promise<number> {
  const store = await getStore();
  const existing = await store.getSetting(SETTING_KEYS.trialStartAt);
  const parsed = existing ? Number(existing) : NaN;
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  const now = Date.now();
  await store.setSetting(SETTING_KEYS.trialStartAt, String(now));
  await store.recordAudit('trial.started', '14일 무료 체험 시작 (기기 로컬)');
  return now;
}

/** Has the owner already been through the welcome screen? */
export async function hasFinishedOnboarding(): Promise<boolean> {
  const store = await getStore();
  return (await store.getSetting(SETTING_KEYS.onboardingDone)) === '1';
}

/**
 * The welcome screen's "사령부 시작하기": saves the CEO title, sets the team
 * (empty desk or the four starter employees) and closes onboarding.
 */
export async function completeOnboarding(rawTitle: string, mode: StartMode): Promise<void> {
  const store = await getStore();
  const brand = normalizeBrandTitle(rawTitle);
  await store.setSetting(SETTING_KEYS.brandTitle, brand);

  if (mode === 'starter') {
    if ((await store.countStaff()) === 0) {
      await seedStarterTeam(store);
    } else {
      await store.setSetting(SETTING_KEYS.seeded, new Date().toISOString());
    }
  } else {
    // Empty desk: clear untouched auto-hired starter rows only. An employee the
    // owner already talked to is their work, not ours to delete.
    const staff = await store.listStaff();
    const threads = await store.listThreads();
    const starterNames = new Set(STARTER_STAFF.map((starter) => starter.name));
    for (const member of staff) {
      if (!starterNames.has(member.name)) continue;
      const thread = threads.find((item) => item.staffId === member.id);
      const messages = thread ? await store.listMessages(thread.id) : [];
      if (messages.length === 0) {
        await store.deleteStaff(member.id);
      }
    }
    await store.setSetting(SETTING_KEYS.seeded, 'empty');
  }

  await store.setSetting(SETTING_KEYS.onboardingDone, '1');
  await store.recordAudit(
    'onboarding.completed',
    `${brand} · ${mode === 'starter' ? `추천 팀 ${STARTER_STAFF.length}명` : '빈 팀 0명'}`
  );
}

/**
 * "초기 화면(신규 회원)으로 리셋": wipes every row, clears the onboarding flag
 * and returns to the welcome screen so the first-run flow can be walked again.
 */
export async function resetToOnboarding(): Promise<void> {
  const store = await getStore();
  await store.resetAll();
  await ensureDefaults(store);
  await store.setSetting(SETTING_KEYS.onboardingDone, '0');
  await store.recordAudit('onboarding.reset', '초기 화면(신규 회원)으로 리셋');
}

/** Full reset: wipes every row, then re-seeds the four starter employees. */
export async function factoryReset(): Promise<void> {
  const store = await getStore();
  await store.resetAll();
  await ensureDefaults(store);
  await seedStarterTeam(store);
  await store.setSetting(SETTING_KEYS.onboardingDone, '1');
}
