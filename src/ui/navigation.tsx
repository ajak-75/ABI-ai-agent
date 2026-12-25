import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { BackHandler } from 'react-native';

import type { DocumentKind } from '../store/types';

export type RootTabParamList = {
  Sales: undefined;
  Staff: undefined;
  Chat: undefined;
  Studio: undefined;
  Tasks: undefined;
  Settings: undefined;
};

export type TabNavigation = {
  navigate: (name: keyof RootTabParamList) => void;
};

/** v4.2 — 영업본부장의 광고페이지가 첫 탭이다. */
export const TAB_ORDER: Array<keyof RootTabParamList> = [
  'Sales',
  'Staff',
  'Chat',
  'Studio',
  'Tasks',
  'Settings',
];

export const TAB_LABELS: Record<keyof RootTabParamList, string> = {
  Sales: '광고페이지',
  Staff: '직원',
  Chat: '대화',
  Studio: '문서·앱',
  Tasks: '할일',
  Settings: '회사',
};

/**
 * v4.0 root stack. A tiny controlled stack instead of a nested navigator:
 * every overlay screen receives `back()`, and one BackHandler at the root maps
 * the phone's back button / gesture to the same action as the visible
 * `← 뒤로` button. The tab navigator stays mounted underneath, so returning
 * from an overlay keeps the tab the owner was on.
 */
export type AppRoute =
  | { key: string; name: 'chat'; staffId: string | null }
  | { key: string; name: 'composer'; mode: 'document' | 'miniapp'; kind?: DocumentKind; templateId?: string }
  | { key: string; name: 'viewer'; documentId: string }
  | { key: string; name: 'miniapp'; appId: string }
  /** v4.1 · 1페이지 영업 사이트: 4칸 입력 → 미리보기 → 파일 공유. */
  | { key: string; name: 'salesBuilder'; siteId?: string }
  | { key: string; name: 'salesSite'; siteId: string }
  /** v5.9.2 — 첫 화면의 네 번째·세 번째 기능. */
  | { key: string; name: 'sns'; siteId?: string }
  | { key: string; name: 'reply'; siteId?: string };

export type RouteInput =
  | { name: 'chat'; staffId: string | null }
  | { name: 'composer'; mode: 'document' | 'miniapp'; kind?: DocumentKind; templateId?: string }
  | { name: 'viewer'; documentId: string }
  | { name: 'miniapp'; appId: string }
  | { name: 'salesBuilder'; siteId?: string }
  | { name: 'salesSite'; siteId: string }
  | { name: 'sns'; siteId?: string }
  | { name: 'reply'; siteId?: string };

interface NavValue {
  stack: AppRoute[];
  push: (route: RouteInput) => void;
  replace: (route: RouteInput) => void;
  back: () => void;
  reset: () => void;
  /** `reset()`이 불릴 때마다 1씩 늘어난다 — v6 첫 화면이 01 단계로 돌아가는 신호. */
  resetCount: number;
}

const NavContext = createContext<NavValue | null>(null);

let routeSeed = 0;

export function AppNavProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<AppRoute[]>([]);
  const [resetCount, setResetCount] = useState(0);
  const lastBackAt = useRef(0);

  const push = useCallback((route: RouteInput) => {
    routeSeed += 1;
    setStack((current) => [...current, { ...route, key: `r${routeSeed}` } as AppRoute]);
  }, []);

  const replace = useCallback((route: RouteInput) => {
    routeSeed += 1;
    setStack((current) => [
      ...current.slice(0, Math.max(0, current.length - 1)),
      { ...route, key: `r${routeSeed}` } as AppRoute,
    ]);
  }, []);

  const back = useCallback(() => {
    // A back press unmounts the screen under the finger; without this guard the
    // same tap can land on the screen underneath (usually the same top-left
    // spot) and pop twice. 320 ms is shorter than a deliberate second tap.
    const timestamp = Date.now();
    if (timestamp - lastBackAt.current < 320) return;
    lastBackAt.current = timestamp;
    setStack((current) => current.slice(0, Math.max(0, current.length - 1)));
  }, []);

  const reset = useCallback(() => {
    setStack([]);
    setResetCount((count) => count + 1);
  }, []);

  useEffect(() => {
    if (stack.length === 0) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => subscription.remove();
  }, [stack.length, back]);

  const value = useMemo<NavValue>(
    () => ({ stack, push, replace, back, reset, resetCount }),
    [stack, push, replace, back, reset, resetCount]
  );

  return <NavContext.Provider value={value}>{children}</NavContext.Provider>;
}

export function useAppNav(): NavValue {
  const context = useContext(NavContext);
  if (!context) throw new Error('useAppNav must be used inside AppNavProvider.');
  return context;
}
