import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getStore, STAFF_COLORS, STAFF_EMOJIS } from '../../store';
import { STAFF_SKILL_LABELS } from '../../store/types';
import type { Staff, StaffSkill } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';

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
  const [color, setColor] = useState(STAFF_COLORS[0]);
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
      setColor(staff.color);
      setDuties(staff.duties);
      setTone(staff.tone);
      setSkills(staff.skills);
      setIsActive(staff.isActive);
    } else {
      setName('');
      setRole('');
      setEmoji('🧑‍💼');
      setColor(STAFF_COLORS[(STAFF_COLORS.length - 3) % STAFF_COLORS.length]);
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
      await store.recordAudit(staff ? 'staff.updated' : 'staff.hired', `${payload.emoji} ${payload.name} · ${payload.role}`);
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
    Alert.alert(
      `${staff.name}을(를) 내보낼까요?`,
      '이 직원의 대화방도 함께 사라집니다. 할 일 기록은 남습니다.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '내보내기',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              const store = await getStore();
              await store.deleteStaff(staff.id);
              await store.recordAudit('staff.removed', `${staff.name} · ${staff.role}`);
              bumpVersion();
              onSaved(null, true);
            })();
          },
        },
      ]
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={10} style={styles.headerButton}>
            <Ionicons name="close" size={22} color={colors.textMuted} />
          </Pressable>
          <Text style={styles.headerTitle}>{staff ? '직원 정보 수정' : '새 직원 뽑기'}</Text>
          <Pressable
            onPress={() => void handleSave()}
            disabled={!canSave || saving}
            hitSlop={10}
            style={styles.headerButton}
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
            <Text style={styles.label}>프로필</Text>
            <View style={styles.profileRow}>
              <View style={[styles.previewAvatar, { backgroundColor: `${color}22`, borderColor: color }]}>
                <Text style={styles.previewEmoji}>{emoji}</Text>
              </View>
              <View style={styles.previewText}>
                <Text style={styles.previewName}>{name.trim() || '이름을 정해 주세요'}</Text>
                <Text style={styles.previewRole}>{role.trim() || '직책'}</Text>
              </View>
            </View>

            <Text style={styles.label}>이모지</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.emojiRow}>
              {STAFF_EMOJIS.map((item) => (
                <Pressable
                  key={item}
                  onPress={() => setEmoji(item)}
                  style={[styles.emojiChoice, emoji === item && styles.emojiChoiceActive]}
                >
                  <Text style={styles.emojiText}>{item}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <Text style={styles.label}>색상</Text>
            <View style={styles.colorRow}>
              {STAFF_COLORS.map((item) => (
                <Pressable
                  key={item}
                  onPress={() => setColor(item)}
                  style={[styles.colorDot, { backgroundColor: item }, color === item && styles.colorDotActive]}
                >
                  {color === item ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>이름 (사용자가 자유롭게 지정)</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="예: 단짠 소싱"
              placeholderTextColor={colors.textFaint}
              maxLength={20}
            />

            <Text style={styles.label}>직책</Text>
            <TextInput
              style={styles.input}
              value={role}
              onChangeText={setRole}
              placeholder="예: 소싱·원가 분석"
              placeholderTextColor={colors.textFaint}
              maxLength={24}
            />

            <Text style={styles.label}>해야 할 일 (전담 업무)</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={duties}
              onChangeText={setDuties}
              placeholder="이 직원이 매일 하는 일, 판단 기준, 결과물 형식을 적어 주세요."
              placeholderTextColor={colors.textFaint}
              multiline
              maxLength={500}
            />

            <Text style={styles.label}>말투·성격</Text>
            <TextInput
              style={styles.input}
              value={tone}
              onChangeText={setTone}
              placeholder="예: 숫자 먼저, 짧고 근거 있게"
              placeholderTextColor={colors.textFaint}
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
              <Switch
                value={isActive}
                onValueChange={setIsActive}
                trackColor={{ true: colors.accent, false: colors.borderStrong }}
                thumbColor={colors.surface}
              />
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            {staff ? (
              <Pressable onPress={handleDelete} style={({ pressed }) => [styles.deleteButton, pressed && { opacity: 0.8 }]}>
                <Ionicons name="trash-outline" size={15} color={colors.danger} />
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
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerButton: { minWidth: 44, minHeight: 32, justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  headerSave: { fontSize: 15, fontWeight: '800', color: colors.accent, textAlign: 'right' },
  headerSaveDisabled: { color: colors.textFaint },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.xs },
  label: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textMuted,
    marginTop: spacing.md,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  previewAvatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  previewEmoji: { fontSize: 26 },
  previewText: { flex: 1, gap: 2 },
  previewName: { fontSize: 16, fontWeight: '800', color: colors.text },
  previewRole: { fontSize: 12, color: colors.textMuted },
  emojiRow: { gap: spacing.sm, paddingVertical: spacing.xs },
  emojiChoice: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiChoiceActive: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  emojiText: { fontSize: 20 },
  colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingVertical: spacing.xs },
  colorDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorDotActive: { borderWidth: 2, borderColor: colors.text },
  input: {
    minHeight: 46,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 15,
    color: colors.text,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  skillWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingVertical: spacing.xs },
  skillChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  skillChipActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  skillLabel: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  skillLabelActive: { color: colors.accent },
  hint: { fontSize: 11, lineHeight: 16, color: colors.textFaint },
  activeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.md,
  },
  activeText: { flex: 1, gap: 2 },
  activeTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  error: { fontSize: 12, color: colors.danger, marginTop: spacing.sm },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  deleteLabel: { fontSize: 13, fontWeight: '700', color: colors.danger },
});
