import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import {
  completeOnboarding,
  getStore,
  hasFinishedOnboarding,
  loadDirector,
  loadProfile,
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
  /** 사장님이 이름을 붙인 영업 본부장. 접힌 직원들은 데이터로만 남는다. */
  director: Staff | null;
  version: number;
  bumpVersion: () => void;
  reload: () => Promise<void>;
  reloadStaff: () => Promise<void>;
  setBrandTitle: (title: string) => Promise<void>;
  updateProfile: (patch: Partial<CompanyProfile>) => Promise<void>;
  /** Welcome screen: save the shop name and the director name the owner chose. */
  startCommander: (title: string, mode: StartMode, directorName?: string) => Promise<void>;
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
  const [director, setDirector] = useState<Staff | null>(null);
  const [version, setVersion] = useState(0);

  const bumpVersion = useCallback(() => setVersion((value) => value + 1), []);

  const reloadStaff = useCallback(async () => {
    const store = await getStore();
    setStaff(await store.listStaff());
    setDirector(await loadDirector());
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
        const staffList = await store.listStaff();
        const onboarded = await hasFinishedOnboarding();
        if (cancelled) return;
        setProfile(nextProfile);
        setStaff(staffList);
        setDirector(await loadDirector());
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
    async (title: string, mode: StartMode, directorName?: string) => {
      await completeOnboarding('ABI', mode, directorName);
      if (title.trim()) await saveProfile({ companyName: title.trim() });
      const nextProfile = await loadProfile();
      const store = await getStore();
      setProfile(nextProfile);
      setStaff(await store.listStaff());
      setDirector(await loadDirector());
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
      director,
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
      director,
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
