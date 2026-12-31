import { Ionicons } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { getStore } from '../../store';
import type { Staff } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { Card } from '../components/Card';
import { PrimaryButton } from '../components/PrimaryButton';
import { MiniSwitch } from '../components/MiniSwitch';
import { Screen } from '../components/Screen';
import { StaffAvatar } from '../components/StaffAvatar';
import { StaffEditorModal } from '../components/StaffEditorModal';
import { useAppNav } from '../navigation';

export function StaffScreen() {
  const nav = useAppNav();
  const { staff, activeStaff, reloadStaff, bumpVersion } = useApp();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Staff | null>(null);

  const openHire = () => {
    setEditing(null);
    setEditorOpen(true);
  };

  const openEdit = (member: Staff) => {
    setEditing(member);
    setEditorOpen(true);
  };

  const toggleActive = useCallback(
    async (member: Staff) => {
      const store = await getStore();
      await store.updateStaff(member.id, { isActive: !member.isActive });
      await reloadStaff();
      bumpVersion();
    },
    [reloadStaff, bumpVersion]
  );

  const talk = (member: Staff) => {
    nav.push({ name: 'chat', staffId: member.id });
  };

  return (
    <Screen
      title="직원"
      subtitle={`${staff.length}명 · 회의 참여 ${activeStaff.length}명`}
      headerRight={
        <Pressable
          accessibilityLabel="새 직원 뽑기"
          onPress={openHire}
          style={({ pressed }) => [styles.hireButton, pressed && styles.pressed]}
        >
          <Ionicons name="add" size={13} color={colors.onAccent} />
          <Text style={styles.hireLabel}>새 직원</Text>
        </Pressable>
      }
    >
      <ScrollView
        contentContainerStyle={[styles.content, staff.length === 0 && styles.contentEmpty]}
        showsVerticalScrollIndicator={false}
      >
        {/* v4.1 — the app's headline job, one tap from the home tab. */}
        <Pressable
          accessibilityLabel="1페이지 영업 사이트 만들기"
          onPress={() => nav.push({ name: 'salesBuilder' })}
          style={({ pressed }) => [styles.salesEntry, pressed && styles.pressed]}
        >
          <View style={styles.salesIcon}>
            <Ionicons name="globe-outline" size={17} color={colors.text} />
          </View>
          <View style={styles.salesText}>
            <Text style={styles.salesEyebrow}>ABI SALES DIRECTOR</Text>
            <Text style={styles.salesTitle}>내 가게 광고페이지</Text>
            <Text style={styles.salesCaption}>4칸이면 실제 링크·인사말·홍보 카드까지</Text>
          </View>
          <Ionicons name="chevron-forward" size={15} color={colors.textFaint} />
        </Pressable>

        {staff.length === 0 ? (
          <View style={styles.emptyBlock}>
            <Text style={styles.emptyTitle}>아직 직원이 없습니다</Text>
            <Text style={styles.emptyBody}>
              첫 직원을 채용하면 직책과 해야 할 일을 정해{'\n'}그 관점으로 보고하는 업무실이 열립니다.
            </Text>
            <PrimaryButton label="+ 새 직원 뽑기" onPress={openHire} style={styles.emptyButton} />
          </View>
        ) : (
          staff.map((member) => (
            <Card key={member.id} style={styles.staffCard} onPress={() => openEdit(member)}>
              <View style={styles.staffHeader}>
                <StaffAvatar staff={member} size={44} />
                <View style={styles.staffTitleBlock}>
                  <Text testID="staff-card-name" style={styles.staffName} numberOfLines={1}>
                    {member.name}
                  </Text>
                  <Text testID="staff-card-role" style={styles.staffRole} numberOfLines={1}>
                    {member.isActive ? member.role : `${member.role} · 회의 제외`}
                  </Text>
                </View>
                <View style={styles.switchBlock} onStartShouldSetResponder={() => true}>
                  <MiniSwitch
                    value={member.isActive}
                    onValueChange={() => void toggleActive(member)}
                    accessibilityLabel={`${member.name} 회의 참여`}
                  />
                </View>
              </View>

              <Text style={styles.duties} numberOfLines={2}>
                {member.duties}
              </Text>

              <View style={styles.divider} />

              <View style={styles.cardActions}>
                <Pressable
                  onPress={() => openEdit(member)}
                  hitSlop={6}
                  style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}
                >
                  <Text style={styles.editLabel}>수정</Text>
                </Pressable>
                <Pressable
                  onPress={() => talk(member)}
                  style={({ pressed }) => [styles.talkButton, pressed && styles.pressed]}
                >
                  <Text style={styles.talkLabel}>대화하기</Text>
                </Pressable>
              </View>
            </Card>
          ))
        )}

        <Text style={styles.footerNote}>
          모든 직원은 답변 전에 실시간 서치를 하고, 확인되지 않은 수치는 [미확인]으로 보고합니다.
        </Text>
      </ScrollView>

      <StaffEditorModal
        visible={editorOpen}
        staff={editing}
        onClose={() => setEditorOpen(false)}
        onSaved={() => {
          setEditorOpen(false);
          setEditing(null);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  contentEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  hireButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  hireLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.2,
    color: colors.onAccent,
  },
  salesEntry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  salesIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  salesText: { flex: 1, gap: 1 },
  salesEyebrow: {
    fontSize: 8.5,
    fontWeight: '700',
    letterSpacing: 1.6,
    color: colors.textFaint,
  },
  salesTitle: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.2,
    color: colors.text,
  },
  salesCaption: { fontSize: 10.5, letterSpacing: 0.05, color: colors.textMuted },
  staffCard: { gap: spacing.sm },
  staffHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  staffTitleBlock: { flex: 1, gap: 2 },
  staffName: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.3,
    color: colors.text,
  },
  staffRole: {
    fontSize: 11.5,
    letterSpacing: 0.2,
    color: colors.textMuted,
  },
  switchBlock: { justifyContent: 'center' },
  duties: {
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.textMuted,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.divider,
    marginTop: spacing.xs,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.lg,
    marginTop: spacing.xs,
  },
  editButton: { paddingVertical: 6, paddingHorizontal: 2 },
  editLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
    color: colors.textMuted,
  },
  talkButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 8,
    borderRadius: radius.sm,
    backgroundColor: colors.accent,
  },
  talkLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.2,
    color: colors.onAccent,
  },
  emptyBlock: {
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    gap: spacing.sm,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.4,
    color: colors.text,
  },
  emptyBody: {
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.textMuted,
    textAlign: 'center',
  },
  emptyButton: { marginTop: spacing.md, minWidth: 180 },
  footerNote: {
    fontSize: 10.5,
    lineHeight: 16,
    letterSpacing: 0.1,
    color: colors.textFaint,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
    marginTop: spacing.md,
  },
  pressed: { opacity: 0.7 },
});
