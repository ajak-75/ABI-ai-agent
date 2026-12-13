import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { shareHtmlFile } from '../../docs/export';
import { SalesCardCapture } from '../../docs/salesCard';
import type { SalesCardCaptureHandle } from '../../docs/salesCard';
import { localSalesCopy, renderSalesSite } from '../../docs/salesTemplate';
import type { SalesCopy, SalesSiteInput } from '../../docs/salesTemplate';
import { copyHomepageLinkForKakao, publishHomepage } from '../../homepage/api';
import { sendHomepageSms } from '../../homepage/sms';
import { buildHomepagePayload } from '../../homepage/model';
import { homepagePhotoDataUrl } from '../../homepage/photo';
import { formatRelativeTime, getStore } from '../../store';
import type { VaultDocument } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { confirmAction } from '../confirm';
import { useApp } from '../AppContext';
import { BackHeader } from '../components/BackHeader';
import { HtmlFrame } from '../components/HtmlFrame';
import { useAppNav } from '../navigation';

/**
 * 홈페이지 결과 화면 — 사장님 화면이다.
 * 주소와 보내기 버튼만 보여준다. 손님 홈페이지 미리보기는 같은 화면에
 * 섞지 않고, "손님이 보는 모습 보기"를 눌렀을 때만 따로 띄운다.
 * 파일 공유는 링크가 안 될 때 쓰는 작은 예비 길로만 남긴다.
 */
export function SalesSiteScreen({ siteId }: { siteId: string }) {
  const nav = useAppNav();
  const { bumpVersion, director } = useApp();
  const directorName = director?.name ?? '';
  const [site, setSite] = useState<VaultDocument | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sendingSms, setSendingSms] = useState(false);
  const [publishFailed, setPublishFailed] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const cardRef = useRef<SalesCardCaptureHandle>(null);
  const autoCompleteTried = useRef(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const store = await getStore();
        const found = await store.getDocument(siteId);
        if (cancelled) return;
        if (!found || found.kind !== 'sales_page') {
          setError('홈페이지를 찾지 못했어요. 보관함에서 지워졌을 수 있어요.');
          return;
        }
        setSite(found);
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : '홈페이지를 불러오지 못했어요.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [siteId]);

  const inputAndCopy = (): { input: SalesSiteInput; copy: SalesCopy } | null => {
    if (!site) return null;
    const input: SalesSiteInput = {
      businessName: site.meta.businessName ?? site.title,
      tagline: site.meta.tagline ?? '',
      strengths: site.meta.strengths ?? [],
      phone: site.meta.phone ?? '',
      kakao: site.meta.kakao ?? '',
      naver: site.meta.naver ?? '',
      booking: site.meta.booking ?? '',
      tone: site.meta.tone ?? 'store',
      photoUrl: site.meta.photoUrl ?? site.meta.photoUri,
      publicUrl: site.meta.publishedUrl,
      directorName,
    };
    const copy = site.meta.salesCopy ?? localSalesCopy(input);
    return { input, copy };
  };

  // 카톡은 복사 기능이다. 인사말+홈페이지 링크를 복사하고 안내를 보여준다.
  const copyForKakao = async () => {
    if (!site?.meta.publishedUrl || busy) return;
    const message = await copyHomepageLinkForKakao({
      businessName: site.meta.businessName ?? site.title,
      tagline: site.meta.tagline,
      directorName,
      url: site.meta.publishedUrl,
    });
    setNotice(message);
  };

  /**
   * 홈페이지 완성 — 인터넷 게시와 주소 발급까지 한 번에 끝낸다.
   * 주소 만들기를 따로 두지 않는다. 공유창은 자동으로 열지 않는다.
   */
  const completeHomepage = async () => {
    const prepared = inputAndCopy();
    if (!site || !prepared || busy) return;
    setBusy(true);
    setNotice(null);
    setPublishFailed(false);
    try {
      const photoDataUrl = await homepagePhotoDataUrl(site.meta.photoUri);
      let ogImageDataUrl: string | null = null;
      if (!photoDataUrl && !site.meta.photoUrl) {
        if (!cardRef.current) throw new Error('미리보기 사진을 준비하지 못했어요. 대표 사진을 골라주세요.');
        ogImageDataUrl = await cardRef.current.capture(prepared.input, prepared.copy);
      }
      const published = await publishHomepage({
        slug: site.meta?.publishedSlug,
        payload: buildHomepagePayload(prepared.input, prepared.copy, directorName),
        photoDataUrl,
        ogImageDataUrl: photoDataUrl ? undefined : ogImageDataUrl,
      });
      const publicInput: SalesSiteInput = {
        ...prepared.input,
        photoUrl: published.photoUrl || photoDataUrl || site.meta.photoUrl,
        publicUrl: published.url,
        reservationEndpoint: published.reservationEndpoint,
      };
      const store = await getStore();
      const updated = await store.updateDocument(site.id, {
        html: renderSalesSite(publicInput, prepared.copy),
        meta: {
          ...site.meta,
          photoUrl: published.photoUrl || site.meta.photoUrl,
          publishedSlug: published.slug,
          publishedUrl: published.url,
          publishedAt: Date.now(),
        },
      });
      if (updated) setSite(updated);
      bumpVersion();
      setBusy(false);
      // 카톡으로 보내는 일은 여기서 자동으로 열지 않는다.
      // 주소가 생긴 뒤 보내기 버튼을 따로 눌러 보낸다.
      setNotice('홈페이지가 완성됐어요. 보내실 때 아래 버튼을 눌러주세요.');
    } catch (caught) {
      setBusy(false);
      setPublishFailed(true);
      setNotice(caught instanceof Error ? caught.message : '홈페이지를 완성하지 못했어요.');
    }
  };

  /** 사진이랑 홈페이지 주소를 문자로 보낸다. 번호는 문자 화면에서 고른다. */
  const sendSms = async () => {
    if (!site || sendingSms) return;
    if (!site.meta.publishedUrl) {
      setNotice('홈페이지가 완성되면 보낼 수 있어요.');
      return;
    }
    setSendingSms(true);
    setNotice(null);
    try {
      let cardDataUrl: string | null = null;
      const prepared = inputAndCopy();
      if (!site.meta.photoUri && !site.meta.photoUrl && prepared && cardRef.current) {
        cardDataUrl = await cardRef.current
          .capture(prepared.input, prepared.copy)
          .catch(() => null);
      }
      const result = await sendHomepageSms({
        businessName: site.meta.businessName ?? site.title,
        url: site.meta.publishedUrl,
        photoUri: site.meta.photoUri,
        photoUrl: site.meta.photoUrl,
        cardDataUrl,
      });
      setNotice(result.message);
    } finally {
      setSendingSms(false);
    }
  };

  const copyLink = async () => {
    if (!site?.meta.publishedUrl) return;
    await Clipboard.setStringAsync(site.meta.publishedUrl);
    setCopied(true);
    setNotice('홈페이지 주소를 복사했어요. 붙여넣어 쓰세요.');
  };

  const shareFile = async () => {
    if (!site || busy) return;
    setBusy(true);
    const result = await shareHtmlFile(site.html, site.title, site.title);
    setNotice(result.message);
    setBusy(false);
  };

  const remove = () => {
    if (!site) return;
    confirmAction(
      { title: '이 홈페이지를 지울까요?', message: site.title, confirmLabel: '지우기' },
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

  const publishedUrl = site?.meta.publishedUrl;

  useEffect(() => {
    setCopied(false);
  }, [publishedUrl]);

  // 주소 없이 남은 옛 홈페이지는 이 화면에서 자동으로 완성한다.
  // 사장님이 주소 만들기를 따로 누를 일이 없게 한다.
  useEffect(() => {
    if (!site || site.meta.publishedUrl || autoCompleteTried.current) return;
    autoCompleteTried.current = true;
    const timer = setTimeout(() => void completeHomepage(), 50);
    return () => clearTimeout(timer);
    // completeHomepage는 site가 바뀔 때만 의미가 있다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [site?.id]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader
        title={site?.title ?? '홈페이지'}
        subtitle={
          site
            ? publishedUrl
              ? `홈페이지 주소 있음 · ${formatRelativeTime(site.updatedAt)}`
              : '아직 홈페이지 주소가 없어요'
            : undefined
        }
        onBack={nav.back}
        right={
          site ? (
            <>
              <Pressable
                accessibilityLabel="홈페이지 고치기"
                onPress={() => nav.push({ name: 'salesBuilder', siteId: site.id })}
                style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
              >
                <Ionicons name="pencil-outline" size={20} color={colors.textMuted} />
              </Pressable>
              <Pressable
                accessibilityLabel="홈페이지 삭제"
                onPress={remove}
                style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
              >
                <Ionicons name="trash-outline" size={20} color={colors.textMuted} />
              </Pressable>
            </>
          ) : null
        }
      />

      {site ? (
        <>
          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>
              {publishedUrl
                ? '홈페이지 완성했습니다'
                : publishFailed
                  ? '홈페이지 완성이 안 됐어요'
                  : '홈페이지 완성하고 있어요'}
            </Text>
            {publishedUrl ? (
              <Text selectable style={styles.resultUrl}>
                {publishedUrl}
              </Text>
            ) : publishFailed ? (
              <Text style={styles.resultBody}>
                한 번만 더 눌러주시면 주소까지 완성하겠습니다.
              </Text>
            ) : (
              <Text style={styles.resultBody}>
                주소까지 한 번에 준비하겠습니다. 잠시만 기다려주세요.
              </Text>
            )}

            {publishedUrl ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="홈페이지 링크 카카오톡 보내기"
                  disabled={busy}
                  onPress={() => void copyForKakao()}
                  style={({ pressed }) => [
                    styles.primary,
                    pressed && styles.pressed,
                    busy && styles.primaryBusy,
                  ]}
                >
                  <Ionicons name="chatbubble-ellipses" size={22} color={colors.onAccent} />
                  <Text style={styles.primaryText}>홈페이지 링크 카카오톡 보내기</Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="홈페이지 링크 문자 보내기"
                  disabled={sendingSms}
                  onPress={() => void sendSms()}
                  style={({ pressed }) => [styles.copyButton, pressed && styles.pressed]}
                >
                  {sendingSms ? (
                    <ActivityIndicator color={colors.text} />
                  ) : (
                    <Ionicons name="chatbubble-ellipses-outline" size={24} color={colors.text} />
                  )}
                  <Text style={styles.copyLabel}>홈페이지 링크 문자 보내기</Text>
                </Pressable>
                <Text style={styles.smsCaption}>사진도 같이 가요</Text>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="홈페이지 주소 복사하기"
                  onPress={() => void copyLink()}
                  style={({ pressed }) => [styles.copyButton, pressed && styles.pressed]}
                >
                  <Ionicons
                    name={copied ? 'checkmark-circle' : 'copy-outline'}
                    size={24}
                    color={colors.text}
                  />
                  <Text style={styles.copyLabel}>{copied ? '복사했어요' : '홈페이지 주소 복사하기'}</Text>
                </Pressable>
              </>
            ) : publishFailed ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="홈페이지 완성하기"
                disabled={busy}
                onPress={() => void completeHomepage()}
                style={({ pressed }) => [
                  styles.primary,
                  pressed && styles.pressed,
                  busy && styles.primaryBusy,
                ]}
              >
                {busy ? (
                  <ActivityIndicator color={colors.onAccent} />
                ) : (
                  <Ionicons name="globe-outline" size={22} color={colors.onAccent} />
                )}
                <Text style={styles.primaryText}>
                  {busy ? '홈페이지 완성하고 있어요…' : '홈페이지 완성하기'}
                </Text>
              </Pressable>
            ) : (
              <View style={styles.completingRow}>
                <ActivityIndicator color={colors.accent} />
                <Text style={styles.resultBody}>홈페이지 완성하고 있어요…</Text>
              </View>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="손님이 보는 모습 보기"
              onPress={() => setPreviewOpen(true)}
              style={({ pressed }) => [styles.copyButton, pressed && styles.pressed]}
            >
              <Ionicons name="eye-outline" size={24} color={colors.text} />
              <Text style={styles.copyLabel}>손님이 보는 모습 보기</Text>
            </Pressable>

            <View style={styles.textActions}>
              {publishedUrl ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => nav.push({ name: 'reservations', siteId: site.id })}
                >
                  <Text style={styles.textAction}>예약 확인하기</Text>
                </Pressable>
              ) : null}
              <Pressable accessibilityRole="button" onPress={() => void shareFile()}>
                <Text style={styles.textAction}>파일로 보내기</Text>
              </Pressable>
            </View>
            {notice ? <Text style={styles.notice}>{notice}</Text> : null}
          </View>

          <SalesCardCapture ref={cardRef} />

          <Modal
            visible={previewOpen}
            animationType="slide"
            onRequestClose={() => setPreviewOpen(false)}
          >
            <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
              <View style={styles.previewHeader}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="미리보기 닫기"
                  onPress={() => setPreviewOpen(false)}
                  style={({ pressed }) => [styles.previewClose, pressed && styles.pressed]}
                >
                  <Ionicons name="chevron-back" size={24} color={colors.text} />
                  <Text style={styles.previewCloseLabel}>닫기</Text>
                </Pressable>
                <Text style={styles.previewTitle}>손님이 보는 모습이에요</Text>
                <View style={styles.previewHeaderSpacer} />
              </View>
              <HtmlFrame html={site.html} testID="sales-site-frame" openLinksExternally />
            </SafeAreaView>
          </Modal>
        </>
      ) : (
        <View style={styles.center}>
          <Text style={styles.error}>{error ?? '홈페이지를 불러오고 있어요…'}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  error: { fontSize: 17, lineHeight: 24, color: colors.danger, textAlign: 'center' },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  resultCard: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceMuted,
    gap: spacing.sm,
  },
  resultTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  resultBody: { fontSize: 17, lineHeight: 24, color: colors.textMuted },
  resultUrl: { fontSize: 17, lineHeight: 24, color: colors.textMuted },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 60,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  primaryBusy: { opacity: 0.65 },
  primaryText: { fontSize: 18, fontWeight: '700', color: colors.onAccent },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 62,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  copyLabel: { fontSize: 18, fontWeight: '700', color: colors.text },
  textActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.xl,
    paddingTop: spacing.sm,
  },
  textAction: { fontSize: 15, fontWeight: '700', color: colors.textMuted },
  completingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  smsCaption: { fontSize: 14, color: colors.textMuted, textAlign: 'center' },
  notice: { fontSize: 15, lineHeight: 21, color: colors.textMuted, textAlign: 'center' },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  previewClose: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 44 },
  previewCloseLabel: { fontSize: 17, fontWeight: '700', color: colors.text },
  previewTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  previewHeaderSpacer: { width: 64 },
  pressed: { opacity: 0.65 },
});
