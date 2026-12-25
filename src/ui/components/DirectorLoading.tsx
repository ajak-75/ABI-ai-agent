import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts, spacing } from '../../theme';
import { DirectorTyping } from './DirectorCharacter';

export interface DirectorLoadingProps {
  /** 그림 아래 큰 글씨로 보여줄 말. 기본 '잠깐만 기다려 주세요. 영업본부장이 다 하고 있어요.' */
  message?: string;
  /** 그림 한 변의 길이(dp). 기본 180. */
  size?: number;
  testID?: string;
}

/**
 * 본부장이 노트북으로 일하는 로딩 화면 조각 (v6.0).
 *
 * 승인된 v6 프리뷰의 4프레임 타자 루프(type_a / type_b / type_c_open / type_c,
 * 2,440ms)를 그대로 재생하고, 아래에 큰 글씨로 한마디를 붙인다.
 * 화면 가운데에 그대로 얹어 쓰면 된다.
 *
 * 사용법:
 *   <DirectorLoading />
 *   <DirectorLoading message="SNS 글을 쓰고 있어요…" />
 */
export function DirectorLoading({
  message = '잠깐만 기다려 주세요.\n영업본부장이 다 하고 있어요.',
  size = 180,
  testID,
}: DirectorLoadingProps) {
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={message}
      accessibilityState={{ busy: true }}
      style={styles.container}
    >
      <DirectorTyping size={size} />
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
  message: {
    fontFamily: fonts.sansBold,
    fontSize: 20,
    lineHeight: 30,
    letterSpacing: -0.4,
    color: colors.text,
    textAlign: 'center',
  },
});
