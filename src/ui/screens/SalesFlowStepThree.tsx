import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, v6Type } from '../../theme';
import { DirectorCharacter } from '../components/DirectorCharacter';
import { FlowHeader } from '../components/FlowHeader';
import type { LinkState } from './salesFlowShared';

interface SalesFlowStepThreeProps {
  /** 방금 만든(또는 저장된 가게에서 연) 매장 문서 */
  storeName: string;
  link: LinkState;
  notice: string | null;
  onViewCustomer: () => void;
  onShareKakao: () => void;
  onSns: () => void;
  onReply: () => void;
  onRetryPublish: () => void;
}

/**
 * 03 / 03 — 우리 가게 광고페이지가 준비됐어요 (v6.1.1).
 *
 *   · 완성된 화면 보기 → 실제 https 주소(abi-biz.pages.dev/…)를 브라우저로 연다
 *   · 손님 카톡으로 보내기 → 인사말 + 링크를 공유 시트(카카오톡)로 넘긴다 (복사 흐름 유지)
 *   · 아래 조용한 링크 → 기존 SNS 글 · 고객 답장 화면으로 바통터치
 */
export function SalesFlowStepThree({
  storeName,
  link,
  notice,
  onViewCustomer,
  onShareKakao,
  onSns,
  onReply,
  onRetryPublish,
}: SalesFlowStepThreeProps) {
  return (
    <View style={styles.screen}>
      <FlowHeader stepLabel="03 / 03" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        testID="v6-step3"
      >
        <View style={styles.body}>
          <Text style={styles.headline} testID="v6-step3-headline">
            우리 가게{'\n'}광고페이지가{'\n'}준비됐어요
          </Text>

          <View style={styles.storeBand}>
            <Text style={styles.bandLabel}>우리 가게</Text>
            <Text style={styles.storeName} testID="v6-store-name" numberOfLines={1}>
              {storeName}
            </Text>
            <View style={styles.bandDirector}>
              <DirectorCharacter size={92} accessibilityLabel="전담 영업 본부장 캐릭터" testID="v6-step3-director" />
            </View>
          </View>

          <View style={styles.actions}>
            <Pressable
              testID="v6-view-customer"
              accessibilityRole="button"
              accessibilityLabel="완성된 화면 보기"
              onPress={onViewCustomer}
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
            >
              <Text style={styles.primaryLabel}>완성된 화면 보기</Text>
              <Ionicons name="arrow-forward" size={19} color={colors.onAccent} />
            </Pressable>
            <Pressable
              testID="v6-share-kakao"
              accessibilityRole="button"
              accessibilityLabel="손님 카톡으로 보내기"
              onPress={onShareKakao}
              style={({ pressed }) => [styles.outlineBtn, styles.secondBtn, pressed && styles.pressed]}
            >
              <Text style={styles.outlineLabel}>손님 카톡으로 보내기</Text>
              <Ionicons name="arrow-forward" size={19} color="#3F372D" />
            </Pressable>
          </View>

          <Text style={styles.helper}>
            누를 때 열리는 카톡에서 받을 분만 고르시면 돼요.
          </Text>

          {link.status === 'publishing' ? (
            <Text style={styles.status} testID="v6-link-status">
              광고페이지 주소를 만들고 있어요…
            </Text>
          ) : null}
          {link.status === 'failed' ? (
            <View style={styles.failBox}>
              <Text style={styles.failText} testID="v6-link-status">
                {link.message}
              </Text>
              <Pressable
                testID="v6-retry-publish"
                accessibilityRole="button"
                accessibilityLabel="링크 만들기 다시 시도"
                onPress={onRetryPublish}
                style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
              >
                <Text style={styles.retryLabel}>링크 만들기 (다시 시도)</Text>
              </Pressable>
            </View>
          ) : null}
          {notice ? (
            <Text style={styles.notice} testID="v6-notice">
              {notice}
            </Text>
          ) : null}
        </View>

        <View style={styles.tail}>
          <View style={styles.quietRow}>
            <Pressable
              testID="v6-step3-sns"
              accessibilityRole="button"
              accessibilityLabel="SNS 글도 쓰기"
              onPress={onSns}
              hitSlop={6}
              style={({ pressed }) => [styles.quietBtn, pressed && styles.pressed]}
            >
              <Text style={styles.quietText}>SNS 글도 쓰기</Text>
            </Pressable>
            <Text style={styles.dot} aria-hidden>
              ·
            </Text>
            <Pressable
              testID="v6-step3-reply"
              accessibilityRole="button"
              accessibilityLabel="고객 답장도 쓰기"
              onPress={onReply}
              hitSlop={6}
              style={({ pressed }) => [styles.quietBtn, pressed && styles.pressed]}
            >
              <Text style={styles.quietText}>고객 답장도 쓰기</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1 },
  body: { paddingHorizontal: 28 },
  headline: { ...v6Type.headlineSm, marginTop: 59 },
  storeBand: {
    marginTop: 33,
    marginHorizontal: -28,
    height: 119,
    backgroundColor: colors.band,
    paddingTop: 24,
    paddingHorizontal: 28,
    position: 'relative',
  },
  bandLabel: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
    letterSpacing: 0.14,
    color: '#6B6053',
  },
  storeName: {
    marginTop: 7,
    fontFamily: fonts.sansBold,
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.56,
    color: colors.text,
    maxWidth: 210,
  },
  bandDirector: { position: 'absolute', right: 28, top: 13 },
  actions: { marginTop: 42 },
  primaryBtn: {
    height: 63,
    borderRadius: 8,
    paddingLeft: 21,
    paddingRight: 24,
    backgroundColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  primaryLabel: { ...v6Type.button, color: colors.onAccent },
  outlineBtn: {
    height: 58,
    borderRadius: 8,
    paddingLeft: 21,
    paddingRight: 24,
    borderWidth: 1,
    borderColor: colors.outline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  secondBtn: { marginTop: 16 },
  outlineLabel: v6Type.outlineButton,
  helper: {
    marginTop: 13,
    fontFamily: fonts.sans,
    fontSize: 17,
    lineHeight: 27,
    letterSpacing: -0.17,
    color: colors.textMuted,
  },
  status: {
    marginTop: 14,
    fontFamily: fonts.sans,
    fontSize: 14.5,
    lineHeight: 21,
    color: colors.textMuted,
  },
  failBox: { marginTop: 12, gap: 8 },
  failText: {
    fontFamily: fonts.sans,
    fontSize: 14.5,
    lineHeight: 21,
    color: colors.danger,
  },
  retry: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  retryLabel: { fontFamily: fonts.sansBold, fontSize: 14.5, color: colors.text },
  notice: {
    marginTop: 12,
    fontFamily: fonts.sans,
    fontSize: 14.5,
    lineHeight: 21,
    color: colors.accent,
  },
  tail: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingBottom: 30,
    paddingTop: 24,
  },
  quietRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  quietBtn: { paddingVertical: 6, paddingHorizontal: 9 },
  quietText: v6Type.quiet,
  dot: { color: '#B5AB9C', fontSize: 12, lineHeight: 16 },
  pressed: { opacity: 0.8 },
});
