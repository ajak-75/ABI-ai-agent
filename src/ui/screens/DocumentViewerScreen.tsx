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
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const store = await getStore();
        const found = await store.getDocument(documentId);
        if (cancelled) return;
        if (!found) setError('만든 것을 찾지 못했어요. 보관함에서 지워졌을 수 있어요.');
        else setDocument(found);
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : '불러오지 못했어요.');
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
    setNotice(next?.favorite ? '즐겨찾기에 넣었어요.' : '즐겨찾기에서 뺐어요.');
  };

  const copyText = async () => {
    if (!document) return;
    await Clipboard.setStringAsync(document.text);
    setCopied(true);
    setNotice('복사했어요. 붙여넣어 쓰세요.');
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
            ? `${document.staffName ? `${document.staffName} 본부장 · ` : ''}${formatRelativeTime(document.updatedAt)}`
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
          <View style={styles.copyWrap}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="결과 복사하기"
              onPress={() => void copyText()}
              style={({ pressed }) => [styles.copyButton, pressed && styles.pressed]}
            >
              <Ionicons
                name={copied ? 'checkmark-circle' : 'copy-outline'}
                size={24}
                color={colors.onAccent}
              />
              <Text style={styles.copyLabel}>{copied ? '복사했어요' : '복사하기'}</Text>
            </Pressable>
          </View>

          <View style={styles.actionBar}>
            <Pressable
              accessibilityLabel="PDF 인쇄"
              onPress={() => void print()}
              style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
            >
              <Ionicons name="print-outline" size={20} color={colors.textMuted} />
              <Text style={styles.actionLabel}>PDF·인쇄</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="PDF 공유"
              onPress={() => void share()}
              style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
            >
              <Ionicons name="share-outline" size={20} color={colors.textMuted} />
              <Text style={styles.actionLabel}>공유하기</Text>
            </Pressable>
            <Text style={styles.savedAt} numberOfLines={1}>
              {isMarketingKind(document.kind) ? '판매·발표물' : '회사 서류'} · 이 폰에 저장돼 있어요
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
  error: { fontSize: 17, lineHeight: 24, color: colors.danger, textAlign: 'center' },
  iconButton: {
    width: 30,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyWrap: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 62,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  copyLabel: { fontSize: 18, fontWeight: '700', color: colors.onAccent },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  actionPressed: { backgroundColor: colors.surfaceMuted },
  actionLabel: { fontSize: 17, fontWeight: '600', letterSpacing: 0.1, color: colors.text },
  savedAt: { flex: 1, textAlign: 'right', fontSize: 14, color: colors.textFaint },
  noticeBar: {
    paddingHorizontal: spacing.xl,
    paddingVertical: 7,
    backgroundColor: colors.successSoft,
  },
  noticeText: { fontSize: 15, fontWeight: '600', color: colors.success, textAlign: 'center' },
  pressed: { opacity: 0.6 },
});
