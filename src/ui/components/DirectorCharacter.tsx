import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, StyleSheet, View } from 'react-native';

import {
  DIRECTOR_V6_FRAMES,
  IDLE_TIMELINE,
  TYPING_TIMELINE,
  type IdleFrame,
  type TypingFrame,
} from './directorAssetsV6';

export interface DirectorCharacterProps {
  /** 한 변의 길이(dp). 정사각형으로 그려진다. 기본 108. */
  size?: number;
  /** 눈 깜빡임·호흡 움직임을 켤지 여부. 기본 true. 기기의 '동작 줄이기'가 켜져 있으면 자동으로 멈춘다. */
  animated?: boolean;
  /** 스크린리더가 읽어줄 이름. 기본 '전담 영업 본부장 캐릭터'. */
  accessibilityLabel?: string;
  testID?: string;
}

/** 웹 검증용 — React Native Web은 `dataSet`을 data-* 속성으로 내보낸다. */
function webFrameData(anim: 'idle' | 'typing', frame: string): Record<string, unknown> {
  return Platform.OS === 'web' ? { dataSet: { v6anim: anim, v6frame: frame } } : {};
}

/**
 * v6.0 전담 영업본부장 — 가만히 서서 눈을 깜빡이는 idle 루프.
 *
 * 승인된 v6 프리뷰의 anim-manifest.json 타임라인(5,200ms: open 2200 → blink 150 → …)을
 * 그대로 따라, 두 장의 프레임 이미지(idle_open / idle_blink)를 겹쳐 두고 opacity만
 * 바꿔 끊김 없이 교체한다. 그 위에 2.6초 주기로 1.5px 숨 쉬는 움직임을 얹는다.
 */
export function DirectorCharacter({
  size = 108,
  animated = true,
  accessibilityLabel = '전담 영업 본부장 캐릭터',
  testID,
}: DirectorCharacterProps) {
  const [frame, setFrame] = useState<IdleFrame>('open');
  const [reduceMotion, setReduceMotion] = useState(false);
  const breathe = useRef(new Animated.Value(0)).current;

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

  // ── 눈 깜빡임: 프레임 타임라인 ──────────────────────────────────────
  useEffect(() => {
    if (!animated || reduceMotion) {
      setFrame(IDLE_TIMELINE[0].frame);
      return;
    }
    let index = 0;
    let timer: ReturnType<typeof setTimeout>;
    setFrame(IDLE_TIMELINE[0].frame);
    const tick = () => {
      const step = IDLE_TIMELINE[index % IDLE_TIMELINE.length];
      timer = setTimeout(() => {
        index = (index + 1) % IDLE_TIMELINE.length;
        setFrame(IDLE_TIMELINE[index].frame);
        tick();
      }, step.ms);
    };
    tick();
    return () => clearTimeout(timer);
  }, [animated, reduceMotion]);

  // ── 숨 쉬는 움직임: 0 → −1.5 → 0 → +1.5 → 0 (2.6s) ──────────────────
  useEffect(() => {
    if (!animated || reduceMotion) {
      breathe.setValue(0);
      return;
    }
    const leg = (toValue: number) =>
      Animated.timing(breathe, {
        toValue,
        duration: 650,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: Platform.OS !== 'web',
      });
    const loop = Animated.loop(Animated.sequence([leg(1), leg(2), leg(3), leg(0)]));
    loop.start();
    return () => loop.stop();
  }, [animated, reduceMotion, breathe]);

  const translateY = breathe.interpolate({
    inputRange: [0, 1, 2, 3],
    outputRange: [0, -1.5, 0, 1.5],
  });

  const shown = animated && !reduceMotion ? frame : 'open';

  return (
    <Animated.View
      {...webFrameData('idle', shown)}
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
          transform: [{ translateY }],
        },
      ]}
    >
      <Image
        source={{ uri: DIRECTOR_V6_FRAMES.idleOpen }}
        style={[styles.image, shown === 'open' ? styles.on : styles.off]}
        resizeMode="cover"
        accessible={false}
        importantForAccessibility="no-hide-descendants"
      />
      <Image
        source={{ uri: DIRECTOR_V6_FRAMES.idleBlink }}
        style={[styles.image, shown === 'blink' ? styles.on : styles.off]}
        resizeMode="cover"
        accessible={false}
        importantForAccessibility="no-hide-descendants"
      />
    </Animated.View>
  );
}

export interface DirectorTypingProps {
  /** 한 변의 길이(dp). 기본 180. */
  size?: number;
  animated?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * v6.0 전담 영업본부장 — 노트북으로 타자 치는 로딩 루프.
 *
 * anim-manifest.json typingLoop.timeline(2,440ms)을 그대로 따라 네 장의 프레임
 * (type_a / type_b / type_c_open / type_c)을 겹쳐 두고 opacity만 바꿔 교체한다.
 */
export function DirectorTyping({
  size = 180,
  animated = true,
  accessibilityLabel = '노트북으로 일하는 영업 본부장',
  testID,
}: DirectorTypingProps) {
  const [frame, setFrame] = useState<TypingFrame>('a');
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
      setFrame(TYPING_TIMELINE[0].frame);
      return;
    }
    let index = 0;
    let timer: ReturnType<typeof setTimeout>;
    setFrame(TYPING_TIMELINE[0].frame);
    const tick = () => {
      const step = TYPING_TIMELINE[index % TYPING_TIMELINE.length];
      timer = setTimeout(() => {
        index = (index + 1) % TYPING_TIMELINE.length;
        setFrame(TYPING_TIMELINE[index].frame);
        tick();
      }, step.ms);
    };
    tick();
    return () => clearTimeout(timer);
  }, [animated, reduceMotion]);

  const shown = animated && !reduceMotion ? frame : 'a';

  const layer = (key: TypingFrame, uri: string) => (
    <Image
      key={key}
      source={{ uri }}
      style={[styles.image, shown === key ? styles.on : styles.off]}
      resizeMode="cover"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    />
  );

  return (
    <View
      {...webFrameData('typing', shown)}
      testID={testID}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.frame,
        { width: size, height: size, borderRadius: Math.round(size * 0.24) },
      ]}
    >
      {layer('a', DIRECTOR_V6_FRAMES.typeA)}
      {layer('b', DIRECTOR_V6_FRAMES.typeB)}
      {layer('c_open', DIRECTOR_V6_FRAMES.typeCOpen)}
      {layer('c', DIRECTOR_V6_FRAMES.typeC)}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E5E0',
    backgroundColor: '#FFFFFF',
    // preview: box-shadow: 0 12px 26px -20px rgba(50,42,34,.45)
    shadowColor: '#322A22',
    shadowOpacity: 0.22,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  image: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  on: { opacity: 1 },
  off: { opacity: 0 },
});
