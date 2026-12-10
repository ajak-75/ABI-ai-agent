import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '../../theme';

interface SectionHeaderProps {
  title: string;
  caption?: string;
  action?: ReactNode;
}

/** A quiet editorial rule: small letterspaced label over a hairline. */
export function SectionHeader({ title, caption, action }: SectionHeaderProps) {
  return (
    <View style={styles.block}>
      <View style={styles.row}>
        <Text style={styles.title}>{title}</Text>
        {action}
      </View>
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
    gap: 3,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: 0.8,
    color: colors.text,
  },
  caption: {
    fontSize: 11,
    letterSpacing: 0.1,
    color: colors.textFaint,
  },
});
