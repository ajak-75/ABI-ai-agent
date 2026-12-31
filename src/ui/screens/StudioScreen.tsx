import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { getStore, formatRelativeTime } from '../../store';
import type { DocumentKind, MiniApp, VaultDocument } from '../../store/types';
import {
  DOCUMENT_GROUPS,
  DOCUMENT_KIND_LABELS,
  DOCUMENT_KIND_SHORT,
  MINI_APP_KIND_LABELS,
  MINI_APP_TEMPLATES,
  SALES_TONE_LABELS,
} from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { confirmAction } from '../confirm';
import { Card } from '../components/Card';
import { Screen } from '../components/Screen';
import { useAppNav } from '../navigation';

type VaultTab = 'sales' | 'office' | 'marketing' | 'miniapp';

const TABS: Array<{ id: VaultTab; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
  { id: 'sales', label: '영업사이트', icon: 'globe-outline' },
  { id: 'office', label: '서류', icon: 'document-text-outline' },
  { id: 'marketing', label: '판매물', icon: 'albums-outline' },
  { id: 'miniapp', label: '미니앱', icon: 'grid-outline' },
];

const OFFICE_KINDS = DOCUMENT_GROUPS[0].kinds;
const MARKETING_KINDS = DOCUMENT_GROUPS[1].kinds;

/** The document kind a tab's “새로 만들기” opens with. */
const TAB_KIND: Record<Exclude<VaultTab, 'sales' | 'miniapp'>, DocumentKind> = {
  office: 'quote',
  marketing: 'detail_page',
};

/**
 * v7.0 — 스튜디오 문서 배지 색: v3/v4 파스텔(분홍·하늘·민트·라벤더·노랑)을 걷어 내고
 * ABI 토큰(한지 띠 · 슬레이트 블루 소프트)만 쓴다. 문서 종류는 짧은 글자·선 아이콘으로 구분한다.
 *   · 서류(견적·발주서·거래명세서·계약서·사업계획서) → 한지 띠(surfaceMuted) + 먹빛 글자
 *   · 판매물(상세페이지·카드뉴스·덱)·광고페이지          → 블루 소프트(accentSoft) + 블루 잉크
 */
function kindTone(kind: DocumentKind): { background: string; ink: string } {
  switch (kind) {
    case 'detail_page':
    case 'card_news':
    case 'deck':
    case 'sales_page':
      return { background: colors.accentSoft, ink: colors.accentPressed };
    case 'quote':
    case 'purchase_order':
    case 'statement':
    case 'contract':
    case 'business_plan':
      return { background: colors.surfaceMuted, ink: colors.text };
    default:
      return { background: colors.surfaceSunken, ink: colors.textMuted };
  }
}

export function StudioScreen() {
  const nav = useAppNav();
  const { version, bumpVersion } = useApp();
  const { width: windowWidth } = useWindowDimensions();
  // v7.1 — 좌우 폭이 좀은 폰(320 등)에서는 부제를 '문서' 뒤에서 끊어, '0개 미니앱'이 한 덩어리로 내려오게 한다.
  const narrowHeader = windowWidth < 356;
  const [tab, setTab] = useState<VaultTab>('sales');
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [miniApps, setMiniApps] = useState<MiniApp[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const store = await getStore();
      const [docs, apps] = await Promise.all([store.listDocuments(), store.listMiniApps()]);
      setDocuments(docs);
      setMiniApps(apps);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load, version])
  );

  // The studio sits under our own overlay stack, so returning from a viewer or
  // composer does not refocus the tab. A version bump is the refresh signal.
  useEffect(() => {
    void load();
  }, [load, version]);

  const salesSites = documents.filter((document) => document.kind === 'sales_page');
  /** “문서” means office/marketing paperwork; sales sites are counted apart. */
  const documentCount = documents.length - salesSites.length;
  const officeDocuments = documents.filter((document) => OFFICE_KINDS.includes(document.kind));
  const marketingDocuments = documents.filter((document) =>
    MARKETING_KINDS.includes(document.kind)
  );

  const visibleDocuments =
    tab === 'sales'
      ? salesSites
      : tab === 'office'
        ? officeDocuments
        : tab === 'marketing'
          ? marketingDocuments
          : [];

  const countFor = (id: VaultTab): number => {
    if (id === 'sales') return salesSites.length;
    if (id === 'office') return officeDocuments.length;
    if (id === 'marketing') return marketingDocuments.length;
    return miniApps.length;
  };

  const toggleDocumentFavorite = async (document: VaultDocument) => {
    const store = await getStore();
    await store.updateDocument(document.id, { favorite: !document.favorite });
    await load();
  };

  const toggleAppFavorite = async (app: MiniApp) => {
    const store = await getStore();
    await store.updateMiniApp(app.id, { favorite: !app.favorite });
    await load();
  };

  const removeDocument = (document: VaultDocument) => {
    confirmAction(
      {
        title: document.kind === 'sales_page' ? '이 영업 사이트를 지울까요?' : '이 문서를 지울까요?',
        message: document.title,
        confirmLabel: '지우기',
      },
      () => {
        void (async () => {
          const store = await getStore();
          await store.deleteDocument(document.id);
          await load();
          bumpVersion();
        })();
      }
    );
  };

  const removeApp = (app: MiniApp) => {
    confirmAction(
      { title: '이 미니앱을 지울까요?', message: `${app.title}\n저장된 입력값도 함께 사라집니다.`, confirmLabel: '지우기' },
      () => {
        void (async () => {
          const store = await getStore();
          await store.deleteMiniApp(app.id);
          await load();
          bumpVersion();
        })();
      }
    );
  };

  const startCreate = () => {
    if (tab === 'sales') {
      nav.push({ name: 'salesBuilder' });
      return;
    }
    if (tab === 'miniapp') {
      nav.push({ name: 'composer', mode: 'miniapp' });
      return;
    }
    nav.push({ name: 'composer', mode: 'document', kind: TAB_KIND[tab] });
  };

  const openDocument = (document: VaultDocument) => {
    if (document.kind === 'sales_page') {
      nav.push({ name: 'salesSite', siteId: document.id });
      return;
    }
    nav.push({ name: 'viewer', documentId: document.id });
  };

  const emptyCopy: Record<VaultTab, { title: string; body: string; button: string; icon: keyof typeof Ionicons.glyphMap }> = {
    sales: {
      icon: 'globe-outline',
      title: '아직 영업 사이트가 없습니다',
      body: '상호 · 한 줄 소개 · 강점 3가지 · 연락처, 4칸만 채우면\n실제 https 링크·인사말·홍보 카드까지 한 번에 나옵니다.',
      button: '+ 광고페이지 만들고 링크 받기',
    },
    office: {
      icon: 'document-text-outline',
      title: '아직 회사 서류가 없습니다',
      body: '주제와 조건만 넣으면 기본 AI 두뇌가 견적서·계약서·사업계획서로 만들어 여기에 저장합니다.',
      button: '+ 회사 서류 만들기',
    },
    marketing: {
      icon: 'albums-outline',
      title: '아직 판매물이 없습니다',
      body: '상세페이지 · 카드뉴스 · PPT를 만들면 여기에 저장되고, PDF로 인쇄·공유할 수 있습니다.',
      button: '+ 판매물 만들기',
    },
    miniapp: {
      icon: 'grid-outline',
      title: '아직 나만의 미니앱이 없습니다',
      body: '“마진 계산기 만들어줘”처럼 한 문장으로 만들거나, 아래 추천으로 바로 시작하세요.',
      button: '+ 나만의 미니앱 만들기',
    },
  };

  return (
    <Screen
      title="문서·앱"
      subtitle={`${salesSites.length}개 영업 사이트 · ${documentCount}개 문서${narrowHeader ? '\n' : ' · '}${miniApps.length}개 미니앱`}
      headerRight={
        <Pressable
          accessibilityLabel="새로 만들기"
          onPress={startCreate}
          style={({ pressed }) => [styles.newButton, pressed && styles.pressed]}
        >
          <Ionicons name="add" size={13} color={colors.onAccent} />
          <Text style={styles.newLabel}>새로 만들기</Text>
        </Pressable>
      }
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabScroll}
        contentContainerStyle={styles.tabRow}
      >
        {TABS.map((item) => {
          const active = tab === item.id;
          const count = countFor(item.id);
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setTab(item.id)}
              style={[styles.tabChip, active && styles.tabChipActive]}
            >
              <Text
                style={[styles.tabLabel, active && styles.tabLabelActive]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.15}
              >
                {item.label}
              </Text>
              {count > 0 ? (
                <Text
                  style={[styles.tabCount, active && styles.tabLabelActive]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.15}
                >
                  {count}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {tab === 'miniapp' ? (
          miniApps.length === 0 ? (
            <View style={styles.emptyBlock}>
              <Ionicons name={emptyCopy.miniapp.icon} size={22} color={colors.textFaint} />
              <Text style={styles.emptyTitle}>{emptyCopy.miniapp.title}</Text>
              <Text style={styles.emptyBody}>{emptyCopy.miniapp.body}</Text>
              <View style={styles.templateGrid}>
                {MINI_APP_TEMPLATES.map((template) => (
                  <Pressable
                    key={template.id}
                    onPress={() =>
                      nav.push({ name: 'composer', mode: 'miniapp', templateId: template.id })
                    }
                    style={({ pressed }) => [styles.templateCard, pressed && styles.pressed]}
                  >
                    <Text style={styles.templateTitle}>{template.title}</Text>
                    <Text style={styles.templateCaption}>{template.caption}</Text>
                  </Pressable>
                ))}
              </View>
              <Pressable
                accessibilityLabel="미니앱 만들기"
                onPress={() => nav.push({ name: 'composer', mode: 'miniapp' })}
                style={({ pressed }) => [styles.emptyButton, pressed && styles.pressed]}
              >
                <Text style={styles.emptyButtonText}>{emptyCopy.miniapp.button}</Text>
              </Pressable>
            </View>
          ) : (
            miniApps.map((app) => (
              <Card
                key={app.id}
                testID="miniapp-row"
                style={styles.rowCard}
                onPress={() => nav.push({ name: 'miniapp', appId: app.id })}
              >
                <View style={styles.row}>
                  <View style={[styles.appIcon, { backgroundColor: kindTone('quote').background }]}>
                    <Ionicons name="grid-outline" size={17} color={colors.text} />
                  </View>
                  <View style={styles.rowText}>
                    <View style={styles.rowTitleLine}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {app.title}
                      </Text>
                      {app.favorite ? (
                        <Ionicons name="star" size={11} color={colors.warning} />
                      ) : null}
                    </View>
                    <Text style={styles.rowMeta} numberOfLines={1}>
                      {MINI_APP_KIND_LABELS[app.kind]} · {formatRelativeTime(app.updatedAt)} · 실행{' '}
                      {app.openCount}회
                    </Text>
                  </View>
                  <Pressable
                    accessibilityLabel="즐겨찾기"
                    hitSlop={6}
                    onPress={() => void toggleAppFavorite(app)}
                    style={styles.iconButton}
                  >
                    <Ionicons
                      name={app.favorite ? 'star' : 'star-outline'}
                      size={15}
                      color={colors.textMuted}
                    />
                  </Pressable>
                  <Pressable
                    accessibilityLabel="미니앱 삭제"
                    hitSlop={6}
                    onPress={() => removeApp(app)}
                    style={styles.iconButton}
                  >
                    <Ionicons name="trash-outline" size={14} color={colors.textFaint} />
                  </Pressable>
                </View>
              </Card>
            ))
          )
        ) : visibleDocuments.length === 0 ? (
          <View style={styles.emptyBlock}>
            <Ionicons name={emptyCopy[tab].icon} size={22} color={colors.textFaint} />
            <Text style={styles.emptyTitle}>{emptyCopy[tab].title}</Text>
            <Text style={styles.emptyBody}>{emptyCopy[tab].body}</Text>
            {tab === 'sales' ? (
              <View style={styles.fourGrid}>
                {[
                  { step: '01', label: '상호 · 이름' },
                  { step: '02', label: '한 줄 소개' },
                  { step: '03', label: '핵심 강점 3' },
                  { step: '04', label: '연락처 · 링크' },
                ].map((item) => (
                  <View key={item.step} style={styles.fourCell}>
                    <Text style={styles.fourStep}>{item.step}</Text>
                    <Text style={styles.fourLabel}>{item.label}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            <Pressable
              accessibilityLabel={tab === 'sales' ? '영업 사이트 만들기' : '문서 만들기'}
              onPress={startCreate}
              style={({ pressed }) => [styles.emptyButton, pressed && styles.pressed]}
            >
              <Text style={styles.emptyButtonText}>{emptyCopy[tab].button}</Text>
            </Pressable>
          </View>
        ) : (
          visibleDocuments.map((document) => {
            const tone = kindTone(document.kind);
            const isSite = document.kind === 'sales_page';
            return (
              <Card
                key={document.id}
                testID={isSite ? 'sales-site-row' : 'document-row'}
                style={styles.rowCard}
                onPress={() => openDocument(document)}
              >
                <View style={styles.row}>
                  <View style={[styles.kindBadge, { backgroundColor: tone.background }]}>
                    {isSite ? (
                      <Ionicons name="globe-outline" size={17} color={tone.ink} />
                    ) : (
                      <Text style={[styles.kindBadgeText, { color: tone.ink }]}>
                        {DOCUMENT_KIND_SHORT[document.kind]}
                      </Text>
                    )}
                  </View>
                  <View style={styles.rowText}>
                    <View style={styles.rowTitleLine}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {document.title}
                      </Text>
                      {document.favorite ? (
                        <Ionicons name="star" size={11} color={colors.warning} />
                      ) : null}
                    </View>
                    <Text style={styles.rowMeta} numberOfLines={1}>
                      {isSite
                        ? `${
                            document.meta.tone ? `${SALES_TONE_LABELS[document.meta.tone]} · ` : ''
                          }${formatRelativeTime(document.updatedAt)} · ${
                            document.meta.generatedBy === 'auto' ? 'AI 작성' : '내용 그대로'
                          }`
                        : `${document.staffName ? `${document.staffName} · ` : ''}${formatRelativeTime(
                            document.updatedAt
                          )} · ${document.meta.generatedBy === 'auto' ? 'AI 작성' : '내장 편집기'}`}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityLabel="즐겨찾기"
                    hitSlop={6}
                    onPress={() => void toggleDocumentFavorite(document)}
                    style={styles.iconButton}
                  >
                    <Ionicons
                      name={document.favorite ? 'star' : 'star-outline'}
                      size={15}
                      color={colors.textMuted}
                    />
                  </Pressable>
                  <Pressable
                    accessibilityLabel={isSite ? '영업 사이트 삭제' : '문서 삭제'}
                    hitSlop={6}
                    onPress={() => removeDocument(document)}
                    style={styles.iconButton}
                  >
                    <Ionicons name="trash-outline" size={14} color={colors.textFaint} />
                  </Pressable>
                </View>
              </Card>
            );
          })
        )}

        {tab !== 'miniapp' && visibleDocuments.length > 0 && tab === 'sales' ? (
          <Pressable
            accessibilityLabel="새 영업 사이트"
            onPress={startCreate}
            style={({ pressed }) => [styles.addRow, pressed && styles.pressed]}
          >
            <Ionicons name="add" size={13} color={colors.textMuted} />
            <Text style={styles.addRowLabel}>새 영업 사이트 만들기</Text>
          </Pressable>
        ) : null}

        <Text style={styles.footerNote}>
          {loading
            ? '보관함을 불러오는 중…'
            : `영업 사이트는 HTML 파일로 카톡·드라이브·메일로 보낼 수 있고, ${DOCUMENT_KIND_LABELS.quote}·${DOCUMENT_KIND_LABELS.contract}부터 ${DOCUMENT_KIND_LABELS.deck}까지 만든 문서는 기기 SQLite에 영구 저장됩니다.`}
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabScroll: { flexGrow: 0, marginBottom: spacing.xs },
  tabRow: {
    paddingHorizontal: spacing.md,
    gap: 6,
    paddingBottom: spacing.md,
    alignItems: 'center',
  },
  // v7.1 — 좁은 폰에서 '미니앱' 탭이 '미니\n앱'으로 두 줄로 깨지지 않게 한 줄 고정(flexShrink 0 + numberOfLines 1).
  tabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 3,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  tabChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  tabLabel: { fontSize: 12, fontWeight: '600', letterSpacing: 0, color: colors.textMuted },
  tabLabelActive: { color: colors.onAccent },
  tabCount: { fontSize: 10.5, fontWeight: '700', color: colors.textFaint, marginLeft: 1 },
  content: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  newButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  newLabel: { fontSize: 11.5, fontWeight: '600', letterSpacing: 0.2, color: colors.onAccent },
  rowCard: { paddingVertical: spacing.md, paddingHorizontal: spacing.md + 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
  kindBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kindBadgeText: { fontSize: 10, fontWeight: '700', letterSpacing: -0.2 },
  appIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2, minWidth: 0 },
  rowTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rowTitle: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.2,
    color: colors.text,
    flexShrink: 1,
  },
  rowMeta: { fontSize: 10.5, letterSpacing: 0.05, color: colors.textMuted },
  iconButton: {
    width: 28,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBlock: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.md,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.3,
    color: colors.text,
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: 12.2,
    lineHeight: 18.5,
    color: colors.textMuted,
    textAlign: 'center',
  },
  fourGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: spacing.md,
    width: '100%',
  },
  fourCell: {
    flexBasis: '48%',
    flexGrow: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surfaceMuted,
  },
  fourStep: { fontSize: 9, fontWeight: '700', letterSpacing: 1, color: colors.textFaint },
  fourLabel: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: -0.1,
    color: colors.text,
  },
  emptyButton: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: 11,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  emptyButtonText: {
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: 0.1,
    color: colors.onAccent,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  addRowLabel: { fontSize: 11.5, fontWeight: '600', color: colors.textMuted },
  templateGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
    justifyContent: 'center',
  },
  templateCard: {
    width: '47%',
    minWidth: 140,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: 3,
  },
  templateTitle: { fontSize: 12.5, fontWeight: '600', color: colors.text },
  templateCaption: { fontSize: 10, lineHeight: 14.5, color: colors.textMuted },
  footerNote: {
    fontSize: 10.5,
    lineHeight: 16,
    letterSpacing: 0.1,
    color: colors.textFaint,
    textAlign: 'center',
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  pressed: { opacity: 0.7 },
});
