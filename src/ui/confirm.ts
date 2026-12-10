import { Alert, Platform } from 'react-native';

interface ConfirmOptions {
  title: string;
  message?: string;
  /** Destructive verb, e.g. 리셋 · 지우기 · 내보내기. */
  confirmLabel: string;
  cancelLabel?: string;
}

/**
 * One confirmation for both platforms.
 *
 * react-native-web's Alert is a no-op, so on the web preview (which is how the
 * owner checks screens before an APK build) a destructive tap would silently do
 * nothing. Native keeps the system dialog; web asks with the browser confirm.
 */
export function confirmAction(options: ConfirmOptions, onConfirm: () => void): void {
  const { title, message, confirmLabel, cancelLabel = '취소' } = options;

  if (Platform.OS === 'web') {
    const text = message ? `${title}\n\n${message}` : title;
    const accepted =
      typeof window !== 'undefined' && typeof window.confirm === 'function'
        ? window.confirm(text)
        : false;
    if (accepted) onConfirm();
    return;
  }

  Alert.alert(title, message, [
    { text: cancelLabel, style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}
