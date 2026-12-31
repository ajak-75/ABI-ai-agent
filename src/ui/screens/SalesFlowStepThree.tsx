import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { saveImage, shareImage } from '../../docs/export';
import type { PromoCardData } from '../../docs/promoCard';
import { resolveSalesPhoto, salesKickerFor, salesToneStyle, storeSubtypeOf } from '../../docs/salesTemplate';
import type { DocumentMeta, VaultDocument } from '../../store/types';
import { colors, fitHeadlineSize, fonts, HEADLINE_EM, HEADLINE_MAX_SCALE, v6Type } from '../../theme';
import { DirectorCharacter } from '../components/DirectorCharacter';
import { FlowHeader } from '../components/FlowHeader';
import { renderPromoCard } from '../components/PromoCardHost';
import { keepAll } from '../keepAll';
import { copyFromDoc, inputFromDoc, type LinkState } from './salesFlowShared';

interface SalesFlowStepThreeProps {
  /** 방금 만든(또는 저장된 가게에서 연) 매장 문서 — 홍보 카드·공유에 쓴다. */
  site: VaultDocument;
  /** 방금 만든(또는 저장된 가게에서 연) 매장 이름 */
  storeName: string;
  link: LinkState;
  notice: string | null;
  onBack?: () => void;
  onViewCustomer: () => void;
  onShareKakao: () => void;
  onSns: () => void;
  onReply: () => void;
  onRetryPublish: () => void;
}

/**
 * 02 / 03 — 2페이지 · 링크 + 카톡(이미지) · 문자 보내기 (v7.1).
 *
 *   ① 내 가게 고유 주소 — 크게 보이고 [복사] · [완성된 화면 보기]
 *   ② 카톡·문자로 보내기 — 1200×630 홍보 이미지 카드(카톡 미리보기 겸용) [이미지 공유] · [사진첩 저장]
 *      + 인사말·링크 문자 보내기
 *   맨 아래 주 버튼 [3페이지 · SNS 글 쓰기 →] → 정식 3페이지(SnsWriterScreen 3/3)
 *
 * 옛 SalesSiteScreen 에 흩어져 있던 홍보 카드(생성/저장)를 이 한 화면으로 합쳤다.
 */
export function SalesFlowStepThree({
  site,
  storeName,
  link,
  notice,
  onBack,
  onViewCustomer,
  onShareKakao,
  onSns,
  onReply,
  onRetryPublish,
}: SalesFlowStepThreeProps) {
  const { width: windowWidth, fontScale } = useWindowDimensions();
  // v7.1 — 제목을 어절 경계에서 두 줄로: '2페이지 · 카톡 이미지와' / '문자 보내기'.
  // 가장 긴 줄이 약 10em이라 360·320·390에서도 어절 가운데가 꺾이지 않는다.
  const headlineSize = fitHeadlineSize(windowWidth, fontScale, 10.2, 32, 20);
  const headlineLine = Math.round(headlineSize * 1.26);
  const liveUrl = link.status === 'live' ? link.url : null;
  const urlFontSize = windowWidth < 360 ? 12 : windowWidth < 390 ? 13 : 14.5;
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [card, setCard] = useState<string | null>(null);
  const [cardBusy, setCardBusy] = useState(false);
  const [cardNotice, setCardNotice] = useState<string | null>(null);
  const cardJob = useRef(0);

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

  /** 1200×630 홍보 이미지 카드(카톡 링크 미리보기 겸용)를 그린다 — 링크가 있으면 그 주소를 넣는다. */
  useEffect(() => {
    if (link.status !== 'live' || !link.url) {
      if (link.status === 'publishing') setCardBusy(true);
      return;
    }
    cardJob.current += 1;
    const job = cardJob.current;
    let cancelled = false;
    setCardBusy(true);
    setCard(null);
    void (async () => {
      try {
        const meta: DocumentMeta = site.meta;
        const input = inputFromDoc(meta, site.title);
        const copy = copyFromDoc(meta, site.title);
        const tone = salesToneStyle(input.tone);
        const data: PromoCardData = {
          businessName: copy.headline || input.businessName,
          tagline: copy.tagline || input.tagline,
          kicker: salesKickerFor(input.tone, input.tone === 'store' ? storeSubtypeOf(input) : null),
          strengths: copy.strengths.map((item) => item.title).filter(Boolean).slice(0, 3),
          phone: input.phone,
          link: link.url.replace(/^https?:\/\//, ''),
          accent: tone.accent,
          accentInk: tone.accentInk,
          tone: input.tone,
          // 글자형(none)에서는 글자 카드. 사장님 사진(upload)만 카드에 넣는다.
          photo:
            resolveSalesPhoto(input, meta.photo ?? null).mode === 'upload' ? (meta.photo ?? null) : null,
        };
        const image = await renderPromoCard(data);
        if (cancelled || job !== cardJob.current) return;
        setCard(image);
        setCardBusy(false);
      } catch {
        if (cancelled || job !== cardJob.current) return;
        setCard(null);
        setCardBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [link, site]);

  useEffect(() => {
    if (!cardNotice) return;
    const timer = setTimeout(() => setCardNotice(null), 2600);
    return () => clearTimeout(timer);
  }, [cardNotice]);

  const onShareCard = async () => {
    if (!card) return;
    const result = await shareImage(card, site.title || '가게 카드', site.title || '홍보 카드');
    setCardNotice(result.message);
  };

  const onSaveCard = async () => {
    if (!card) return;
    const result = await saveImage(card, site.title || '가게 카드');
    setCardNotice(result.message);
  };

  return (
    <View style={styles.screen}>
      <FlowHeader stepLabel="02 / 03" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} testID="v6-step3">
        {/* 진한 하늘색 양복 본부장 안내 */}
        <View style={styles.directorRow}>
          <DirectorCharacter size={62} accessibilityLabel="전담 영업 본부장 캐릭터" testID="v6-step3-director" />
          <View style={styles.speech}>
            <Text style={styles.speechText} testID="v71-step2-director-line">
              {keepAll('1페이지 완성됐어요! 이제 단골한테 보낼 카톡 이미지랑 문자 바로 만들까요?')}
            </Text>
          </View>
        </View>

        <Text
          style={[styles.headline, { fontSize: headlineSize, lineHeight: headlineLine }]}
          maxFontSizeMultiplier={HEADLINE_MAX_SCALE}
          testID="v6-step3-headline"
        >
          2페이지 · 카톡 이미지와{'\n'}문자 보내기
        </Text>

        <View style={styles.storeBand}>
          <View style={styles.bandText}>
            <Text style={styles.bandLabel}>우리 가게</Text>
            <Text style={styles.storeName} testID="v6-store-name" numberOfLines={1}>
              {storeName}
            </Text>
          </View>
        </View>

        {/* ① 내 가게 고유 주소 + 한 번에 복사 */}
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
                  style={({ pressed }) => [styles.copyBtn, copied && styles.copyBtnDone, pressed && styles.copyPressed]}
                >
                  {!copied ? <Ionicons name="copy-outline" size={14} color={colors.onAccent} /> : null}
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
              {keepAll('당근 · 인스타 · 네이버 플레이스에 그대로 붙여 넣으세요.')}
            </Text>
          </View>
        ) : null}

        <Pressable
          testID="v6-view-customer"
          accessibilityRole="button"
          accessibilityLabel="완성된 화면 보기"
          onPress={onViewCustomer}
          style={({ pressed }) => [styles.outlineBtn, styles.viewBtn, pressed && styles.pressed]}
        >
          <Text style={styles.outlineLabel}>완성된 화면 보기</Text>
          <Ionicons name="open-outline" size={18} color={colors.text} />
        </Pressable>

        {/* ② 카톡 · 문자로 보내기 (홍보 이미지 카드 1200×630 + 문자) */}
        <View style={styles.sectionHead}>
          <Text style={styles.sectionNo}>02</Text>
          <Text style={styles.sectionTitle}>카톡·문자로 보내기</Text>
        </View>

        <View style={styles.cardBox} testID="v71-promo-card-box">
          {card ? (
            <Image
              testID="sales-card-image"
              source={{ uri: card }}
              style={styles.cardImage}
              resizeMode="contain"
              accessibilityLabel={`${storeName} 홍보 이미지 카드`}
            />
          ) : (
            <View style={[styles.cardImage, styles.cardPlaceholder]}>
              {cardBusy || link.status === 'publishing' ? (
                <>
                  <ActivityIndicator size="small" color={colors.textMuted} />
                  <Text style={styles.statusText}>카드를 그리고 있어요…</Text>
                </>
              ) : (
                <Text style={styles.statusText}>카드를 준비하지 못했습니다.</Text>
              )}
            </View>
          )}
          <Text style={styles.cardHint}>
            {keepAll('카톡·문자에 사진처럼 보낼 수 있는 홍보 카드(1200×630)예요. 링크를 보내면 카톡 미리보기 그림으로도 뜹니다.')}
          </Text>
          <View style={styles.cardActionRow}>
            <Pressable
              testID="v71-card-share"
              accessibilityRole="button"
              accessibilityLabel="홍보 이미지 공유"
              onPress={() => void onShareCard()}
              disabled={!card}
              style={({ pressed }) => [styles.cardBtn, styles.cardBtnPrimary, pressed && styles.pressed, !card && styles.disabled]}
            >
              <Ionicons name="share-outline" size={18} color={colors.onAccent} />
              <Text style={styles.cardBtnPrimaryText}>이미지 공유</Text>
            </Pressable>
            <Pressable
              testID="v71-card-save"
              accessibilityRole="button"
              accessibilityLabel="홍보 이미지 사진첩 저장"
              onPress={() => void onSaveCard()}
              disabled={!card}
              style={({ pressed }) => [styles.cardBtn, pressed && styles.pressed, !card && styles.disabled]}
            >
              <Ionicons name="download-outline" size={18} color={colors.text} />
              <Text style={styles.cardBtnText}>사진첩 저장</Text>
            </Pressable>
          </View>
          {cardNotice ? (
            <Text style={styles.cardNotice} testID="v71-card-notice">
              {keepAll(cardNotice)}
            </Text>
          ) : null}
        </View>

        <Pressable
          testID="v6-share-kakao"
          accessibilityRole="button"
          accessibilityLabel="손님 카톡·문자로 보내기"
          onPress={onShareKakao}
          style={({ pressed }) => [styles.outlineBtn, styles.kakaoBtn, pressed && styles.pressed]}
        >
          <Text style={styles.outlineLabel}>손님 카톡·문자로 보내기</Text>
          <Ionicons name="paper-plane-outline" size={18} color={colors.text} />
        </Pressable>
        <Text style={styles.helper} testID="v6-step3-helper">
          {keepAll('누를 때 열리는 창에서 받을 분만 고르시면 돼요. 인사말과 링크가 함께 복사돼요.')}
        </Text>

        {link.status === 'failed' ? (
          <View style={styles.failBox}>
            <Text style={styles.failText} testID="v6-link-status">
              {keepAll(link.message)}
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
            {keepAll(notice)}
          </Text>
        ) : null}

        {/* 주 버튼 — 3페이지(SNS 글)로 */}
        <Pressable
          testID="v71-step2-next-sns"
          accessibilityRole="button"
          accessibilityLabel="3페이지 SNS 글 쓰기"
          onPress={onSns}
          style={({ pressed }) => [styles.primaryBtn, styles.nextBtn, pressed && styles.pressed]}
        >
          <Text style={styles.primaryLabel}>{keepAll('3페이지 · SNS 글 쓰기')}</Text>
          <Ionicons name="arrow-forward" size={19} color={colors.onAccent} />
        </Pressable>

        <View style={styles.quietRow}>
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
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 28, paddingBottom: 44 },
  directorRow: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  speech: { flex: 1, minWidth: 0, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.band },
  speechText: { fontFamily: fonts.sansBold, fontSize: 15, lineHeight: 22, letterSpacing: -0.2, color: colors.text },
  headline: { ...v6Type.headline, marginTop: 18, letterSpacing: -0.6 },
  storeBand: {
    marginTop: 16,
    marginHorizontal: -28,
    minHeight: 74,
    backgroundColor: colors.band,
    paddingVertical: 12,
    paddingHorizontal: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  bandText: { flex: 1, minWidth: 0 },
  bandLabel: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, fontWeight: '500', letterSpacing: 0.14, color: colors.textMuted },
  storeName: { marginTop: 2, fontFamily: fonts.sansBold, fontSize: 23, lineHeight: 30, letterSpacing: -0.46, color: colors.text },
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
  urlHead: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  urlLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  urlDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  urlDotWait: { backgroundColor: colors.textFaint },
  urlLabel: { fontFamily: fonts.sansBold, fontSize: 13, lineHeight: 18, letterSpacing: 0.13, color: colors.textMuted },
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
  copyLabel: { fontFamily: fonts.sansBold, fontSize: 14.5, color: colors.onAccent, letterSpacing: -0.15 },
  urlLine: {
    marginTop: 1,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    lineHeight: 22,
    fontWeight: '600',
    letterSpacing: -0.29,
    color: colors.text,
  },
  urlWait: { marginTop: 1, fontFamily: fonts.sans, fontSize: 14.5, lineHeight: 22, fontWeight: '500', color: colors.textMuted },
  urlCaption: { marginTop: 3, fontFamily: fonts.sans, fontSize: 12.5, lineHeight: 18, letterSpacing: -0.12, color: colors.textMuted },
  copyPressed: { transform: [{ scale: 0.97 }], opacity: 0.85 },
  outlineBtn: {
    height: 54,
    borderRadius: 8,
    paddingLeft: 18,
    paddingRight: 18,
    borderWidth: 1,
    borderColor: colors.outline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  viewBtn: { marginTop: 12 },
  kakaoBtn: { marginTop: 12 },
  outlineLabel: { fontFamily: fonts.sansBold, fontSize: 17, letterSpacing: -0.3, color: colors.text },
  sectionHead: { marginTop: 26, flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  sectionNo: { fontFamily: fonts.sansBold, fontSize: 13, letterSpacing: 0.6, color: colors.accent },
  sectionTitle: { fontFamily: fonts.sansBold, fontSize: 19, letterSpacing: -0.3, color: colors.text },
  cardBox: {
    marginTop: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cardImage: { width: '100%', aspectRatio: 1200 / 630, borderRadius: 8, backgroundColor: colors.surfaceMuted },
  cardPlaceholder: { alignItems: 'center', justifyContent: 'center', gap: 8 },
  statusText: { fontFamily: fonts.sans, fontSize: 13.5, color: colors.textMuted },
  cardHint: { marginTop: 10, fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.textMuted },
  cardActionRow: { marginTop: 10, flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  cardBtn: {
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.field,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    flexGrow: 1,
  },
  cardBtnPrimary: { backgroundColor: colors.accent, borderColor: colors.accent },
  cardBtnText: { fontFamily: fonts.sansBold, fontSize: 15, color: colors.text },
  cardBtnPrimaryText: { fontFamily: fonts.sansBold, fontSize: 15, color: colors.onAccent },
  cardNotice: { marginTop: 8, fontFamily: fonts.sans, fontSize: 13.5, lineHeight: 20, color: colors.accent },
  helper: { marginTop: 10, fontFamily: fonts.sans, fontSize: 14.5, lineHeight: 22, letterSpacing: -0.15, color: colors.textMuted },
  failBox: { marginTop: 12, gap: 8 },
  failText: { fontFamily: fonts.sans, fontSize: 14.5, lineHeight: 21, color: colors.danger },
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
  notice: { marginTop: 12, fontFamily: fonts.sans, fontSize: 14.5, lineHeight: 21, color: colors.accent },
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
  nextBtn: { marginTop: 24 },
  primaryLabel: { ...v6Type.button, fontSize: 19, color: colors.onAccent, flexShrink: 1 },
  quietRow: { marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  quietBtn: { paddingVertical: 8, paddingHorizontal: 9 },
  quietText: { ...v6Type.quiet, fontSize: 14, color: colors.textMuted },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
});
