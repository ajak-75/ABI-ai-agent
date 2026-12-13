import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { shareText } from '../../docs/export';
import { generateCustomerReply } from '../../docs/social';
import type { ReplySituation } from '../../docs/replyCopy';
import {
  REPLY_SITUATIONS,
  REPLY_SITUATION_EXAMPLES,
  REPLY_SITUATION_LABELS,
} from '../../docs/replyCopy';
import { getStore } from '../../store';
import type { DocumentMeta, VaultDocument } from '../../store/types';
import { colors, radius, spacing, typeScale } from '../../theme';
import { BackHeader } from '../components/BackHeader';
import { ChipGrid } from '../components/ChipGrid';
import { DirectorLoading } from '../components/DirectorLoading';
import { useApp } from '../AppContext';
import { useAppNav } from '../navigation';

/**
 * 고객 답장 써 주세요 (v5.9.2).
 *
 * 상황 칩을 누르면 그 상황의 손님 말투 예시가 채워지고, 손님이 보낸 말을 넣으면
 * 정중한 답장을 만들어 준다. 확인되지 않은 예약·가격은 단정하지 않는다.
 */
export function CustomerReplyScreen({ siteId }: { siteId?: string }) {
  const nav = useAppNav();
  const { bumpVersion } = useApp();
  const [shopName, setShopName] = useState('');
  const [phone, setPhone] = useState('');
  const [situation, setSituation] = useState<ReplySituation>('booking');
  const [message, setMessage] = useState('');
  const [text, setText] = useState('');
  const [source, setSource] = useState<'local' | 'auto' | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!siteId) return;
      const store = await getStore();
      const found: VaultDocument | null = await store.getDocument(siteId);
      if (cancelled || !found) return;
      setShopName(found.meta.businessName ?? found.title);
      setPhone(found.meta.phone ?? '');
    })();
    return () => {
      cancelled = true;
    };
  }, [siteId]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2600);
    return () => clearTimeout(timer);
  }, [notice]);

  const pickSituation = (next: ReplySituation) => {
    setSituation(next);
    // 칩만 눌러도 바로 쓸 수 있게, 손님이 보낸 말이 비어 있으면 예시로 채운다.
    setMessage((current) => (current.trim() ? current : REPLY_SITUATION_EXAMPLES[next]));
  };

  const write = async () => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    try {
      const result = await generateCustomerReply({ situation, message, shopName, phone });
      setText(result.text);
      setSource(result.source);
      setNote(result.note);
      await remember({ replyAt: Date.now() });
    } finally {
      setBusy(false);
    }
  };

  /** 이 매장 문서에 진행 상태를 적어 둔다 (첫 화면의 '완료' 표시가 읽는다). */
  const remember = async (patch: Partial<DocumentMeta>) => {
    if (!siteId) return;
    const store = await getStore();
    const found = await store.getDocument(siteId);
    if (!found) return;
    await store.updateDocument(siteId, { meta: { ...found.meta, ...patch } });
    // 첫 화면의 '완료' 표시가 바로 바뀌도록 목록을 다시 읽게 한다.
    bumpVersion();
  };

  const copy = async () => {
    if (!text.trim()) return;
    await Clipboard.setStringAsync(text);
    setNotice('답장을 복사했습니다. 손님께 붙여 넣으세요.');
  };

  const send = async () => {
    if (!text.trim()) return;
    const result = await shareText(text, `${shopName || '가게'} 답장`);
    setNotice(result.message);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader
        eyebrow="영업본부장"
        title="고객 답장 써 드릴게요"
        subtitle={shopName ? `${shopName} 기준` : '상호 없이도 정중하게'}
        onBack={nav.back}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {notice ? (
          <View style={styles.noticeBar}>
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}

        <Text style={styles.sectionLabel}>01 어떤 문의인가요</Text>
        <ChipGrid
          items={REPLY_SITUATIONS}
          keyOf={(item) => `situation-${item}`}
          testID="reply-situation-grid"
          renderItem={(item) => {
            const active = situation === item;
            return (
              <Pressable
                testID={`reply-situation-${item}`}
                accessibilityRole="button"
                accessibilityLabel={`상황 ${REPLY_SITUATION_LABELS[item]}`}
                accessibilityState={{ selected: active }}
                onPress={() => pickSituation(item)}
                style={({ pressed }) => [
                  styles.chip,
                  active && styles.chipActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  {REPLY_SITUATION_LABELS[item]}
                </Text>
              </Pressable>
            );
          }}
        />

        <Text style={styles.sectionLabel}>02 손님이 보낸 말</Text>
        <TextInput
          accessibilityLabel="손님이 보낸 말"
          style={styles.input}
          value={message}
          onChangeText={setMessage}
          placeholder="예: 오늘 주차 가능한가요?"
          placeholderTextColor={colors.placeholder}
          multiline
          maxLength={400}
          textAlignVertical="top"
        />
        <Text style={styles.helper}>칩을 누르면 그 상황의 예시가 들어갑니다. 그대로 고쳐 쓰셔도 됩니다.</Text>

        {busy ? (
          <View style={styles.busyBox}>
            <DirectorLoading size={128} message="답장을 쓰고 있어요…" testID="director-loading" />
          </View>
        ) : (
          <Pressable
            testID="reply-write-button"
            accessibilityLabel="고객 답장 써 주기"
            onPress={() => void write()}
            style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
          >
            <Ionicons name="sparkles-outline" size={22} color={colors.onAccent} />
            <Text style={styles.primaryText}>고객 답장 써 주기</Text>
          </Pressable>
        )}

        {text ? (
          <View style={styles.resultBlock}>
            <Text style={styles.sectionLabel}>03 완성된 답장</Text>
            <Text testID="reply-result" style={styles.resultText} selectable>
              {text}
            </Text>
            <Text style={styles.helper}>
              {source === 'auto'
                ? 'AI가 다듬은 답장입니다. 확인되지 않은 예약·가격은 단정하지 않습니다.'
                : '상황에 맞춰 만든 답장입니다. 사실과 다른 부분은 고쳐서 보내세요.'}
            </Text>
            {note ? <Text style={styles.helper}>{note}</Text> : null}
            <Pressable
              testID="reply-copy"
              accessibilityLabel="답장 복사"
              onPress={() => void copy()}
              style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
            >
              <Ionicons name="copy-outline" size={22} color={colors.onAccent} />
              <Text style={styles.primaryText}>답장 복사</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="카톡·문자 보내기"
              onPress={() => void send()}
              style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
            >
              <Ionicons name="paper-plane-outline" size={22} color={colors.text} />
              <Text style={styles.secondaryText}>카톡·문자 보내기</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={{ height: spacing.xxl }} />
        <Pressable
          accessibilityLabel="첫 화면으로"
          onPress={() => nav.reset()}
          style={({ pressed }) => [styles.homeLink, pressed && styles.pressed]}
        >
          <Ionicons name="arrow-back" size={20} color={colors.textMuted} />
          <Text style={styles.homeLinkLabel}>첫 화면으로</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },
  noticeBar: {
    marginTop: spacing.sm,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.successSoft,
  },
  noticeText: { fontSize: 16, fontWeight: '700', color: colors.success, textAlign: 'center' },
  sectionLabel: {
    ...typeScale.section,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    color: colors.text,
  },
  helper: { ...typeScale.helper, marginTop: spacing.sm, color: colors.textMuted },
  chip: {
    width: '100%',
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { ...typeScale.chip, color: colors.text, textAlign: 'center' },
  chipTextActive: { color: colors.onAccent },
  input: {
    minHeight: 110,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    ...typeScale.body,
    color: colors.text,
  },
  busyBox: {
    marginTop: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
  },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: spacing.lg,
    minHeight: 60,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  primaryText: { ...typeScale.button, color: colors.onAccent },
  secondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
    minHeight: 58,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  secondaryText: { ...typeScale.button, color: colors.text },
  resultBlock: {
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  resultText: {
    ...typeScale.body,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    color: colors.text,
  },
  homeLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.xl,
    minHeight: 52,
  },
  homeLinkLabel: { fontSize: 16, fontWeight: '700', color: colors.textMuted },
  pressed: { opacity: 0.65 },
});
