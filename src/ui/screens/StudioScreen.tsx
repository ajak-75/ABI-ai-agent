import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { getStore, formatRelativeTime } from '../../store';
import type { DocumentKind, MiniApp, VaultDocument } from '../../store/types';
import {
  DOCUMENT_GROUPS,
  DOCUMENT_KIND_LABELS,
  DOCUMENT_KIND_SHORT,
  MINI_APP_KIND_LABELS,
  MINI_APP_TEMPLATES,
} from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { confirmAction } from '../confirm';
import { Card } from '../components/Card';
import { Screen } from '../components/Screen';
import { useAppNav } from '../navigation';

type VaultTab = 'office' | 'detail_page' | 'card_news' | 'deck' | 'miniapp';

const TABS: Array<{ id: VaultTab; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
  { id: 'office', label: '서류', icon: 'document-text-outline' },
  { id: 'detail_page', label: '상세페이지', icon: 'phone-portrait-outline' },
  { id: 'card_news', label: '카드뉴스', icon: 'albums-outline' },
  { id: 'deck', label: 'PPT', icon: 'easel-outline' },
  { id: 'miniapp', label: '미니앱', icon: 'grid-outline' },
];

const OFFICE_KINDS = DOCUMENT_GROUPS[0].kinds;

function tabKind(tab: VaultTab): DocumentKind | null {
  return tab === 'office' || tab === 'miniapp' ? null : (tab as DocumentKind);
}

function kindTone(kind: DocumentKind): { background: string; ink: string } {
  switch (kind) {
    case 'quote':
      return { background: '#FADCD9', ink: '#5C2B29' };
    case 'purchase_order':
      return { background: '#D6E8FA', ink: '#1E3F5E' };
    case 'statement':
      return { background: '#D5EFE3', ink: '#1B4D3E' };
    case 'contract':
      return { background: '#E6DDF7', ink: '#3D2C5E' };
    case 'business_plan':
      return { background: '#FAF0CA', ink: '#594A1E' };
    case 'detail_page':
      return { background: '#D6E8FA', ink: '#1E3F5E' };
    case 'card_news':
      return { background: '#FADCD9', ink: '#5C2B29' };
    case 'deck':
      return { background: '#E6DDF7', ink: '#3D2C5E' };
    default:
      return { background: '#F4F4F2', ink: '#3A3A3E' };
  }
}

export function StudioScreen() {
  const nav = useAppNav();
  const { version, bumpVersion } = useApp();
  const [tab, setTab] = useState<VaultTab>('office');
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

  const visibleDocuments =
    tab === 'office'
      ? documents.filter((document) => OFFICE_KINDS.includes(document.kind))
      : tab === 'miniapp'
        ? []
        : documents.filter((document) => document.kind === tabKind(tab));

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
      { title: '이 문서를 지울까요?', message: document.title, confirmLabel: '지우기' },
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
    if (tab === 'miniapp') {
      nav.push({ name: 'composer', mode: 'miniapp' });
      return;
    }
    nav.push({
      name: 'composer',
      mode: 'document',
      kind: tab === 'office' ? 'quote' : (tab as DocumentKind),
    });
  };

  const emptyTitle =
    tab === 'office'
      ? '아직 회사 서류가 없습니다'
      : tab === 'detail_page'
        ? '아직 상세페이지가 없습니다'
        : tab === 'card_news'
          ? '아직 카드뉴스가 없습니다'
          : tab === 'deck'
            ? '아직 발표자료가 없습니다'
            : '아직 나만의 미니앱이 없습니다';

  return (
    <Screen
      title="문서·앱"
      subtitle={`${documents.length}개 문서 · ${miniApps.length}개 미니앱 · 기기에 저장`}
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
          const count =
            item.id === 'miniapp'
              ? miniApps.length
              : item.id === 'office'
                ? documents.filter((document) => OFFICE_KINDS.includes(document.kind)).length
                : documents.filter((document) => document.kind === tabKind(item.id)).length;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setTab(item.id)}
              style={[styles.tabChip, active && styles.tabChipActive]}
            >
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{item.label}</Text>
              {count > 0 ? (
                <Text style={[styles.tabCount, active && styles.tabLabelActive]}>{count}</Text>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {tab === 'miniapp' ? (
          miniApps.length === 0 ? (
            <View style={styles.emptyBlock}>
              <Ionicons name="grid-outline" size={22} color={colors.textFaint} />
              <Text style={styles.emptyTitle}>{emptyTitle}</Text>
              <Text style={styles.emptyBody}>
                “마진 계산기 만들어줘”처럼 한 문장으로 만들거나, 아래 추천으로 바로 시작하세요.
              </Text>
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
                <Text style={styles.emptyButtonText}>+ 나만의 미니앱 만들기</Text>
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
            <Ionicons name="document-text-outline" size={22} color={colors.textFaint} />
            <Text style={styles.emptyTitle}>{emptyTitle}</Text>
            <Text style={styles.emptyBody}>
              주제와 조건만 넣으면 기본 AI 두뇌가 실제 회사 서류·상세페이지·카드뉴스·PPT로 만들어
              여기에 저장합니다.
            </Text>
            <Pressable
              accessibilityLabel="문서 만들기"
              onPress={startCreate}
              style={({ pressed }) => [styles.emptyButton, pressed && styles.pressed]}
            >
              <Text style={styles.emptyButtonText}>
                + {tab === 'office' ? '회사 서류' : tab === 'detail_page' ? '상세페이지' : tab === 'card_news' ? '카드뉴스' : 'PPT'} 만들기
              </Text>
            </Pressable>
          </View>
        ) : (
          visibleDocuments.map((document) => {
            const tone = kindTone(document.kind);
            return (
              <Card
                key={document.id}
                testID="document-row"
                style={styles.rowCard}
                onPress={() => nav.push({ name: 'viewer', documentId: document.id })}
              >
                <View style={styles.row}>
                  <View style={[styles.kindBadge, { backgroundColor: tone.background }]}>
                    <Text style={[styles.kindBadgeText, { color: tone.ink }]}>
                      {DOCUMENT_KIND_SHORT[document.kind]}
                    </Text>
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
                      {document.staffName ? `${document.staffName} · ` : ''}
                      {formatRelativeTime(document.updatedAt)} ·{' '}
                      {document.meta.generatedBy === 'auto' ? 'AI 작성' : '내장 편집기'}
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
                    accessibilityLabel="문서 삭제"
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

        <Text style={styles.footerNote}>
          {loading
            ? '보관함을 불러오는 중…'
            : `${DOCUMENT_KIND_LABELS.quote}·${DOCUMENT_KIND_LABELS.contract}부터 ${DOCUMENT_KIND_LABELS.deck}까지, 만든 문서는 기기 SQLite에 영구 저장됩니다. 열어서 복사·PDF·공유할 수 있습니다.`}
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabScroll: { flexGrow: 0, marginBottom: spacing.xs },
  tabRow: {
    paddingHorizontal: spacing.md,
    gap: 4,
    paddingBottom: spacing.md,
    alignItems: 'center',
  },
  tabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: spacing.sm + 1,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  tabChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  tabLabel: { fontSize: 10.5, fontWeight: '600', letterSpacing: 0, color: colors.textMuted },
  tabLabelActive: { color: colors.onAccent },
  tabCount: { fontSize: 9.5, fontWeight: '700', color: colors.textFaint, marginLeft: 1 },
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
    paddingVertical: spacing.xxxl,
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
