import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { formatRelativeTime, getStore } from '../../store';
import type { VaultDocument } from '../../store/types';
import { DOCUMENT_KIND_SHORT } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { Screen } from '../components/Screen';
import { noFocusRing } from '../inputStyles';
import { useAppNav } from '../navigation';

/**
 * v5 홈 — 영업 본부장 한 명이 맞이하고, 큰 버튼 네 개만 누르면 된다.
 * 직원 관리·회의·미니앱은 접혀 있고, 옛 자료는 보관함 "이전 자료"에 있다.
 */
export function HomeScreen() {
  const nav = useAppNav();
  const { profile, director, version } = useApp();
  const [recent, setRecent] = useState<VaultDocument[]>([]);
  const [input, setInput] = useState('');

  const load = useCallback(async () => {
    const store = await getStore();
    const docs = await store.listDocuments();
    setRecent(docs.slice(0, 3));
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load, version])
  );

  const shopName = profile.companyName.trim();
  const directorName = director?.name ?? '민수';

  const sendFreeText = () => {
    const text = input.trim();
    if (!text) return;
    setInput('');
    if (/영업\s*사이트|홈페이지|페이지\s*만들/.test(text)) {
      nav.push({ name: 'salesBuilder' });
    } else if (/sns|인스타|게시글|홍보\s*글/i.test(text)) {
      nav.push({ name: 'write', mode: 'sns', initialText: text });
    } else if (/고객\s*답장|답장\s*써|문의\s*답변/.test(text)) {
      nav.push({ name: 'write', mode: 'cs', initialText: text });
    } else if (/견적/.test(text)) {
      nav.push({ name: 'quote', initialText: text });
    } else if (/회의|미니앱|직원\s*채용/.test(text)) {
      nav.push({
        name: 'chat',
        staffId: director?.id ?? null,
        initialText: text,
      });
    } else {
      nav.push({ name: 'chat', staffId: director?.id ?? null, initialText: text });
    }
  };

  const bigButton = (
    icon: keyof typeof Ionicons.glyphMap,
    title: string,
    caption: string,
    onPress: () => void
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [styles.bigButton, pressed && styles.pressed]}
    >
      <View style={styles.bigIcon}>
        <Ionicons name={icon} size={26} color={colors.text} />
      </View>
      <View style={styles.bigText}>
        <Text style={styles.bigTitle}>{title}</Text>
        <Text style={styles.bigCaption}>{caption}</Text>
      </View>
      <Ionicons name="chevron-forward" size={22} color={colors.textFaint} />
    </Pressable>
  );

  return (
    <Screen title="무엇을 해드릴까요?" subtitle={`${directorName} 본부장 · 한 가게의 영업 담당`}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.greeting}>
          {shopName
            ? `${shopName} 사장님, 오늘도 영업 도와드릴게요.`
            : '사장님, 오늘도 영업 도와드릴게요.'}
        </Text>

        {!shopName ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => nav.push({ name: 'salesBuilder' })}
            style={({ pressed }) => [styles.infoCard, pressed && styles.pressed]}
          >
            <Text style={styles.infoTitle}>가게 정보 한 번만 넣어두면 매번 안 적어도 돼요</Text>
            <Text style={styles.infoBody}>
              영업 사이트를 만들 때 넣은 상호·소개·강점·연락처를 기억해서 SNS 글과 답장에도 써요.
            </Text>
          </Pressable>
        ) : null}

        <View style={styles.buttons}>
          {bigButton('globe-outline', '영업 사이트 만들기', '카톡으로 보낼 내 가게 페이지', () =>
            nav.push({ name: 'salesBuilder' })
          )}
          {bigButton('create-outline', 'SNS 글 쓰기', '오늘 올릴 글 한 편', () =>
            nav.push({ name: 'write', mode: 'sns' })
          )}
          {bigButton('chatbubble-ellipses-outline', '고객 답장 쓰기', '문의에 바로 보낼 답장', () =>
            nav.push({ name: 'write', mode: 'cs' })
          )}
          {bigButton('receipt-outline', '견적서 만들기', '품목·수량·단가만 넣으면 끝', () =>
            nav.push({ name: 'quote' })
          )}
        </View>

        {recent.length > 0 ? (
          <View style={styles.recent}>
            <Text style={styles.sectionTitle}>최근 만든 것</Text>
            {recent.map((doc) => (
              <Pressable
                key={doc.id}
                accessibilityRole="button"
                onPress={() =>
                  doc.kind === 'sales_page'
                    ? nav.push({ name: 'salesSite', siteId: doc.id })
                    : nav.push({ name: 'viewer', documentId: doc.id })
                }
                style={({ pressed }) => [styles.recentRow, pressed && styles.pressed]}
              >
                <Text style={styles.recentKind}>{DOCUMENT_KIND_SHORT[doc.kind]}</Text>
                <Text style={styles.recentTitle} numberOfLines={1}>
                  {doc.title}
                </Text>
                <Text style={styles.recentTime}>{formatRelativeTime(doc.updatedAt)}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <View style={styles.composer}>
          <TextInput
            accessibilityLabel="본부장에게 말하기"
            style={[styles.input, noFocusRing]}
            value={input}
            onChangeText={setInput}
            placeholder="본부장에게 말하기…"
            placeholderTextColor={colors.textFaint}
            returnKeyType="send"
            onSubmitEditing={sendFreeText}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="보내기"
            onPress={sendFreeText}
            disabled={!input.trim()}
            style={({ pressed }) => [
              styles.sendButton,
              pressed && styles.pressed,
              !input.trim() && styles.sendDisabled,
            ]}
          >
            <Text style={styles.sendLabel}>보내기</Text>
          </Pressable>
        </View>

        <Text style={styles.legacyHint}>이전 기능과 자료는 보관함의 “이전 자료”에 있어요.</Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg },
  greeting: { fontSize: 17, lineHeight: 25, color: colors.text },
  infoCard: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  infoTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  infoBody: { fontSize: 14, lineHeight: 21, color: colors.textMuted },
  buttons: { gap: spacing.md },
  bigButton: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  bigIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigText: { flex: 1, gap: 2 },
  bigTitle: { fontSize: 19, fontWeight: '700', color: colors.text },
  bigCaption: { fontSize: 14, color: colors.textMuted },
  recent: { gap: spacing.sm },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  recentKind: { fontSize: 13, fontWeight: '700', color: colors.textMuted, minWidth: 52 },
  recentTitle: { flex: 1, fontSize: 16, color: colors.text },
  recentTime: { fontSize: 13, color: colors.textFaint },
  composer: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  input: {
    flex: 1,
    minHeight: 54,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    fontSize: 17,
    color: colors.text,
    backgroundColor: colors.surfaceMuted,
  },
  sendButton: {
    minHeight: 54,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { opacity: 0.35 },
  sendLabel: { fontSize: 16, fontWeight: '700', color: colors.onAccent },
  legacyHint: { fontSize: 13, color: colors.textFaint, textAlign: 'center' },
  pressed: { opacity: 0.65 },
});
