import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, StyleSheet } from 'react-native';

import { colors } from '../../theme';
import { DIRECTOR_CHARACTER_IMAGE_URI } from './directorAssets';

export interface DirectorCharacterProps {
  /** 한 변의 길이(dp). 정사각형으로 그려진다. 기본 160. */
  size?: number;
  /** 살랑살랑 흔들림을 켤지 여부. 기본 true. 기기의 '동작 줄이기'가 켜져 있으면 자동으로 멈춘다. */
  animated?: boolean;
  /** 스크린리더가 읽어줄 이름. 기본 '영업 본부장 캐릭터'. */
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * 영업 본부장 캐릭터.
 *
 * 짝꿍처럼 살랑살랑 부드럽게 흔들리며 숨 쉬듯 살짝 커졌다 작아진다.
 * 움직임은 Animated + useNativeDriver로 돌려 화면이 버벅이지 않게 했다
 * (웹에서는 네이티브 드라이버가 없어 자동으로 꺼진다).
 *
 * 사용법:
 *   <DirectorCharacter />            // 160dp
 *   <DirectorCharacter size={96} />  // 작게
 *   <DirectorCharacter animated={false} /> // 가만히
 */
export function DirectorCharacter({
  size = 160,
  animated = true,
  accessibilityLabel = '영업 본부장 캐릭터',
  testID,
}: DirectorCharacterProps) {
  const sway = useRef(new Animated.Value(0)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!animated || reduceMotion) {
      sway.setValue(0);
      return;
    }
    const halfCycle = (toValue: number) =>
      Animated.timing(sway, {
        toValue,
        duration: 1900,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: Platform.OS !== 'web',
      });
    const loop = Animated.loop(Animated.sequence([halfCycle(1), halfCycle(0)]));
    loop.start();
    return () => loop.stop();
  }, [animated, reduceMotion, sway]);

  const rotate = sway.interpolate({ inputRange: [0, 1], outputRange: ['-1.6deg', '1.6deg'] });
  const translateY = sway.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, -Math.max(2, size * 0.02), 0],
  });
  const scale = sway.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.02, 1] });

  return (
    <Animated.View
      testID={testID}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.24),
          transform: [{ translateY }, { rotate }, { scale }],
        },
      ]}
    >
      <Image
        source={{ uri: DIRECTOR_CHARACTER_IMAGE_URI }}
        style={styles.image}
        resizeMode="cover"
        accessible={false}
        importantForAccessibility="no-hide-descendants"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
