import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  formatReservationWhen,
  listHomepageReservations,
  reservationStatusLabel,
  updateHomepageReservationStatus,
} from '../../homepage/api';
import type { HomepageReservation, ReservationStatus } from '../../homepage/api';
import { sendHomepageSmsDirect } from '../../homepage/directSms';
import { sendHomepageSms } from '../../homepage/sms';
import { SalesCardCapture } from '../../docs/salesCard';
import type { SalesCardCaptureHandle } from '../../docs/salesCard';
import { localSalesCopy } from '../../docs/salesTemplate';
import type { SalesSiteInput } from '../../docs/salesTemplate';
import { getStore } from '../../store';
import type { VaultDocument } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { BackHeader } from '../components/BackHeader';
import { useAppNav } from '../navigation';

/** 예약 확인 — 새 예약이 맨 위에 보이고, 확인했는지만 누르면 된다. */
export function ReservationsScreen({ siteId }: { siteId: string }) {
  const nav = useAppNav();
  const { director, bumpVersion } = useApp();
  const [site, setSite] = useState<VaultDocument | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [reservations, setReservations] = useState<HomepageReservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const cardRef = useRef<SalesCardCaptureHandle>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const store = await getStore();
      const found = await store.getDocument(siteId);
      setSite(found);
      const publishedSlug = found?.meta.publishedSlug;
      if (!publishedSlug) {
        setSlug(null);
        setReservations([]);
        setError('아직 홈페이지 주소가 없어요. 홈페이지를 완성하면 예약이 여기에 모여요.');
        return;
      }
      setSlug(publishedSlug);
      setReservations(await listHomepageReservations(publishedSlug));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '예약을 불러오지 못했어요.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [siteId]);

  useEffect(() => {
    void load();
  }, [load]);

  const refresh = () => {
    setRefreshing(true);
    void load();
  };

  const changeStatus = async (reservation: HomepageReservation, status: ReservationStatus) => {
    if (!slug || updatingId) return;
    setUpdatingId(reservation.id);
    setError(null);
    try {
      const updated = await updateHomepageReservationStatus({
        slug,
        reservationId: reservation.id,
        status,
      });
      setReservations((current) =>
        current.map((item) => (item.id === updated.id ? updated : item))
      );
      bumpVersion();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '예약 상태를 바꾸지 못했어요.');
    } finally {
      setUpdatingId(null);
    }
  };

  /**
   * 손님 예약 번호로 버튼만 누르면 문자가 바로 간다 (사용자 결정).
   * 처음 한 번 문자 허용을 묻고, 안 되거나 실패하면 이유를 알리고
   * 사진 문자 화면 방식으로 이어서 보낸다.
   */
  const sendDirectSms = async (reservation: HomepageReservation) => {
    if (sendingId) return;
    if (!site?.meta.publishedUrl) {
      setError('홈페이지가 완성되면 보낼 수 있어요.');
      return;
    }
    setSendingId(reservation.id);
    setNotice(null);
    try {
      const result = await sendHomepageSmsDirect({
        phone: reservation.phone,
        businessName: site.meta.businessName ?? site.title,
        url: site.meta.publishedUrl,
        reservation: true,
      });
      if (result.ok) {
        setNotice(result.message);
        return;
      }
      if (result.fallback) {
        const composer = await sendPhotoSms(reservation, true);
        setNotice(composer ? `${result.message} ${composer}` : result.message);
        return;
      }
      setNotice(result.message);
    } finally {
      setSendingId(null);
    }
  };

  /** 사진까지 문자 화면으로 보낸다. 문자 화면에서 보내기만 누르면 된다. */
  const sendPhotoSms = async (
    reservation: HomepageReservation,
    alreadySending = false
  ): Promise<string | null> => {
    if (!alreadySending && sendingId) return null;
    if (!site?.meta.publishedUrl) {
      setError('홈페이지가 완성되면 보낼 수 있어요.');
      return null;
    }
    if (!alreadySending) {
      setSendingId(reservation.id);
      setNotice(null);
    }
    try {
      let cardDataUrl: string | null = null;
      if (!site.meta.photoUri && !site.meta.photoUrl && cardRef.current) {
        const input: SalesSiteInput = {
          businessName: site.meta.businessName ?? site.title,
          tagline: site.meta.tagline ?? '',
          strengths: site.meta.strengths ?? [],
          phone: site.meta.phone ?? '',
          kakao: site.meta.kakao ?? '',
          naver: site.meta.naver ?? '',
          booking: site.meta.booking ?? '',
          tone: site.meta.tone ?? 'store',
          publicUrl: site.meta.publishedUrl,
        };
        cardDataUrl = await cardRef.current
          .capture(input, site.meta.salesCopy ?? localSalesCopy(input))
          .catch(() => null);
      }
      const result = await sendHomepageSms({
        phone: reservation.phone,
        businessName: site.meta.businessName ?? site.title,
        url: site.meta.publishedUrl,
        reservation: true,
        photoUri: site.meta.photoUri,
        photoUrl: site.meta.photoUrl,
        cardDataUrl,
      });
      if (!alreadySending) setNotice(result.message);
      return result.message;
    } finally {
      if (!alreadySending) setSendingId(null);
    }
  };

  const newCount = reservations.filter((item) => item.status === 'new').length;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader
        title="예약 확인"
        subtitle={
          director
            ? `${director.name} 제가 모아뒀습니다`
            : '본부장이 모아뒀어요'
        }
        onBack={nav.back}
        right={
          <Pressable
            accessibilityLabel="예약 새로고침"
            onPress={refresh}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          >
            <Ionicons name="refresh" size={21} color={colors.text} />
          </Pressable>
        }
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.text} />
            <Text style={styles.muted}>예약 확인 중입니다…</Text>
          </View>
        ) : (
          <>
            <Text style={styles.summary}>
              {newCount > 0 ? `새 예약 ${newCount}건입니다` : '새 예약은 없습니다'}
            </Text>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {notice ? <Text style={styles.notice}>{notice}</Text> : null}

            {reservations.length === 0 && !error ? (
              <View style={styles.empty}>
                <Ionicons name="calendar-outline" size={38} color={colors.textFaint} />
                <Text style={styles.emptyTitle}>아직 예약이 없습니다</Text>
                <Text style={styles.muted}>
                  홈페이지 주소를 보내면 예약이 여기에 모입니다.
                </Text>
              </View>
            ) : null}

            {reservations.map((reservation) => (
              <View key={reservation.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.when}>
                    {formatReservationWhen(reservation.date, reservation.time)}
                  </Text>
                  <Text
                    style={[
                      styles.status,
                      reservation.status === 'new' && styles.statusNew,
                      reservation.status === 'cancelled' && styles.statusCancelled,
                    ]}
                  >
                    {reservationStatusLabel(reservation.status)}
                  </Text>
                </View>
                <Text style={styles.customer}>{reservation.customerName}님</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${reservation.customerName}님에게 전화하기`}
                  onPress={() => void Linking.openURL(`tel:${reservation.phone.replace(/[^0-9+]/g, '')}`)}
                  style={({ pressed }) => [styles.phoneRow, pressed && styles.pressed]}
                >
                  <Ionicons name="call-outline" size={20} color={colors.text} />
                  <Text style={styles.phone}>{reservation.phone}</Text>
                </Pressable>
                {reservation.note ? <Text style={styles.note}>{reservation.note}</Text> : null}

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${reservation.customerName}님에게 홈페이지 링크 문자로 보내기`}
                  disabled={sendingId === reservation.id}
                  onPress={() => void sendDirectSms(reservation)}
                  style={({ pressed }) => [styles.smsButton, pressed && styles.pressed]}
                >
                  {sendingId === reservation.id ? (
                    <ActivityIndicator color={colors.text} />
                  ) : (
                    <Ionicons name="chatbubble-ellipses-outline" size={22} color={colors.text} />
                  )}
                  <Text style={styles.smsButtonText}>홈페이지 링크 문자로 보내기</Text>
                </Pressable>
                <Text style={styles.smsCaption}>버튼만 누르면 바로 가요</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${reservation.customerName}님에게 사진까지 문자 보내기`}
                  disabled={sendingId === reservation.id}
                  onPress={() => void sendPhotoSms(reservation)}
                  style={({ pressed }) => [styles.photoSmsButton, pressed && styles.pressed]}
                >
                  <Text style={styles.photoSmsButtonText}>사진까지 문자 보내기</Text>
                </Pressable>

                {reservation.status === 'new' ? (
                  <View style={styles.actions}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="예약 확인했어요"
                      disabled={updatingId === reservation.id}
                      onPress={() => void changeStatus(reservation, 'confirmed')}
                      style={({ pressed }) => [styles.confirm, pressed && styles.pressed]}
                    >
                      <Text style={styles.confirmText}>확인했어요</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="예약을 취소로 표시"
                      disabled={updatingId === reservation.id}
                      onPress={() => void changeStatus(reservation, 'cancelled')}
                      style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
                    >
                      <Text style={styles.cancelText}>취소</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ))}
          </>
        )}
      </ScrollView>
      <SalesCardCapture ref={cardRef} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.md },
  center: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxxl },
  summary: { fontSize: 20, lineHeight: 28, fontWeight: '700', color: colors.text },
  muted: { fontSize: 15, lineHeight: 22, color: colors.textMuted, textAlign: 'center' },
  error: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxxl },
  emptyTitle: { fontSize: 19, fontWeight: '700', color: colors.text },
  card: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: spacing.sm,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  when: { fontSize: 19, fontWeight: '700', color: colors.text },
  status: { fontSize: 14, fontWeight: '700', color: colors.textMuted },
  statusNew: { color: colors.success },
  statusCancelled: { color: colors.danger },
  customer: { fontSize: 17, color: colors.text },
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 36 },
  phone: { fontSize: 17, fontWeight: '700', color: colors.text },
  note: { fontSize: 15, lineHeight: 22, color: colors.textMuted },
  notice: { fontSize: 15, lineHeight: 22, color: colors.textMuted },
  smsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  smsButtonText: { fontSize: 17, fontWeight: '700', color: colors.text },
  smsCaption: { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginTop: 4 },
  photoSmsButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    marginTop: 2,
  },
  photoSmsButtonText: { fontSize: 15, fontWeight: '700', color: colors.textMuted },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  confirm: {
    flex: 1,
    minHeight: 54,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: { fontSize: 17, fontWeight: '700', color: colors.onAccent },
  cancel: {
    minWidth: 86,
    minHeight: 54,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontSize: 16, fontWeight: '700', color: colors.textMuted },
  pressed: { opacity: 0.65 },
});
