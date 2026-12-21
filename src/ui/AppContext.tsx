import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { purgeLegacySalesPages } from '../docs/legacySites';
import { daysLeftInTrial, TRIAL_DAYS } from '../docs/trial';
import {
  completeOnboarding,
  getStore,
  hasFinishedOnboarding,
  loadProfile,
  loadTrialStart,
  normalizeBrandTitle,
  resetToOnboarding,
  saveProfile,
} from '../store';
import type { CompanyProfile, Staff, StartMode } from '../store/types';
import { DEFAULT_COMPANY_PROFILE } from '../store/types';

interface AppStateValue {
  ready: boolean;
  error: string | null;
  /** First run (or a deliberate reset): show the welcome screen instead of the tabs. */
  needsOnboarding: boolean;
  brandTitle: string;
  profile: CompanyProfile;
  staff: Staff[];
  activeStaff: Staff[];
  /** 14일 무료 체험 남은 일수 (D-14 … D-0) — 이 기기 로컬 기록 기준. */
  trialDaysLeft: number;
  version: number;
  bumpVersion: () => void;
  reload: () => Promise<void>;
  reloadStaff: () => Promise<void>;
  setBrandTitle: (title: string) => Promise<void>;
  updateProfile: (patch: Partial<CompanyProfile>) => Promise<void>;
  /** Welcome screen: save the CEO title, pick the team, enter the command center. */
  startCommander: (title: string, mode: StartMode) => Promise<void>;
  /** 회사·설정 → 초기 화면(신규 회원)으로 리셋. */
  restartFromOnboarding: () => Promise<void>;
}

const AppStateContext = createContext<AppStateValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [profile, setProfile] = useState<CompanyProfile>(DEFAULT_COMPANY_PROFILE);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [trialDaysLeft, setTrialDaysLeft] = useState(TRIAL_DAYS);
  const [version, setVersion] = useState(0);

  const bumpVersion = useCallback(() => setVersion((value) => value + 1), []);

  const reloadStaff = useCallback(async () => {
    const store = await getStore();
    setStaff(await store.listStaff());
  }, []);

  const reload = useCallback(async () => {
    const nextProfile = await loadProfile();
    setProfile(nextProfile);
    await reloadStaff();
  }, [reloadStaff]);

  useEffect(() => {
    let cancelled = false;
    const boot = async () => {
      try {
        await getStore();
        const nextProfile = await loadProfile();
        const store = await getStore();
        // v5.9.7 — 덮어 설치한 폰에 남은 옛 `*.workers.dev` 매장은 켤 때 스스로 지운다.
        await purgeLegacySalesPages(store);
        // v5.9.8 — 14일 무료 체험 시계: 첫 실행 시각을 이 폰에만 기록한다.
        const trialStart = await loadTrialStart();
        const staffList = await store.listStaff();
        const onboarded = await hasFinishedOnboarding();
        if (cancelled) return;
        setProfile(nextProfile);
        setStaff(staffList);
        setTrialDaysLeft(daysLeftInTrial(trialStart));
        setNeedsOnboarding(!onboarded);
        setReady(true);
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : '데이터베이스를 열지 못했습니다.');
        }
      }
    };
    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  // Any screen that hires, edits or removes an employee bumps the version;
  // reloading here keeps the roster and the meeting participants in sync.
  useEffect(() => {
    if (!ready) return;
    void reloadStaff();
  }, [ready, version, reloadStaff]);

  const setBrandTitle = useCallback(
    async (title: string) => {
      const clean = normalizeBrandTitle(title);
      const next = await saveProfile({ brandTitle: clean });
      setProfile(next);
      const store = await getStore();
      await store.recordAudit('profile.brand_title', clean);
      bumpVersion();
    },
    [bumpVersion]
  );

  const updateProfile = useCallback(
    async (patch: Partial<CompanyProfile>) => {
      const next = await saveProfile(patch);
      setProfile(next);
      bumpVersion();
    },
    [bumpVersion]
  );

  const startCommander = useCallback(
    async (title: string, mode: StartMode) => {
      await completeOnboarding(title, mode);
      const nextProfile = await loadProfile();
      const store = await getStore();
      setProfile(nextProfile);
      setStaff(await store.listStaff());
      setNeedsOnboarding(false);
      bumpVersion();
    },
    [bumpVersion]
  );

  const restartFromOnboarding = useCallback(async () => {
    await resetToOnboarding();
    const nextProfile = await loadProfile();
    const store = await getStore();
    setProfile(nextProfile);
    setStaff(await store.listStaff());
    setNeedsOnboarding(true);
    bumpVersion();
  }, [bumpVersion]);

  const activeStaff = useMemo(() => staff.filter((member) => member.isActive), [staff]);

  const value = useMemo<AppStateValue>(
    () => ({
      ready,
      error,
      needsOnboarding,
      brandTitle: profile.brandTitle,
      profile,
      staff,
      activeStaff,
      trialDaysLeft,
      version,
      bumpVersion,
      reload,
      reloadStaff,
      setBrandTitle,
      updateProfile,
      startCommander,
      restartFromOnboarding,
    }),
    [
      ready,
      error,
      needsOnboarding,
      profile,
      staff,
      activeStaff,
      trialDaysLeft,
      version,
      bumpVersion,
      reload,
      reloadStaff,
      setBrandTitle,
      updateProfile,
      startCommander,
      restartFromOnboarding,
    ]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useApp(): AppStateValue {
  const context = useContext(AppStateContext);
  if (!context) {
    throw new Error('useApp must be used inside AppProvider.');
  }
  return context;
}
