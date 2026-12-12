import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius, spacing, typography } from '../../theme';
import { useApp } from '../AppContext';
import { noFocusRing } from '../inputStyles';

/**
 * 첫 설정 — 영업 본부장을 소개하고, 가게 이름 한 칸만 받는다 (건너뛰기 가능).
 * 팀 선택은 없다. 본부장 한 명만 출근한다.
 */
export function OnboardingScreen() {
  const { startCommander } = useApp();
  const [shopName, setShopName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const begin = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await startCommander(shopName.trim(), 'starter');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '시작하지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.topBar}>
        <Text style={styles.wordmark}>ABI</Text>
        <Text style={styles.step}>첫 설정</Text>
      </View>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.eyebrow}>영업 본부장 아비</Text>
          <Text style={styles.display}>본부장 민수가{'\n'}출근했습니다</Text>
          <Text style={styles.lede}>
            심플하고 간단하게, 내 가게와 회사를 영업해드려요.{'\n'}
            영업 사이트, SNS 글, 고객 답장, 견적서를 맡기면{'\n'}
            결과물로 바로 드립니다.
          </Text>

          <View style={styles.rule} />

          <Text style={styles.sectionLabel}>가게 이름 (선택)</Text>
          <TextInput
            style={[styles.nameInput, noFocusRing]}
            value={shopName}
            onChangeText={setShopName}
            placeholder="예: 행복빵집"
            placeholderTextColor={colors.textFaint}
            maxLength={30}
            returnKeyType="done"
            accessibilityLabel="가게 이름"
          />
          <Text style={styles.nameHint}>
            한 번 넣어두면 본부장이 기억해서 매번 안 적어도 돼요. 비워두고 시작해도 됩니다.
          </Text>

          {error ? <Text style={styles.error}>{error}</Text> : null}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            accessibilityLabel="본부장과 시작하기"
            onPress={() => void begin()}
            disabled={busy}
            style={({ pressed }) => [styles.cta, pressed && styles.pressed, busy && styles.busy]}
          >
            {busy ? (
              <ActivityIndicator size="small" color={colors.onAccent} />
            ) : (
              <Text style={styles.ctaLabel}>본부장과 시작하기</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  wordmark: { ...typography.brand, textTransform: 'uppercase', color: colors.text },
  step: { fontSize: 13, fontWeight: '600', letterSpacing: 1.6, color: colors.textMuted },
  flexGrow: { flexGrow: 1 },
  content: { paddingHorizontal: spacing.xl, paddingVertical: spacing.xxl, gap: spacing.lg },
  eyebrow: { fontSize: 14, fontWeight: '700', letterSpacing: 1.2, color: colors.textMuted },
  display: { ...typography.display, lineHeight: 40 },
  lede: { fontSize: 17, lineHeight: 27, color: colors.text },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.divider },
  sectionLabel: { fontSize: 16, fontWeight: '700', color: colors.text },
  nameInput: {
    minHeight: 58,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    fontSize: 18,
    color: colors.text,
    backgroundColor: colors.surfaceMuted,
  },
  nameHint: { fontSize: 14, lineHeight: 21, color: colors.textMuted },
  error: { fontSize: 15, color: colors.danger },
  footer: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl },
  cta: {
    minHeight: 60,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaLabel: { fontSize: 18, fontWeight: '700', color: colors.onAccent },
  pressed: { opacity: 0.7 },
  busy: { opacity: 0.5 },
});
