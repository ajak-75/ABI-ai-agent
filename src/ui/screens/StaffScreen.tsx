import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { getStore } from '../../store';
import { STAFF_SKILL_LABELS } from '../../store/types';
import type { Staff } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { EmptyState } from '../components/EmptyState';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { StaffAvatar } from '../components/StaffAvatar';
import { StaffEditorModal } from '../components/StaffEditorModal';
import type { TabNavigation } from '../navigation';

export function StaffScreen() {
  const navigation = useNavigation<TabNavigation>();
  const { staff, activeStaff, brandTitle, reloadStaff, bumpVersion } = useApp();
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
    navigation.navigate('Chat', { staffId: member.id, nonce: Date.now() });
  };

  return (
    <Screen
      title="직원"
      subtitle={`${brandTitle} 사령부 · 직원 ${staff.length}명 (회의 참여 ${activeStaff.length}명)`}
      headerRight={
        <Pressable
          accessibilityLabel="새 직원 뽑기"
          onPress={openHire}
          style={({ pressed }) => [styles.hireButton, pressed && styles.pressed]}
        >
          <Ionicons name="add" size={16} color={colors.onAccent} />
          <Text style={styles.hireLabel}>새 직원</Text>
        </Pressable>
      }
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Card style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryBlock}>
              <Text style={styles.summaryValue}>{staff.length}</Text>
              <Text style={styles.summaryLabel}>내 직원</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryBlock}>
              <Text style={styles.summaryValue}>{activeStaff.length}</Text>
              <Text style={styles.summaryLabel}>회의 참여</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryBlock}>
              <Text style={styles.summaryValue}>∞</Text>
              <Text style={styles.summaryLabel}>채용 한도</Text>
            </View>
          </View>
          <Text style={styles.summaryNote}>
            이름·직책·해야 할 일·말투를 직접 정하세요. 직원마다 자기 업무 관점으로 보고합니다.
          </Text>
        </Card>

        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>내 회사 직원 명부</Text>
          <Text style={styles.sectionHint}>카드를 눌러 수정</Text>
        </View>

        {staff.length === 0 ? (
          <Card>
            <EmptyState
              icon="people-outline"
              title="아직 직원이 없습니다"
              description="'새 직원'을 눌러 첫 직원을 채용하세요."
            />
          </Card>
        ) : (
          staff.map((member) => (
            <Card key={member.id} style={styles.staffCard} onPress={() => openEdit(member)}>
              <View style={styles.staffHeader}>
                <StaffAvatar staff={member} size={46} />
                <View style={styles.staffTitleBlock}>
                  <View style={styles.nameRow}>
                    <Text style={styles.staffName}>{member.name}</Text>
                    {member.isActive ? (
                      <Chip label="회의 참여" tone="success" />
                    ) : (
                      <Chip label="대기" tone="neutral" />
                    )}
                  </View>
                  <Text style={styles.staffRole}>{member.role}</Text>
                </View>
                <View
                  style={styles.switchBlock}
                  onStartShouldSetResponder={() => true}
                >
                  <Switch
                    value={member.isActive}
                    onValueChange={() => void toggleActive(member)}
                    trackColor={{ true: colors.accent, false: colors.borderStrong }}
                    thumbColor={colors.surface}
                  />
                </View>
              </View>

              <Text style={styles.duties} numberOfLines={3}>
                {member.duties}
              </Text>

              <View style={styles.chipRow}>
                {member.skills.slice(0, 3).map((skill) => (
                  <Chip key={skill} label={STAFF_SKILL_LABELS[skill]} tone="accent" />
                ))}
                {member.tone ? <Chip label={`말투 · ${member.tone}`} tone="neutral" /> : null}
              </View>

              <View style={styles.cardActions}>
                <Pressable
                  onPress={() => openEdit(member)}
                  style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}
                >
                  <Ionicons name="create-outline" size={14} color={colors.textMuted} />
                  <Text style={styles.editLabel}>수정</Text>
                </Pressable>
                <PrimaryButton label="대화하기" small onPress={() => talk(member)} style={styles.talkButton} />
              </View>
            </Card>
          ))
        )}

        <PrimaryButton label="+ 새 직원 뽑기" onPress={openHire} style={styles.bigHire} />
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
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  hireButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  hireLabel: { fontSize: 12, fontWeight: '800', color: colors.onAccent },
  summaryCard: { gap: spacing.sm },
  summaryRow: { flexDirection: 'row', alignItems: 'center' },
  summaryBlock: { flex: 1, alignItems: 'center', gap: 2 },
  summaryValue: { fontSize: 20, fontWeight: '800', color: colors.text },
  summaryLabel: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
  summaryDivider: { width: StyleSheet.hairlineWidth, height: 26, backgroundColor: colors.border },
  summaryNote: { fontSize: 12, lineHeight: 18, color: colors.textMuted },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  sectionHint: { fontSize: 11, color: colors.textFaint },
  staffCard: { gap: spacing.sm },
  staffHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  staffTitleBlock: { flex: 1, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  staffName: { fontSize: 16, fontWeight: '800', color: colors.text },
  staffRole: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  switchBlock: { justifyContent: 'center' },
  duties: { fontSize: 12, lineHeight: 18, color: colors.textMuted },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  editLabel: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  talkButton: { flex: 1, maxWidth: 160 },
  bigHire: { marginTop: spacing.sm },
  footerNote: {
    fontSize: 11,
    lineHeight: 17,
    color: colors.textFaint,
    textAlign: 'center',
    paddingHorizontal: spacing.md,
  },
  pressed: { opacity: 0.75 },
});
