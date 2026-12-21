import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { prettyUrl } from '../../docs/hosting';
import { splitLegacySalesPages } from '../../docs/legacySites';
import { trialBadgeLabel, TRIAL_COPY } from '../../docs/trial';
import { getStore } from '../../store';
import type { VaultDocument } from '../../store/types';
import { colors, radius, spacing, typeScale } from '../../theme';
import { useApp } from '../AppContext';
import { confirmAction } from '../confirm';
import { DirectorCharacter } from '../components/DirectorCharacter';
import { useAppNav } from '../navigation';

type IconName = keyof typeof Ionicons.glyphMap;

interface Feature {
  key: 'build' | 'send' | 'sns' | 'reply';
  no: string;
  title: string;
  description: string;
  icon: IconName;
}

/**
 * 대표님이 확정한 네 가지 일 (2026-12-14 · v5.9.8 "광고페이지" 명칭).
 * 앱을 열면 이 네 버튼만 크게 보이고, 누르면 바로 그 일이 열린다.
 */
const FEATURES: Feature[] = [
  {
    key: 'build',
    no: '01',
    title: '매장 광고페이지 만들기',
    description: '가게 이야기만 적으면 한 장짜리 모바일 광고페이지 완성',
    icon: 'globe-outline',
  },
  {
    key: 'send',
    no: '02',
    title: '매장 링크 문자·카톡 보내기',
    description: '광고페이지 링크와 인사말 바로 전송',
    icon: 'paper-plane-outline',
  },
  {
    key: 'sns',
    no: '03',
    title: 'SNS 글 써 드릴게요',
    description: '스레드·인스타·당근·네이버 홍보 글 작성 & 복사',
    icon: 'megaphone-outline',
  },
  {
    key: 'reply',
    no: '04',
    title: '고객 답장 써 드릴게요',
    description: '손님 문의·리뷰 답장 바로 작성 & 복사',
    icon: 'chatbubble-ellipses-outline',
  },
];

/**
 * 첫 화면 (v5.9.2 · v5.9.8).
 *
 * 아비 영업본부장 아바타와 큰 제목 아래에 네 개의 큰 버튼만 둔다. 입력 폼은
 * 01을 누르면 열리고, 02~04는 지금 보고 있는 매장으로 바로 들어간다.
 * 맨 위 오른쪽에는 카드 등록 없는 14일 무료 체험 배지(`무료 체험 D-14`)가
 * 조용히 한 줄로 앉고, 누르면 이용 안내 시트가 열린다.
 */
export function SalesHomeScreen() {
  const nav = useAppNav();
  const insets = useSafeAreaInsets();
  const { version, bumpVersion, trialDaysLeft } = useApp();
  const [sites, setSites] = useState<VaultDocument[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [trialOpen, setTrialOpen] = useState(false);

  const loadSites = useCallback(async () => {
    const store = await getStore();
    const documents = await store.listDocuments();
    // 옛 `*.workers.dev` 주소가 남은 매장은 목록에 올리지 않는다(켤 때 한 번 지운다).
    const pages = splitLegacySalesPages(documents).kept.filter(
      (document) => document.kind === 'sales_page'
    );
    setSites(pages);
    setSelectedId((current) => {
      if (current && pages.some((page) => page.id === current)) return current;
      return pages[0]?.id ?? null;
    });
  }, []);

  useEffect(() => {
    void loadSites();
  }, [loadSites, version]);

  /** 매장 지우기 — 실수로 눌러도 되돌릴 수 없으니 한 번 물어본다. */
  const removeSite = useCallback(
    (site: VaultDocument) => {
      confirmAction(
        {
          title: `'${site.title}' 매장을 지울까요?`,
          message: '이 매장의 광고페이지 내용과 링크가 함께 지워집니다. 되돌릴 수 없습니다.',
          confirmLabel: '지우기',
        },
        () => {
          void (async () => {
            const store = await getStore();
            await store.deleteDocument(site.id);
            setSelectedId((current) => (current === site.id ? null : current));
            await loadSites();
            bumpVersion();
          })();
        }
      );
    },
    [bumpVersion, loadSites]
  );

  const selected = sites.find((site) => site.id === selectedId) ?? null;

  // 어디까지 했는지 — 사장님이 1→2→3→4를 이어서 누를 수 있게 단계별로 표시한다.
  const steps = {
    build: Boolean(selected?.meta.siteUrl),
    send: Boolean(selected?.meta.sharedAt),
    sns: Boolean(selected?.meta.snsAt),
    reply: Boolean(selected?.meta.replyAt),
  } as Record<Feature['key'], boolean>;
  const doneCount = Object.values(steps).filter(Boolean).length;

  const open = useCallback(
    (key: Feature['key']) => {
      setHint(null);
      if (key === 'build') {
        nav.push({ name: 'salesBuilder' });
        return;
      }
      if (key === 'sns') {
        nav.push({ name: 'sns', siteId: selected?.id });
        return;
      }
      if (key === 'reply') {
        nav.push({ name: 'reply', siteId: selected?.id });
        return;
      }
      // 02 — 보낼 매장이 없으면 01을 먼저 하도록 안내한다.
      if (!selected) {
        setHint('먼저 01번에서 매장 광고페이지를 만들어 주세요. 만들면 링크와 인사말이 여기로 모입니다.');
        return;
      }
      nav.push({ name: 'salesSite', siteId: selected.id });
    },
    [nav, selected]
  );

  const badgeLabel = trialBadgeLabel(trialDaysLeft);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <Text style={styles.brandLine}>ABI · 영업본부장</Text>
          <Pressable
            testID="trial-badge"
            accessibilityRole="button"
            accessibilityLabel={`무료 체험 안내 — ${badgeLabel}`}
            onPress={() => setTrialOpen(true)}
            hitSlop={8}
            style={({ pressed }) => [styles.trialBadge, pressed && styles.cardPressed]}
          >
            <Ionicons name="hourglass-outline" size={13} color={colors.textMuted} />
            <Text style={styles.trialBadgeText}>{badgeLabel}</Text>
            <Ionicons name="chevron-forward" size={13} color={colors.textMuted} />
          </Pressable>
        </View>

        <View style={styles.heroRow}>
          <DirectorCharacter
            size={96}
            testID="director-character"
            accessibilityLabel="아비 영업본부장 캐릭터"
          />
          <View style={styles.heroText}>
            <Text style={styles.display}>아비 영업본부장</Text>
          </View>
        </View>
        <Text style={styles.lede}>오늘 할 일 네 가지예요. 1 → 2 → 3 → 4 순서대로 누르면 완성됩니다.</Text>

        {selected ? (
          <View style={styles.guide} testID="home-guide">
            <Text style={styles.guideText} numberOfLines={2}>
              현재 매장: {selected.title} · 1→2→3→4 순서대로 눌러 보세요
            </Text>
            <Text style={styles.guideProgress}>
              {doneCount === 4 ? '네 단계 모두 완료했습니다' : `${doneCount}/4 단계 완료`}
            </Text>
          </View>
        ) : null}

        {hint ? (
          <View style={styles.hintBox} testID="home-hint">
            <Text style={styles.hintText}>{hint}</Text>
          </View>
        ) : null}

        <View style={styles.cards}>
          {FEATURES.map((feature) => (
            <Pressable
              key={feature.key}
              testID={`home-feature-${feature.key}`}
              accessibilityRole="button"
              accessibilityLabel={`${feature.title} — ${feature.description}`}
              onPress={() => open(feature.key)}
              style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
            >
              <View style={styles.cardTop}>
                <Text style={styles.cardNo}>{feature.no}</Text>
                <View style={styles.cardTopRight}>
                  {steps[feature.key] ? (
                    <View style={styles.donePill} testID={`home-done-${feature.key}`}>
                      <Ionicons name="checkmark" size={13} color={colors.success} />
                      <Text style={styles.doneLabel}>완료</Text>
                    </View>
                  ) : null}
                  <View style={styles.cardIcon}>
                    <Ionicons name={feature.icon} size={23} color={colors.text} />
                  </View>
                </View>
              </View>
              <Text style={styles.cardTitle}>{feature.title}</Text>
              <View style={styles.cardBottom}>
                <Text style={styles.cardDescription}>{feature.description}</Text>
                <Ionicons name="chevron-forward" size={24} color={colors.textMuted} />
              </View>
            </Pressable>
          ))}
        </View>

        {sites.length > 0 ? (
          <View style={styles.shopBlock} testID="home-shop-block">
            <Text style={styles.shopLabel}>지금 보는 매장</Text>
            <Text style={styles.shopHint}>
              03·04번 글을 쓸 때 기준이 되는 매장입니다. 필요 없는 매장은 × 로 지우세요.
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.shopChips}
            >
              {sites.map((site) => {
                const active = site.id === selectedId;
                return (
                  <View
                    key={site.id}
                    style={[styles.shopChip, active && styles.shopChipActive]}
                  >
                    <Pressable
                      testID={`home-shop-${site.id}`}
                      accessibilityLabel={`매장 ${site.title} 선택`}
                      accessibilityState={{ selected: active }}
                      onPress={() => setSelectedId(site.id)}
                      style={({ pressed }) => [
                        styles.shopChipSelect,
                        pressed && styles.cardPressed,
                      ]}
                    >
                      <Text
                        style={[styles.shopChipText, active && styles.shopChipTextActive]}
                        numberOfLines={1}
                      >
                        {site.title}
                      </Text>
                    </Pressable>
                    <Pressable
                      testID={`home-shopRemove-${site.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={`매장 ${site.title} 지우기`}
                      hitSlop={10}
                      onPress={() => removeSite(site)}
                      style={({ pressed }) => [
                        styles.shopChipRemove,
                        active && styles.shopChipRemoveActive,
                        pressed && styles.cardPressed,
                      ]}
                    >
                      <Ionicons
                        name="close"
                        size={17}
                        color={active ? colors.onAccent : colors.textMuted}
                      />
                    </Pressable>
                  </View>
                );
              })}
            </ScrollView>
            {selected ? (
              <Text style={styles.shopMeta} numberOfLines={1}>
                {selected.meta.siteUrl
                  ? prettyUrl(selected.meta.siteUrl)
                  : '링크를 아직 만들지 않았습니다'}
              </Text>
            ) : null}
          </View>
        ) : null}

        <View style={{ height: spacing.xl }} />
      </ScrollView>

      {/* 14일 무료 체험 안내 시트 — 결제 버튼 없음, 안내만 한다 */}
      <Modal
        visible={trialOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setTrialOpen(false)}
      >
        <View style={styles.sheetBackdrop}>
          <Pressable
            style={styles.sheetDismiss}
            accessibilityLabel="이용 안내 닫기"
            onPress={() => setTrialOpen(false)}
          />
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) + 14 }]} testID="trial-sheet">
            <View style={styles.sheetGrabber} />
            <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
              <Text style={styles.sheetEyebrow}>{TRIAL_COPY.eyebrow}</Text>
              <Text style={styles.sheetTitle}>{TRIAL_COPY.title}</Text>
              <Text style={styles.sheetLead}>{TRIAL_COPY.lead}</Text>

              <View style={styles.sheetRule} />
              <Text style={styles.sheetBlockTitle}>{TRIAL_COPY.keepTitle}</Text>
              <Text style={styles.sheetBody}>{TRIAL_COPY.keepBody}</Text>
              <Text style={styles.sheetNote}>{TRIAL_COPY.keepNote}</Text>

              <View style={styles.sheetRule} />
              <View style={styles.sheetPlanHead}>
                <Text style={styles.sheetBlockTitle}>{TRIAL_COPY.planTitle}</Text>
                <Text style={styles.sheetPrice}>{TRIAL_COPY.planPrice}</Text>
              </View>
              {TRIAL_COPY.planItems.map((item, index) => (
                <View key={item} style={styles.sheetItemRow}>
                  <Text style={styles.sheetItemNo}>{`0${index + 1}`}</Text>
                  <Text style={styles.sheetItemText}>{item}</Text>
                </View>
              ))}
              <Text style={[styles.sheetNote, styles.sheetNoteSpaced]}>{TRIAL_COPY.note}</Text>
            </ScrollView>
            <Pressable
              testID="trial-close"
              accessibilityRole="button"
              accessibilityLabel="이용 안내 닫기 버튼"
              onPress={() => setTrialOpen(false)}
              style={({ pressed }) => [styles.sheetClose, pressed && styles.cardPressed]}
            >
              <Text style={styles.sheetCloseText}>{TRIAL_COPY.close}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  brandLine: { ...typeScale.wordmark, color: colors.textMuted },
  trialBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: 10,
    paddingRight: 6,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  trialBadgeText: { fontSize: 13.5, fontWeight: '700', letterSpacing: -0.1, color: colors.textMuted },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10 },
  heroText: { flex: 1, gap: 2 },
  display: { ...typeScale.hero, color: colors.text },
  lede: {
    ...typeScale.helper,
    marginTop: spacing.sm,
    color: colors.textMuted,
  },
  guide: {
    marginTop: spacing.md,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    gap: 3,
  },
  guideText: { fontSize: 15.5, fontWeight: '700', color: colors.text },
  guideProgress: { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  hintBox: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.warningSoft,
  },
  hintText: { ...typeScale.helper, color: colors.warning },
  cards: { marginTop: spacing.lg, gap: 12 },
  card: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 16,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    gap: 6,
  },
  cardPressed: { opacity: 0.6 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardNo: { fontSize: 15, fontWeight: '700', letterSpacing: 1.2, color: colors.textMuted },
  cardTopRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  donePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.successSoft,
  },
  doneLabel: { fontSize: 12.5, fontWeight: '700', color: colors.success },
  doneMark: { fontSize: 14.5, fontWeight: '700', color: colors.success },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  cardTitle: { fontSize: 20.5, lineHeight: 29, fontWeight: '700', letterSpacing: -0.4, color: colors.text },
  cardBottom: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardDescription: { flex: 1, ...typeScale.helper, color: colors.textMuted },
  shopBlock: {
    marginTop: spacing.xl,
    paddingTop: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  shopLabel: { fontSize: 15.5, fontWeight: '700', color: colors.textMuted },
  shopHint: { fontSize: 14, lineHeight: 20, marginTop: 4, color: colors.textMuted },
  shopChips: { gap: 8, paddingTop: spacing.sm, paddingRight: spacing.lg },
  shopChip: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
    paddingLeft: spacing.md,
    paddingRight: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  shopChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  shopChipSelect: { justifyContent: 'center', paddingVertical: 10 },
  shopChipRemove: {
    width: 30,
    height: 30,
    marginLeft: 2,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopChipRemoveActive: { backgroundColor: 'rgba(255,255,255,0.14)' },
  shopChipText: { fontSize: 16, fontWeight: '700', color: colors.text },
  shopChipTextActive: { color: colors.onAccent },
  shopMeta: { fontSize: 15, marginTop: 8, color: colors.textMuted },

  /* 이용 안내 시트 */
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(17,17,17,0.42)' },
  sheetDismiss: { flex: 1 },
  sheet: {
    maxHeight: '90%',
    paddingHorizontal: spacing.xl,
    paddingTop: 10,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: colors.surface,
  },
  sheetGrabber: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    marginBottom: spacing.md,
  },
  sheetEyebrow: {
    ...typeScale.wordmark,
    color: colors.textMuted,
  },
  sheetTitle: {
    fontSize: 22,
    lineHeight: 31,
    fontWeight: '700',
    letterSpacing: -0.4,
    color: colors.text,
    marginTop: 8,
  },
  sheetLead: {
    fontSize: 15.5,
    lineHeight: 23.5,
    color: colors.textMuted,
    marginTop: 8,
  },
  sheetRule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.divider,
    marginVertical: spacing.lg,
  },
  sheetBlockTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
    color: colors.textMuted,
  },
  sheetBody: {
    fontSize: 17,
    lineHeight: 25,
    fontWeight: '600',
    color: colors.text,
    marginTop: 6,
  },
  sheetNote: {
    fontSize: 14.5,
    lineHeight: 21,
    color: colors.textMuted,
    marginTop: 6,
  },
  sheetNoteSpaced: { marginTop: spacing.lg },
  sheetPlanHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: 6,
  },
  sheetPrice: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3, color: colors.text },
  sheetItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  sheetItemNo: {
    width: 24,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.4,
    color: colors.textMuted,
    paddingTop: 2,
  },
  sheetItemText: { flex: 1, fontSize: 15.5, lineHeight: 23, color: colors.text },
  sheetClose: {
    marginTop: spacing.lg,
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCloseText: { ...typeScale.button, color: colors.text },
});
