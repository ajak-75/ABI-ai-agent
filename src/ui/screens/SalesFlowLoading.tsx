import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '../../theme';
import { DirectorTyping } from '../components/DirectorCharacter';
import { FlowHeader } from '../components/FlowHeader';

interface SalesFlowLoadingProps {
  /** 작은 회색 설명 — "가게 소개를 만들고 있어요" */
  caption?: string;
}

/**
 * 02 → 03 로딩 화면 (v6.0).
 *
 * 노트북으로 타자 치는 영업본부장(4프레임 · 2,440ms 루프) 아래
 * "잠깐만 기다려 주세요. / 영업본부장이 다 하고 있어요." 와 진행 막대가 흐른다.
 * 머리글은 02 / 03 그대로다.
 */
export function SalesFlowLoading({ caption = '가게 소개를 만들고 있어요' }: SalesFlowLoadingProps) {
  const slide = useRef(new Animated.Value(0)).current;
  const reduceMotion = useRef(false);

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) reduceMotion.current = enabled;
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(slide, {
        toValue: 1,
        duration: 1250,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: Platform.OS !== 'web',
      })
    );
    loop.start();
    return () => loop.stop();
  }, [slide]);

  const translateX = slide.interpolate({ inputRange: [0, 1], outputRange: [-51, 128] });

  return (
    <View style={styles.screen}>
      <FlowHeader stepLabel="02 / 03" />
      <View style={styles.body}>
        <View style={styles.director}>
          <DirectorTyping size={180} testID="v6-typing-director" />
        </View>
        <Text style={styles.msg} testID="v6-loading-msg">
          잠깐만 기다려 주세요.{'\n'}영업본부장이 다 하고 있어요.
        </Text>
        <Text style={styles.caption} testID="v6-loading-caption">
          {caption}
        </Text>
        <View style={styles.progress} accessibilityRole="progressbar" accessibilityLabel={caption}>
          <Animated.View style={[styles.progressBar, { transform: [{ translateX }] }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  body: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  director: { marginTop: 110 },
  msg: {
    marginTop: 30,
    fontFamily: fonts.sansBold,
    fontSize: 20,
    lineHeight: 30,
    letterSpacing: -0.4,
    color: colors.text,
    textAlign: 'center',
  },
  caption: {
    marginTop: 10,
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 23,
    color: colors.textMuted,
    textAlign: 'center',
  },
  progress: {
    marginTop: 26,
    width: 128,
    height: 2,
    borderRadius: 2,
    backgroundColor: '#E5DCCC',
    overflow: 'hidden',
  },
  progressBar: {
    width: 51,
    height: 2,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
});
