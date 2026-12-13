import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getStore } from '../../store';
import { STAFF_SKILL_LABELS } from '../../store/types';
import type { Staff, StaffSkill } from '../../store/types';
import { colors, monogramTones, radius, spacing } from '../../theme';
import { monogramTone } from './Monogram';
import { useApp } from '../AppContext';
import { confirmAction } from '../confirm';
import { noFocusRing } from '../inputStyles';
import { MiniSwitch } from './MiniSwitch';
import { Monogram } from './Monogram';

const ALL_SKILLS = Object.keys(STAFF_SKILL_LABELS) as StaffSkill[];

interface StaffEditorModalProps {
  visible: boolean;
  staff: Staff | null;
  onClose: () => void;
  onSaved: (staff: Staff | null, deleted: boolean) => void;
}

export function StaffEditorModal({ visible, staff, onClose, onSaved }: StaffEditorModalProps) {
  const { bumpVersion } = useApp();
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [emoji, setEmoji] = useState('🧑‍💼');
  const [color, setColor] = useState<string>(monogramTones[0].background);
  const [duties, setDuties] = useState('');
  const [tone, setTone] = useState('');
  const [skills, setSkills] = useState<StaffSkill[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    if (staff) {
      setName(staff.name);
      setRole(staff.role);
      setEmoji(staff.emoji);
      setColor(monogramTone(staff.color, staff.id).background);
      setDuties(staff.duties);
      setTone(staff.tone);
      setSkills(staff.skills);
      setIsActive(staff.isActive);
    } else {
      setName('');
      setRole('');
      setEmoji('🧑‍💼');
      setColor(monogramTones[0].background);
      setDuties('');
      setTone('');
      setSkills(['checklist', 'web_search']);
      setIsActive(true);
    }
    setError(null);
  }, [visible, staff]);

  const canSave = useMemo(
    () => name.trim().length > 0 && role.trim().length > 0 && duties.trim().length > 0,
    [name, role, duties]
  );

  const toggleSkill = (skill: StaffSkill) => {
    setSkills((current) =>
      current.includes(skill) ? current.filter((item) => item !== skill) : [...current, skill]
    );
  };

  const handleSave = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    setError(null);
    try {
      const store = await getStore();
      const payload = {
        name: name.trim(),
        role: role.trim(),
        emoji,
        color,
        duties: duties.trim(),
        tone: tone.trim(),
        skills,
        isActive,
      };
      const saved = staff
        ? await store.updateStaff(staff.id, payload)
        : await store.createStaff(payload);
      await store.recordAudit(staff ? 'staff.updated' : 'staff.hired', `${payload.name} · ${payload.role}`);
      bumpVersion();
      onSaved(saved, false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '직원 정보를 저장하지 못했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!staff) return;
    confirmAction(
      {
        title: `${staff.name}을(를) 내보낼까요?`,
        message: '이 직원의 대화방도 함께 사라집니다. 할 일 기록은 남습니다.',
        confirmLabel: '내보내기',
      },
      () => {
        void (async () => {
          const store = await getStore();
          await store.deleteStaff(staff.id);
          await store.recordAudit('staff.removed', `${staff.name} · ${staff.role}`);
          bumpVersion();
          onSaved(null, true);
        })();
      }
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.header}>
          <Pressable
            accessibilityLabel="뒤로"
            onPress={onClose}
            hitSlop={10}
            style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}
          >
            <Ionicons name="arrow-back" size={18} color={colors.text} />
            <Text style={styles.backLabel}>뒤로</Text>
          </Pressable>
          <Text style={styles.headerTitle}>{staff ? '직원 정보 수정' : '새 직원 뽑기'}</Text>
          <Pressable
            onPress={() => void handleSave()}
            disabled={!canSave || saving}
            hitSlop={10}
            style={[styles.headerButton, styles.headerRightButton]}
          >
            <Text style={[styles.headerSave, (!canSave || saving) && styles.headerSaveDisabled]}>
              {saving ? '저장 중' : '저장'}
            </Text>
          </Pressable>
        </View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.profileRow}>
              <Monogram name={name.trim() || '·'} seed={staff?.id} color={color} size={54} testID="editor-avatar-monogram" />
              <View style={styles.previewText}>
                <Text testID="editor-profile-name" style={styles.previewName} numberOfLines={1}>
                  {name.trim() || '이름을 정해 주세요'}
                </Text>
                <Text style={styles.previewRole} numberOfLines={1}>
                  {role.trim() || '직책'}
                </Text>
              </View>
            </View>

            <Text style={styles.label}>모노그램 톤</Text>
            <View style={styles.colorRow}>
              {monogramTones.map((item) => {
                const active = color.toLowerCase() === item.background.toLowerCase();
                return (
                  <Pressable
                    key={item.background}
                    testID="monogram-tone-swatch"
                    accessibilityLabel={`모노그램 톤 ${item.background}`}
                    onPress={() => setColor(item.background)}
                    style={[styles.colorDot, { backgroundColor: item.background }, active && styles.colorDotActive]}
                  >
                    {active ? <Ionicons name="checkmark" size={13} color={item.ink} /> : null}
                  </Pressable>
                );
              })}
              <Text style={styles.toneHint}>파스텔 6색 · 이름 첫 글자에만 쓰입니다</Text>
            </View>

            <Text style={styles.label}>이름 (사용자가 자유롭게 지정)</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="예: 단짠 소싱"
              placeholderTextColor={colors.placeholder}
              maxLength={20}
            />

            <Text style={styles.label}>직책</Text>
            <TextInput
              style={styles.input}
              value={role}
              onChangeText={setRole}
              placeholder="예: 소싱·원가 분석"
              placeholderTextColor={colors.placeholder}
              maxLength={24}
            />

            <Text style={styles.label}>해야 할 일 (전담 업무)</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={duties}
              onChangeText={setDuties}
              placeholder="이 직원이 매일 하는 일, 판단 기준, 결과물 형식을 적어 주세요."
              placeholderTextColor={colors.placeholder}
              multiline
              maxLength={500}
            />

            <Text style={styles.label}>말투·성격</Text>
            <TextInput
              style={styles.input}
              value={tone}
              onChangeText={setTone}
              placeholder="예: 숫자 먼저, 짧고 근거 있게"
              placeholderTextColor={colors.placeholder}
              maxLength={60}
            />

            <Text style={styles.label}>특수 도구</Text>
            <View style={styles.skillWrap}>
              {ALL_SKILLS.map((skill) => {
                const active = skills.includes(skill);
                return (
                  <Pressable
                    key={skill}
                    onPress={() => toggleSkill(skill)}
                    style={[styles.skillChip, active && styles.skillChipActive]}
                  >
                    <Text style={[styles.skillLabel, active && styles.skillLabelActive]}>
                      {STAFF_SKILL_LABELS[skill]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.hint}>
              첫 번째 도구가 대표 업무가 됩니다. 모든 직원은 답변 전에 실시간 서치를 수행합니다.
            </Text>

            <View style={styles.activeRow}>
              <View style={styles.activeText}>
                <Text style={styles.activeTitle}>전체 회의에 참여</Text>
                <Text style={styles.hint}>끄면 직원 목록에는 남지만 회의에서는 빠집니다.</Text>
              </View>
              <MiniSwitch value={isActive} onValueChange={setIsActive} accessibilityLabel="전체 회의에 참여" />
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            {staff ? (
              <Pressable onPress={handleDelete} style={({ pressed }) => [styles.deleteButton, pressed && { opacity: 0.7 }]}>
                <Ionicons name="trash-outline" size={14} color={colors.danger} />
                <Text style={styles.deleteLabel}>이 직원 내보내기</Text>
              </Pressable>
            ) : null}

            <View style={{ height: spacing.xxl }} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  headerButton: { minWidth: 44, minHeight: 30, justifyContent: 'center' },
  backButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 64, minHeight: 30 },
  backLabel: { fontSize: 13, fontWeight: '600', letterSpacing: 0.1, color: colors.text },
  headerRightButton: { alignItems: 'flex-end' },
  headerTitle: { fontSize: 15, fontWeight: '600', letterSpacing: -0.2, color: colors.text },
  headerSave: { fontSize: 13.5, fontWeight: '600', letterSpacing: 0.2, color: colors.text, textAlign: 'right' },
  headerSaveDisabled: { color: colors.textFaint },
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg, gap: spacing.xs },
  label: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 0.4,
    color: colors.textMuted,
    marginTop: spacing.xl,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  previewText: { flex: 1, gap: 2 },
  previewName: { fontSize: 18, fontWeight: '600', letterSpacing: -0.4, color: colors.text },
  previewRole: { fontSize: 11.5, letterSpacing: 0.2, color: colors.textMuted },
  colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingVertical: spacing.sm, alignItems: 'center' },
  colorDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  colorDotActive: { borderWidth: 1.5, borderColor: colors.text },
  toneHint: { fontSize: 10, letterSpacing: 0.1, color: colors.textFaint },
  input: {
    minHeight: 46,
    ...noFocusRing,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 14,
    color: colors.text,
  },
  multiline: { minHeight: 100, textAlignVertical: 'top' },
  skillWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: spacing.xs },
  skillChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  skillChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  skillLabel: { fontSize: 11.5, fontWeight: '600', letterSpacing: 0.1, color: colors.textMuted },
  skillLabelActive: { color: colors.onAccent },
  hint: { fontSize: 10.5, lineHeight: 16, letterSpacing: 0.1, color: colors.textFaint },
  activeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xl,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    paddingTop: spacing.lg,
  },
  activeText: { flex: 1, gap: 3 },
  activeTitle: { fontSize: 13, fontWeight: '600', color: colors.text },
  error: { fontSize: 11.5, color: colors.danger, marginTop: spacing.sm },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.xxl,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  deleteLabel: { fontSize: 12, fontWeight: '600', letterSpacing: 0.2, color: colors.danger },
});
