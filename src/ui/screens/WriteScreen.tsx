import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { respond } from '../../brain';
import { shareText } from '../../docs/export';
import { getStore } from '../../store';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { BackHeader } from '../components/BackHeader';
import { DirectorLoading } from '../components/DirectorLoading';
import { noFocusRing } from '../inputStyles';
import { useAppNav } from '../navigation';

export type WriteMode = 'sns' | 'cs';

const CHIPS: Record<WriteMode, string[]> = {
  sns: ['신상품', '행사', '일상', '후기'],
  cs: ['배송', '교환·환불', '가격 문의', '예약'],
};

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br/>');
}

/**
 * SNS 글 / 고객 답장 — 입력 한 칸, 결과물 하나, 복사·공유.
 * 가게 정보(이름·소개·강점)를 반영하고, 모르는 가격·날짜는 지어내지 않는다.
 */
export function WriteScreen({ mode, initialText }: { mode: WriteMode; initialText?: string }) {
  const nav = useAppNav();
  const { profile, director, bumpVersion } = useApp();
  const [chip, setChip] = useState(CHIPS[mode][0]);
  const [input, setInput] = useState(initialText ?? '');
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isSns = mode === 'sns';
  const title = isSns ? '인스타·스레드 글 써주세요' : '고객 답장 써주세요';
  const directorName = director?.name ?? '본부장';

  const generate = async () => {
    const text = input.trim();
    if (!text || busy) return;
    if (!director) {
      setNotice('본부장이 아직 출근하지 않았어요. 내 가게에서 확인해 주세요.');
      return;
    }
    setBusy(true);
    setNotice(null);
    setCopied(false);
    try {
      const shopBits = [
        profile.companyName.trim() ? `가게 이름: ${profile.companyName.trim()}` : '',
        profile.tagline?.trim() ? `한 줄 소개: ${profile.tagline.trim()}` : '',
        profile.strengths?.filter(Boolean).length
          ? `강점: ${profile.strengths.filter(Boolean).join(', ')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');
      const prompt = isSns
        ? [
            `SNS 게시글 한 편을 써줘. 종류: ${chip}.`,
            shopBits,
            `알릴 내용: ${text}`,
            '첫 문장은 훅으로, 본문은 짧고 따뜻하게, 마지막에 해시태그 5개 이내.',
            '모르는 가격·날짜·할인율은 지어내지 마. 결과 글만 출력해.',
          ]
            .filter(Boolean)
            .join('\n')
        : [
            `고객 문의에 바로 보낼 답장 한 개를 써줘. 상황: ${chip}.`,
            shopBits,
            `고객 문의: ${text}`,
            '정중하고 짧게. 모르는 가격·날짜·재고는 지어내지 말고 [확인 후 안내]로 남겨.',
            '답장 본문만 출력해.',
          ]
            .filter(Boolean)
            .join('\n');
      const response = await respond({ staff: director, text: prompt, profile });
      const content = response.content.trim();
      setResult(content);

      const store = await getStore();
      const docTitle = isSns
        ? `${chip} 인스타·스레드 글`
        : `${chip} 고객 답장`;
      if (savedId) {
        await store.updateDocument(savedId, { text: content, title: docTitle });
      } else {
        const saved = await store.createDocument({
          kind: isSns ? 'sns_post' : 'cs_reply',
          title: docTitle,
          text: content,
          html: `<!doctype html><html lang="ko"><head><meta charset="utf-8"/></head><body style="font-family:sans-serif;font-size:17px;line-height:1.7;padding:24px">${esc(content)}</body></html>`,
          staffId: director.id,
          staffName: director.name,
          meta: { topic: text, notes: chip },
        });
        setSavedId(saved.id);
      }
      bumpVersion();
      if (response.fallbackNote) setNotice('연결이 늦어 제가 바로 써드렸어요.');
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : '글을 만들지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!result) return;
    await Clipboard.setStringAsync(result);
    setCopied(true);
    setNotice('복사했어요. 붙여넣어 쓰세요.');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader title={title} subtitle={director ? `${directorName} 본부장` : '영업 본부장'} onBack={nav.back} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.chips}>
          {CHIPS[mode].map((item) => (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected: chip === item }}
              onPress={() => setChip(item)}
              style={({ pressed }) => [
                styles.chip,
                chip === item && styles.chipSelected,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.chipLabel, chip === item && styles.chipLabelSelected]}>
                {item}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>{isSns ? '무엇을 알릴까요?' : '고객 문의를 붙여넣어 주세요'}</Text>
        <TextInput
          accessibilityLabel={isSns ? '알릴 내용' : '고객 문의'}
          style={[styles.input, noFocusRing]}
          value={input}
          onChangeText={setInput}
          placeholder={isSns ? '예: 오늘 구운 소금빵 나왔어요' : '예: 배송 언제 오나요?'}
          placeholderTextColor={colors.textFaint}
          multiline
          maxLength={1000}
        />

        <Pressable
          accessibilityRole="button"
          onPress={() => void generate()}
          disabled={busy || !input.trim()}
          style={({ pressed }) => [
            styles.primary,
            pressed && styles.pressed,
            (busy || !input.trim()) && styles.disabled,
          ]}
        >
          {busy ? (
            <ActivityIndicator color={colors.onAccent} />
          ) : (
            <Text style={styles.primaryLabel}>{result ? '다시 쓰기' : '본부장에게 맡기기'}</Text>
          )}
        </Pressable>

        {busy ? <DirectorLoading message="잠깐만 기다려요. 내가 쓰고 있어요." /> : null}

        {notice ? <Text style={styles.notice}>{notice}</Text> : null}

        {result ? (
          <View style={styles.resultCard}>
            <Text style={styles.resultText} selectable>
              {result}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="결과 복사하기"
              onPress={() => void copy()}
              style={({ pressed }) => [styles.copyButton, pressed && styles.pressed]}
            >
              <Ionicons
                name={copied ? 'checkmark-circle' : 'copy-outline'}
                size={24}
                color={colors.onAccent}
              />
              <Text style={styles.copyLabel}>{copied ? '복사했어요' : '복사하기'}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="결과 공유하기"
              onPress={() => void shareText(result, title)}
              style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            >
              <Text style={styles.actionLabel}>공유하기</Text>
            </Pressable>
            <Text style={styles.savedHint}>보관함에 저장됐어요.</Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipLabel: { fontSize: 17, fontWeight: '600', color: colors.text },
  chipLabelSelected: { color: colors.onAccent },
  label: { fontSize: 17, fontWeight: '700', color: colors.text },
  input: {
    minHeight: 110,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    fontSize: 17,
    lineHeight: 25,
    color: colors.text,
    backgroundColor: colors.surfaceMuted,
    textAlignVertical: 'top',
  },
  primary: {
    minHeight: 58,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryLabel: { fontSize: 18, fontWeight: '700', color: colors.onAccent },
  disabled: { opacity: 0.35 },
  notice: { fontSize: 15, lineHeight: 22, color: colors.textMuted },
  resultCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  resultText: { fontSize: 17, lineHeight: 27, color: colors.text },
  copyButton: {
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 62,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyLabel: { fontSize: 18, fontWeight: '700', color: colors.onAccent },
  action: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: { fontSize: 17, fontWeight: '700', color: colors.text },
  savedHint: { fontSize: 14, color: colors.textFaint },
  pressed: { opacity: 0.65 },
});
