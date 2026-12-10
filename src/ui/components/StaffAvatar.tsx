import { StyleSheet, Text, View } from 'react-native';

import type { Staff } from '../../store/types';
import { colors, radius } from '../../theme';

interface StaffAvatarProps {
  staff: Pick<Staff, 'emoji' | 'color' | 'name'>;
  size?: number;
}

export function StaffAvatar({ staff, size = 40 }: StaffAvatarProps) {
  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: `${staff.color}1F`,
          borderColor: `${staff.color}55`,
        },
      ]}
    >
      <Text style={{ fontSize: size * 0.5 }}>{staff.emoji}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.pill,
  },
});
