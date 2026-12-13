import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { printHtml, saveImage, shareHtmlFile, shareImage, shareText } from '../../docs/export';
import { generateGreeting, composeShareText, localGreeting } from '../../docs/greeting';
import { prettyUrl, publishSalesSite } from '../../docs/hosting';
import type { PromoCardData } from '../../docs/promoCard';
import { salesToneStyle } from '../../docs/salesTemplate';
import type { SalesCopy, SalesSiteInput } from '../../docs/salesTemplate';
import { getStore, formatRelativeTime } from '../../store';
import type { DocumentMeta, VaultDocument } from '../../store/types';
import { SALES_TONE_LABELS } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { confirmAction } from '../confirm';
import { useApp } from '../AppContext';
import { BackHeader } from '../components/BackHeader';
import { HtmlFrame } from '../components/HtmlFrame';
import { renderPromoCard } from '../components/PromoCardHost';
import { useAppNav } from '../navigation';

type LinkState =
  | { status: 'publishing' }
  | { status: 'live'; url: string }
  | { status: 'failed'; message: string };

/** Rebuilds what the builder gave us, so the greeting can be rewritten later. */
function inputFromMeta(meta: DocumentMeta, title: string): SalesSiteInput {
  return {
    businessName: meta.businessName ?? title,
    tagline: meta.tagline ?? '',
    strengths: meta.strengths ?? [],
    phone: meta.phone ?? '',
    kakao: meta.kakao ?? '',
    naver: meta.naver ?? '',
    booking: meta.booking ?? '',
    tone: meta.tone ?? 'store',
  };
}

function copyFromMeta(meta: DocumentMeta, title: string): SalesCopy {
  const saved = meta.salesCopy;
  if (saved) return saved;
  return {
    headline: meta.businessName ?? title,
    tagline: meta.tagline ?? '',
    intro: '',
    strengths: (meta.strengths ?? []).map((item) => ({ title: item, body: '' })),
    closing: '',
  };
}

/**
 * 발송 키트 (v4.2).
 *
 * 손님에게 보낼 순서 그대로 한 화면에 담았다.
 *   01 실제 홈페이지 링크 — 복사 / 열어보기
 *   02 손님용 인사말 — 수정 가능 / 인사말+링크 복사 / 카톡·문자 공유
 *   03 홍보 카드 이미지 — 공유 / 저장
 *   04 홈페이지 미리보기 + 보조 수단(HTML 파일·코드·PDF)
 */
export function SalesSiteScreen({ siteId }: { siteId: string }) {
  const nav = useAppNav();
  const { bumpVersion } = useApp();
  const [site, setSite] = useState<VaultDocument | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [link, setLink] = useState<LinkState>({ status: 'publishing' });
  const [greeting, setGreeting] = useState('');
  const [card, setCard] = useState<string | null>(null);
  const [cardBusy, setCardBusy] = useState(false);
  const [busy, setBusy] = useState(false);

  const publishing = useRef(false);
  const cardJob = useRef(0);
  const savedRef = useRef<VaultDocument | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const store = await getStore();
        const found = await store.getDocument(siteId);
        if (cancelled) return;
        if (!found || found.kind !== 'sales_page') {
          setError('영업 사이트를 찾지 못했습니다. 보관함에서 지워졌을 수 있습니다.');
          return;
        }
        setSite(found);
        savedRef.current = found;
        const input = inputFromMeta(found.meta, found.title);
        const copy = copyFromMeta(found.meta, found.title);
        const initial = found.meta.greeting?.trim() || localGreeting(input, copy);
        setGreeting(initial);
        if (!found.meta.siteUrl) setLink({ status: 'publishing' });
        else if (found.meta.needsPublish) setLink({ status: 'publishing' });
        else setLink({ status: 'live', url: found.meta.siteUrl });
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : '영업 사이트를 불러오지 못했습니다.');
        }
      }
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

  const patchMeta = useCallback(
    async (patch: Partial<DocumentMeta>): Promise<VaultDocument | null> => {
      const current = savedRef.current;
      if (!current) return null;
      const store = await getStore();
      const next = await store.updateDocument(current.id, {
        meta: { ...current.meta, ...patch },
      });
      if (next) {
        savedRef.current = next;
        setSite(next);
      }
      return next;
    },
    []
  );

  /** Draws the promo card and (quietly) uses it as the link preview image. */
  const refreshCard = useCallback(
    async (doc: VaultDocument, url: string | null) => {
      cardJob.current += 1;
      const job = cardJob.current;
      setCardBusy(true);
      const meta = doc.meta;
      const input = inputFromMeta(meta, doc.title);
      const copy = copyFromMeta(meta, doc.title);
      const tone = salesToneStyle(input.tone);
      const data: PromoCardData = {
        businessName: copy.headline || input.businessName,
        tagline: copy.tagline || input.tagline,
        kicker: tone.kicker,
        strengths: copy.strengths.map((item) => item.title).filter(Boolean).slice(0, 3),
        phone: input.phone,
        link: url ? prettyUrl(url) : '',
        accent: tone.accent,
        accentInk: tone.accentInk,
        photo: meta.photo ?? null,
      };
      const image = await renderPromoCard(data);
      if (job !== cardJob.current) return;
      setCard(image);
      setCardBusy(false);
      if (image && url) {
        const stamp = `${doc.updatedAt}:${meta.photo ? meta.photo.length : 0}`;
        if (meta.coverStamp !== stamp && meta.hostId && meta.hostKey) {
          const result = await publishSalesSite({
            html: doc.html,
            cover: image,
            hostId: meta.hostId,
            hostKey: meta.hostKey,
          });
          if (result.ok) await patchMeta({ coverStamp: stamp });
        }
      }
    },
    [patchMeta]
  );

  /** Puts the page on the real host — first time (POST) or as an update (PUT). */
  const publish = useCallback(
    async (doc: VaultDocument) => {
      if (publishing.current) return;
      publishing.current = true;
      setLink({ status: 'publishing' });
      try {
        let result = await publishSalesSite({
          html: doc.html,
          hostId: doc.meta.hostId,
          hostKey: doc.meta.hostKey,
        });

        // The old link was deleted or belongs to another key — issue a new one
        // instead of leaving the owner with a dead address.
        if (!result.ok && (result.code === 'forbidden' || result.code === 'not_found')) {
          result = await publishSalesSite({ html: doc.html });
        }

        if (result.ok) {
          const updated = await patchMeta({
            siteUrl: result.url,
            hostId: result.id,
            hostKey: result.key ?? doc.meta.hostKey,
            needsPublish: false,
            publishedAt: result.updatedAt,
            coverStamp: undefined,
          });
          bumpVersion();
          setLink({ status: 'live', url: result.url });
          if (updated) await refreshCard(updated, result.url);
        } else {
          setLink({ status: 'failed', message: result.message });
        }
      } finally {
        publishing.current = false;
      }
    },
    [bumpVersion, patchMeta, refreshCard]
  );

  // A greeting the owner never touched is regenerated with the AI brain once.
  useEffect(() => {
    const doc = site;
    if (!doc || doc.meta.greeting?.trim()) return;
    let cancelled = false;
    void (async () => {
      const input = inputFromMeta(doc.meta, doc.title);
      const copy = copyFromMeta(doc.meta, doc.title);
      const result = await generateGreeting(input, copy);
      if (cancelled) return;
      setGreeting(result.text);
      await patchMeta({ greeting: result.text, greetingSource: result.source });
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [site?.id]);

  // First paint: publish if needed, then draw the card with the real link.
  const bootedRef = useRef<string | null>(null);
  useEffect(() => {
    const doc = site;
    if (!doc || bootedRef.current === doc.id) return;
    bootedRef.current = doc.id;
    void (async () => {
      if (doc.meta.siteUrl && !doc.meta.needsPublish) {
        setLink({ status: 'live', url: doc.meta.siteUrl });
        await refreshCard(doc, doc.meta.siteUrl);
      } else {
        await publish(doc);
      }
    })();
  }, [site, publish, refreshCard]);

  const saveGreeting = async () => {
    const doc = savedRef.current;
    if (!doc) return;
    if ((doc.meta.greeting ?? '') === greeting) return;
    await patchMeta({ greeting });
  };

  const toggleFavorite = async () => {
    const doc = savedRef.current;
    if (!doc) return;
    const store = await getStore();
    const next = await store.updateDocument(doc.id, { favorite: !doc.favorite });
    if (next) {
      savedRef.current = next;
      setSite(next);
    }
    bumpVersion();
    setNotice(next?.favorite ? '즐겨찾기에 저장했습니다.' : '즐겨찾기를 해제했습니다.');
  };

  const url = link.status === 'live' ? link.url : savedRef.current?.meta.siteUrl ?? null;

  const copyLink = async () => {
    if (!url) return;
    await Clipboard.setStringAsync(url);
    setNotice('홈페이지 링크를 복사했습니다.');
  };

  const openLink = async () => {
    if (!url) return;
    const supported = await Linking.canOpenURL(url).catch(() => false);
    if (!supported) {
      setNotice('이 기기에서 링크를 열 수 없습니다.');
      return;
    }
    await Linking.openURL(url).catch(() => setNotice('링크를 열지 못했습니다.'));
  };

  const shareMessage = async () => {
    if (!url) {
      setNotice('먼저 링크를 발급해 주세요.');
      return;
    }
    await saveGreeting();
    const text = composeShareText(greeting, url);
    const result = await shareText(text, savedRef.current?.title ?? '가게 안내');
    setNotice(result.message);
  };

  const copyGreeting = async () => {
    await saveGreeting();
    const text = composeShareText(greeting, url);
    await Clipboard.setStringAsync(text);
    setNotice(url ? '인사말과 링크를 함께 복사했습니다.' : '인사말을 복사했습니다. 링크는 발급 후 함께 복사됩니다.');
  };

  const shareCard = async () => {
    if (!card || busy) return;
    setBusy(true);
    const result = await shareImage(card, savedRef.current?.title ?? '가게 카드', savedRef.current?.title ?? '홍보 카드');
    setNotice(result.message);
    setBusy(false);
  };

  const storeCard = async () => {
    if (!card || busy) return;
    setBusy(true);
    const result = await saveImage(card, savedRef.current?.title ?? '가게 카드');
    setNotice(result.message);
    setBusy(false);
  };

  const shareFile = async () => {
    const doc = savedRef.current;
    if (!doc || busy) return;
    setBusy(true);
    const result = await shareHtmlFile(doc.html, doc.title, doc.title);
    setNotice(result.message);
    setBusy(false);
  };

  const copyCode = async () => {
    const doc = savedRef.current;
    if (!doc) return;
    await Clipboard.setStringAsync(doc.html);
    setNotice('HTML 코드를 복사했습니다.');
  };

  const print = async () => {
    const doc = savedRef.current;
    if (!doc || busy) return;
    setBusy(true);
    const result = await printHtml(doc.html, doc.title);
    setNotice(result.message);
    setBusy(false);
  };

  const edit = () => {
    if (!site) return;
    // 수정 화면이 끝나면 새 결과 화면 하나만 남도록 replace — 뒤로 가면
    // 목록/첫 탭으로 돌아가고, 고치기 전 화면이 겹쳐 보이지 않는다.
    nav.replace({ name: 'salesBuilder', siteId: site.id });
  };

  const remove = () => {
    if (!site) return;
    confirmAction(
      { title: '이 영업 사이트를 지울까요?', message: site.title, confirmLabel: '지우기' },
      () => {
        void (async () => {
          const store = await getStore();
          await store.deleteDocument(site.id);
          bumpVersion();
          nav.back();
        })();
      }
    );
  };

  const retryPublish = () => {
    const doc = savedRef.current;
    if (!doc) return;
    void publish(doc);
  };

  const toneLabel = site?.meta.tone ? SALES_TONE_LABELS[site.meta.tone] : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader
        eyebrow="ABI 영업본부장"
        title={site?.title ?? '영업 사이트'}
        subtitle={
          site
            ? `${toneLabel ? `${toneLabel} · ` : ''}${
                site.meta.generatedBy === 'auto' ? 'AI 작성' : '내용 그대로'
              } · ${formatRelativeTime(site.updatedAt)}`
            : undefined
        }
        onBack={nav.back}
        right={
          <>
            <Pressable
              accessibilityLabel="영업 사이트 수정"
              onPress={edit}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Ionicons name="pencil-outline" size={16} color={colors.textMuted} />
            </Pressable>
            <Pressable
              accessibilityLabel="즐겨찾기"
              onPress={() => void toggleFavorite()}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Ionicons
                name={site?.favorite ? 'star' : 'star-outline'}
                size={16}
                color={site?.favorite ? colors.warning : colors.textMuted}
              />
            </Pressable>
            <Pressable
              accessibilityLabel="영업 사이트 삭제"
              onPress={remove}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Ionicons name="trash-outline" size={15} color={colors.textMuted} />
            </Pressable>
          </>
        }
      />

      {!site ? (
        <View style={styles.center}>
          <Text style={styles.error}>{error ?? '영업 사이트를 불러오는 중…'}</Text>
        </View>
      ) : (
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

          {/* 01 — 실제 링크 */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>01 · 홈페이지 링크</Text>
            {link.status === 'live' ? (
              <>
                <Text testID="sales-site-url" style={styles.urlText} selectable>
                  {prettyUrl(link.url)}
                </Text>
                <Text style={styles.helper}>
                  이 주소를 문자·카톡에 붙이면 손님 폰에서 바로 열립니다.
                </Text>
              </>
            ) : link.status === 'publishing' ? (
              <View style={styles.statusRow}>
                <ActivityIndicator size="small" color={colors.textMuted} />
                <Text style={styles.statusText}>실제 링크를 발급하고 있어요…</Text>
              </View>
            ) : (
              <>
                <Text style={styles.failText}>{link.message}</Text>
                <Pressable
                  accessibilityLabel="링크 발급(다시 시도)"
                  onPress={retryPublish}
                  style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
                >
                  <Ionicons name="refresh" size={14} color={colors.onAccent} />
                  <Text style={styles.retryLabel}>링크 발급(다시 시도)</Text>
                </Pressable>
                <Text style={styles.helper}>
                  홈페이지 내용과 인사말은 기기에 저장돼 있습니다. 연결되면 다시 발급됩니다.
                </Text>
              </>
            )}

            <View style={styles.buttonRow}>
              <Pressable
                accessibilityLabel="링크 복사"
                onPress={() => void copyLink()}
                disabled={!url}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  pressed && styles.pressed,
                  !url && styles.disabled,
                ]}
              >
                <Ionicons name="copy-outline" size={14} color={colors.text} />
                <Text style={styles.secondaryLabel}>링크 복사</Text>
              </Pressable>
              <Pressable
                accessibilityLabel="링크 열어보기"
                onPress={() => void openLink()}
                disabled={!url}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  pressed && styles.pressed,
                  !url && styles.disabled,
                ]}
              >
                <Ionicons name="open-outline" size={14} color={colors.text} />
                <Text style={styles.secondaryLabel}>열어보기</Text>
              </Pressable>
            </View>
          </View>

          {/* 02 — 손님용 인사말 */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>02 · 손님께 보낼 인사말</Text>
            <TextInput
              accessibilityLabel="손님용 인사말"
              style={styles.greetingInput}
              value={greeting}
              onChangeText={setGreeting}
              onBlur={() => void saveGreeting()}
              multiline
              textAlignVertical="top"
              maxLength={500}
            />
            <Text style={styles.helper}>
              그대로 보내도 되고, 말투는 고쳐도 됩니다. 복사하면 아래 링크가 함께 붙습니다.
            </Text>
            <View style={styles.buttonRow}>
              <Pressable
                accessibilityLabel="인사말+링크 복사"
                onPress={() => void copyGreeting()}
                style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
              >
                <Ionicons name="copy" size={14} color={colors.onAccent} />
                <Text style={styles.primaryLabel}>인사말+링크 복사</Text>
              </Pressable>
              <Pressable
                accessibilityLabel="카톡·문자 공유"
                onPress={() => void shareMessage()}
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
              >
                <Ionicons name="paper-plane-outline" size={14} color={colors.text} />
                <Text style={styles.secondaryLabel}>카톡·문자</Text>
              </Pressable>
            </View>
          </View>

          {/* 03 — 홍보 카드 */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>03 · 홍보 카드 이미지</Text>
            {card ? (
              <Image
                testID="sales-card-image"
                source={{ uri: card }}
                style={styles.cardImage}
                resizeMode="contain"
              />
            ) : (
              <View style={[styles.cardImage, styles.cardPlaceholder]}>
                {cardBusy ? (
                  <>
                    <ActivityIndicator size="small" color={colors.textMuted} />
                    <Text style={styles.statusText}>카드를 그리고 있어요…</Text>
                  </>
                ) : (
                  <Text style={styles.statusText}>카드를 준비하지 못했습니다.</Text>
                )}
              </View>
            )}
            <Text style={styles.helper}>
              손님 문자·카톡에 사진처럼 보낼 수 있는 카드입니다. 링크 미리보기 이미지로도 쓰입니다.
            </Text>
            <View style={styles.buttonRow}>
              <Pressable
                accessibilityLabel="이미지 공유"
                onPress={() => void shareCard()}
                disabled={!card || busy}
                style={({ pressed }) => [
                  styles.primaryButton,
                  pressed && styles.pressed,
                  (!card || busy) && styles.disabled,
                ]}
              >
                <Ionicons name="share-outline" size={14} color={colors.onAccent} />
                <Text style={styles.primaryLabel}>이미지 공유</Text>
              </Pressable>
              <Pressable
                accessibilityLabel="이미지 저장"
                onPress={() => void storeCard()}
                disabled={!card || busy}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  pressed && styles.pressed,
                  (!card || busy) && styles.disabled,
                ]}
              >
                <Ionicons name="download-outline" size={14} color={colors.text} />
                <Text style={styles.secondaryLabel}>이미지 저장</Text>
              </Pressable>
            </View>
          </View>

          {/* 04 — 미리보기 + 보조 */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>04 · 홈페이지 미리보기</Text>
            <View style={styles.frameWrap}>
              <HtmlFrame html={site.html} testID="sales-site-frame" openLinksExternally />
            </View>
            <View style={styles.actionRow}>
              <Pressable
                accessibilityLabel="HTML 파일 공유"
                onPress={() => void shareFile()}
                style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
              >
                <Ionicons name="share-outline" size={13} color={colors.textMuted} />
                <Text style={styles.actionLabel}>HTML 파일</Text>
              </Pressable>
              <Pressable
                accessibilityLabel="HTML 코드 복사"
                onPress={() => void copyCode()}
                style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
              >
                <Ionicons name="copy-outline" size={13} color={colors.textMuted} />
                <Text style={styles.actionLabel}>코드 복사</Text>
              </Pressable>
              <Pressable
                accessibilityLabel="PDF 인쇄"
                onPress={() => void print()}
                style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
              >
                <Ionicons name="print-outline" size={13} color={colors.textMuted} />
                <Text style={styles.actionLabel}>PDF·인쇄</Text>
              </Pressable>
              {busy ? <ActivityIndicator size="small" color={colors.textMuted} /> : null}
            </View>
          </View>

          <View style={{ height: spacing.xxl }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  content: { paddingBottom: spacing.xxl },
  error: { fontSize: 12.5, lineHeight: 19, color: colors.danger, textAlign: 'center' },
  iconButton: { width: 28, height: 32, alignItems: 'center', justifyContent: 'center' },
  noticeBar: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.md,
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.successSoft,
  },
  noticeText: { fontSize: 11, fontWeight: '600', color: colors.success, textAlign: 'center' },
  section: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  sectionLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  urlText: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.1,
    color: colors.text,
    lineHeight: 22,
  },
  helper: {
    marginTop: 6,
    fontSize: 10.5,
    lineHeight: 16,
    color: colors.textFaint,
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 4 },
  statusText: { fontSize: 12, color: colors.textMuted },
  failText: { fontSize: 12, lineHeight: 18, color: colors.danger },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.sm,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  retryLabel: { fontSize: 12.5, fontWeight: '700', color: colors.onAccent },
  buttonRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  primaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  primaryLabel: { fontSize: 12.5, fontWeight: '700', color: colors.onAccent },
  secondaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  secondaryLabel: { fontSize: 12.5, fontWeight: '600', color: colors.text },
  disabled: { opacity: 0.35 },
  greetingInput: {
    minHeight: 132,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 13.5,
    lineHeight: 21,
    color: colors.text,
  },
  cardImage: {
    width: '100%',
    aspectRatio: 0.8,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  cardPlaceholder: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  frameWrap: {
    height: 420,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.md,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  actionPressed: { backgroundColor: colors.surfaceMuted },
  actionLabel: { fontSize: 10.5, fontWeight: '600', letterSpacing: 0.1, color: colors.text },
  pressed: { opacity: 0.7 },
});
