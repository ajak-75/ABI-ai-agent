import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../../theme';

interface BatonButtonProps {
  /** 단계 번호 — 2 / 3 / 4 */
  step: 2 | 3 | 4;
  label: string;
  onPress: () => void;
  testID?: string;
}

/**
 * 물 흐르는 1→2→3→4 바통터치 (v5.9.8).
 *
 * 한 단계가 끝난 화면 아래에 「다음 단계」라고 작게 적고, 검은 버튼 하나로
 * 다음 일을 이어 준다. 버튼 안의 숫자 배지가 지금 몇 번째 일인지 보여 준다.
 */
export function BatonButton({ step, label, onPress, testID }: BatonButtonProps) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.kicker}>다음 단계</Text>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${step}. ${label}`}
        onPress={onPress}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <View style={styles.stepBadge}>
          <Text style={styles.stepText}>{step}</Text>
        </View>
        <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.84}>
          {label}
        </Text>
        <Ionicons name="arrow-forward" size={22} color={colors.onAccent} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.lg, gap: 8 },
  kicker: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: colors.textMuted,
    paddingHorizontal: 2,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  pressed: { opacity: 0.7 },
  stepBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontSize: 15, fontWeight: '700', color: colors.onAccent },
  label: { flex: 1, fontSize: 17.5, fontWeight: '700', letterSpacing: -0.3, color: colors.onAccent },
});
