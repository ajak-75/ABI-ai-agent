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
import { localQuickSns, SNS_QUICK_ICONS, SNS_QUICK_LABELS, SNS_QUICK_TOPICS, SNS_QUICKS } from '../../docs/quickCopy';
import type { SnsQuick } from '../../docs/quickCopy';
import { generateSnsPost } from '../../docs/social';
import type { ShopFacts, SnsChannel } from '../../docs/snsCopy';
import {
  SNS_CHANNEL_HINTS,
  SNS_CHANNEL_LABELS,
  SNS_CHANNELS,
  SNS_TOPIC_PLACEHOLDER,
} from '../../docs/snsCopy';
import { getStore } from '../../store';
import type { DocumentMeta, VaultDocument } from '../../store/types';
import { colors, radius, spacing, typeScale } from '../../theme';
import { BackHeader } from '../components/BackHeader';
import { BatonButton } from '../components/BatonButton';
import { ChipGrid } from '../components/ChipGrid';
import { DirectorLoading } from '../components/DirectorLoading';
import { useApp } from '../AppContext';
import { useAppNav } from '../navigation';

type IconName = keyof typeof Ionicons.glyphMap;

/** 저장된 광고페이지 문서에서 홍보 글에 쓸 사실만 꺼낸다 (지어내지 않는다). */
function shopFacts(doc: VaultDocument | null): ShopFacts | null {
  if (!doc) return null;
  return {
    businessName: doc.meta.businessName ?? doc.title,
    tagline: doc.meta.tagline ?? '',
    strengths: doc.meta.strengths ?? [],
    phone: doc.meta.phone ?? '',
    url: doc.meta.siteUrl ?? null,
    hours: doc.meta.hours ?? '',
    tone: doc.meta.tone,
  };
}

/**
 * SNS 글 써 드릴게요 (v5.9.2 · v5.9.8 원터치 상황 버튼).
 *
 * 채널을 고르고, ① 원터치 상황 버튼 하나를 누르면 지금 고른 채널 말투로 글을
 * 바로 완성해 준다(스레드 반말 · 인스타 감성 · 당근 동네 친근 · 네이버 정중).
 * ② 직접 한 줄 적어 쓰는 기존 입력칸도 그대로 남아 있다.
 * 복사·공유를 마치면 [4. 고객·리뷰 답장 준비하기 →] 바통터치가 열린다.
 */
export function SnsWriterScreen({ siteId }: { siteId?: string }) {
  const nav = useAppNav();
  const { bumpVersion } = useApp();
  const [shop, setShop] = useState<ShopFacts | null>(null);
  const [resolvedId, setResolvedId] = useState<string | undefined>(siteId);
  const [channel, setChannel] = useState<SnsChannel>('instagram');
  const [quick, setQuick] = useState<SnsQuick | null>(null);
  const [topic, setTopic] = useState('');
  const [text, setText] = useState('');
  const [source, setSource] = useState<'local' | 'auto' | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const store = await getStore();
      let found: VaultDocument | null = null;
      if (siteId) {
        found = await store.getDocument(siteId);
      } else {
        // 매장을 따로 고르지 않았으면 가장 최근에 만든 광고페이지를 쓴다.
        const documents = await store.listDocuments();
        const pages = splitLegacySalesPages(documents).kept.filter(
          (document) => document.kind === 'sales_page'
        );
        found = pages[0] ?? null;
      }
      if (cancelled || !found) return;
      setResolvedId(found.id);
      setShop(shopFacts(found));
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
    // 첫 화면의 '완료' 표시가 바로 바뀌도록 목록을 다시 읽게 한다.
    bumpVersion();
  };

  /** 직접 쓴 한 줄로 글 만들기 (기존 흐름 · AI 다듬기 포함). */
  const write = async () => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    setQuick(null);
    try {
      const result = await generateSnsPost({ channel, topic, shop });
      setText(result.text);
      setSource(result.source);
      setNote(result.note);
      setCopied(false);
      // 첫 화면 1→2→3→4 진행 표시 — 03을 했다고 기록한다.
      await remember({ snsAt: Date.now() });
    } finally {
      setBusy(false);
    }
  };

  /** 원터치 상황 버튼 — 누르는 즉시 지금 채널 말투로 완성한다. */
  const pickQuick = async (next: SnsQuick) => {
    if (busy) return;
    setQuick(next);
    setTopic(SNS_QUICK_TOPICS[next]);
    setNotice(null);
    const result = localQuickSns(next, channel, shop);
    setText(result);
    setSource('local');
    setCopied(false);
    setNote('상황 버튼으로 바로 완성한 글입니다. 더할 말이 있으면 위에 적고 다시 써 보세요.');
    await remember({ snsAt: Date.now() });
  };

  const pickChannel = (next: SnsChannel) => {
    setChannel(next);
    // 상황 버튼으로 만든 글이 있으면 채널 말투가 바뀌므로 그 자리에서 다시 써 준다.
    if (quick && text) {
      const result = localQuickSns(quick, next, shop);
      setText(result);
      setSource('local');
      setCopied(false);
    }
  };

  const copy = async () => {
    if (!text.trim()) return;
    await Clipboard.setStringAsync(text);
    setNotice('SNS 글을 복사했습니다. 올릴 곳에 붙여 넣으세요.');
    setCopied(true);
  };

  /** 스레드·인스타그램은 링크를 본문에 넣지 않고 첫 댓글에 단다. */
  const copyLink = async () => {
    if (!shop?.url) return;
    await Clipboard.setStringAsync(shop.url);
    setNotice('첫 댓글에 붙여 넣을 링크를 복사했습니다.');
  };

  const share = async () => {
    if (!text.trim()) return;
    const result = await shareText(text, shop?.businessName ?? 'SNS 홍보 글');
    setNotice(result.message);
    if (result.ok) setCopied(true);
  };

  /** 바통터치 4번 — 같은 매장으로 고객 답장 화면을 연다. */
  const goReply = () => {
    nav.push({ name: 'reply', siteId: resolvedId ?? siteId });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader
        eyebrow="영업본부장"
        title="SNS 글 써 드릴게요"
        subtitle={shop ? `${shop.businessName} 기준` : '매장 정보 없이도 쓸 수 있어요'}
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

        <Text style={styles.sectionLabel}>01 올릴 곳</Text>
        <ChipGrid
          items={SNS_CHANNELS}
          keyOf={(item) => `channel-${item}`}
          testID="sns-channel-grid"
          renderItem={(item) => {
            const active = channel === item;
            return (
              <Pressable
                testID={`sns-channel-${item}`}
                accessibilityRole="button"
                accessibilityLabel={`채널 ${SNS_CHANNEL_LABELS[item]}`}
                accessibilityState={{ selected: active }}
                onPress={() => pickChannel(item)}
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
                  {SNS_CHANNEL_LABELS[item]}
                </Text>
              </Pressable>
            );
          }}
        />
        <Text style={styles.helper}>{SNS_CHANNEL_HINTS[channel]}</Text>

        <Text style={styles.sectionLabel}>02 원터치 상황 버튼</Text>
        <Text style={styles.helperTight}>누르면 지금 채널 말투로 바로 완성됩니다.</Text>
        <View style={styles.quickGrid}>
          <ChipGrid
            items={SNS_QUICKS}
            keyOf={(item) => `sns-quick-${item}`}
            testID="sns-quick-grid"
            renderItem={(item) => {
              const active = quick === item;
              return (
                <Pressable
                  testID={`sns-quick-${item}`}
                  accessibilityRole="button"
                  accessibilityLabel={`상황 버튼 ${SNS_QUICK_LABELS[item]}`}
                  accessibilityState={{ selected: active }}
                  onPress={() => void pickQuick(item)}
                  style={({ pressed }) => [
                    styles.quickChip,
                    active && styles.quickChipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons
                    name={SNS_QUICK_ICONS[item] as IconName}
                    size={19}
                    color={active ? colors.onAccent : colors.text}
                  />
                  <Text
                    style={[styles.quickChipText, active && styles.quickChipTextActive]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.82}
                  >
                    {SNS_QUICK_LABELS[item]}
                  </Text>
                </Pressable>
              );
            }}
          />
        </View>

        <Text style={styles.sectionLabel}>03 직접 쓰기 (선택)</Text>
        <TextInput
          testID="sns-topic-input"
          accessibilityLabel="홍보할 내용"
          style={styles.input}
          value={topic}
          onChangeText={(next) => {
            setTopic(next);
            if (quick) setQuick(null);
          }}
          placeholder={SNS_TOPIC_PLACEHOLDER[channel]}
          placeholderTextColor={colors.placeholder}
          multiline
          maxLength={200}
          textAlignVertical="top"
        />
        <Text style={styles.helper}>
          비워 두면 지금 매장 소개로 씁니다. 적은 말은 그대로 살립니다.
        </Text>

        {busy ? (
          <View style={styles.busyBox}>
            <DirectorLoading size={128} message="SNS 글을 쓰고 있어요…" testID="director-loading" />
          </View>
        ) : (
          <Pressable
            testID="sns-write-button"
            accessibilityLabel="SNS 글 써 주기"
            onPress={() => void write()}
            style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
          >
            <Ionicons name="sparkles-outline" size={22} color={colors.onAccent} />
            <Text style={styles.primaryText}>SNS 글 써 주기</Text>
          </Pressable>
        )}

        {text ? (
          <View style={styles.resultBlock}>
            <Text style={styles.sectionLabel}>04 완성된 글</Text>
            <Text testID="sns-result" style={styles.resultText} selectable>
              {text}
            </Text>
            <Text style={styles.helper}>
              {source === 'auto'
                ? 'AI가 다듬은 글입니다. 그대로 올려도 되고, 말투는 고쳐도 됩니다.'
                : '적어 주신 내용 그대로 만든 글입니다. 그대로 올려도 됩니다.'}
            </Text>
            {note ? <Text style={styles.helper}>{note}</Text> : null}
            <Pressable
              testID="sns-copy"
              accessibilityLabel="글 복사"
              onPress={() => void copy()}
              style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
            >
              <Ionicons name="copy-outline" size={22} color={colors.onAccent} />
              <Text style={styles.primaryText}>글 복사</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="공유하기"
              onPress={() => void share()}
              style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
            >
              <Ionicons name="share-outline" size={22} color={colors.text} />
              <Text style={styles.secondaryText}>공유하기</Text>
            </Pressable>
          </View>
        ) : null}

        {text && (channel === 'thread' || channel === 'instagram') ? (
          <View style={styles.commentBox} testID="sns-first-comment">
            <View style={styles.commentHead}>
              <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.textMuted} />
              <Text style={styles.commentTitle}>첫 댓글(고정 댓글)에 달 링크</Text>
            </View>
            <Text style={styles.commentUrl} selectable numberOfLines={2}>
              {shop?.url ?? '아직 링크가 없습니다. 01에서 매장 광고페이지를 만들면 생깁니다.'}
            </Text>
            <Pressable
              testID="sns-copy-link"
              accessibilityLabel="첫 댓글 링크 복사"
              onPress={() => void copyLink()}
              disabled={!shop?.url}
              style={({ pressed }) => [
                styles.secondary,
                pressed && styles.pressed,
                !shop?.url && styles.disabled,
              ]}
            >
              <Ionicons name="link-outline" size={22} color={colors.text} />
              <Text style={styles.secondaryText}>첫 댓글 링크 복사</Text>
            </Pressable>
            <Text style={styles.helper}>
              본문을 올린 뒤 첫 댓글에 붙여 넣고 고정해 두면 손님이 바로 누를 수 있습니다.
            </Text>
          </View>
        ) : null}

        {text && copied ? (
          <BatonButton
            step={4}
            label="고객·리뷰 답장 준비하기"
            testID="baton-step4"
            onPress={goReply}
          />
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
  chip: {
    width: '100%',
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { ...typeScale.chip, color: colors.text },
  chipTextActive: { color: colors.onAccent },
  quickGrid: { marginTop: 2 },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 8,
    width: '100%',
    minHeight: 56,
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
    minHeight: 96,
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
  commentBox: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    gap: 6,
  },
  commentHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  commentTitle: { fontSize: 15.5, fontWeight: '700', color: colors.text },
  commentUrl: { fontSize: 15.5, color: colors.textMuted, lineHeight: 22 },
  disabled: { opacity: 0.4 },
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
