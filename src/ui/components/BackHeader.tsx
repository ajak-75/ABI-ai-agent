import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '../../theme';

interface BackHeaderProps {
  title: string;
  subtitle?: string;
  onBack: () => void;
  right?: ReactNode;
  /** Small line above the title, e.g. the document kind. */
  eyebrow?: string;
}

/**
 * The one header every sub-screen uses: `← 뒤로` on the left, title in the
 * middle, actions on the right. Android's back button is wired at the root
 * (src/ui/navigation.tsx) to the same `onBack`.
 */
export function BackHeader({ title, subtitle, onBack, right, eyebrow }: BackHeaderProps) {
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityLabel="뒤로"
        accessibilityRole="button"
        onPress={onBack}
        hitSlop={8}
        style={({ pressed }) => [styles.back, pressed && styles.pressed]}
      >
        <Ionicons name="arrow-back" size={18} color={colors.text} />
        <Text style={styles.backLabel}>뒤로</Text>
      </Pressable>

      <View style={styles.titleBlock}>
        {eyebrow ? (
          <Text style={styles.eyebrow} numberOfLines={1}>
            {eyebrow}
          </Text>
        ) : null}
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View style={styles.right}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
    minHeight: 56,
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 8,
    minWidth: 62,
  },
  backLabel: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.2,
    color: colors.text,
  },
  titleBlock: { flex: 1, alignItems: 'center', gap: 1 },
  eyebrow: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: colors.textFaint,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 15.5,
    fontWeight: '600',
    letterSpacing: -0.3,
    color: colors.text,
    maxWidth: '100%',
  },
  subtitle: {
    fontSize: 10.5,
    letterSpacing: 0.1,
    color: colors.textMuted,
    maxWidth: '100%',
  },
  right: {
    minWidth: 62,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  pressed: { opacity: 0.55 },
});
