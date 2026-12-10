import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import {
  getStore,
  loadProfile,
  normalizeBrandTitle,
  saveProfile,
} from '../store';
import type { CompanyProfile, Staff } from '../store/types';
import { DEFAULT_COMPANY_PROFILE } from '../store/types';

interface AppStateValue {
  ready: boolean;
  error: string | null;
  brandTitle: string;
  profile: CompanyProfile;
  staff: Staff[];
  activeStaff: Staff[];
  version: number;
  bumpVersion: () => void;
  reload: () => Promise<void>;
  reloadStaff: () => Promise<void>;
  setBrandTitle: (title: string) => Promise<void>;
  updateProfile: (patch: Partial<CompanyProfile>) => Promise<void>;
}

const AppStateContext = createContext<AppStateValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<CompanyProfile>(DEFAULT_COMPANY_PROFILE);
  const [staff, setStaff] = useState<Staff[]>([]);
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
        const staffList = await store.listStaff();
        if (cancelled) return;
        setProfile(nextProfile);
        setStaff(staffList);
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

  const activeStaff = useMemo(() => staff.filter((member) => member.isActive), [staff]);

  const value = useMemo<AppStateValue>(
    () => ({
      ready,
      error,
      brandTitle: profile.brandTitle,
      profile,
      staff,
      activeStaff,
      version,
      bumpVersion,
      reload,
      reloadStaff,
      setBrandTitle,
      updateProfile,
    }),
    [
      ready,
      error,
      profile,
      staff,
      activeStaff,
      version,
      bumpVersion,
      reload,
      reloadStaff,
      setBrandTitle,
      updateProfile,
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
