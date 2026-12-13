import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { BackHandler } from 'react-native';

import type { DocumentKind } from '../store/types';

export type RootTabParamList = {
  Home: undefined;
  Vault: undefined;
  Shop: undefined;
};

export type TabNavigation = {
  navigate: (name: keyof RootTabParamList) => void;
};

export const TAB_ORDER: Array<keyof RootTabParamList> = ['Home', 'Vault', 'Shop'];

export const TAB_LABELS: Record<keyof RootTabParamList, string> = {
  Home: '홈',
  Vault: '보관함',
  Shop: '내 가게',
};

/**
 * v4.0 root stack. A tiny controlled stack instead of a nested navigator:
 * every overlay screen receives `back()`, and one BackHandler at the root maps
 * the phone's back button / gesture to the same action as the visible
 * `← 뒤로` button. The tab navigator stays mounted underneath, so returning
 * from an overlay keeps the tab the owner was on.
 */
export type AppRoute =
  | { key: string; name: 'chat'; staffId: string | null; initialText?: string }
  | { key: string; name: 'write'; mode: 'sns' | 'cs'; initialText?: string }
  | { key: string; name: 'quote'; initialText?: string }
  | { key: string; name: 'composer'; mode: 'document' | 'miniapp'; kind?: DocumentKind; templateId?: string }
  | { key: string; name: 'viewer'; documentId: string }
  | { key: string; name: 'miniapp'; appId: string }
  /** 한장 홈페이지: 사진·짧은 말 → 링크 발급 → 카카오톡 공유. */
  | { key: string; name: 'salesBuilder'; siteId?: string }
  | { key: string; name: 'salesSite'; siteId: string }
  | { key: string; name: 'reservations'; siteId: string };

export type RouteInput =
  | { name: 'chat'; staffId: string | null; initialText?: string }
  | { name: 'write'; mode: 'sns' | 'cs'; initialText?: string }
  | { name: 'quote'; initialText?: string }
  | { name: 'composer'; mode: 'document' | 'miniapp'; kind?: DocumentKind; templateId?: string }
  | { name: 'viewer'; documentId: string }
  | { name: 'miniapp'; appId: string }
  | { name: 'salesBuilder'; siteId?: string }
  | { name: 'salesSite'; siteId: string }
  | { name: 'reservations'; siteId: string };

interface NavValue {
  stack: AppRoute[];
  push: (route: RouteInput) => void;
  replace: (route: RouteInput) => void;
  back: () => void;
  reset: () => void;
}

const NavContext = createContext<NavValue | null>(null);

let routeSeed = 0;

export function AppNavProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<AppRoute[]>([]);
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

  const reset = useCallback(() => setStack([]), []);

  useEffect(() => {
    if (stack.length === 0) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => subscription.remove();
  }, [stack.length, back]);

  const value = useMemo<NavValue>(
    () => ({ stack, push, replace, back, reset }),
    [stack, push, replace, back, reset]
  );

  return <NavContext.Provider value={value}>{children}</NavContext.Provider>;
}

export function useAppNav(): NavValue {
  const context = useContext(NavContext);
  if (!context) throw new Error('useAppNav must be used inside AppNavProvider.');
  return context;
}
