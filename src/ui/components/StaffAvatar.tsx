import { StyleSheet, View } from 'react-native';

import type { Staff } from '../../store/types';
import { colors } from '../../theme';
import { Monogram } from './Monogram';

interface StaffAvatarProps {
  staff: Pick<Staff, 'emoji' | 'color' | 'name'> & { id?: string };
  size?: number;
  /** Distinguishes the avatar in tests and accessibility trees. */
  testID?: string;
}

/**
 * Monogram avatar. `emoji` is still part of the staff record (older data),
 * but the surface never renders it — one letter, in ink, on a toned circle.
 * v3.2 dropped gallery photos: a portrait is always the monogram.
 */
export function StaffAvatar({ staff, size = 40, testID = 'staff-avatar-monogram' }: StaffAvatarProps) {
  return (
    <View style={styles.wrap}>
      <Monogram
        name={staff.name}
        seed={staff.id ?? staff.name}
        color={staff.color}
        size={size}
        testID={testID}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // A hairline ring keeps the avatar edge clean against white paper.
  wrap: {
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
});
