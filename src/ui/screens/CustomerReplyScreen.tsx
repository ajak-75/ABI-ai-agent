import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { shareText } from '../../docs/export';
import { splitLegacySalesPages } from '../../docs/legacySites';
import {
  detectReplyQuick,
  localQuickReply,
  quickToSituation,
  REPLY_QUICK_ICONS,
  REPLY_QUICK_LABELS,
  REPLY_QUICKS,
} from '../../docs/quickCopy';
import type { ReplyQuick } from '../../docs/quickCopy';
import { generateCustomerReply } from '../../docs/social';
import { getStore } from '../../store';
import type { DocumentMeta, VaultDocument } from '../../store/types';
import { colors, radius, spacing, typeScale } from '../../theme';
import { BackHeader } from '../components/BackHeader';
import { ChipGrid } from '../components/ChipGrid';
import { DirectorLoading } from '../components/DirectorLoading';
import { useApp } from '../AppContext';
import { useAppNav } from '../navigation';

type IconName = keyof typeof Ionicons.glyphMap;

/** 저장된 광고페이지 문서에서 답장에 쓸 사실만 꺼낸다. */
function shopFromDoc(doc: VaultDocument | null): { name: string; phone: string; hours: string } {
  if (!doc) return { name: '', phone: '', hours: '' };
  return {
    name: doc.meta.businessName ?? doc.title,
    phone: doc.meta.phone ?? '',
    hours: doc.meta.hours ?? '',
  };
}

/**
 * 고객 답장 써 드릴게요 (v5.9.2 · v5.9.8 원터치 상황 버튼).
 *
 * 상황 버튼(가격·예약 문의 / 위치·영업시간 / 별점 5점 감사 / 불만 정중 사과)
 * 하나를 누르면 그 자리에서 정중한 답장이 완성된다. 손님이 보낸 말을 직접
 * 적어 쓰는 기존 입력칸도 그대로다. 확인되지 않은 가격·예약 가능 여부는
 * 단정하지 않는다(영업시간은 사장님이 적어 둔 경우에만 말한다).
 */
export function CustomerReplyScreen({ siteId }: { siteId?: string }) {
  const nav = useAppNav();
  const { bumpVersion } = useApp();
  const [shopName, setShopName] = useState('');
  const [phone, setPhone] = useState('');
  const [hours, setHours] = useState('');
  const [resolvedId, setResolvedId] = useState<string | undefined>(siteId);
  const [quick, setQuick] = useState<ReplyQuick | null>(null);
  const [message, setMessage] = useState('');
  const [text, setText] = useState('');
  const [source, setSource] = useState<'local' | 'auto' | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const store = await getStore();
      let found: VaultDocument | null = null;
      if (siteId) {
        found = await store.getDocument(siteId);
      } else {
        const documents = await store.listDocuments();
        const pages = splitLegacySalesPages(documents).kept.filter(
          (document) => document.kind === 'sales_page'
        );
        found = pages[0] ?? null;
      }
      if (cancelled || !found) return;
      const shop = shopFromDoc(found);
      setResolvedId(found.id);
      setShopName(shop.name);
      setPhone(shop.phone);
      setHours(shop.hours);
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

  /** 이 매장 문서에 진행 상태를 적어 둔다 (첫 화면의 '완료' 표시가 읽는다). */
  const remember = async (patch: Partial<DocumentMeta>) => {
    const target = resolvedId ?? siteId;
    if (!target) return;
    const store = await getStore();
    const found = await store.getDocument(target);
    if (!found) return;
    await store.updateDocument(target, { meta: { ...found.meta, ...patch } });
    bumpVersion();
  };

  /** 원터치 상황 버튼 — 누르는 즉시 완성된 답장이 나온다. */
  const pickQuick = async (next: ReplyQuick) => {
    if (busy) return;
    setQuick(next);
    setNote(null);
    setSource('local');
    setText(localQuickReply(next, { businessName: shopName, phone, hours }));
    await remember({ replyAt: Date.now() });
  };

  /** 손님이 보낸 말을 직접 적어 답장 쓰기 (기존 흐름 · AI 다듬기 포함). */
  const write = async () => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    try {
      const detected = detectReplyQuick(message);
      setQuick(detected);
      const result = await generateCustomerReply({
        situation: quickToSituation(detected),
        message,
        shopName,
        phone,
        quick: detected,
        hours,
      });
      setText(result.text);
      setSource(result.source);
      setNote(result.note);
      await remember({ replyAt: Date.now() });
    } finally {
      setBusy(false);
    }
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

        <Text style={styles.sectionLabel}>01 원터치 상황 버튼</Text>
        <Text style={styles.helperTight}>어떤 문의인지 고르면 바로 답장이 완성됩니다.</Text>
        <ChipGrid
          items={REPLY_QUICKS}
          keyOf={(item) => `reply-quick-${item}`}
          testID="reply-quick-grid"
          renderItem={(item) => {
            const active = quick === item;
            return (
              <Pressable
                testID={`reply-quick-${item}`}
                accessibilityRole="button"
                accessibilityLabel={`상황 버튼 ${REPLY_QUICK_LABELS[item]}`}
                accessibilityState={{ selected: active }}
                onPress={() => void pickQuick(item)}
                style={({ pressed }) => [
                  styles.quickChip,
                  active && styles.quickChipActive,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name={REPLY_QUICK_ICONS[item] as IconName}
                  size={19}
                  color={active ? colors.onAccent : colors.text}
                />
                <Text
                  style={[styles.quickChipText, active && styles.quickChipTextActive]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                >
                  {REPLY_QUICK_LABELS[item]}
                </Text>
              </Pressable>
            );
          }}
        />

        <Text style={styles.sectionLabel}>02 직접 쓰기 (선택)</Text>
        <TextInput
          testID="reply-message-input"
          accessibilityLabel="손님이 보낸 말"
          style={styles.input}
          value={message}
          onChangeText={(next) => {
            setMessage(next);
            if (quick) setQuick(null);
          }}
          placeholder="예: 오늘 주차 가능한가요?"
          placeholderTextColor={colors.placeholder}
          multiline
          maxLength={400}
          textAlignVertical="top"
        />
        <Text style={styles.helper}>
          손님이 보낸 말을 적고 아래 버튼을 누르면 상황에 맞춰 답장을 씁니다. 비워 두어도 됩니다.
        </Text>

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
  helperTight: { ...typeScale.helper, marginTop: -2, marginBottom: spacing.sm, color: colors.textMuted },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 8,
    width: '100%',
    minHeight: 58,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  quickChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  quickChipText: { flex: 1, fontSize: 15.5, fontWeight: '700', letterSpacing: -0.2, color: colors.text },
  quickChipTextActive: { color: colors.onAccent },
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
