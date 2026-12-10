import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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

import { respond, runSearch } from '../../brain';
import { getStore } from '../../store';
import type { ChatMessage, Thread } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { ChatBubble } from '../components/ChatBubble';
import { Screen } from '../components/Screen';
import type { RootTabParamList } from '../navigation';

const SUGGESTIONS = [
  '도매가 8,900원, 배송비 2,500원, 판매가 19,900원, 수수료 11%로 마진 계산해줘',
  '이번 주 소싱 후보 3개를 전체 회의로 검토해줘',
  '내일 오후 2시에 쿠팡 소싱 후보 등록하고 거래처에 전화해줘',
  '학교 웹툰 3화 주제로 유튜브·쇼츠·인스타·틱톡 문구 만들어줘',
];

export function ChatScreen() {
  const route = useRoute<RouteProp<RootTabParamList, 'Chat'>>();
  const { staff, activeStaff, profile, brandTitle, version, bumpVersion } = useApp();
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(route.params?.staffId ?? null);
  const [thread, setThread] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const selectedStaff = selectedStaffId ? staff.find((member) => member.id === selectedStaffId) ?? null : null;
  const meetingMode = selectedStaffId === null;
  const participants = activeStaff.length > 0 ? activeStaff : staff.slice(0, 4);

  useEffect(() => {
    if (route.params && route.params.staffId !== undefined) {
      setSelectedStaffId(route.params.staffId);
    }
  }, [route.params?.nonce, route.params?.staffId]);

  // A removed employee must not leave the room pointing at a missing person.
  useEffect(() => {
    if (staff.length === 0) return;
    if (selectedStaffId && !staff.some((member) => member.id === selectedStaffId)) {
      setSelectedStaffId(null);
    }
  }, [staff, selectedStaffId]);

  const load = useCallback(async (staffId: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const store = await getStore();
      const nextThread = await store.getOrCreateThread(staffId);
      setThread(nextThread);
      setMessages(await store.listMessages(nextThread.id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '대화를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load(selectedStaffId);
    }, [load, selectedStaffId, version])
  );

  useEffect(() => {
    if (messages.length === 0) return;
    const timer = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(timer);
  }, [messages.length, busyLabel]);

  const clearThread = () => {
    if (!thread) return;
    Alert.alert('이 대화를 지울까요?', '이 업무실의 메시지만 삭제됩니다. 다른 직원 대화는 남습니다.', [
      { text: '취소', style: 'cancel' },
      {
        text: '지우기',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            const store = await getStore();
            await store.clearThread(thread.id);
            setMessages([]);
          })();
        },
      },
    ]);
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

      if (meetingMode) {
        const targets = participants;
        if (targets.length === 0) {
          setError('회의에 참여할 직원이 없습니다. 직원 탭에서 직원을 채용하거나 활성화하세요.');
          return;
        }

        setBusyLabel(`전 직원 실시간 서치 중 · ${targets.length}명`);
        const search = await runSearch(text);
        const failures: string[] = [];

        for (const member of targets) {
          setBusyLabel(`${member.emoji} ${member.name} 보고 작성 중…`);
          try {
            const response = await respond({
              staff: member,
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
              staffId: member.id,
              staffName: member.name,
              staffEmoji: member.emoji,
              sources: response.sources,
              actions: response.actions,
            });
            for (const draft of response.tasks.slice(0, 2)) {
              await store.createTask({
                staffId: member.id,
                staffName: member.name,
                title: draft.title,
                detail: draft.detail ?? null,
                dueLabel: draft.dueLabel ?? null,
                source: 'meeting',
              });
            }
            setMessages(await store.listMessages(thread.id));
          } catch (caught) {
            failures.push(`${member.name}: ${caught instanceof Error ? caught.message : '보고 실패'}`);
          }
        }

        setMessages(await store.listMessages(thread.id));
        if (failures.length > 0) setError(failures.join(' / '));
      } else {
        const member = selectedStaff ?? participants[0];
        if (!member) {
          setError('직원이 없습니다. 직원 탭에서 먼저 채용하세요.');
          return;
        }

        setBusyLabel(`${member.emoji} ${member.name} 서치 후 보고 작성 중…`);
        const response = await respond({ staff: member, text, profile });
        await store.appendMessage({
          threadId: thread.id,
          role: 'assistant',
          content: response.content,
          staffId: member.id,
          staffName: member.name,
          staffEmoji: member.emoji,
          sources: response.sources,
          actions: response.actions,
        });
        for (const draft of response.tasks.slice(0, 2)) {
          await store.createTask({
            staffId: member.id,
            staffName: member.name,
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

  const subtitle = meetingMode
    ? `${brandTitle} 전체 회의 · ${participants.length}명 동시 보고`
    : selectedStaff
      ? `${selectedStaff.name} · ${selectedStaff.role}`
      : `${brandTitle} 업무실`;

  const renderEmpty = () => (
    <View style={styles.emptyBlock}>
      <View style={styles.emptyIcon}>
        <Ionicons
          name={meetingMode ? 'megaphone-outline' : 'chatbubble-ellipses-outline'}
          size={24}
          color={colors.accent}
        />
      </View>
      <Text style={styles.emptyTitle}>
        {meetingMode ? '📢 전체 회의를 시작하세요' : '첫 지시를 내려 보세요'}
      </Text>
      <Text style={styles.emptyDescription}>
        {meetingMode
          ? `${participants.map((member) => member.emoji + ' ' + member.name).join(' · ')}\n안건을 보내면 각자 자기 업무 관점으로 1건씩 보고합니다.`
          : selectedStaff
            ? selectedStaff.duties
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
    <Screen
      title="업무실"
      subtitle={subtitle}
      headerRight={
        <Pressable
          accessibilityLabel="이 대화 지우기"
          onPress={clearThread}
          style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}
        >
          <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
        </Pressable>
      }
    >
      <View style={styles.selectorWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.selectorRow}
        >
          <Pressable
            onPress={() => setSelectedStaffId(null)}
            style={[styles.staffChip, meetingMode && styles.staffChipActive]}
          >
            <Text style={[styles.staffChipEmoji, meetingMode && styles.staffChipTextActive]}>📢</Text>
            <Text style={[styles.staffChipLabel, meetingMode && styles.staffChipTextActive]}>
              전체 회의
            </Text>
          </Pressable>
          {staff.map((member) => {
            const active = !meetingMode && member.id === selectedStaffId;
            return (
              <Pressable
                key={member.id}
                onPress={() => setSelectedStaffId(member.id)}
                style={[styles.staffChip, active && styles.staffChipActive]}
              >
                <Text style={styles.staffChipEmoji}>{member.emoji}</Text>
                <Text
                  style={[styles.staffChipLabel, active && styles.staffChipTextActive]}
                  numberOfLines={1}
                >
                  {member.name}
                </Text>
                {!member.isActive ? <Text style={styles.inactiveDot}>·</Text> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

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
          renderItem={({ item }) => <ChatBubble message={item} showStaffName={meetingMode} />}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={loading ? undefined : renderEmpty()}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        />

        {busyLabel ? (
          <View style={styles.busyRow}>
            <ActivityIndicator size="small" color={colors.accent} />
            <Text style={styles.busyText}>{busyLabel}</Text>
          </View>
        ) : (
          <View style={styles.policyRow}>
            <Ionicons name="search" size={11} color={colors.textFaint} />
            <Text style={styles.policyText}>
              답변 전 실시간 서치 · 확인 안 된 수치는 [미확인]으로 보고
            </Text>
          </View>
        )}

        <View style={styles.composer}>
          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder={meetingMode ? '전체 회의에 올릴 안건을 입력하세요' : '직원에게 지시를 입력하세요'}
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
            <Ionicons name="arrow-up" size={20} color={colors.onAccent} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  selectorWrap: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingBottom: spacing.sm,
  },
  selectorRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  staffChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: 140,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  staffChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  staffChipEmoji: { fontSize: 13 },
  staffChipLabel: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  staffChipTextActive: { color: colors.onAccent },
  inactiveDot: { fontSize: 14, color: colors.textFaint, marginLeft: -2 },
  clearButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  listContent: { paddingTop: spacing.md, paddingBottom: spacing.md, flexGrow: 1 },
  emptyBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
    paddingTop: spacing.xl,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: colors.text, textAlign: 'center' },
  emptyDescription: {
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.textMuted,
    textAlign: 'center',
  },
  suggestionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'center',
    marginTop: spacing.md,
  },
  suggestion: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    maxWidth: '100%',
  },
  suggestionPressed: { backgroundColor: colors.accentSoft },
  suggestionText: { fontSize: 12, lineHeight: 18, color: colors.textMuted, fontWeight: '600' },
  busyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  busyText: { fontSize: 12, fontWeight: '700', color: colors.accent },
  policyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
  },
  policyText: { fontSize: 10.5, color: colors.textFaint },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 110,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md - 2,
    paddingBottom: spacing.md - 2,
    fontSize: 14,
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
  sendDisabled: { opacity: 0.35 },
  pressed: { opacity: 0.8 },
  errorBox: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  errorText: { fontSize: 12, color: colors.danger },
});
