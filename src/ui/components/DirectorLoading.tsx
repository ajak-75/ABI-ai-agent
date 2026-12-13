import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors, spacing } from '../../theme';
import { DIRECTOR_LOADING_IMAGE_URI } from './directorAssets';

export interface DirectorLoadingProps {
  /** 그림 아래 큰 글씨로 보여줄 말. 기본 '잠깐만 기다려요. 내가 다 하고 있어요.' */
  message?: string;
  /** 그림 한 변의 길이(dp). 기본 180. */
  size?: number;
  testID?: string;
}

/**
 * 본부장이 노트북으로 일하는 로딩 화면 조각.
 *
 * 그림이 가볍게 오르내리며 일하는 느낌을 주고, 아래에 큰 글씨로
 * 아비 말투의 한마디가 붙는다. 화면 가운데에 그대로 얹어 쓰면 된다.
 * 기기의 '동작 줄이기'가 켜져 있으면 움직임이 멈춘다.
 *
 * 사용법:
 *   <DirectorLoading />
 *   <DirectorLoading message="홈페이지를 만들고 있어요." />
 */
export function DirectorLoading({
  message = '잠깐만 기다려요. 내가 다 하고 있어요.',
  size = 180,
  testID,
}: DirectorLoadingProps) {
  const bob = useRef(new Animated.Value(0)).current;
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
    if (reduceMotion) {
      bob.setValue(0);
      return;
    }
    const halfCycle = (toValue: number) =>
      Animated.timing(bob, {
        toValue,
        duration: 850,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: Platform.OS !== 'web',
      });
    const loop = Animated.loop(Animated.sequence([halfCycle(1), halfCycle(0)]));
    loop.start();
    return () => loop.stop();
  }, [bob, reduceMotion]);

  const translateY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -5] });
  const rotate = bob.interpolate({ inputRange: [0, 1], outputRange: ['-0.8deg', '0.8deg'] });
  const scale = bob.interpolate({ inputRange: [0, 1], outputRange: [1, 1.015] });

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={message}
      accessibilityState={{ busy: true }}
      style={styles.container}
    >
      <Animated.View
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
          source={{ uri: DIRECTOR_LOADING_IMAGE_URI }}
          style={styles.image}
          resizeMode="cover"
          accessible={false}
          importantForAccessibility="no-hide-descendants"
        />
      </Animated.View>
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
  },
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
  message: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '600',
    letterSpacing: -0.3,
    color: colors.text,
    textAlign: 'center',
  },
});
