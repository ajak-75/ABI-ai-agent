import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { colors, fitHeadlineSize, fonts, HEADLINE_MAX_SCALE } from '../../theme';
import { DirectorTyping } from '../components/DirectorCharacter';
import { FlowHeader } from '../components/FlowHeader';

interface SalesFlowLoadingProps {
  /** 작은 회색 설명 — "광고페이지를 만들고 있어요" */
  caption?: string;
}

/**
 * 02 → 03 로딩 화면 (v6.0).
 *
 * 노트북으로 타자 치는 영업본부장(4프레임 · 2,440ms 루프) 아래
 * "잠시만요. / 영업본부장이 광고페이지를 꾸미고 있어요." 와 진행 막대가 흐른다.
 * 머리글은 02 / 03 그대로다.
 */
export function SalesFlowLoading({ caption = '광고페이지를 만들고 있어요' }: SalesFlowLoadingProps) {
  const slide = useRef(new Animated.Value(0)).current;
  const reduceMotion = useRef(false);
  const { width: windowWidth, fontScale } = useWindowDimensions();
  // v6.1.2 — '영업본부장이 광고페이지를' 한 줄이 좁은 폰·큰 글씨에서도 끊기지 않게 계산한다.
  const msgSize = fitHeadlineSize(windowWidth, fontScale, 11.5, 20, 15);
  const msgLine = Math.round(msgSize * 1.5);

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
        <Text
          style={[styles.msg, { fontSize: msgSize, lineHeight: msgLine }]}
          maxFontSizeMultiplier={HEADLINE_MAX_SCALE}
          testID="v6-loading-msg"
        >
          잠시만요.{'\n'}영업본부장이 광고페이지를{'\n'}꾸미고 있어요.
        </Text>
        <Text style={styles.caption} maxFontSizeMultiplier={HEADLINE_MAX_SCALE} testID="v6-loading-caption">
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
    backgroundColor: colors.band,
    overflow: 'hidden',
  },
  progressBar: {
    width: 51,
    height: 2,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
});
