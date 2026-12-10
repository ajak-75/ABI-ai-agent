import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

import type { BrainProvider } from '../store/types';

/**
 * API keys never enter SQLite, logs or screen text.
 * Android/iOS: expo-secure-store (Android Keystore).
 * Web preview: localStorage — the browser has no Keystore; still local only.
 */

const PREFIX = 'abiceo.apikey.';

function storageKey(provider: BrainProvider): string {
  return `${PREFIX}${provider}`;
}

function webStorage(): Storage | null {
  try {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export async function saveBrainKey(provider: BrainProvider, key: string): Promise<boolean> {
  const trimmed = key.trim();
  if (!trimmed) {
    await deleteBrainKey(provider);
    return true;
  }

  const web = webStorage();
  if (web) {
    web.setItem(storageKey(provider), trimmed);
    return true;
  }

  try {
    if (!(await SecureStore.isAvailableAsync())) return false;
    await SecureStore.setItemAsync(storageKey(provider), trimmed, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED,
    });
    return true;
  } catch {
    return false;
  }
}

export async function readBrainKey(provider: BrainProvider): Promise<string | null> {
  const web = webStorage();
  if (web) {
    const value = web.getItem(storageKey(provider));
    return value && value.length > 0 ? value : null;
  }

  try {
    if (!(await SecureStore.isAvailableAsync())) return null;
    return await SecureStore.getItemAsync(storageKey(provider));
  } catch {
    return null;
  }
}

export async function hasBrainKey(provider: BrainProvider): Promise<boolean> {
  const key = await readBrainKey(provider);
  return Boolean(key);
}

/** Masked hint only: "•••• 3f9a". */
export async function brainKeyHint(provider: BrainProvider): Promise<string | null> {
  const key = await readBrainKey(provider);
  if (!key || key.length < 8) return key ? '••••' : null;
  return `•••• ${key.slice(-4)}`;
}

export async function deleteBrainKey(provider: BrainProvider): Promise<void> {
  const web = webStorage();
  if (web) {
    web.removeItem(storageKey(provider));
    return;
  }
  try {
    await SecureStore.deleteItemAsync(storageKey(provider));
  } catch {
    // Nothing stored.
  }
}
