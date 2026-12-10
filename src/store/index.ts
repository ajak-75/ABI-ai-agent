import { Platform } from 'react-native';

import { STARTER_STAFF } from './seed';
import type {
  BrainProvider,
  BrainSettings,
  CompanyProfile,
  DataStore,
  StaffSkill,
} from './types';
import {
  DEFAULT_BRAIN,
  DEFAULT_BRAND_TITLE,
  DEFAULT_COMPANY_PROFILE,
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

async function seedIfNeeded(store: DataStore): Promise<void> {
  const count = await store.countStaff();
  if (count > 0) return;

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

async function ensureDefaults(store: DataStore): Promise<void> {
  const brand = await store.getSetting(SETTING_KEYS.brandTitle);
  if (!brand || !brand.trim()) {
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
  const allowed: BrainProvider[] = ['local', 'groq', 'gemini'];
  return {
    provider: allowed.includes((provider ?? '') as BrainProvider)
      ? ((provider ?? 'local') as BrainProvider)
      : 'local',
    searchGrounding: grounding === null ? true : grounding === 'true',
  };
}

export async function saveBrain(next: BrainSettings): Promise<void> {
  const store = await getStore();
  await store.setSetting(SETTING_KEYS.brainProvider, next.provider);
  await store.setSetting(SETTING_KEYS.searchGrounding, next.searchGrounding ? 'true' : 'false');
}

/** Full reset: wipes every row, then re-seeds the four starter employees. */
export async function factoryReset(): Promise<void> {
  const store = await getStore();
  await store.resetAll();
  await seedIfNeeded(store);
  await ensureDefaults(store);
}
