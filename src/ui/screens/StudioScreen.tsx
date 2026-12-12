import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { formatRelativeTime, getStore } from '../../store';
import type { MiniApp, Thread, VaultDocument, WorkTask } from '../../store/types';
import { DOCUMENT_KIND_SHORT } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { confirmAction } from '../confirm';
import { Screen } from '../components/Screen';
import { useAppNav } from '../navigation';

type VaultTab = 'results' | 'legacy';
const RESULT_KINDS = ['sales_page', 'sns_post', 'cs_reply', 'quote'];

/**
 * v5 보관함 — 본부장이 만든 결과물과 접힌 기능의 옛 자료(이전 자료)를 나눠 보여준다.
 * 이전 자료는 열람·실행·복사만 되고 새로 만들기는 숨겨져 있다.
 */
export function StudioScreen() {
  const nav = useAppNav();
  const { version, bumpVersion, staff } = useApp();
  const [tab, setTab] = useState<VaultTab>('results');
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [miniApps, setMiniApps] = useState<MiniApp[]>([]);
  const [tasks, setTasks] = useState<WorkTask[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);

  const load = useCallback(async () => {
    const store = await getStore();
    const [docs, apps, taskList, threadList] = await Promise.all([
      store.listDocuments(),
      store.listMiniApps(),
      store.listTasks(),
      store.listThreads(),
    ]);
    setDocuments(docs);
    setMiniApps(apps);
    setTasks(taskList);
    setThreads(threadList);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load, version])
  );
  useEffect(() => {
    void load();
  }, [load, version]);

  const results = documents.filter((doc) => RESULT_KINDS.includes(doc.kind));
  const legacyDocs = documents.filter((doc) => !RESULT_KINDS.includes(doc.kind));
  const legacyEmpty =
    legacyDocs.length === 0 && miniApps.length === 0 && tasks.length === 0 && threads.length === 0;

  const openDocument = (doc: VaultDocument) => {
    if (doc.kind === 'sales_page') nav.push({ name: 'salesSite', siteId: doc.id });
    else nav.push({ name: 'viewer', documentId: doc.id });
  };

  const removeDocument = (doc: VaultDocument) => {
    confirmAction(
      { title: '이 자료를 지울까요?', message: doc.title, confirmLabel: '지우기' },
      () => {
        void (async () => {
          const store = await getStore();
          await store.deleteDocument(doc.id);
          await load();
          bumpVersion();
        })();
      }
    );
  };

  const docRow = (doc: VaultDocument) => (
    <Pressable
      key={doc.id}
      accessibilityRole="button"
      onPress={() => openDocument(doc)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Text style={styles.kind}>{DOCUMENT_KIND_SHORT[doc.kind]}</Text>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {doc.title}
        </Text>
        <Text style={styles.rowMeta}>
          {doc.staffName ? `${doc.staffName} · ` : ''}
          {formatRelativeTime(doc.updatedAt)}
        </Text>
      </View>
      <Pressable
        accessibilityLabel="삭제"
        hitSlop={8}
        onPress={() => removeDocument(doc)}
        style={styles.iconButton}
      >
        <Ionicons name="trash-outline" size={20} color={colors.textFaint} />
      </Pressable>
    </Pressable>
  );

  return (
    <Screen title="보관함" subtitle="본부장이 만든 결과물이 여기에 모여요">
      <View style={styles.tabs}>
        {(
          [
            { id: 'results', label: `결과물 ${results.length}` },
            { id: 'legacy', label: '이전 자료' },
          ] as Array<{ id: VaultTab; label: string }>
        ).map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityState={{ selected: tab === item.id }}
            onPress={() => setTab(item.id)}
            style={({ pressed }) => [
              styles.tabChip,
              tab === item.id && styles.tabChipActive,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.tabLabel, tab === item.id && styles.tabLabelActive]}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {tab === 'results' ? (
          results.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>아직 만든 것이 없어요</Text>
              <Text style={styles.emptyBody}>
                홈에서 영업 사이트, SNS 글, 고객 답장, 견적서를 맡겨보세요.
              </Text>
            </View>
          ) : (
            results.map(docRow)
          )
        ) : (
          <>
            <Text style={styles.legacyNote}>
              예전 문서·미니앱·할일·대화는 그대로 보관돼 있어요. 열어서 보고 복사할 수 있습니다.
            </Text>
            {legacyDocs.length > 0 ? (
              <>
                <Text style={styles.sectionTitle}>문서</Text>
                {legacyDocs.map(docRow)}
              </>
            ) : null}
            {miniApps.length > 0 ? (
              <>
                <Text style={styles.sectionTitle}>미니앱</Text>
                {miniApps.map((app) => (
                  <Pressable
                    key={app.id}
                    accessibilityRole="button"
                    onPress={() => nav.push({ name: 'miniapp', appId: app.id })}
                    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                  >
                    <Text style={styles.kind}>미니앱</Text>
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {app.title}
                      </Text>
                      <Text style={styles.rowMeta}>{formatRelativeTime(app.updatedAt)}</Text>
                    </View>
                  </Pressable>
                ))}
              </>
            ) : null}
            {tasks.length > 0 ? (
              <>
                <Text style={styles.sectionTitle}>할일</Text>
                {tasks.map((task) => (
                  <View key={task.id} style={styles.row}>
                    <Text style={styles.kind}>{task.status === 'done' ? '완료' : '할일'}</Text>
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle}>{task.title}</Text>
                      {task.dueLabel ? <Text style={styles.rowMeta}>{task.dueLabel}</Text> : null}
                    </View>
                  </View>
                ))}
              </>
            ) : null}
            {threads.length > 0 ? (
              <>
                <Text style={styles.sectionTitle}>대화 기록</Text>
                {threads.map((thread) => {
                  const member = thread.staffId
                    ? staff.find((item) => item.id === thread.staffId)
                    : null;
                  return (
                    <Pressable
                      key={thread.id}
                      accessibilityRole="button"
                      onPress={() => nav.push({ name: 'chat', staffId: thread.staffId })}
                      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                    >
                      <Text style={styles.kind}>대화</Text>
                      <View style={styles.rowText}>
                        <Text style={styles.rowTitle} numberOfLines={1}>
                          {thread.kind === 'meeting'
                            ? '전체 회의 기록'
                            : `${member?.name ?? thread.title}와의 대화`}
                        </Text>
                        <Text style={styles.rowMeta}>{formatRelativeTime(thread.updatedAt)}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </>
            ) : null}
            {legacyEmpty ? (
              <View style={styles.empty}>
                <Text style={styles.emptyTitle}>이전 자료가 없어요</Text>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
  },
  tabChip: {
    minHeight: 46,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  tabLabel: { fontSize: 16, fontWeight: '700', color: colors.text },
  tabLabelActive: { color: colors.onAccent },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  kind: { fontSize: 13, fontWeight: '700', color: colors.textMuted, minWidth: 52 },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 17, color: colors.text },
  rowMeta: { fontSize: 13, color: colors.textFaint },
  iconButton: { padding: spacing.xs },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: spacing.lg },
  legacyNote: { fontSize: 14, lineHeight: 21, color: colors.textMuted },
  empty: { paddingVertical: spacing.xxxl, gap: spacing.sm, alignItems: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  emptyBody: { fontSize: 15, lineHeight: 22, color: colors.textMuted, textAlign: 'center' },
  pressed: { opacity: 0.65 },
});
