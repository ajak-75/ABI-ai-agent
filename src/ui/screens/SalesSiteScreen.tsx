import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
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

import { saveImage, shareImage, shareText } from '../../docs/export';
import { generateGreeting, composeShareText, localGreeting } from '../../docs/greeting';
import { publishSalesSite } from '../../docs/hosting';
import type { PromoCardData } from '../../docs/promoCard';
import { resolveSalesPhoto, salesKickerFor, salesToneStyle, storeSubtypeOf } from '../../docs/salesTemplate';
import type { SalesCopy, SalesSiteInput } from '../../docs/salesTemplate';
import { getStore, formatRelativeTime } from '../../store';
import type { DocumentMeta, VaultDocument } from '../../store/types';
import { SALES_TONE_LABELS } from '../../store/types';
import { colors, radius, spacing, typeScale } from '../../theme';
import { confirmAction } from '../confirm';
import { useApp } from '../AppContext';
import { BackHeader } from '../components/BackHeader';
import { BatonButton } from '../components/BatonButton';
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
    hours: meta.hours ?? '',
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

/** 긴 주소를 두 줄로 나눈다 — https:// 부분과 /주소 부분. */
function splitUrl(url: string): { origin: string; path: string } {
  const match = /^(https?:\/\/[^/]+)(\/.*)?$/.exec(url);
  if (!match) return { origin: url, path: '' };
  return { origin: match[1], path: match[2] ?? '' };
}

/**
 * 발송 키트 (v5.9).
 *
 * 손님에게 보낼 순서 그대로, 딱 네 가지다.
 *   01 광고페이지 링크 — 크게 보이고 [링크 복사] · [열어보기]
 *   02 손님께 보낼 인사말 — 고칠 수 있고 [인사말+링크 복사] · [카톡·문자 보내기]
 *   03 홍보 카드 이미지 — 1080×1350 카드 · [이미지 공유] · [사진첩 저장]
 *   04 만든 광고페이지 미리보기 — 실제 만들어진 광고페이지
 *
 * v5.9.8 — 1→2→3→4 바통터치: 아래의 다음 단계 버튼으로
 *   ① 1번(광고페이지 완성) → [2. 단골에게 문자·카톡 보내기] → 인사말 칸으로 안내
 *   ② 2번(인사말 복사·보내기 완료) → [3. 오늘 SNS 홍보 글도 써 보기]
 * 개발자용 보조 수단(HTML 파일·코드·PDF)은 걷어냈다.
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
  /** 2번으로 넘어가는 바통터치 — 인사말 칸을 강조한다. */
  const [step2Focus, setStep2Focus] = useState(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const greetingY = useRef(0);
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
          setError('광고페이지를 찾지 못했습니다. 지워졌을 수 있습니다.');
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
          setError(caught instanceof Error ? caught.message : '광고페이지를 불러오지 못했습니다.');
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
        kicker: salesKickerFor(input.tone, input.tone === 'store' ? storeSubtypeOf(input) : null),
        strengths: copy.strengths.map((item) => item.title).filter(Boolean).slice(0, 3),
        phone: input.phone,
        link: url ? url.replace(/^https?:\/\//, '') : '',
        accent: tone.accent,
        accentInk: tone.accentInk,
        tone: input.tone,
        // 글자형(none) 모드에서는 홍보 카드가 글자 카드로 그려진다. 사장님 사진('upload')만 카드에 넣는다.
        photo: resolveSalesPhoto(input, meta.photo ?? null).mode === 'upload' ? (meta.photo ?? null) : null,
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

  const url = link.status === 'live' ? link.url : savedRef.current?.meta.siteUrl ?? null;

  const copyLink = async () => {
    if (!url) return;
    await Clipboard.setStringAsync(url);
    setNotice('광고페이지 링크를 복사했습니다.');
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
    if (result.ok !== false) {
      await patchMeta({ sharedAt: Date.now() });
      bumpVersion();
    }
  };

  const copyGreeting = async () => {
    await saveGreeting();
    const text = composeShareText(greeting, url);
    await Clipboard.setStringAsync(text);
    setNotice(url ? '인사말과 링크를 함께 복사했습니다.' : '인사말을 복사했습니다. 링크는 발급 후 함께 복사됩니다.');
    const stored = savedRef.current;
    if (stored) {
      const store = await getStore();
      const next = await store.updateDocument(stored.id, {
        meta: { ...stored.meta, sharedAt: Date.now() },
      });
      if (next) {
        savedRef.current = next;
        setSite(next);
        // 첫 화면의 '02 완료' 표시가 바로 바뀌도록 목록을 다시 읽게 한다.
        bumpVersion();
      }
    }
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

  const edit = () => {
    if (!site) return;
    // 수정 화면이 끝나면 새 결과 화면 하나만 남도록 replace.
    nav.replace({ name: 'salesBuilder', siteId: site.id });
  };

  const remove = () => {
    if (!site) return;
    confirmAction(
      { title: '이 광고페이지를 지울까요?', message: site.title, confirmLabel: '지우기' },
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

  /** 바통터치 2번 — 방금 만든 매장명·링크·인사말이 채워진 인사말 칸으로 안내한다. */
  const focusStep2 = () => {
    setStep2Focus(true);
    scrollRef.current?.scrollTo({ y: Math.max(0, greetingY.current - 12), animated: true });
  };

  /** 바통터치 3번 — 같은 매장으로 SNS 글 화면을 연다. */
  const goSns = () => {
    if (!site) return;
    nav.push({ name: 'sns', siteId: site.id });
  };

  const shared = Boolean(site?.meta.sharedAt);

  const toneLabel = site?.meta.tone ? SALES_TONE_LABELS[site.meta.tone] : null;
  const split = url ? splitUrl(url) : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader
        eyebrow="영업본부장"
        title={site?.title ?? '내 가게 광고페이지'}
        subtitle={
          site
            ? `${toneLabel ? `${toneLabel} · ` : ''}${
                site.meta.generatedBy === 'auto' ? 'AI 작성' : '내용 그대로'
              } · ${formatRelativeTime(site.updatedAt)}`
            : undefined
        }
        onBack={nav.back}
      />

      {!site ? (
        <View style={styles.center}>
          <Text style={styles.error}>{error ?? '광고페이지를 불러오는 중…'}</Text>
        </View>
      ) : (
        <ScrollView
          ref={scrollRef}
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
            <Text style={styles.sectionLabel}>01 광고페이지 링크</Text>
            {link.status === 'live' ? (
              <View testID="sales-site-url" accessibilityLabel={link.url} style={styles.urlBox}>
                <Text style={styles.urlOrigin} selectable>
                  {split?.origin}
                </Text>
                {split?.path ? (
                  <Text style={styles.urlPath} selectable>
                    {split.path}
                  </Text>
                ) : null}
              </View>
            ) : link.status === 'publishing' ? (
              <View style={styles.statusRow}>
                <ActivityIndicator size="small" color={colors.textMuted} />
                <Text style={styles.statusText}>광고페이지 링크를 만들고 있어요…</Text>
              </View>
            ) : (
              <>
                <Text style={styles.failText}>{link.message}</Text>
                <Pressable
                  accessibilityLabel="링크 발급(다시 시도)"
                  onPress={retryPublish}
                  style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                >
                  <Ionicons name="refresh" size={20} color={colors.onAccent} />
                  <Text style={styles.primaryLabel}>링크 만들기 (다시 시도)</Text>
                </Pressable>
              </>
            )}
            <Text style={styles.helper}>이 주소를 문자·카톡에 붙이면 손님 폰에서 바로 열립니다.</Text>

            <View style={styles.smallRow}>
              <Pressable
                testID="sales-copy-link"
                accessibilityLabel="링크만 복사"
                onPress={() => void copyLink()}
                disabled={!url}
                style={({ pressed }) => [
                  styles.smallButton,
                  pressed && styles.pressed,
                  !url && styles.disabled,
                ]}
              >
                <Ionicons name="copy-outline" size={17} color={colors.text} />
                <Text style={styles.smallButtonText}>링크만 복사</Text>
              </Pressable>
              <Pressable
                accessibilityLabel="열어보기"
                onPress={() => void openLink()}
                disabled={!url}
                style={({ pressed }) => [
                  styles.smallButton,
                  pressed && styles.pressed,
                  !url && styles.disabled,
                ]}
              >
                <Ionicons name="open-outline" size={17} color={colors.text} />
                <Text style={styles.smallButtonText}>열어보기</Text>
              </Pressable>
            </View>
          </View>

          {/* 02 — 손님용 인사말 */}
          <View
            style={styles.section}
            onLayout={(event) => {
              greetingY.current = event.nativeEvent.layout.y;
            }}
          >
            <View style={[styles.stepBox, step2Focus && styles.stepBoxOn]}>
            <Text style={styles.sectionLabel}>02 손님께 보낼 인사말</Text>
            <TextInput
              accessibilityLabel="손님용 인사말"
              style={styles.greetingInput}
              value={greeting}
              onChangeText={setGreeting}
              onBlur={() => void saveGreeting()}
              multiline
              scrollEnabled
              textAlignVertical="top"
              maxLength={500}
            />
            <Text style={styles.helper}>
              그대로 보내도 되고, 말투는 고쳐도 됩니다. 카톡에 붙여 넣으면 홍보 카드 이미지가
              미리보기로 함께 뜹니다.
            </Text>
            <Pressable
              testID="sales-copy-greeting"
              accessibilityLabel="인사말 + 링크 복사"
              onPress={() => void copyGreeting()}
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
            >
              <Ionicons name="copy" size={20} color={colors.onAccent} />
              <Text style={styles.primaryLabel}>인사말 + 링크 복사</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="인사말 + 링크 보내기 (카톡·문자)"
              onPress={() => void shareMessage()}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
            >
              <Ionicons name="paper-plane-outline" size={20} color={colors.text} />
              <View style={styles.buttonTextBlock}>
                <Text style={styles.secondaryLabel}>인사말 + 링크 보내기</Text>
                <Text style={styles.buttonSubLabel}>카톡·문자</Text>
              </View>
            </Pressable>
            {shared ? (
              <BatonButton
                step={3}
                label="오늘 SNS 홍보 글도 써 보기"
                testID="baton-step3"
                onPress={goSns}
              />
            ) : null}
            </View>
          </View>

          {/* 03 — 홍보 카드 */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>03 홍보 카드 이미지</Text>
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
              손님 문자·카톡에 사진처럼 보낼 수 있는 카드입니다. 카톡 링크 미리보기 그림(1200×630)으로도
              쓰입니다.
            </Text>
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
              <Ionicons name="share-outline" size={20} color={colors.onAccent} />
              <Text style={styles.primaryLabel}>이미지 공유</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="사진첩 저장"
              onPress={() => void storeCard()}
              disabled={!card || busy}
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.pressed,
                (!card || busy) && styles.disabled,
              ]}
            >
              <Ionicons name="download-outline" size={20} color={colors.text} />
              <Text style={styles.secondaryLabel}>사진첩 저장</Text>
            </Pressable>
          </View>

          {/* 04 — 미리보기 */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>04 만든 광고페이지 미리보기</Text>
            <View style={styles.frameWrap}>
              <HtmlFrame html={site.html} testID="sales-site-frame" openLinksExternally />
            </View>
            <Text style={styles.helper}>손님 폰에서 보이는 그대로입니다.</Text>
            <Pressable
              accessibilityLabel="광고페이지 내용 고치기"
              onPress={edit}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
            >
              <Ionicons name="pencil-outline" size={20} color={colors.text} />
              <Text style={styles.secondaryLabel}>내용 고치기</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="광고페이지 지우기"
              onPress={remove}
              style={({ pressed }) => [styles.deleteLink, pressed && styles.pressed]}
            >
              <Text style={styles.deleteLabel}>이 광고페이지 지우기</Text>
            </Pressable>
          </View>

          <View style={{ height: spacing.xxl }} />
          <View style={styles.batonWrap}>
            {shared ? (
              <BatonButton
                step={3}
                label="오늘 SNS 홍보 글도 써 보기"
                testID="baton-step3-bottom"
                onPress={goSns}
              />
            ) : (
              <BatonButton
                step={2}
                label="단골에게 문자·카톡 보내기"
                testID="baton-step2"
                onPress={focusStep2}
              />
            )}
          </View>
          <Pressable
            accessibilityLabel="첫 화면으로"
            onPress={() => nav.reset()}
            style={({ pressed }) => [styles.homeLink, pressed && styles.pressed]}
          >
            <Ionicons name="arrow-back" size={20} color={colors.textMuted} />
            <Text style={styles.homeLinkLabel}>첫 화면으로</Text>
          </Pressable>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  content: { paddingBottom: spacing.xxl },
  error: { ...typeScale.body, color: colors.danger, textAlign: 'center' },
  noticeBar: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.md,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.successSoft,
  },
  noticeText: { fontSize: 16, fontWeight: '700', color: colors.success, textAlign: 'center' },
  section: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  sectionLabel: {
    ...typeScale.section,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  stepBox: {
    marginHorizontal: -spacing.md,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: 4,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  stepBoxOn: { borderColor: colors.borderStrong, backgroundColor: colors.surfaceMuted },
  batonWrap: { paddingHorizontal: spacing.xl, marginTop: spacing.xs },
  urlBox: { paddingVertical: 4, gap: 2 },
  urlOrigin: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2, color: colors.text, lineHeight: 25 },
  urlPath: { fontSize: 21, fontWeight: '700', letterSpacing: 0.2, color: colors.text, lineHeight: 29 },
  helper: {
    ...typeScale.helper,
    marginTop: spacing.sm,
    color: colors.textMuted,
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 10 },
  statusText: { fontSize: 16.5, color: colors.textMuted },
  failText: { ...typeScale.body, color: colors.danger },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: spacing.md,
    minHeight: 58,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  primaryLabel: { ...typeScale.button, color: colors.onAccent },
  buttonTextBlock: { alignItems: 'flex-start' },
  buttonSubLabel: { fontSize: 14, fontWeight: '600', color: colors.textMuted, marginTop: 1 },
  smallRow: { flexDirection: 'row', gap: 10, marginTop: spacing.md },
  smallButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  smallButtonText: { fontSize: 15.5, fontWeight: '700', color: colors.text },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  secondaryLabel: { ...typeScale.button, color: colors.text },
  disabled: { opacity: 0.35 },
  greetingInput: {
    height: 240,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    ...typeScale.body,
    color: colors.text,
  },
  cardImage: {
    width: '100%',
    aspectRatio: 1200 / 630,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  cardPlaceholder: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  frameWrap: {
    height: 480,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  deleteLink: { alignItems: 'center', paddingVertical: 14, marginTop: 4 },
  deleteLabel: { fontSize: 15.5, fontWeight: '600', color: colors.textMuted },
  homeLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: spacing.xl,
    minHeight: 56,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  homeLinkLabel: { fontSize: 16, fontWeight: '700', color: colors.textMuted },
  pressed: { opacity: 0.65 },
});
