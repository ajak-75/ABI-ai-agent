import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { copyHomepageLinkForKakao, listHomepageReservations } from '../../homepage/api';
import { formatRelativeTime, getStore } from '../../store';
import type { VaultDocument } from '../../store/types';
import { DOCUMENT_KIND_SHORT } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { DirectorCharacter } from '../components/DirectorCharacter';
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
  const [notice, setNotice] = useState<string | null>(null);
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

  // 카톡은 복사 기능이다. 인사말+홈페이지 링크를 복사하고 안내를 보여준다.
  const sendHomepageToKakao = () => {
    if (homepage?.meta.publishedUrl) {
      void copyHomepageLinkForKakao({
        businessName: homepage.meta.businessName ?? homepage.title,
        tagline: homepage.meta.tagline,
        directorName,
        url: homepage.meta.publishedUrl,
      }).then(setNotice);
    } else if (homepage) {
      nav.push({ name: 'salesSite', siteId: homepage.id });
    } else {
      nav.push({ name: 'salesBuilder' });
    }
  };

  const sendFreeText = () => {
    const text = input.trim();
    if (!text) return;
    setInput('');
    if (/예약/.test(text) && homepage) {
      nav.push({ name: 'reservations', siteId: homepage.id });
    } else if (/카톡|카카오톡|링크\s*보내|주소\s*보내/.test(text)) {
      sendHomepageToKakao();
    } else if (/영업\s*사이트|홈페이지|페이지\s*만들/.test(text)) {
      nav.push({ name: 'salesBuilder', siteId: homepage?.id });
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
    <Screen title="오늘 일, 맡겨주세요">
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={{ alignItems: 'center', paddingVertical: spacing.sm }}>
          <DirectorCharacter size={88} accessibilityLabel={`${directorName || '영업'} 본부장 캐릭터`} />
        </View>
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
            '홈페이지 만들기',
            '가게 소개 페이지를 만들어드려요',
            () => nav.push({ name: 'salesBuilder', siteId: homepage?.id })
          )}
          {bigButton(
            'copy-outline',
            '홈페이지 링크 카카오톡으로 보내기',
            homepage?.meta.publishedUrl
              ? '누르면 복사돼요. 카톡에 붙여넣어주세요'
              : homepage
                ? '누르면 홈페이지가 완성되고 보낼 수 있어요'
                : '먼저 홈페이지를 만들어주세요',
            sendHomepageToKakao
          )}
          {notice ? <Text style={styles.notice}>{notice}</Text> : null}
          {bigButton('create-outline', '인스타·스레드 글 써주세요', '인스타그램·스레드에 올릴 글을 써드려요', () =>
            nav.push({ name: 'write', mode: 'sns' })
          )}
          {bigButton('chatbubble-ellipses-outline', '고객 답장 써주세요', '손님이 보낸 문자를 붙여넣으면 답장을 써드려요', () =>
            nav.push({ name: 'write', mode: 'cs' })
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

      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg },
  infoCard: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  infoTitle: { fontSize: 17, fontWeight: '600', color: colors.text },
  infoBody: { fontSize: 17, lineHeight: 24, color: colors.textMuted },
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
  notice: { fontSize: 15, lineHeight: 21, color: colors.textMuted, textAlign: 'center' },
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
  bigCaption: { fontSize: 15, lineHeight: 21, color: colors.textMuted },
  recent: { gap: spacing.sm },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  recentKind: { fontSize: 14, fontWeight: '700', color: colors.textMuted, minWidth: 52 },
  recentTitle: { flex: 1, fontSize: 17, color: colors.text },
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
  sendLabel: { fontSize: 17, fontWeight: '700', color: colors.onAccent },
  pressed: { opacity: 0.65 },
});
