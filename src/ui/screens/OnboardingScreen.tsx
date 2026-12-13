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

import { SUGGESTED_DIRECTOR_NAME } from '../../store';
import { colors, radius, spacing, typography } from '../../theme';
import { useApp } from '../AppContext';
import { DirectorCharacter } from '../components/DirectorCharacter';
import { noFocusRing } from '../inputStyles';

/**
 * 첫 만남 — 폼이 아니라 인사부터 한다.
 * 사장님은 가게 이름과 본부장 이름만 정하면 되고, 나머지는 본부장이 맡는다.
 */
export function OnboardingScreen() {
  const { startCommander } = useApp();
  const [shopName, setShopName] = useState('');
  const [directorName, setDirectorName] = useState(SUGGESTED_DIRECTOR_NAME);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chosenName = directorName.trim();
  const canBegin = chosenName.length > 0 && !busy;

  const begin = async () => {
    if (!canBegin) return;
    setBusy(true);
    setError(null);
    try {
      await startCommander(shopName.trim(), 'starter', chosenName);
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
        <Text style={styles.step}>첫 만남</Text>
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
          <View style={{ alignItems: 'center', paddingBottom: spacing.md }}>
            <DirectorCharacter size={168} />
          </View>
          <Text style={styles.eyebrow}>영업 본부장 아비</Text>
          <Text style={styles.display}>
            사장님,{'\n'}
            {chosenName ? `${chosenName} 본부장입니다` : '본부장입니다'}
          </Text>
          <Text style={styles.lede}>
            홈페이지, 예약, 글, 답장. 맡기시면 제가 챙기겠습니다.
            아비는 무뚝뚝해도 사랑으로 다 챙기는 아빠 같은 본부장입니다.
          </Text>

          <View style={styles.rule} />

          <Text style={styles.sectionLabel}>본부장 이름을 정해주세요</Text>
          <TextInput
            style={[styles.nameInput, noFocusRing]}
            value={directorName}
            onChangeText={setDirectorName}
            placeholder="본부장 이름"
            placeholderTextColor={colors.textFaint}
            maxLength={20}
            returnKeyType="next"
            accessibilityLabel="본부장 이름"
          />
          <Text style={styles.nameHint}>
            마음에 드는 이름으로 바꾸셔도 됩니다. 그 이름으로 일하겠습니다.
          </Text>

          <Text style={[styles.sectionLabel, styles.secondLabel]}>가게 이름 (선택)</Text>
          <TextInput
            style={[styles.nameInput, noFocusRing]}
            value={shopName}
            onChangeText={setShopName}
            placeholder="가게 이름을 적어주세요"
            placeholderTextColor={colors.textFaint}
            maxLength={30}
            returnKeyType="done"
            accessibilityLabel="가게 이름"
          />
          <Text style={styles.nameHint}>한 번 넣어두면 제가 기억하겠습니다.</Text>

          {error ? <Text style={styles.error}>{error}</Text> : null}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            accessibilityLabel="본부장과 시작하기"
            onPress={() => void begin()}
            disabled={!canBegin}
            style={({ pressed }) => [
              styles.cta,
              pressed && styles.pressed,
              !canBegin && styles.busy,
            ]}
          >
            {busy ? (
              <ActivityIndicator size="small" color={colors.onAccent} />
            ) : (
              <Text style={styles.ctaLabel}>시작하겠습니다</Text>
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
  step: { fontSize: 14, fontWeight: '600', letterSpacing: 1.6, color: colors.textMuted },
  content: { paddingHorizontal: spacing.xl, paddingVertical: spacing.xxl, gap: spacing.lg },
  eyebrow: { fontSize: 14, fontWeight: '700', letterSpacing: 1.2, color: colors.textMuted },
  display: { ...typography.display, lineHeight: 42 },
  lede: { fontSize: 17, lineHeight: 27, color: colors.text },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.divider },
  sectionLabel: { fontSize: 17, fontWeight: '700', color: colors.text },
  secondLabel: { marginTop: spacing.md },
  nameInput: {
    minHeight: 60,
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
    minHeight: 62,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaLabel: { fontSize: 18, fontWeight: '700', color: colors.onAccent },
  pressed: { opacity: 0.7 },
  busy: { opacity: 0.5 },
});
