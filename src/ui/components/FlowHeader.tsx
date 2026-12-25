import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, v6Type } from '../../theme';
import { ICON_BADGE_V6_URI } from './directorAssetsV6';

interface FlowHeaderProps {
  /** 오른쪽 단계 표시 — '01 / 03' · '02 / 03' · '03 / 03' */
  stepLabel: string;
  /** 있으면 왼쪽에 ‹ 뒤로 버튼을 그린다 (02 / 03 화면). */
  onBack?: () => void;
}

/**
 * v6.0 머리글 — 01 / 02 / 로딩 / 03 화면이 모두 같은 머리글을 쓴다.
 *
 * 왼쪽: (뒤로 ‹) + 통일 #1D608B A·BI 아이콘 배지(30dp) + Libre Baskerville `A·BI` 워드마크.
 * 오른쪽: `01 / 03` 단계 표시. 아래에 좌우 28dp 안쪽 1px 헤어라인.
 */
export function FlowHeader({ stepLabel, onBack }: FlowHeaderProps) {
  return (
    <View style={styles.topbar}>
      {onBack ? (
        <Pressable
          testID="v6-back"
          accessibilityRole="button"
          accessibilityLabel="뒤로"
          onPress={onBack}
          hitSlop={10}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <Ionicons name="chevron-back" size={22} color="#4B4136" />
        </Pressable>
      ) : null}
      <View style={styles.badgeWrap}>
        <Image
          source={{ uri: ICON_BADGE_V6_URI }}
          style={styles.badge}
          resizeMode="cover"
          accessibilityLabel="A·BI 앱 아이콘"
        />
      </View>
      <Text style={styles.wordmark} accessibilityRole="header">
        A·BI
      </Text>
      <View style={styles.spacer} />
      <Text testID="v6-step" style={styles.step}>
        {stepLabel}
      </Text>
      <View style={styles.hair} pointerEvents="none" />
    </View>
  );
}

const styles = StyleSheet.create({
  topbar: {
    height: 78,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 28,
    position: 'relative',
  },
  back: {
    width: 26,
    height: 34,
    marginLeft: -8,
    marginRight: -2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.55 },
  badgeWrap: {
    width: 30,
    height: 30,
    borderRadius: 9,
    overflow: 'hidden',
    backgroundColor: colors.accent,
    borderWidth: 1,
    borderColor: 'rgba(29,96,139,0.22)',
  },
  badge: { width: '100%', height: '100%' },
  wordmark: {
    ...v6Type.wordmark,
    marginLeft: 9,
    paddingBottom: 1,
  },
  spacer: { flex: 1 },
  step: {
    ...v6Type.step,
    textAlign: 'right',
  },
  hair: {
    position: 'absolute',
    left: 28,
    right: 28,
    bottom: 0,
    height: 1,
    backgroundColor: colors.border,
  },
});
