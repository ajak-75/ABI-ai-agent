import { Platform, StyleSheet, Switch } from 'react-native';

interface MiniSwitchProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  accessibilityLabel?: string;
  scale?: number;
}

/**
 * Charcoal-on-bone switch.
 *
 * react-native-web ignores RN's `trackColor` / `thumbColor` and reads its own
 * `activeTrackColor` / `activeThumbColor`, which used to paint the switch in
 * the platform's default green. Both sets are passed so native and web agree.
 */
export function MiniSwitch({ value, onValueChange, accessibilityLabel, scale = 0.82 }: MiniSwitchProps) {
  const webOnly =
    Platform.OS === 'web'
      ? ({ activeTrackColor: '#111111', activeThumbColor: '#FFFFFF' } as object)
      : {};

  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      accessibilityLabel={accessibilityLabel}
      trackColor={{ true: '#111111', false: '#E4E4E0' }}
      thumbColor="#FFFFFF"
      ios_backgroundColor="#E4E4E0"
      style={[styles.switch, { transform: [{ scaleX: scale }, { scaleY: scale }] }]}
      {...webOnly}
    />
  );
}

const styles = StyleSheet.create({
  switch: {
    // Keeps the control from stretching the row on Android.
    alignSelf: 'center',
  },
});
