import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { colors, fitHeadlineSize, fonts, HEADLINE_EM, HEADLINE_MAX_SCALE, v6Type } from '../../theme';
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
  const { width: windowWidth, fontScale } = useWindowDimensions();
  // v6.1.2 — '광고페이지가' 한 줄이 좁은 폰·큰 글씨에서도 끊기지 않게 계산한다.
  const headlineSize = fitHeadlineSize(windowWidth, fontScale, HEADLINE_EM.stepThree, 40, 28);
  const headlineLine = Math.round(headlineSize * (49 / 40));
  // v6.2.1 — 내 가게 고유 주소 카드: [복사] → 클립보드 → 1.8초 '복사됨 ✓'
  const liveUrl = link.status === 'live' ? link.url : null;
  const urlFontSize = windowWidth < 360 ? 12 : windowWidth < 390 ? 13 : 14.5;
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    },
    []
  );
  const onCopyUrl = useCallback(async () => {
    if (!liveUrl) return;
    try {
      await Clipboard.setStringAsync(liveUrl);
    } catch {
      // 클립보드가 막혀도 주소는 화면에 그대로 보인다.
      return;
    }
    setCopied(true);
    AccessibilityInfo.announceForAccessibility('내 가게 고유 주소를 복사했어요');
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(false), 1800);
  }, [liveUrl]);
  return (
    <View style={styles.screen}>
      <FlowHeader stepLabel="03 / 03" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        testID="v6-step3"
      >
        <View style={styles.body}>
          <Text
            style={[styles.headline, { fontSize: headlineSize, lineHeight: headlineLine }]}
            maxFontSizeMultiplier={HEADLINE_MAX_SCALE}
            testID="v6-step3-headline"
          >
            우리 가게{'\n'}광고페이지가{'\n'}준비됐어요
          </Text>

          <View style={styles.storeBand}>
            <View style={styles.bandText}>
              <Text style={styles.bandLabel}>우리 가게</Text>
              <Text style={styles.storeName} testID="v6-store-name" numberOfLines={1}>
                {storeName}
              </Text>
            </View>
            <View style={styles.bandDirector}>
              <DirectorCharacter size={92} accessibilityLabel="전담 영업 본부장 캐릭터" testID="v6-step3-director" />
            </View>
          </View>

          {/* v6.2.1 — 내 가게 고유 주소 + 한 번에 복사 (발급 중에는 자리표시, 실패하면 기존 재시도 상자) */}
          {link.status !== 'failed' ? (
            <View style={styles.urlCard} testID="v6-url-card" accessibilityLabel="내 가게 고유 주소">
              <View style={styles.urlHead}>
                <View style={styles.urlLabelRow}>
                  <View style={[styles.urlDot, link.status !== 'live' && styles.urlDotWait]} />
                  <Text style={styles.urlLabel}>내 가게 고유 주소</Text>
                </View>
                {link.status === 'live' ? (
                  <Pressable
                    testID="v6-copy-url"
                    accessibilityRole="button"
                    accessibilityLabel={copied ? '주소를 복사했어요' : '내 가게 고유 주소 복사'}
                    accessibilityLiveRegion="polite"
                    onPress={() => void onCopyUrl()}
                    style={({ pressed }) => [
                      styles.copyBtn,
                      copied && styles.copyBtnDone,
                      pressed && styles.copyPressed,
                    ]}
                  >
                    {!copied ? (
                      <Ionicons name="copy-outline" size={14} color={colors.onAccent} />
                    ) : null}
                    <Text style={styles.copyLabel}>{copied ? '복사됨 ✓' : '복사'}</Text>
                  </Pressable>
                ) : null}
              </View>
              {link.status === 'live' ? (
                <Text
                  style={[styles.urlLine, { fontSize: urlFontSize }]}
                  numberOfLines={1}
                  ellipsizeMode="middle"
                  testID="v6-url-text"
                >
                  {link.url}
                </Text>
              ) : (
                <Text style={styles.urlWait} testID="v6-url-wait">
                  고유 주소를 만들고 있어요…
                </Text>
              )}
              <Text style={styles.urlCaption}>
                당근 · 인스타 · 네이버 플레이스에{'\n'}그대로 붙여 넣으세요.
              </Text>
            </View>
          ) : null}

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
              <Ionicons name="arrow-forward" size={19} color={colors.text} />
            </Pressable>
          </View>

          <Text style={styles.helper} testID="v6-step3-helper">
            {/* v6.2.0 — 360px 에서도 '고르시 / 면 돼요.' 처럼 낱말 가운데가 끊기지 않게, 의미 단위에서 줄을 나눈다. */}
            누를 때 열리는 카톡에서{'\n'}받을 분만 고르시면 돼요.
          </Text>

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
    minHeight: 119,
    backgroundColor: colors.band,
    paddingTop: 20,
    paddingBottom: 14,
    paddingHorizontal: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  // v6.1.2 — 본부장을 절대 위치로 띄우지 않고 가게 이름과 나란한 흐름 안에 둔다(글과 겹침 0).
  bandText: { flex: 1, minWidth: 0 },
  bandLabel: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
    letterSpacing: 0.14,
    color: colors.textMuted,
  },
  storeName: {
    marginTop: 7,
    fontFamily: fonts.sansBold,
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.56,
    color: colors.text,
  },
  bandDirector: { flexShrink: 0 },
  // v6.2.1 — 고유 주소 카드 (시안 실측: 334×103 · 흰 바탕 · 1px colors.border · 라운드 12)
  urlCard: {
    marginTop: 12,
    paddingTop: 10,
    paddingBottom: 11,
    paddingLeft: 16,
    paddingRight: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    shadowColor: colors.text,
    shadowOpacity: 0.16,
    shadowRadius: 13,
    shadowOffset: { width: 0, height: 12 },
    elevation: 3,
  },
  urlHead: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  urlLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  urlDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  urlDotWait: { backgroundColor: colors.textFaint },
  urlLabel: {
    fontFamily: fonts.sansBold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.13,
    color: colors.textMuted,
  },
  copyBtn: {
    minWidth: 84,
    height: 36,
    paddingHorizontal: 13,
    borderRadius: 8,
    backgroundColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  copyBtnDone: { backgroundColor: colors.success },
  copyLabel: {
    fontFamily: fonts.sansBold,
    fontSize: 14.5,
    color: colors.onAccent,
    letterSpacing: -0.15,
  },
  urlLine: {
    marginTop: 1,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    lineHeight: 22,
    fontWeight: '600',
    letterSpacing: -0.29,
    color: colors.text,
  },
  urlWait: {
    marginTop: 1,
    fontFamily: fonts.sans,
    fontSize: 14.5,
    lineHeight: 22,
    fontWeight: '500',
    color: colors.textMuted,
  },
  urlCaption: {
    marginTop: 3,
    fontFamily: fonts.sans,
    fontSize: 12.5,
    lineHeight: 18,
    letterSpacing: -0.12,
    color: colors.textMuted,
  },
  copyPressed: { transform: [{ scale: 0.97 }], opacity: 0.85 },
  actions: { marginTop: 14 },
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
    paddingTop: 4,
  },
  quietRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  quietBtn: { paddingVertical: 6, paddingHorizontal: 9 },
  // v6.2.1 — 조용한 링크 대비 보정: textFaint(3.63:1) → textMuted(≈6.5:1, WCAG AA)
  quietText: { ...v6Type.quiet, color: colors.textMuted },
  dot: { color: colors.textFaint, fontSize: 12, lineHeight: 16 },
  // v6.2.0 — Emil: 누르는 순간 0.97로 살짝 눌리는 촉감 피드백
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
});
