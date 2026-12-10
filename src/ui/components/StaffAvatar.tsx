import { StyleSheet, View } from 'react-native';

import type { Staff } from '../../store/types';
import { colors } from '../../theme';
import { Monogram } from './Monogram';

interface StaffAvatarProps {
  staff: Pick<Staff, 'emoji' | 'color' | 'name'> & { id?: string };
  size?: number;
}

/**
 * Monogram avatar. `emoji` is still part of the staff record (older data),
 * but the surface never renders it — one letter, in ink, on a muted tone.
 */
export function StaffAvatar({ staff, size = 40 }: StaffAvatarProps) {
  return (
    <View style={styles.wrap}>
      <Monogram name={staff.name} seed={staff.id ?? staff.name} color={staff.color} size={size} />
    </View>
  );
}

const styles = StyleSheet.create({
  // A hairline ring keeps a light monogram from dissolving into white paper.
  wrap: {
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
});
