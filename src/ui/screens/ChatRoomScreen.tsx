import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { respond, runSearch } from '../../brain';
import { generateDocument } from '../../docs/generator';
import { detectDocumentIntent, detectMiniAppIntent } from '../../docs/intent';
import { generateMiniApp } from '../../docs/miniApps';
import { getStore } from '../../store';
import type { ChatMessage, DocumentKind, PhoneAction, Staff, Thread } from '../../store/types';
import { DOCUMENT_KIND_LABELS, isMarketingKind } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { confirmAction } from '../confirm';
import { noFocusRing } from '../inputStyles';
import { useAppNav } from '../navigation';
import { BackHeader } from '../components/BackHeader';
import { ChatBubble } from '../components/ChatBubble';
import { Monogram } from '../components/Monogram';

const SUGGESTIONS = [
  '도매가 8,900원, 배송비 2,500원, 판매가 19,900원, 수수료 11%로 마진 계산해줘',
  '이번 주 소싱 후보 3개를 전체 회의로 검토해줘',
  '실리콘 찜기 견적서 만들어줘',
  '상세페이지 만들어줘 — 주제는 실리콘 찜기 2종',
];

interface ChatRoomScreenProps {
  staffId: string | null;
  initialText?: string;
}

export function ChatRoomScreen({ staffId, initialText }: ChatRoomScreenProps) {
  const nav = useAppNav();
  const { staff, activeStaff, profile, version, bumpVersion } = useApp();
  const [thread, setThread] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const nearBottomRef = useRef(true);
  const didInitialScrollRef = useRef(false);
  const sentInitialRef = useRef(false);

  const member = staffId ? staff.find((item) => item.id === staffId) ?? null : null;
  const meetingMode = staffId === null;
  const participants = activeStaff.length > 0 ? activeStaff : staff.slice(0, 4);

  const load = useCallback(async (targetStaffId: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const store = await getStore();
      const nextThread = await store.getOrCreateThread(targetStaffId);
      setThread(nextThread);
      setMessages(await store.listMessages(nextThread.id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '대화를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(staffId);
  }, [load, staffId, version]);

  useEffect(() => {
    if (messages.length === 0) return;
    if (didInitialScrollRef.current && !nearBottomRef.current) return;
    const animated = didInitialScrollRef.current;
    didInitialScrollRef.current = true;
    const timer = setTimeout(() => listRef.current?.scrollToEnd({ animated }), 60);
    return () => clearTimeout(timer);
  }, [messages.length, busyLabel]);

  const clearThread = () => {
    if (!thread) return;
    confirmAction(
      {
        title: '이 대화를 지울까요?',
        message: '이 대화방의 메시지만 삭제됩니다. 다른 직원 대화와 저장한 문서는 남습니다.',
        confirmLabel: '지우기',
      },
      () => {
        void (async () => {
          const store = await getStore();
          await store.clearThread(thread.id);
          setMessages([]);
        })();
      }
    );
  };

  /** A document or mini-app request is built and saved, not just described. */
  const handleCreateFromText = async (text: string): Promise<boolean> => {
    const docIntent = detectDocumentIntent(text);
    const miniIntent = !docIntent && detectMiniAppIntent(text);
    if (!docIntent && !miniIntent) return false;

    const store = await getStore();
    const author: Staff | null = member ?? participants[0] ?? staff[0] ?? null;
    if (!thread) return false;

    if (docIntent) {
      const label = DOCUMENT_KIND_LABELS[docIntent.kind as DocumentKind];
      setBusyLabel(`기본 AI 두뇌 · ${label} 작성 중`);
      const generated = await generateDocument(
        {
          kind: docIntent.kind,
          topic: docIntent.topic,
          amount: docIntent.amount,
          contractType: docIntent.contractType,
          staffId: author?.id ?? null,
          staffName: author?.name ?? null,
        },
        profile
      );
      const saved = await store.createDocument({
        kind: generated.kind,
        title: generated.title,
        text: generated.text,
        html: generated.html,
        staffId: author?.id ?? null,
        staffName: author?.name ?? null,
        meta: generated.meta,
      });
      await store.appendMessage({
        threadId: thread.id,
        role: 'assistant',
        content: `📄 ${generated.title}를 만들었습니다.\n보관함 › ${
          isMarketingKind(generated.kind) ? '판매·발표물' : '회사 서류'
        }에 저장했습니다. 아래 버튼으로 바로 열 수 있습니다.\n${
          generated.generatedBy === 'auto'
            ? '기본 AI 두뇌가 실제 문서 본문을 작성했습니다.'
            : '내장 편집기로 작성했습니다(무료 AI 연결 지연).'
        }`,
        staffId: author?.id ?? null,
        staffName: author?.name ?? null,
        staffEmoji: author?.emoji ?? null,
        actions: [{ kind: 'document', label: '문서 열기', url: saved.id }],
      });
      setMessages(await store.listMessages(thread.id));
      bumpVersion();
      return true;
    }

    setBusyLabel('기본 AI 두뇌 · 미니앱 만드는 중');
    const generated = await generateMiniApp({ prompt: text });
    const saved = await store.createMiniApp({
      title: generated.title,
      prompt: text,
      kind: generated.kind,
      html: generated.html,
      staffId: author?.id ?? null,
      staffName: author?.name ?? null,
    });
    await store.appendMessage({
      threadId: thread.id,
      role: 'assistant',
      content: `🧩 ${generated.title} 미니앱을 만들었습니다.\n보관함 › 미니앱에 저장했고, 입력값은 이 기기에만 남습니다. 아래 버튼으로 바로 실행할 수 있습니다.\n${
        generated.generatedBy === 'auto'
          ? '기본 AI 두뇌가 앱 구조를 설계했습니다.'
          : '기본 템플릿으로 만들었습니다(무료 AI 연결 지연).'
      }`,
      staffId: author?.id ?? null,
      staffName: author?.name ?? null,
      staffEmoji: author?.emoji ?? null,
      actions: [{ kind: 'miniapp', label: '미니앱 실행', url: saved.id }],
    });
    setMessages(await store.listMessages(thread.id));
    bumpVersion();
    return true;
  };

  const handleSend = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || busyLabel || !thread) return;

    setInput('');
    setError(null);

    try {
      const store = await getStore();
      const userMessage = await store.appendMessage({
        threadId: thread.id,
        role: 'user',
        content: text,
      });
      setMessages((current) => [...current, userMessage]);

      if (await handleCreateFromText(text)) {
        return;
      }

      if (meetingMode) {
        const targets = participants;
        if (targets.length === 0) {
          setError('본부장이 아직 출근하지 않았어요. 내 가게에서 확인해 주세요.');
          return;
        }

        setBusyLabel(`보고 준비 중 · ${targets.length}명`);
        const search = await runSearch(text);
        const failures: string[] = [];

        for (const target of targets) {
          setBusyLabel(`${target.name} · 보고 작성 중`);
          try {
            const response = await respond({
              staff: target,
              text,
              profile,
              meeting: true,
              colleagues: targets,
              search,
            });
            await store.appendMessage({
              threadId: thread.id,
              role: 'assistant',
              content: response.content,
              staffId: target.id,
              staffName: target.name,
              staffEmoji: target.emoji,
              sources: response.sources,
              actions: response.actions,
            });
            for (const draft of response.tasks.slice(0, 2)) {
              await store.createTask({
                staffId: target.id,
                staffName: target.name,
                title: draft.title,
                detail: draft.detail ?? null,
                dueLabel: draft.dueLabel ?? null,
                source: 'meeting',
              });
            }
            setMessages(await store.listMessages(thread.id));
          } catch (caught) {
            failures.push(`${target.name}: ${caught instanceof Error ? caught.message : '보고 실패'}`);
          }
        }

        setMessages(await store.listMessages(thread.id));
        if (failures.length > 0) setError(failures.join(' / '));
      } else {
        const author = member ?? participants[0];
        if (!author) {
          setError('본부장이 아직 출근하지 않았어요. 내 가게에서 확인해 주세요.');
          return;
        }

        setBusyLabel(`${author.name} 본부장 · 답장 작성 중`);
        const response = await respond({ staff: author, text, profile });
        await store.appendMessage({
          threadId: thread.id,
          role: 'assistant',
          content: response.content,
          staffId: author.id,
          staffName: author.name,
          staffEmoji: author.emoji,
          sources: response.sources,
          actions: response.actions,
        });
        for (const draft of response.tasks.slice(0, 2)) {
          await store.createTask({
            staffId: author.id,
            staffName: author.name,
            title: draft.title,
            detail: draft.detail ?? null,
            dueLabel: draft.dueLabel ?? null,
            source: 'chat',
          });
        }
        setMessages(await store.listMessages(thread.id));
      }

      bumpVersion();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '메시지를 보내지 못했습니다.');
      setInput(text);
    } finally {
      setBusyLabel(null);
    }
  };

  useEffect(() => {
    if (!initialText || !thread || sentInitialRef.current) return;
    sentInitialRef.current = true;
    void handleSend(initialText);
    // handleSend is recreated each render; the ref guard makes this one-shot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialText, thread]);

  const openAction = (action: PhoneAction) => {
    if (action.kind === 'document') {
      nav.push({ name: 'viewer', documentId: action.url });
    } else if (action.kind === 'miniapp') {
      nav.push({ name: 'miniapp', appId: action.url });
    }
  };

  const subtitle = meetingMode
    ? participants.length > 0
      ? `전체 회의 · ${participants.length}명 동시 보고`
      : '전체 회의 · 직원을 먼저 채용하세요'
    : member
      ? member.role
      : '업무실';

  const renderEmpty = () => (
    <View style={styles.emptyBlock}>
      <Ionicons
        name={meetingMode ? 'megaphone-outline' : 'chatbubble-ellipses-outline'}
        size={22}
        color={colors.textFaint}
        style={styles.emptyIcon}
      />
      <Text style={styles.emptyTitle}>
        {meetingMode ? '전체 회의를 시작하세요' : `${member?.name ?? '직원'}와 1:1 대화`}
      </Text>
      <Text style={styles.emptyDescription}>
        {meetingMode
          ? participants.length > 0
            ? `${participants.map((item) => item.name).join(' · ')}\n안건을 보내면 각자 자기 업무 관점으로 1건씩 보고합니다.`
            : '직원을 채용하면 회의에 참여한 전원이 각자 관점으로 보고합니다.'
          : member
            ? `${member.duties}\n\n문서나 미니앱도 이 대화에서 바로 만들 수 있습니다. 예: “실리콘 찜기 견적서 만들어줘”`
            : '직원을 고르면 그 직원의 업무실로 들어갑니다.'}
      </Text>
      <View style={styles.suggestionRow}>
        {SUGGESTIONS.map((suggestion) => (
          <Pressable
            key={suggestion}
            onPress={() => setInput(suggestion)}
            style={({ pressed }) => [styles.suggestion, pressed && styles.suggestionPressed]}
          >
            <Text style={styles.suggestionText}>{suggestion}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader
        eyebrow={meetingMode ? '전체 회의' : '1:1 대화'}
        title={meetingMode ? '전체 회의' : member?.name ?? '업무실'}
        subtitle={subtitle}
        onBack={nav.back}
        right={
          <Pressable
            accessibilityLabel="이 대화 지우기"
            onPress={clearThread}
            style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}
          >
            <Ionicons name="trash-outline" size={15} color={colors.textMuted} />
          </Pressable>
        }
      />

      {meetingMode && participants.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.participantRow}
        >
          {participants.map((item) => (
            <View key={item.id} style={styles.participantChip}>
              <Monogram name={item.name} seed={item.id} color={item.color} size={18} />
              <Text style={styles.participantName} numberOfLines={1}>
                {item.name}
              </Text>
            </View>
          ))}
        </ScrollView>
      ) : null}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <ChatBubble
              message={item}
              staff={staff}
              showStaffName={meetingMode}
              onOpenAction={openAction}
            />
          )}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={loading ? undefined : renderEmpty()}
          keyboardShouldPersistTaps="handled"
          style={styles.list}
          removeClippedSubviews={false}
          onScroll={(event) => {
            const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
            nearBottomRef.current =
              contentOffset.y + layoutMeasurement.height >= contentSize.height - 120;
          }}
          scrollEventThrottle={64}
        />

        {busyLabel ? (
          <View style={styles.busyRow}>
            <ActivityIndicator size="small" color={colors.text} />
            <Text style={styles.busyText}>{busyLabel}</Text>
          </View>
        ) : (
          <View style={styles.policyRow}>
            <Ionicons name="sparkles-outline" size={10} color={colors.textFaint} />
            <Text style={styles.policyText}>
              영업 본부장 · 필요한 정보만 확인해서 답해요
            </Text>
          </View>
        )}

        <View style={styles.composer}>
          <TextInput
            testID="chat-input"
            accessibilityLabel="메시지 입력"
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder={
              meetingMode
                ? '본부장에게 말하기'
                : '본부장에게 말하기'
            }
            placeholderTextColor={colors.textFaint}
            multiline
            maxLength={1000}
            editable={!busyLabel}
          />
          <Pressable
            accessibilityLabel="보내기"
            onPress={() => void handleSend()}
            disabled={!input.trim() || Boolean(busyLabel) || !thread}
            style={({ pressed }) => [
              styles.sendButton,
              pressed && styles.pressed,
              (!input.trim() || busyLabel) && styles.sendDisabled,
            ]}
          >
            <Ionicons name="arrow-up" size={18} color={colors.onAccent} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  list: { flex: 1 },
  participantRow: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    gap: 6,
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  participantChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: 5,
    paddingRight: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    maxWidth: 150,
  },
  participantName: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.1,
    color: colors.textMuted,
  },
  clearButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  listContent: { paddingTop: spacing.lg, paddingBottom: spacing.md, flexGrow: 1 },
  emptyBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl + 4,
    gap: spacing.sm,
    paddingTop: spacing.xl,
  },
  emptyIcon: { marginBottom: spacing.xs },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.4,
    color: colors.text,
    textAlign: 'center',
  },
  emptyDescription: {
    fontSize: 15,
    lineHeight: 19,
    color: colors.textMuted,
    textAlign: 'center',
  },
  suggestionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'center',
    marginTop: spacing.lg,
  },
  suggestion: {
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    maxWidth: '100%',
  },
  suggestionPressed: { backgroundColor: colors.surfaceMuted },
  suggestionText: {
    fontSize: 14,
    lineHeight: 17,
    letterSpacing: 0.1,
    color: colors.textMuted,
  },
  busyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
  },
  busyText: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.2,
    color: colors.text,
  },
  policyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xs,
  },
  policyText: { fontSize: 13, letterSpacing: 0.1, color: colors.textFaint },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    backgroundColor: colors.background,
  },
  input: {
    flex: 1,
    ...noFocusRing,
    minHeight: 44,
    maxHeight: 110,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md + 2,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    fontSize: 15.5,
    color: colors.text,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { opacity: 0.25 },
  pressed: { opacity: 0.7 },
  errorBox: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  errorText: { fontSize: 14, lineHeight: 17, color: colors.danger },
});
