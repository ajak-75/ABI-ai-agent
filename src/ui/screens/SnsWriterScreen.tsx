import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { shareText } from '../../docs/export';
import { splitLegacySalesPages } from '../../docs/legacySites';
import { parseMenuItems } from '../../docs/salesTemplate';
import { buildSnsDrafts } from '../../docs/snsDrafts';
import type { SnsDraft } from '../../docs/snsDrafts';
import { getStore } from '../../store';
import type { DocumentMeta, VaultDocument } from '../../store/types';
import { colors, fitHeadlineSize, fonts, v6Type } from '../../theme';
import { BackHeader } from '../components/BackHeader';
import { DirectorCharacter } from '../components/DirectorCharacter';
import { FlowHeader } from '../components/FlowHeader';
import { useApp } from '../AppContext';
import { keepAll, keepAllSkipUrls } from '../keepAll';
import { useAppNav } from '../navigation';

interface SnsWriterScreenProps {
  siteId?: string;
  /** true면 3페이지(03 / 03) 로 흐름 안에 들어간다 — FlowHeader + 본부장 안내. */
  embedded?: boolean;
  onBack?: () => void;
  onReply?: () => void;
  onHome?: () => void;
}

/** 저장된 광고페이지 문서에서 홍보 글에 쓸 사실만 꺼낸다 (지어내지 않는다). */
function shopFactsOf(doc: VaultDocument | null) {
  if (!doc) return null;
  const meta = doc.meta;
  const products = parseMenuItems(meta.menu ?? '')
    .slice(0, 3)
    .map((item) => [item.name, item.price ?? ''].filter(Boolean).join(' '));
  return {
    businessName: meta.businessName ?? doc.title,
    tagline: meta.tagline ?? '',
    strengths: meta.strengths ?? [],
    phone: meta.phone ?? '',
    url: meta.siteUrl ?? null,
    hours: meta.hours ?? '',
    tone: meta.tone,
    products: products.length > 0 ? products : undefined,
  };
}

const DIRECTOR_LINE = '2페이지 보냈다면, 이제 오늘 올릴 인스타·당근 글도 바로 써 드릴게요!';

/**
 * 03 / 03 — 3페이지 · SNS 글 쓰기 (v7.1 정식 승격).
 *
 * 1페이지 5문답에서 사장님이 실제로 적은 답만으로 당근 · 인스타그램 · 네이버 플레이스/블로그
 * 글 초안을 한 번에 만들고, 카드마다 [복사] 한 번으로 클립보드에 담는다.
 * 건너뛴 항목은 지어내지 않는다(빈 값은 빈 대로 — 없는 메뉴·가격·시간 0).
 * 흐름 밖(고객 답장 등)에서 열릴 때는 BackHeader 로 단독 화면처럼 보인다.
 */
export function SnsWriterScreen({ siteId, embedded = false, onBack, onReply, onHome }: SnsWriterScreenProps) {
  const nav = useAppNav();
  const { bumpVersion } = useApp();
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const [doc, setDoc] = useState<VaultDocument | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [topic, setTopic] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // v7.1 — '3페이지 · SNS 글 쓰기' 한 줄(약 9.3em). 320에서도 '쓰기'가 혼자 떨어지지 않게 폭에 맞춘다.
  const headlineSize = fitHeadlineSize(windowWidth, fontScale, 9.4, 32, 21);
  const headlineLine = Math.round(headlineSize * 1.26);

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
      if (cancelled) return;
      setDoc(found);
      setLoaded(true);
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

  const facts = useMemo(() => shopFactsOf(doc), [doc]);
  const drafts: SnsDraft[] = useMemo(() => buildSnsDrafts(facts, topic), [facts, topic]);

  /** 이 매장 문서에 진행 상태를 적어 둔다 (첫 화면의 진행 표시가 읽는다). */
  const remember = async (patch: Partial<DocumentMeta>) => {
    const target = doc?.id ?? siteId;
    if (!target) return;
    const store = await getStore();
    const found = await store.getDocument(target);
    if (!found) return;
    const updated = await store.updateDocument(target, { meta: { ...found.meta, ...patch } });
    if (updated) setDoc(updated);
    bumpVersion();
  };

  const copyDraft = async (draft: SnsDraft) => {
    if (!draft.text.trim()) return;
    try {
      await Clipboard.setStringAsync(draft.text);
    } catch {
      setNotice('글을 복사하지 못했습니다. 글을 길게 눌러 직접 복사해 주세요.');
      return;
    }
    setCopied(draft.channel);
    setNotice(`${draft.label} 글을 복사했습니다. 올릴 곳에 붙여 넣으세요.`);
    await remember({ snsAt: Date.now() });
  };

  const copyLink = async () => {
    if (!facts?.url) return;
    try {
      await Clipboard.setStringAsync(facts.url);
    } catch {
      return;
    }
    setNotice('첫 댓글에 붙여 넣을 링크를 복사했습니다.');
  };

  const shareDraft = async (draft: SnsDraft) => {
    if (!draft.text.trim()) return;
    const result = await shareText(draft.text, facts?.businessName ?? 'SNS 홍보 글');
    setNotice(result.message);
  };

  const goReply = () => {
    if (onReply) onReply();
    else nav.push({ name: 'reply', siteId: doc?.id ?? siteId });
  };

  const body = (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      testID="v71-sns-screen"
    >
      {notice ? (
        <View style={styles.noticeBar}>
          <Text style={styles.noticeText} testID="v71-sns-notice">
            {keepAll(notice)}
          </Text>
        </View>
      ) : null}

      {!loaded ? null : !facts ? (
        <View style={styles.emptyBox} testID="v71-sns-empty">
          <Text style={styles.emptyText}>
            {keepAll('아직 만든 광고페이지가 없어요.\n1페이지에서 광고페이지를 먼저 만들면 그 답으로 SNS 글을 써 드려요.')}
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.shopBand}>
            <Text style={styles.shopLabel}>1페이지 답 그대로 · {facts.businessName}</Text>
            {facts.hours ? <Text style={styles.shopMeta}>{facts.hours}</Text> : null}
          </View>

          <Text style={styles.fieldLabel}>오늘 알릴 내용 (선택)</Text>
          <TextInput
            testID="sns-topic-input"
            accessibilityLabel="오늘 알릴 내용"
            style={styles.topicInput}
            value={topic}
            onChangeText={setTopic}
            placeholder="예: 이번 주말 새 메뉴 나왔어요 (비워 두면 가게 소개로 써요)"
            placeholderTextColor={colors.placeholder}
            maxLength={80}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
          />

          {drafts.map((draft, index) => {
            const isCopied = copied === draft.channel;
            return (
              <View key={draft.channel} style={styles.draftCard} testID={`v71-sns-draft-${draft.channel}`}>
                <View style={styles.draftHead}>
                  <Text style={styles.draftNo}>{`0${index + 1}`}</Text>
                  <Text style={styles.draftLabel}>{draft.label}</Text>
                </View>
                <Text style={styles.draftHint}>{keepAll(draft.hint)}</Text>
                <Text
                  testID={`v71-sns-text-${draft.channel}`}
                  style={styles.draftText}
                  selectable
                >
                  {keepAllSkipUrls(draft.text)}
                </Text>
                <View style={styles.draftActions}>
                  <Pressable
                    testID={`v71-sns-copy-${draft.channel}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${draft.label} 글 복사`}
                    accessibilityLiveRegion="polite"
                    onPress={() => void copyDraft(draft)}
                    style={({ pressed }) => [
                      styles.copyBtn,
                      isCopied && styles.copyBtnDone,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons name={isCopied ? 'checkmark' : 'copy-outline'} size={18} color={colors.onAccent} />
                    <Text style={styles.copyBtnText}>{isCopied ? '복사됨 ✓' : '이 글 복사'}</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${draft.label} 글 공유`}
                    onPress={() => void shareDraft(draft)}
                    style={({ pressed }) => [styles.shareBtn, pressed && styles.pressed]}
                  >
                    <Ionicons name="share-outline" size={18} color={colors.text} />
                    <Text style={styles.shareBtnText}>공유</Text>
                  </Pressable>
                </View>
                {draft.channel === 'instagram' ? (
                  <Pressable
                    testID="sns-copy-link"
                    accessibilityRole="button"
                    accessibilityLabel="첫 댓글 링크 복사"
                    onPress={() => void copyLink()}
                    disabled={!facts.url}
                    style={({ pressed }) => [
                      styles.commentLink,
                      pressed && styles.pressed,
                      !facts.url && styles.disabled,
                    ]}
                  >
                    <Ionicons name="link-outline" size={16} color={colors.textMuted} />
                    <Text style={styles.commentLinkText}>
                      {keepAll(
                        facts.url ? '첫 댓글(고정 댓글)에 달 링크 복사' : '링크는 광고페이지를 만들면 생겨요'
                      )}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })}

          <Text style={styles.note}>
            {keepAll('적어 주신 답만 들어가요. 안 적은 메뉴·가격·영업시간은 지어내지 않아요.')}
          </Text>

          <Pressable
            testID="v6-step3-reply"
            accessibilityRole="button"
            accessibilityLabel="고객 답장도 쓰기"
            onPress={goReply}
            hitSlop={6}
            style={({ pressed }) => [styles.replyLink, pressed && styles.pressed]}
          >
            <Text style={styles.replyLinkText}>고객 답장도 쓰기</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.textMuted} />
          </Pressable>
        </>
      )}

      {embedded ? null : (
        <Pressable
          accessibilityLabel="첫 화면으로"
          onPress={() => (onHome ? onHome() : nav.reset())}
          style={({ pressed }) => [styles.homeLink, pressed && styles.pressed]}
        >
          <Ionicons name="arrow-back" size={20} color={colors.textMuted} />
          <Text style={styles.homeLinkLabel}>첫 화면으로</Text>
        </Pressable>
      )}
    </ScrollView>
  );

  if (embedded) {
    return (
      <View style={styles.screen}>
        <FlowHeader stepLabel="03 / 03" onBack={onBack} />
        <View style={styles.directorRow}>
          <DirectorCharacter size={62} accessibilityLabel="전담 영업 본부장 캐릭터" testID="v71-sns-director" />
          <View style={styles.speech}>
            <Text style={styles.speechText} testID="v71-sns-director-line">
              {keepAll(DIRECTOR_LINE)}
            </Text>
          </View>
        </View>
        <View style={styles.headlineWrap}>
          <Text
            style={[styles.headline, { fontSize: headlineSize, lineHeight: headlineLine }]}
            testID="v71-sns-headline"
          >
            {keepAll('3페이지 · SNS 글 쓰기')}
          </Text>
        </View>
        {body}
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader
        eyebrow="영업본부장"
        title="SNS 글 써 드릴게요"
        subtitle={facts ? `${facts.businessName} 기준` : '매장 정보 없이도 쓸 수 있어요'}
        onBack={onBack ?? nav.back}
      />
      {body}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 28, paddingTop: 12, paddingBottom: 44 },
  directorRow: {
    marginTop: 14,
    marginHorizontal: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  speech: { flex: 1, minWidth: 0, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.band },
  speechText: { fontFamily: fonts.sansBold, fontSize: 15, lineHeight: 22, letterSpacing: -0.2, color: colors.text },
  headlineWrap: { paddingHorizontal: 28 },
  headline: { ...v6Type.headline, marginTop: 16, letterSpacing: -0.6 },
  noticeBar: {
    marginTop: 4,
    marginBottom: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: colors.successSoft,
  },
  noticeText: { fontFamily: fonts.sansBold, fontSize: 14.5, lineHeight: 21, color: colors.success, textAlign: 'center' },
  emptyBox: { marginTop: 24, padding: 20, borderRadius: 12, backgroundColor: colors.surfaceMuted },
  emptyText: { fontFamily: fonts.sans, fontSize: 15.5, lineHeight: 24, color: colors.textMuted, textAlign: 'center' },
  shopBand: {
    marginTop: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: colors.surfaceMuted,
    gap: 2,
  },
  shopLabel: { fontFamily: fonts.sansBold, fontSize: 14.5, lineHeight: 21, color: colors.text },
  shopMeta: { fontFamily: fonts.sans, fontSize: 13.5, lineHeight: 19, color: colors.textMuted },
  fieldLabel: { marginTop: 18, fontFamily: fonts.sansBold, fontSize: 16.5, letterSpacing: -0.2, color: colors.text },
  topicInput: {
    height: 52,
    marginTop: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.field,
    fontFamily: fonts.sans,
    fontSize: 16,
    color: colors.text,
  },
  draftCard: {
    marginTop: 14,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  draftHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  draftNo: { fontFamily: fonts.sansBold, fontSize: 12.5, letterSpacing: 0.5, color: colors.accent },
  draftLabel: { fontFamily: fonts.sansBold, fontSize: 18, letterSpacing: -0.3, color: colors.text },
  draftHint: { marginTop: 2, fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.textMuted },
  draftText: {
    marginTop: 10,
    padding: 12,
    borderRadius: 8,
    backgroundColor: colors.surfaceMuted,
    fontFamily: fonts.sans,
    fontSize: 15.5,
    lineHeight: 25,
    color: colors.text,
  },
  draftActions: { marginTop: 10, flexDirection: 'row', gap: 8 },
  copyBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: 8,
    backgroundColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  copyBtnDone: { backgroundColor: colors.success },
  copyBtnText: { fontFamily: fonts.sansBold, fontSize: 16, color: colors.onAccent, letterSpacing: -0.2 },
  shareBtn: {
    minHeight: 50,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.field,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  shareBtnText: { fontFamily: fonts.sansBold, fontSize: 15, color: colors.text },
  commentLink: {
    marginTop: 10,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  commentLinkText: { flex: 1, fontFamily: fonts.sans, fontSize: 13.5, lineHeight: 19, color: colors.textMuted },
  disabled: { opacity: 0.45 },
  note: { marginTop: 14, fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.textMuted },
  replyLink: { marginTop: 10, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 10, paddingHorizontal: 10 },
  replyLinkText: { fontFamily: fonts.sans, fontSize: 14.5, color: colors.textMuted },
  homeLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 16, minHeight: 52 },
  homeLinkLabel: { fontFamily: fonts.sansBold, fontSize: 16, color: colors.textMuted },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
});
