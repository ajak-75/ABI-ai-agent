import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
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

import { respond, runSearch } from '../../brain';
import { getStore } from '../../store';
import type { ChatMessage, Thread } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { confirmAction } from '../confirm';
import { noFocusRing } from '../inputStyles';
import { ChatBubble } from '../components/ChatBubble';
import { Monogram } from '../components/Monogram';
import { Screen } from '../components/Screen';
import { StaffAvatar } from '../components/StaffAvatar';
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
    confirmAction(
      {
        title: '이 대화를 지울까요?',
        message: '이 업무실의 메시지만 삭제됩니다. 다른 직원 대화는 남습니다.',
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
          setBusyLabel(`${member.name} · 보고 작성 중`);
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

        setBusyLabel(`${member.name} · 서치 후 보고 작성 중`);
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
    ? participants.length > 0
      ? `전체 회의 · ${participants.length}명 동시 보고`
      : '전체 회의 · 직원을 먼저 채용하세요'
    : selectedStaff
      ? selectedStaff.role
      : `${brandTitle} 업무실`;

  const renderEmpty = () => (
    <View style={styles.emptyBlock}>
      <Ionicons
        name={meetingMode ? 'megaphone-outline' : 'chatbubble-ellipses-outline'}
        size={22}
        color={colors.textFaint}
        style={styles.emptyIcon}
      />
      <Text style={styles.emptyTitle}>
        {meetingMode ? '전체 회의를 시작하세요' : '첫 지시를 내려 보세요'}
      </Text>
      <Text style={styles.emptyDescription}>
        {meetingMode
          ? participants.length > 0
            ? `${participants.map((member) => member.name).join(' · ')}\n안건을 보내면 각자 자기 업무 관점으로 1건씩 보고합니다.`
            : '직원을 채용하면 회의에 참여한 전원이 각자 관점으로 보고합니다.'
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
          <Ionicons name="trash-outline" size={15} color={colors.textMuted} />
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
            accessibilityRole="button"
            accessibilityState={{ selected: meetingMode }}
            onPress={() => setSelectedStaffId(null)}
            style={[styles.staffChip, meetingMode && styles.staffChipActive]}
          >
            <Text style={[styles.staffChipLabel, meetingMode && styles.staffChipLabelActive]}>
              전체 회의
            </Text>
          </Pressable>
          {staff.map((member) => {
            const active = !meetingMode && member.id === selectedStaffId;
            return (
              <Pressable
                key={member.id}
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${member.name} 업무실`}
                onPress={() => setSelectedStaffId(member.id)}
                style={[
                  styles.staffChip,
                  member.avatarUri && styles.staffChipPhoto,
                  active && styles.staffChipActive,
                ]}
              >
                {member.avatarUri ? (
                  <View style={styles.chipAvatarColumn}>
                    <StaffAvatar staff={member} size={24} />
                    <Text
                      style={[styles.chipPhotoLabel, active && styles.staffChipLabelActive]}
                      numberOfLines={1}
                    >
                      {member.name}
                    </Text>
                    {!member.isActive ? (
                      <Text style={[styles.inactiveMark, active && styles.staffChipLabelActive]}>·</Text>
                    ) : null}
                  </View>
                ) : (
                  <>
                    <Monogram
                      name={member.name}
                      seed={member.id}
                      color={member.color}
                      size={18}
                      variant={active ? 'onDark' : 'solid'}
                    />
                    <Text
                      style={[styles.staffChipLabel, active && styles.staffChipLabelActive]}
                      numberOfLines={1}
                    >
                      {member.name}
                    </Text>
                    {!member.isActive ? (
                      <Text style={[styles.inactiveMark, active && styles.staffChipLabelActive]}>·</Text>
                    ) : null}
                  </>
                )}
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
          renderItem={({ item }) => (
            <ChatBubble message={item} staff={staff} showStaffName={meetingMode} />
          )}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={loading ? undefined : renderEmpty()}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        />

        {busyLabel ? (
          <View style={styles.busyRow}>
            <ActivityIndicator size="small" color={colors.text} />
            <Text style={styles.busyText}>{busyLabel}</Text>
          </View>
        ) : (
          <View style={styles.policyRow}>
            <Ionicons name="search" size={10} color={colors.textFaint} />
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
            <Ionicons name="arrow-up" size={18} color={colors.onAccent} />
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
    borderBottomColor: colors.divider,
    paddingBottom: spacing.md,
  },
  selectorRow: {
    paddingHorizontal: spacing.xl,
    gap: 6,
    alignItems: 'center',
  },
  staffChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: 150,
    paddingLeft: 6,
    paddingRight: spacing.md,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  staffChipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
    paddingLeft: spacing.md,
  },
  staffChipPhoto: {
    paddingLeft: 6,
    paddingRight: 6,
    paddingVertical: 5,
    borderRadius: radius.md,
    maxWidth: 76,
  },
  chipAvatarColumn: { alignItems: 'center', gap: 2, minWidth: 46 },
  chipPhotoLabel: {
    fontSize: 9.5,
    lineHeight: 12,
    fontWeight: '600',
    letterSpacing: 0,
    color: colors.textMuted,
    textAlign: 'center',
  },
  staffChipLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.1,
    color: colors.textMuted,
  },
  staffChipLabelActive: { color: colors.onAccent },
  inactiveMark: { fontSize: 12, color: colors.textFaint, marginLeft: -2 },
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
    fontSize: 11.5,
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
    fontSize: 11.5,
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
  policyText: { fontSize: 10, letterSpacing: 0.1, color: colors.textFaint },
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
  sendDisabled: { opacity: 0.25 },
  pressed: { opacity: 0.7 },
  errorBox: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  errorText: { fontSize: 11.5, lineHeight: 17, color: colors.danger },
});
