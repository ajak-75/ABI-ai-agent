import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { printHtml, shareHtmlFile, shareSalesCardPdf } from '../../docs/export';
import { SalesCardCapture } from '../../docs/salesCard';
import type { SalesCardCaptureHandle } from '../../docs/salesCard';
import type { SalesSiteInput } from '../../docs/salesTemplate';
import { getStore, formatRelativeTime } from '../../store';
import type { VaultDocument } from '../../store/types';
import { SALES_TONE_LABELS } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { confirmAction } from '../confirm';
import { useApp } from '../AppContext';
import { BackHeader } from '../components/BackHeader';
import { HtmlFrame } from '../components/HtmlFrame';
import { useAppNav } from '../navigation';

/**
 * 미리보기 — the site exactly as a customer receives it. Every button in the
 * bar does something real: a saved .html file handed to the share sheet, the
 * HTML source on the clipboard, the print/PDF sheet. No share-link button is
 * shown because the app cannot host a page for free, and a dead button is
 * worse than none.
 */
export function SalesSiteScreen({ siteId }: { siteId: string }) {
  const nav = useAppNav();
  const { bumpVersion } = useApp();
  const [site, setSite] = useState<VaultDocument | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const cardRef = useRef<SalesCardCaptureHandle>(null);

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
    const timer = setTimeout(() => setNotice(null), 2400);
    return () => clearTimeout(timer);
  }, [notice]);

  const toggleFavorite = async () => {
    if (!site) return;
    const store = await getStore();
    const next = await store.updateDocument(site.id, { favorite: !site.favorite });
    if (next) setSite(next);
    bumpVersion();
    setNotice(next?.favorite ? '즐겨찾기에 저장했습니다.' : '즐겨찾기를 해제했습니다.');
  };

  const shareFile = async () => {
    if (!site || busy) return;
    setBusy(true);
    const result = await shareHtmlFile(site.html, site.title, site.title);
    setNotice(result.message);
    setBusy(false);
  };

  const sharePhotoCard = async () => {
    if (!site || busy) return;
    setBusy(true);
    const input: SalesSiteInput = {
      businessName: site.meta.businessName ?? site.title,
      tagline: site.meta.tagline ?? '',
      strengths: site.meta.strengths ?? [],
      phone: site.meta.phone ?? '',
      kakao: site.meta.kakao ?? '',
      naver: site.meta.naver ?? '',
      booking: site.meta.booking ?? '',
      tone: site.meta.tone ?? 'store',
    };
    try {
      const result = cardRef.current
        ? await cardRef.current.captureAndShare(input)
        : await shareSalesCardPdf(input, undefined, site.title);
      setNotice(
        result.ok
          ? '사진 카드를 공유했어요. HTML 파일도 이어서 보내면 카톡에서 사진과 함께 보여요.'
          : result.message
      );
    } catch {
      const fallback = await shareSalesCardPdf(input, undefined, site.title);
      setNotice(fallback.message);
    } finally {
      setBusy(false);
    }
  };

  const copyCode = async () => {
    if (!site) return;
    await Clipboard.setStringAsync(site.html);
    setNotice('HTML 코드를 복사했습니다.');
  };

  const print = async () => {
    if (!site || busy) return;
    setBusy(true);
    const result = await printHtml(site.html, site.title);
    setNotice(result.message);
    setBusy(false);
  };

  const edit = () => {
    if (!site) return;
    nav.push({ name: 'salesBuilder', siteId: site.id });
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

  const toneLabel = site?.meta.tone ? SALES_TONE_LABELS[site.meta.tone] : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader
        eyebrow="1PAGE SALES SITE"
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

      {site ? (
        <>
          <View style={styles.actionBar}>
            <Pressable
              accessibilityLabel="HTML 파일 공유"
              onPress={() => void shareFile()}
              style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
            >
              <Ionicons name="share-outline" size={16} color={colors.textMuted} />
              <Text style={styles.actionLabel}>HTML 파일</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="사진 카드 공유"
              onPress={() => void sharePhotoCard()}
              style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
            >
              <Ionicons name="image-outline" size={16} color={colors.textMuted} />
              <Text style={styles.actionLabel}>사진 카드</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="HTML 코드 복사"
              onPress={() => void copyCode()}
              style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
            >
              <Ionicons name="copy-outline" size={16} color={colors.textMuted} />
              <Text style={styles.actionLabel}>코드 복사</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="PDF 인쇄"
              onPress={() => void print()}
              style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
            >
              <Ionicons name="print-outline" size={16} color={colors.textMuted} />
              <Text style={styles.actionLabel}>PDF·인쇄</Text>
            </Pressable>
            {busy ? <ActivityIndicator size="small" color={colors.textMuted} /> : null}
          </View>

          {notice ? (
            <View style={styles.noticeBar}>
              <Text style={styles.noticeText}>{notice}</Text>
            </View>
          ) : null}

          <SalesCardCapture ref={cardRef} />
          <HtmlFrame html={site.html} testID="sales-site-frame" openLinksExternally />
        </>
      ) : (
        <View style={styles.center}>
          <Text style={styles.error}>{error ?? '영업 사이트를 불러오는 중…'}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  error: { fontSize: 15, lineHeight: 19, color: colors.danger, textAlign: 'center' },
  iconButton: { width: 28, height: 32, alignItems: 'center', justifyContent: 'center' },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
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
  actionLabel: { fontSize: 13, fontWeight: '600', letterSpacing: 0.1, color: colors.text },
  noticeBar: {
    paddingHorizontal: spacing.xl,
    paddingVertical: 7,
    backgroundColor: colors.successSoft,
  },
  noticeText: { fontSize: 13.5, fontWeight: '600', color: colors.success, textAlign: 'center' },
  pressed: { opacity: 0.6 },
});
