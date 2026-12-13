import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { listHomepageReservations } from '../../homepage/api';
import { formatRelativeTime, getStore } from '../../store';
import type { VaultDocument } from '../../store/types';
import { DOCUMENT_KIND_SHORT } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { Screen } from '../components/Screen';
import { noFocusRing } from '../inputStyles';
import { useAppNav } from '../navigation';

/**
 * 홈 — 본부장에게 말하듯 맡기고, 결과는 카드로 확인한다.
 * 말은 짧게, 챙길 건 다 챙긴다.
 */
export function HomeScreen() {
  const nav = useAppNav();
  const { profile, director, version } = useApp();
  const [recent, setRecent] = useState<VaultDocument[]>([]);
  const [homepage, setHomepage] = useState<VaultDocument | null>(null);
  const [newReservations, setNewReservations] = useState<number | null>(null);
  const [input, setInput] = useState('');

  const load = useCallback(async () => {
    const store = await getStore();
    const docs = await store.listDocuments();
    setRecent(docs.slice(0, 3));
    const latestHomepage =
      docs.find((doc) => doc.kind === 'sales_page' && doc.meta.publishedSlug) ??
      docs.find((doc) => doc.kind === 'sales_page') ??
      null;
    setHomepage(latestHomepage);
    if (latestHomepage?.meta.publishedSlug) {
      try {
        const reservations = await listHomepageReservations(latestHomepage.meta.publishedSlug);
        setNewReservations(reservations.filter((item) => item.status === 'new').length);
      } catch {
        setNewReservations(null);
      }
    } else {
      setNewReservations(null);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load, version])
  );

  const shopName = profile.companyName.trim();
  const directorName = director?.name ?? '';

  const sendFreeText = () => {
    const text = input.trim();
    if (!text) return;
    setInput('');
    if (/예약/.test(text) && homepage) {
      nav.push({ name: 'reservations', siteId: homepage.id });
    } else if (/영업\s*사이트|홈페이지|페이지\s*만들|링크\s*보내/.test(text)) {
      if (homepage?.meta.publishedUrl) nav.push({ name: 'salesSite', siteId: homepage.id });
      else nav.push({ name: 'salesBuilder', siteId: homepage?.id });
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
    <Screen
      title="오늘 일, 맡겨주세요"
      subtitle={director ? `${directorName} 본부장 · ${shopName || '내 가게'} 영업 담당` : '영업 본부장'}
    >
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.greeting}>
          {directorName ? `${directorName} 본부장입니다.` : '본부장입니다.'} 말은 짧게 해도,
          챙길 건 다 챙기겠습니다.
        </Text>

        {!shopName ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => nav.push({ name: 'salesBuilder' })}
            style={({ pressed }) => [styles.infoCard, pressed && styles.pressed]}
          >
            <Text style={styles.infoTitle}>가게 이름부터 알려주세요</Text>
            <Text style={styles.infoBody}>
              한 번만 넣어두면 홈페이지, 글, 답장에 제가 알아서 쓰겠습니다.
            </Text>
          </Pressable>
        ) : null}

        {homepage?.meta.publishedSlug ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="예약 확인하기"
            onPress={() => nav.push({ name: 'reservations', siteId: homepage.id })}
            style={({ pressed }) => [styles.reservationCard, pressed && styles.pressed]}
          >
            <View style={styles.bigIcon}>
              <Ionicons name="calendar-outline" size={26} color={colors.text} />
            </View>
            <View style={styles.bigText}>
              <Text style={styles.bigTitle}>
                {newReservations === null
                  ? '예약 확인'
                  : newReservations > 0
                    ? `새 예약 ${newReservations}건입니다`
                    : '새 예약은 없습니다'}
              </Text>
              <Text style={styles.bigCaption}>누르면 손님 이름과 시간을 바로 보여드립니다</Text>
            </View>
            {newReservations !== null && newReservations > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{newReservations}</Text>
              </View>
            ) : (
              <Ionicons name="chevron-forward" size={22} color={colors.textFaint} />
            )}
          </Pressable>
        ) : null}

        <View style={styles.buttons}>
          {bigButton(
            'globe-outline',
            homepage?.meta.publishedUrl
              ? '홈페이지 링크 보내기'
              : homepage
                ? '홈페이지 링크 만들기'
                : '홈페이지 만들고 링크 보내기',
            homepage?.meta.publishedUrl
              ? '카카오톡 카드로 바로 보냅니다'
              : '사진·소개·예약까지 한 번에 챙깁니다',
            () =>
              homepage?.meta.publishedUrl
                ? nav.push({ name: 'salesSite', siteId: homepage.id })
                : nav.push({ name: 'salesBuilder', siteId: homepage?.id })
          )}
          {bigButton('create-outline', 'SNS 글 써주세요', '알릴 말만 주시면 됩니다', () =>
            nav.push({ name: 'write', mode: 'sns' })
          )}
          {bigButton('chatbubble-ellipses-outline', '고객 답장 써주세요', '문의만 붙여넣어 주세요', () =>
            nav.push({ name: 'write', mode: 'cs' })
          )}
          {bigButton('receipt-outline', '견적서 만들어주세요', '품목·수량·단가만 주세요', () =>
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
            placeholder={directorName ? `${directorName} 본부장에게 말하기…` : '본부장에게 말하기…'}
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

        <Text style={styles.legacyHint}>아비는 무뚝뚝해도 사랑으로 다 챙기는 아빠 같은 본부장입니다.</Text>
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
  reservationCard: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  badge: {
    minWidth: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  badgeText: { fontSize: 15, fontWeight: '700', color: colors.onAccent },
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
  recentKind: { fontSize: 14, fontWeight: '700', color: colors.textMuted, minWidth: 52 },
  recentTitle: { flex: 1, fontSize: 16, color: colors.text },
  recentTime: { fontSize: 14, color: colors.textFaint },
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
  legacyHint: { fontSize: 14, color: colors.textFaint, textAlign: 'center' },
  pressed: { opacity: 0.65 },
});
