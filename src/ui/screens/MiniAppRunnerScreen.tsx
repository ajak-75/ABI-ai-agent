import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getStore } from '../../store';
import type { MiniApp } from '../../store/types';
import { MINI_APP_KIND_LABELS } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { confirmAction } from '../confirm';
import { useApp } from '../AppContext';
import { BackHeader } from '../components/BackHeader';
import { HtmlFrame } from '../components/HtmlFrame';
import { useAppNav } from '../navigation';

export function MiniAppRunnerScreen({ appId }: { appId: string }) {
  const nav = useAppNav();
  const { bumpVersion } = useApp();
  const [app, setApp] = useState<MiniApp | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const store = await getStore();
        const found = await store.getMiniApp(appId);
        if (cancelled) return;
        if (!found) {
          setError('미니앱을 찾지 못했습니다. 보관함에서 삭제되었을 수 있습니다.');
          return;
        }
        setApp(found);
        await store.touchMiniApp(found.id);
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : '미니앱을 불러오지 못했습니다.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [appId]);

  const toggleFavorite = async () => {
    if (!app) return;
    const store = await getStore();
    const next = await store.updateMiniApp(app.id, { favorite: !app.favorite });
    if (next) setApp(next);
    bumpVersion();
  };

  const remove = () => {
    if (!app) return;
    confirmAction(
      {
        title: '이 미니앱을 지울까요?',
        message: `${app.title}\n이 앱에 입력해 둔 값도 함께 사라집니다.`,
        confirmLabel: '지우기',
      },
      () => {
        void (async () => {
          const store = await getStore();
          await store.deleteMiniApp(app.id);
          bumpVersion();
          nav.back();
        })();
      }
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader
        eyebrow={app ? MINI_APP_KIND_LABELS[app.kind] : '미니앱'}
        title={app?.title ?? '미니앱'}
        subtitle={app ? `실행 ${app.openCount + 1}회 · 입력값 기기 저장` : undefined}
        onBack={nav.back}
        right={
          <>
            <Pressable
              accessibilityLabel="즐겨찾기"
              onPress={() => void toggleFavorite()}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Ionicons
                name={app?.favorite ? 'star' : 'star-outline'}
                size={17}
                color={app?.favorite ? colors.warning : colors.textMuted}
              />
            </Pressable>
            <Pressable
              accessibilityLabel="미니앱 삭제"
              onPress={remove}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
            </Pressable>
          </>
        }
      />

      {app ? (
        <>
          <View style={styles.hintBar}>
            <Ionicons name="lock-closed-outline" size={11} color={colors.textFaint} />
            <Text style={styles.hintText}>
              이 도구는 앱 안에서 바로 실행됩니다 · 입력값은 이 기기에만 저장
            </Text>
          </View>
          <HtmlFrame html={app.html} testID="miniapp-html-frame" />
        </>
      ) : (
        <View style={styles.center}>
          <Text style={styles.error}>{error ?? '미니앱을 불러오는 중…'}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  error: { fontSize: 12.5, lineHeight: 19, color: colors.danger, textAlign: 'center' },
  iconButton: { width: 30, height: 32, alignItems: 'center', justifyContent: 'center' },
  hintBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.sm,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  hintText: { fontSize: 10, letterSpacing: 0.05, color: colors.textFaint },
  pressed: { opacity: 0.6 },
});
