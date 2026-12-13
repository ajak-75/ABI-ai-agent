import { StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '../../theme';

export type ChipTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

const TONES: Record<ChipTone, { background: string; text: string }> = {
  neutral: { background: 'transparent', text: colors.textMuted },
  accent: { background: colors.surfaceSunken, text: colors.text },
  success: { background: colors.successSoft, text: colors.success },
  warning: { background: colors.warningSoft, text: colors.warning },
  danger: { background: colors.dangerSoft, text: colors.danger },
};

interface ChipProps {
  label: string;
  tone?: ChipTone;
}

/** A quiet word, not a candy pill. */
export function Chip({ label, tone = 'neutral' }: ChipProps) {
  const palette = TONES[tone];
  return (
    <View style={[styles.chip, { backgroundColor: palette.background }]}>
      <Text style={[styles.label, { color: palette.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  label: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});
