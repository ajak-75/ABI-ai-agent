import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { printHtml, sharePdf } from '../../docs/export';
import { getStore, formatRelativeTime } from '../../store';
import type { VaultDocument } from '../../store/types';
import { DOCUMENT_KIND_LABELS, isMarketingKind } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { confirmAction } from '../confirm';
import { useApp } from '../AppContext';
import { BackHeader } from '../components/BackHeader';
import { HtmlFrame } from '../components/HtmlFrame';
import { useAppNav } from '../navigation';

export function DocumentViewerScreen({ documentId }: { documentId: string }) {
  const nav = useAppNav();
  const { bumpVersion } = useApp();
  const [document, setDocument] = useState<VaultDocument | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const store = await getStore();
        const found = await store.getDocument(documentId);
        if (cancelled) return;
        if (!found) setError('문서를 찾지 못했습니다. 보관함에서 삭제되었을 수 있습니다.');
        else setDocument(found);
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : '문서를 불러오지 못했습니다.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [documentId]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2200);
    return () => clearTimeout(timer);
  }, [notice]);

  const toggleFavorite = async () => {
    if (!document) return;
    const store = await getStore();
    const next = await store.updateDocument(document.id, { favorite: !document.favorite });
    if (next) setDocument(next);
    bumpVersion();
    setNotice(next?.favorite ? '즐겨찾기에 저장했습니다.' : '즐겨찾기를 해제했습니다.');
  };

  const copyText = async () => {
    if (!document) return;
    await Clipboard.setStringAsync(document.text);
    setNotice('문서 텍스트를 복사했습니다.');
  };

  const print = async () => {
    if (!document || busy) return;
    setBusy(true);
    const result = await printHtml(document.html, document.title);
    setNotice(result.message);
    setBusy(false);
  };

  const share = async () => {
    if (!document || busy) return;
    setBusy(true);
    const result = await sharePdf(document.html, document.title);
    setNotice(result.message);
    setBusy(false);
  };

  const remove = () => {
    if (!document) return;
    confirmAction(
      { title: '이 문서를 지울까요?', message: document.title, confirmLabel: '지우기' },
      () => {
        void (async () => {
          const store = await getStore();
          await store.deleteDocument(document.id);
          bumpVersion();
          nav.back();
        })();
      }
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader
        eyebrow={document ? DOCUMENT_KIND_LABELS[document.kind] : '문서'}
        title={document?.title ?? '문서 미리보기'}
        subtitle={
          document
            ? `${document.staffName ? `${document.staffName} · ` : ''}${formatRelativeTime(
                document.updatedAt
              )} · ${document.meta.generatedBy === 'auto' ? 'AI 작성' : '내장 편집기'}`
            : undefined
        }
        onBack={nav.back}
        right={
          <>
            <Pressable
              accessibilityLabel="즐겨찾기"
              onPress={() => void toggleFavorite()}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Ionicons
                name={document?.favorite ? 'star' : 'star-outline'}
                size={17}
                color={document?.favorite ? colors.warning : colors.textMuted}
              />
            </Pressable>
            <Pressable
              accessibilityLabel="문서 삭제"
              onPress={remove}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
            </Pressable>
          </>
        }
      />

      {document ? (
        <>
          <View style={styles.actionBar}>
            <Pressable
              accessibilityLabel="문서 복사"
              onPress={() => void copyText()}
              style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
            >
              <Ionicons name="copy-outline" size={13} color={colors.textMuted} />
              <Text style={styles.actionLabel}>복사</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="PDF 인쇄"
              onPress={() => void print()}
              style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
            >
              <Ionicons name="print-outline" size={13} color={colors.textMuted} />
              <Text style={styles.actionLabel}>PDF·인쇄</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="PDF 공유"
              onPress={() => void share()}
              style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
            >
              <Ionicons name="share-outline" size={13} color={colors.textMuted} />
              <Text style={styles.actionLabel}>공유</Text>
            </Pressable>
            <Text style={styles.savedAt} numberOfLines={1}>
              {isMarketingKind(document.kind) ? '판매·발표물' : '회사 서류'} · 기기 저장
            </Text>
          </View>

          {notice ? (
            <View style={styles.noticeBar}>
              <Text style={styles.noticeText}>{notice}</Text>
            </View>
          ) : null}

          <HtmlFrame html={document.html} testID="document-html-frame" />
        </>
      ) : (
        <View style={styles.center}>
          <Text style={styles.error}>{error ?? '문서를 불러오는 중…'}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  error: { fontSize: 12.5, lineHeight: 19, color: colors.danger, textAlign: 'center' },
  iconButton: {
    width: 30,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  actionLabel: { fontSize: 10.5, fontWeight: '600', letterSpacing: 0.1, color: colors.text },
  savedAt: { flex: 1, textAlign: 'right', fontSize: 9.5, color: colors.textFaint },
  noticeBar: {
    paddingHorizontal: spacing.xl,
    paddingVertical: 7,
    backgroundColor: colors.successSoft,
  },
  noticeText: { fontSize: 11, fontWeight: '600', color: colors.success, textAlign: 'center' },
  pressed: { opacity: 0.6 },
});
