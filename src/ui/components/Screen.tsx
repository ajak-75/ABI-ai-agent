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
import { noFocusRing } from '../inputStyles';
import { keepAll } from '../keepAll';

interface ScreenProps {
  title: string;
  subtitle?: string;
  headerRight?: ReactNode;
  children: ReactNode;
}

/**
 * Common frame: a small letterspaced wordmark (tap to rename the CEO title),
 * an editorial display title, then the body.
 */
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
            hitSlop={8}
            style={({ pressed }) => [styles.brandRow, pressed && styles.pressed]}
          >
            <Text style={styles.brandText} numberOfLines={1}>
              {brandTitle}
            </Text>
            <Ionicons name="pencil-outline" size={14} color="#BEBEC6" />
          </Pressable>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{keepAll(subtitle)}</Text> : null}
        </View>
        {headerRight ? <View style={styles.headerRight}>{headerRight}</View> : null}
      </View>

      <View style={styles.body}>{children}</View>

      <Modal visible={editing} transparent animationType="fade" onRequestClose={() => setEditing(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalEyebrow}>CEO 타이틀</Text>
            <Text style={styles.modalTitle}>내 회사 이름</Text>
            <Text style={styles.modalHint}>
              직원들이 이 이름으로 보고합니다. 예: 모모CEO, 단짠 스튜디오, ABI
            </Text>
            <TextInput
              style={styles.modalInput}
              value={draft}
              onChangeText={setDraft}
              placeholder="ABI"
              placeholderTextColor={colors.placeholder}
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
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
    gap: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    // Sits on the title line, clear of the wordmark above it.
    marginTop: 26,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    marginBottom: 6,
  },
  brandText: {
    ...typography.brand,
    textTransform: 'uppercase',
  },
  title: {
    ...typography.title,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 12,
    letterSpacing: 0.1,
    color: colors.textMuted,
  },
  body: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17,17,17,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  modalEyebrow: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 2,
    color: colors.textFaint,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '600',
    letterSpacing: -0.4,
    color: colors.text,
  },
  modalHint: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.textMuted,
  },
  modalInput: {
    height: 50,
    ...noFocusRing,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginTop: spacing.sm,
  },
  modalRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  modalButton: {
    flex: 1,
    height: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancel: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textMuted,
  },
  modalSave: {
    backgroundColor: colors.accent,
  },
  modalSaveText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.onAccent,
  },
});
