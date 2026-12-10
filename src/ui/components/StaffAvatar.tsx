import { Image, StyleSheet, View } from 'react-native';

import type { Staff } from '../../store/types';
import { colors } from '../../theme';
import { Monogram } from './Monogram';

interface StaffAvatarProps {
  staff: Pick<Staff, 'emoji' | 'color' | 'name'> & { id?: string; avatarUri?: string | null };
  size?: number;
  /** Distinguishes one portrait from another in tests and accessibility trees. */
  photoTestID?: string;
}

/**
 * A staff portrait: the photo chosen from the phone's gallery when there is
 * one, otherwise the monogram letter on a vivid tone.
 */
export function StaffAvatar({ staff, size = 40, photoTestID = 'staff-avatar-photo' }: StaffAvatarProps) {
  const frame = { width: size, height: size, borderRadius: size / 2 };

  if (staff.avatarUri) {
    return (
      <View style={[styles.wrap, frame]}>
        <Image
          testID={photoTestID}
          source={{ uri: staff.avatarUri }}
          style={frame}
          resizeMode="cover"
          accessibilityLabel={`${staff.name} 프로필 사진`}
        />
      </View>
    );
  }

  return (
    <View style={[styles.wrap, frame]}>
      <Monogram
        name={staff.name}
        seed={staff.id ?? staff.name}
        color={staff.color}
        size={size}
        testID="staff-avatar-monogram"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // A hairline ring keeps a light monogram from dissolving into white paper.
  wrap: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
  },
});
