import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AccountError,
  dismissLinkPrompt,
  isLinkPromptDismissed,
  linkGoogleAccount,
  linkedAccountEmail,
  restoreFromGoogleAccount,
  shouldShowLinkPrompt,
} from '../../account/api';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { PrimaryButton } from './PrimaryButton';

/**
 * 구글 계정에 묶기 카드.
 * mode='prompt': 홈페이지 링크를 처음 만든 뒤 한 번만 묻는다.
 * mode='settings': 내 가게에서 언제든 묶거나 되찾을 수 있다.
 */
export function AccountLinkCard({ mode }: { mode: 'prompt' | 'settings' }) {
  const { bumpVersion, reload } = useApp();
  const [email, setEmail] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(mode === 'prompt');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [linkedEmail, wasDismissed] = await Promise.all([
        linkedAccountEmail(),
        isLinkPromptDismissed(),
      ]);
      if (cancelled) return;
      setEmail(linkedEmail);
      setDismissed(wasDismissed);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (
    mode === 'prompt' &&
    !shouldShowLinkPrompt({ linked: Boolean(email), dismissed, hasPublishedHomepage: true })
  ) {
    return null;
  }

  const link = async () => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const result = await linkGoogleAccount();
      if (result.status === 'cancelled') {
        setNotice('괜찮습니다. 묶지 않아도 그대로 쓰실 수 있어요.');
      } else if (result.status === 'restored') {
        setEmail(result.email);
        setNotice('보관해둔 가게 정보를 되찾았습니다.');
        await reload();
        bumpVersion();
      } else {
        setEmail(result.email);
        setNotice('묶었습니다. 폰을 바꿔도 가게 정보를 되찾을 수 있어요.');
      }
    } catch (caught) {
      setNotice(
        caught instanceof AccountError
          ? '지금은 묶지 못했어요. 인터넷을 확인하고 내 가게에서 다시 눌러주세요.'
          : '지금은 묶지 못했어요. 내 가게에서 다시 눌러주세요.'
      );
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const result = await restoreFromGoogleAccount();
      if (result.status === 'cancelled') {
        setNotice('괜찮습니다. 그대로 쓰실 수 있어요.');
      } else if (result.status === 'empty') {
        setEmail(result.email);
        setNotice('보관된 자료가 없어 지금 자료를 묶어뒀습니다.');
      } else {
        setEmail(result.email);
        setNotice('가게 정보를 되찾았습니다.');
        await reload();
        bumpVersion();
      }
    } catch {
      setNotice('지금은 되찾지 못했어요. 인터넷을 확인하고 다시 눌러주세요.');
    } finally {
      setBusy(false);
    }
  };

  const later = async () => {
    await dismissLinkPrompt();
    setDismissed(true);
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>
        {email ? '구글 계정에 묶여 있습니다' : '자료, 잃어버리지 않게 묶어둘까요?'}
      </Text>
      <Text style={styles.body}>
        {email
          ? `${email} 계정에 가게 정보를 보관하고 있어요. 폰을 바꿔도 되찾을 수 있습니다.`
          : '구글 계정에 묶어두면 폰을 바꾸거나 앱을 지워도 가게 정보와 홈페이지, 예약을 되찾을 수 있어요.'}
      </Text>
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      {email ? (
        mode === 'settings' ? (
          <PrimaryButton
            label="보관된 자료 되찾기"
            variant="secondary"
            loading={busy}
            onPress={() => void restore()}
          />
        ) : null
      ) : (
        <>
          <PrimaryButton label="구글 계정에 묶기" loading={busy} onPress={() => void link()} />
          {mode === 'prompt' ? (
            <PrimaryButton label="나중에" variant="ghost" onPress={() => void later()} />
          ) : (
            <PrimaryButton
              label="보관된 자료 되찾기"
              variant="secondary"
              loading={busy}
              onPress={() => void restore()}
            />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: { fontSize: 19, fontWeight: '700', color: colors.text },
  body: { fontSize: 17, lineHeight: 24, color: colors.text },
  notice: { fontSize: 17, lineHeight: 24, color: colors.textMuted },
});
