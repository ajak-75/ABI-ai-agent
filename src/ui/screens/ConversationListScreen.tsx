import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { getStore, formatRelativeTime } from '../../store';
import type { ChatMessage, Thread } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { Card } from '../components/Card';
import { Monogram } from '../components/Monogram';
import { Screen } from '../components/Screen';
import { useAppNav } from '../navigation';

interface RoomPreview {
  thread: Thread | null;
  last: ChatMessage | null;
}

export function ConversationListScreen() {
  const nav = useAppNav();
  const { staff, activeStaff, version } = useApp();
  const [previews, setPreviews] = useState<Record<string, RoomPreview>>({});

  const load = useCallback(async () => {
    const store = await getStore();
    const nextThreads = await store.listThreads();
    const map: Record<string, RoomPreview> = {};
    for (const thread of nextThreads) {
      const key = thread.staffId ?? 'meeting';
      const messages = await store.listMessages(thread.id, 1);
      map[key] = { thread, last: messages.length > 0 ? messages[messages.length - 1] : null };
    }
    setPreviews(map);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load, version])
  );

  useEffect(() => {
    void load();
  }, [load, version]);

  const meeting = previews.meeting ?? { thread: null, last: null };
  const participants = activeStaff.length > 0 ? activeStaff : staff.slice(0, 4);
  const meetingPreview = meeting.last
    ? meeting.last.role === 'user'
      ? `나: ${meeting.last.content}`
      : `${meeting.last.staffName ?? '직원'}: ${meeting.last.content}`
    : participants.length > 0
      ? `${participants.map((item) => item.name).join(' · ')} — 안건을 올려 보세요`
      : '직원을 채용하면 회의를 열 수 있습니다';
  const totalRooms = staff.length + 1;

  return (
    <Screen title="대화" subtitle={`${totalRooms}개 대화방 · 1:1과 전체 회의`}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          accessibilityLabel="전체 회의 열기"
          onPress={() => nav.push({ name: 'chat', staffId: null })}
          style={({ pressed }) => [styles.meetingCard, pressed && styles.pressed]}
        >
          <View style={styles.meetingIcon}>
            <Ionicons name="megaphone-outline" size={19} color={colors.onAccent} />
          </View>
          <View style={styles.roomText}>
            <View style={styles.roomTop}>
              <Text style={styles.meetingTitle}>전체 회의</Text>
              <Text style={styles.time}>
                {meeting.last ? formatRelativeTime(meeting.last.createdAt) : '새 회의'}
              </Text>
            </View>
            <Text style={styles.roomPreview} numberOfLines={2}>
              {meetingPreview}
            </Text>
            <Text style={styles.meetingMeta}>
              {participants.length}명 참여 · 전원이 각자 관점으로 보고
            </Text>
          </View>
        </Pressable>

        <View style={styles.sectionRow}>
          <Text style={styles.sectionLabel}>직원 1:1 대화</Text>
          <Text style={styles.sectionCount}>{staff.length}명</Text>
        </View>

        {staff.length === 0 ? (
          <View style={styles.emptyBlock}>
            <Text style={styles.emptyTitle}>아직 직원이 없습니다</Text>
            <Text style={styles.emptyBody}>
              직원 탭에서 첫 직원을 뽑으면 1:1 대화창이 열립니다. 카드의 ‘대화하기’로도 바로 들어갈 수 있습니다.
            </Text>
          </View>
        ) : (
          staff.map((member) => {
            const preview = previews[member.id] ?? { thread: null, last: null };
            const last = preview.last;
            const text = last
              ? last.role === 'user'
                ? `나: ${last.content}`
                : last.content
              : member.duties;
            return (
              <Card
                key={member.id}
                style={styles.staffCard}
                onPress={() => nav.push({ name: 'chat', staffId: member.id })}
              >
                <View style={styles.staffRow}>
                  <Monogram
                    name={member.name}
                    seed={member.id}
                    color={member.color}
                    size={44}
                  />
                  <View style={styles.roomText}>
                    <View style={styles.roomTop}>
                      <Text style={styles.staffName} numberOfLines={1}>
                        {member.name}
                      </Text>
                      <Text style={styles.time}>
                        {last ? formatRelativeTime(last.createdAt) : '새 대화'}
                      </Text>
                    </View>
                    <Text style={styles.staffRole} numberOfLines={1}>
                      {member.role}
                      {member.isActive ? '' : ' · 회의 제외'}
                    </Text>
                    <Text style={styles.roomPreview} numberOfLines={1}>
                      {text}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={15} color={colors.textFaint} />
                </View>
              </Card>
            );
          })
        )}

        <Text style={styles.footerNote}>
          대화에서 “견적서 만들어줘”, “마진 계산기 만들어줘”라고 하면 문서나 미니앱이 바로 만들어져 보관함에
          저장됩니다.
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  pressed: { opacity: 0.75 },
  meetingCard: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
  },
  meetingIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  roomText: { flex: 1, gap: 2, minWidth: 0 },
  roomTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  meetingTitle: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.3,
    color: colors.onAccent,
  },
  time: { fontSize: 10, letterSpacing: 0.1, color: colors.textFaint },
  roomPreview: { fontSize: 12, lineHeight: 17.5, color: colors.textMuted },
  meetingMeta: {
    fontSize: 10.5,
    letterSpacing: 0.1,
    color: 'rgba(255,255,255,0.62)',
    marginTop: 3,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingHorizontal: 3,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: colors.textMuted,
  },
  sectionCount: { fontSize: 10.5, color: colors.textFaint },
  staffCard: { paddingVertical: spacing.md + 2 },
  staffRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  staffName: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
    color: colors.text,
    flexShrink: 1,
  },
  staffRole: { fontSize: 10.5, letterSpacing: 0.1, color: colors.textMuted },
  emptyBlock: {
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  emptyBody: {
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.textMuted,
    textAlign: 'center',
  },
  footerNote: {
    fontSize: 10.5,
    lineHeight: 16,
    letterSpacing: 0.1,
    color: colors.textFaint,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
    marginTop: spacing.md,
  },
});
