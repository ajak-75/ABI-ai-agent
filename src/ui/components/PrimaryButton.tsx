import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';

import { colors, radius, spacing } from '../../theme';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}

const BACKGROUNDS: Record<Variant, string> = {
  primary: colors.accent,
  secondary: 'transparent',
  danger: 'transparent',
  ghost: 'transparent',
};

const TEXT_COLORS: Record<Variant, string> = {
  primary: colors.onAccent,
  secondary: colors.text,
  danger: colors.danger,
  ghost: colors.textMuted,
};

/** Charcoal ink button — the single action color of the app. */
export function PrimaryButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  small = false,
  style,
}: PrimaryButtonProps) {
  const isInactive = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isInactive}
      style={({ pressed }) => [
        styles.button,
        small && styles.small,
        { backgroundColor: BACKGROUNDS[variant] },
        variant !== 'primary' && styles.outlined,
        variant === 'ghost' && styles.ghost,
        pressed && !isInactive && styles.pressed,
        isInactive && styles.inactive,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={TEXT_COLORS[variant]} />
      ) : (
        <Text style={[styles.label, small && styles.smallLabel, { color: TEXT_COLORS[variant] }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  small: {
    minHeight: 36,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.sm,
  },
  outlined: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  ghost: {
    borderWidth: 0,
  },
  pressed: {
    opacity: 0.86,
  },
  inactive: {
    opacity: 0.32,
  },
  label: {
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  smallLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});
