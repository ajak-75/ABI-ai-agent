import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius, spacing, typography } from '../../theme';
import { useApp } from '../AppContext';

interface ScreenProps {
  title: string;
  subtitle?: string;
  headerRight?: ReactNode;
  children: ReactNode;
}

/** Common frame: brand pill (tap to rename the CEO title), title, body. */
export function Screen({ title, subtitle, headerRight, children }: ScreenProps) {
  const { brandTitle, setBrandTitle } = useApp();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(brandTitle);

  const open = () => {
    setDraft(brandTitle);
    setEditing(true);
  };

  const save = async () => {
    await setBrandTitle(draft);
    setEditing(false);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Pressable
            accessibilityLabel="회사 이름(CEO 타이틀) 바꾸기"
            onPress={open}
            style={({ pressed }) => [styles.brandPill, pressed && styles.pressed]}
          >
            <Text style={styles.brandText} numberOfLines={1}>
              {brandTitle}
            </Text>
            <Ionicons name="pencil" size={11} color={colors.accent} />
          </Pressable>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        {headerRight ? <View style={styles.headerRight}>{headerRight}</View> : null}
      </View>

      <View style={styles.body}>{children}</View>

      <Modal visible={editing} transparent animationType="fade" onRequestClose={() => setEditing(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>내 회사 이름</Text>
            <Text style={styles.modalHint}>
              직원들이 이 이름으로 보고합니다. 예: 모모CEO, 단짠CEO, AbiCEO
            </Text>
            <TextInput
              style={styles.modalInput}
              value={draft}
              onChangeText={setDraft}
              placeholder="AbiCEO"
              placeholderTextColor={colors.textFaint}
              autoFocus
              maxLength={20}
              returnKeyType="done"
              onSubmitEditing={() => void save()}
            />
            <View style={styles.modalRow}>
              <Pressable
                onPress={() => setEditing(false)}
                style={({ pressed }) => [styles.modalButton, styles.modalCancel, pressed && styles.pressed]}
              >
                <Text style={styles.modalCancelText}>취소</Text>
              </Pressable>
              <Pressable
                onPress={() => void save()}
                style={({ pressed }) => [styles.modalButton, styles.modalSave, pressed && styles.pressed]}
              >
                <Text style={styles.modalSaveText}>저장</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    marginBottom: 2,
  },
  brandText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.accent,
    letterSpacing: 0.2,
  },
  title: {
    ...typography.title,
  },
  subtitle: {
    fontSize: 12,
    color: colors.textMuted,
  },
  body: {
    flex: 1,
  },
  pressed: {
    opacity: 0.75,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(18,20,26,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  modalHint: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.textMuted,
  },
  modalInput: {
    height: 46,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.xs,
  },
  modalRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  modalButton: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancel: {
    backgroundColor: colors.surfaceMuted,
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textMuted,
  },
  modalSave: {
    backgroundColor: colors.accent,
  },
  modalSaveText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.onAccent,
  },
});
