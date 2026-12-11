import { Ionicons } from '@expo/vector-icons';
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

import type { StartMode } from '../../store/types';
import { colors, radius, spacing, typography } from '../../theme';
import { useApp } from '../AppContext';
import { noFocusRing } from '../inputStyles';

/**
 * 첫 실행 화면 — 신규 회원이 호칭과 시작 방식을 직접 정하고 사령부를 연다.
 * All white paper, one hairline, one charcoal button.
 */
export function OnboardingScreen() {
  const { startCommander, brandTitle } = useApp();
  // A first install opens with the ABI placeholder; an existing owner who
  // upgrades sees their own title prefilled, so tapping through changes nothing.
  const [title, setTitle] = useState(
    brandTitle === 'ABI' || brandTitle === 'AbiCEO' ? '' : brandTitle
  );
  const [mode, setMode] = useState<StartMode>('starter');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preview = title.trim() || 'ABI';

  const begin = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await startCommander(title, mode);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '사령부를 열지 못했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const modeCard = (
    value: StartMode,
    copy: { title: string; detail: string; icon?: keyof typeof Ionicons.glyphMap }
  ) => {
    const selected = mode === value;
    return (
      <Pressable
        key={value}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={copy.title}
        onPress={() => setMode(value)}
        style={({ pressed }) => [
          styles.modeCard,
          selected && styles.modeCardSelected,
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.modeBody}>
          <View style={styles.modeLead}>
            <View style={[styles.modeIcon, selected && styles.modeIconSelected]}>
              <Ionicons name={copy.icon} size={15} color={selected ? colors.onAccent : colors.textMuted} />
            </View>
          </View>
          <View style={styles.modeText}>
            <Text style={[styles.modeTitle, selected && styles.modeTitleSelected]}>{copy.title}</Text>
            <Text style={styles.modeDetail}>{copy.detail}</Text>
          </View>
          <View style={[styles.radio, selected && styles.radioOn]}>
            {selected ? <Ionicons name="checkmark" size={11} color={colors.onAccent} /> : null}
          </View>
        </View>
      </Pressable>
    );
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
          <Text style={styles.eyebrow}>WELCOME</Text>
          <Text style={styles.display}>사령부를 세웁니다</Text>
          <Text style={styles.lede}>
            AI 직원이 내 가게 1페이지 영업 사이트부터 사업 서류까지 만들어 드립니다.{'\n'}
            호칭과 시작 방식, 두 가지만 정하면 됩니다.{'\n'}
            언제든 회사·설정에서 다시 바꿀 수 있습니다.
          </Text>

          <View style={styles.rule} />

          <Text style={styles.sectionLabel}>01 — 사장님 호칭 · 회사명</Text>
          <TextInput
            style={styles.nameInput}
            value={title}
            onChangeText={setTitle}
            placeholder="ABI"
            placeholderTextColor="#C7C7CE"
            maxLength={20}
            returnKeyType="done"
            accessibilityLabel="사장님 호칭 또는 회사명"
          />
          <Text style={styles.nameHint}>직원들이 “{preview}님, 보고드립니다”로 부릅니다.</Text>
          <Text style={styles.nameHint}>예: 모모CEO · 단짠 스튜디오</Text>

          <Text style={[styles.sectionLabel, styles.sectionLabelSpaced]}>02 — 시작 방식</Text>
          <View style={styles.modeList}>
            {modeCard('empty', {
              title: '직접 채용하며 시작하기',
              detail: '빈 팀 0명에서 시작해 ‘+ 새 직원’으로 한 명씩 세팅합니다.',
              icon: 'add',
            })}
            {modeCard('starter', {
              title: '추천 스타터 팀으로 시작하기',
              detail: '소싱 · SNS · 일정 · CS 4명이 바로 출근합니다. 이후 자유롭게 수정·삭제.',
              icon: 'people-outline',
            })}
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}
        </ScrollView>

        <View style={styles.footer}>
          <View style={styles.policyRow}>
            <Ionicons name="search" size={10} color={colors.textFaint} />
            <Text style={styles.policyText}>
              모든 직원은 답변 전 실시간 서치 · 확인되지 않은 수치는 [미확인]
            </Text>
          </View>
          <Pressable
            accessibilityLabel="사령부 시작하기"
            onPress={() => void begin()}
            disabled={busy}
            style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed, busy && styles.ctaBusy]}
          >
            {busy ? (
              <ActivityIndicator size="small" color={colors.onAccent} />
            ) : (
              <Text style={styles.ctaLabel}>사령부 시작하기</Text>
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
  wordmark: {
    ...typography.brand,
    textTransform: 'uppercase',
    color: colors.text,
  },
  step: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.6,
    color: colors.textFaint,
  },
  content: {
    paddingHorizontal: spacing.xl + 4,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xl,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 2.6,
    color: colors.textFaint,
    marginBottom: spacing.md,
  },
  display: {
    ...typography.display,
    lineHeight: 38,
  },
  lede: {
    marginTop: spacing.md,
    fontSize: 13,
    lineHeight: 21,
    color: colors.textMuted,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.divider,
    marginTop: spacing.xl,
    marginBottom: spacing.xl,
  },
  sectionLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 0.9,
    color: colors.textMuted,
  },
  sectionLabelSpaced: {
    marginTop: spacing.xxl,
    marginBottom: spacing.xs,
  },
  nameInput: {
    marginTop: spacing.sm,
    ...noFocusRing,
    paddingVertical: spacing.sm,
    paddingHorizontal: 0,
    borderBottomWidth: 1,
    borderBottomColor: colors.text,
    fontSize: 24,
    fontWeight: '600',
    letterSpacing: -0.6,
    color: colors.text,
  },
  nameHint: {
    marginTop: spacing.sm,
    fontSize: 11,
    lineHeight: 17,
    letterSpacing: 0.1,
    color: colors.textFaint,
  },
  modeList: {
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  modeCard: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
  },
  modeCardSelected: {
    borderWidth: 1,
    borderColor: colors.text,
    backgroundColor: colors.surfaceMuted,
  },
  modeBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  modeIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeIconSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  // Same leading width on both cards so the two titles start on one line.
  modeLead: {
    width: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeText: { flex: 1, gap: 3 },
  modeTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    letterSpacing: -0.2,
    color: colors.text,
  },
  modeTitleSelected: {
    color: colors.text,
  },
  modeDetail: {
    fontSize: 11,
    lineHeight: 16.5,
    color: colors.textMuted,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  error: {
    marginTop: spacing.md,
    fontSize: 11.5,
    color: colors.danger,
  },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    gap: spacing.sm,
  },
  policyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  policyText: {
    fontSize: 10,
    letterSpacing: 0.1,
    color: colors.textFaint,
  },
  cta: {
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
  },
  ctaPressed: { backgroundColor: colors.accentPressed },
  ctaBusy: { opacity: 0.7 },
  pressed: { opacity: 0.7 },
  ctaLabel: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.3,
    color: colors.onAccent,
  },
});
