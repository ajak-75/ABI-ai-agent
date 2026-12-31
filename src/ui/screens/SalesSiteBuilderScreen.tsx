import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { generateSalesSite } from '../../docs/salesSite';
import { findSameShopName } from '../../docs/shopIndex';
import { splitLegacySalesPages } from '../../docs/legacySites';
import type { SalesSiteInput } from '../../docs/salesTemplate';
import { prettyUrl } from '../../docs/hosting';
import { getStore, formatRelativeTime } from '../../store';
import type { SalesTone, VaultDocument } from '../../store/types';
import { SALES_TONE_HINTS, SALES_TONE_LABELS } from '../../store/types';
import { colors, radius, spacing, typeScale } from '../../theme';
import { useApp } from '../AppContext';
import { confirmActionAsync } from '../confirm';
import { noFocusRing } from '../inputStyles';
import { BackHeader } from '../components/BackHeader';
import { ChipGrid } from '../components/ChipGrid';
import { DirectorLoading } from '../components/DirectorLoading';
import { useAppNav } from '../navigation';

const TONES: SalesTone[] = ['store', 'teacher', 'b2b', 'pro'];

const NAME_PLACEHOLDER: Record<SalesTone, string> = {
  store: '예: 모모네 빵집',
  teacher: '예: 다정 요가 클래스',
  b2b: '예: 단짠살림 유통',
  pro: '예: 온새미 스튜디오',
};

const TAGLINE_PLACEHOLDER: Record<SalesTone, string> = {
  store: '예: 매일 아침 굽는 무첨가 빵',
  teacher: '예: 주 2회, 처음 시작하는 사람을 위한 수업',
  b2b: '예: 중국 직소싱부터 국내 판매까지',
  pro: '예: 세차장 창업 20년, 현장에서 답을 드립니다',
};

const STRENGTH_PLACEHOLDERS = [
  '예: 매일 아침 직접 굽습니다',
  '예: 주차·포장 편하게 준비했습니다',
  '예: 예약 손님은 대기 없이 받습니다',
];

function clean(value: string): string {
  return value.trim();
}

/**
 * 아비 영업본부장의 첫 화면 (v5.9).
 *
 * 대표님이 정해 준 네 가지만 남긴 화면이다 — ① 가게 이야기를 적으면 고급스러운
 * 광고페이지를 만들고 ② 그 링크·인사말·이미지를 손님께 보낼 수 있게 하며 ③④ 그대로
 * 실행되게 한다. 앱을 열면 바로 이 화면이고, 아래 탭 바도 온보딩도 없다.
 *
 * 글씨는 50대 대표님이 안경 없이 읽는 크기다(제목 29, 섹션 19, 본문 17.5, 설명 15.5).
 */
export function SalesSiteBuilderScreen({ siteId }: { siteId?: string }) {
  const nav = useAppNav();
  const { bumpVersion, version } = useApp();

  const [loading, setLoading] = useState(Boolean(siteId));
  const [tone, setTone] = useState<SalesTone>('store');
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [strengths, setStrengths] = useState<string[]>(['', '', '']);
  const [phone, setPhone] = useState('');
  const [hours, setHours] = useState('');
  const [kakao, setKakao] = useState('');
  const [naver, setNaver] = useState('');
  const [booking, setBooking] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recent, setRecent] = useState<VaultDocument[]>([]);
  const [host, setHost] = useState<{ siteUrl?: string; hostId?: string; hostKey?: string }>({});

  useEffect(() => {
    if (!siteId) return;
    let cancelled = false;
    void (async () => {
      try {
        const store = await getStore();
        const found = await store.getDocument(siteId);
        if (cancelled) return;
        if (!found) {
          setError('영업 사이트를 찾지 못했습니다. 보관함에서 지워졌을 수 있습니다.');
          return;
        }
        const meta = found.meta;
        setName(meta.businessName ?? found.title);
        setTagline(meta.tagline ?? '');
        const saved = meta.strengths ?? [];
        setStrengths([saved[0] ?? '', saved[1] ?? '', saved[2] ?? '']);
        setPhone(meta.phone ?? '');
        setHours(meta.hours ?? '');
        setKakao(meta.kakao ?? '');
        setNaver(meta.naver ?? '');
        setBooking(meta.booking ?? '');
        setTone(meta.tone ?? 'store');
        setPhoto(meta.photo ?? null);
        setHost({ siteUrl: meta.siteUrl, hostId: meta.hostId, hostKey: meta.hostKey });
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : '내용을 불러오지 못했습니다.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [siteId]);

  const loadRecent = useCallback(async () => {
    if (siteId) return;
    const store = await getStore();
    const documents = await store.listDocuments();
    setRecent(
      splitLegacySalesPages(documents)
        .kept.filter((document) => document.kind === 'sales_page')
        .slice(0, 6)
    );
  }, [siteId]);

  useEffect(() => {
    if (siteId) return;
    void loadRecent();
  }, [loadRecent, version, siteId]);

  const canGenerate = useMemo(
    () => !generating && !loading && clean(name).length > 0,
    [generating, loading, name]
  );

  const setStrength = (index: number, value: string) => {
    setStrengths((current) => current.map((item, position) => (position === index ? value : item)));
  };

  const pickPhoto = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError('대표 사진을 넣으려면 사진 접근을 허용해 주세요. 사진 없이도 만들어집니다.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.7,
        exif: false,
        base64: true,
      });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset?.base64) {
        setError('사진을 읽지 못했습니다. 다른 사진으로 다시 시도해 주세요.');
        return;
      }
      const mime = asset.mimeType && asset.mimeType.startsWith('image/') ? asset.mimeType : 'image/jpeg';
      setPhoto(`data:${mime};base64,${asset.base64}`);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '사진을 불러오지 못했습니다.');
    }
  };

  const build = async () => {
    if (!canGenerate) return;
    setGenerating(true);
    setError(null);
    try {
      const store = await getStore();
      const shopName = clean(name);
      // 같은 상호의 매장이 이미 있으면 새로 쌓지 않고 그 매장을 고칠지 물어본다.
      let targetId = siteId;
      let baseHost = host;
      if (!targetId) {
        const same = await findSameShopName(store, shopName);
        if (same) {
          const editExisting = await confirmActionAsync({
            title: `'${same.title}' 매장이 이미 있습니다`,
            message:
              '지금 적은 내용으로 그 매장을 고칠까요? 「새로 만들기」를 누르면 매장이 하나 더 생깁니다.',
            confirmLabel: '그 매장 고치기',
            cancelLabel: '새로 만들기',
          });
          if (editExisting) {
            targetId = same.id;
            baseHost = {
              siteUrl: same.meta.siteUrl,
              hostId: same.meta.hostId,
              hostKey: same.meta.hostKey,
            };
          }
        }
      }
      const input: SalesSiteInput = {
        businessName: shopName,
        tagline: clean(tagline),
        strengths: strengths.map(clean).filter(Boolean),
        phone: clean(phone),
        hours: clean(hours) || undefined,
        kakao: clean(kakao),
        naver: clean(naver),
        booking: clean(booking),
        tone,
      };
      const generated = await generateSalesSite(input, { photo });
      const meta = {
        ...generated.meta,
        salesCopy: generated.copy,
        photo: photo ?? undefined,
        // 광고페이지 내용이 바뀌었으니 링크에 다시 올리고, 인사말도 새로 쓴다.
        needsPublish: true,
        greeting: undefined,
        greetingSource: undefined,
        coverStamp: undefined,
        ...baseHost,
      };
      if (targetId) {
        const updated = await store.updateDocument(targetId, {
          title: generated.title,
          text: generated.text,
          html: generated.html,
          meta,
        });
        if (!updated) throw new Error('저장된 영업 사이트를 찾지 못했습니다.');
        if (generated.aiNote) await store.recordAudit('sales_site.ai_fallback', generated.aiNote);
        bumpVersion();
        nav.replace({ name: 'salesSite', siteId: updated.id });
        return;
      }
      const saved = await store.createDocument({
        kind: 'sales_page',
        title: generated.title,
        text: generated.text,
        html: generated.html,
        staffId: null,
        staffName: null,
        meta,
      });
      if (generated.aiNote) await store.recordAudit('sales_site.ai_fallback', generated.aiNote);
      bumpVersion();
      // 만든 화면으로 바꿔 끼운다 — 뒤로 가면 바로 첫 화면(네 버튼)이다.
      nav.replace({ name: 'salesSite', siteId: saved.id });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '영업 사이트를 만들지 못했습니다.');
    } finally {
      setGenerating(false);
    }
  };

  const field = (
    label: string,
    accessibilityLabel: string,
    value: string,
    onChangeText: (next: string) => void,
    placeholder: string,
    options: { keyboardType?: 'default' | 'phone-pad' | 'url'; maxLength?: number; testID?: string } = {}
  ) => (
    <View style={styles.fieldBlock}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TextInput
        style={styles.input}
        testID={options.testID}
        accessibilityLabel={accessibilityLabel}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        keyboardType={options.keyboardType ?? 'default'}
        maxLength={options.maxLength ?? 60}
        autoCapitalize="none"
        autoCorrect={false}
      />
    </View>
  );

  const body = loading ? (
    <View style={styles.center}>
      <ActivityIndicator size="small" color={colors.text} />
      <Text style={styles.loadingText}>저장된 내용을 불러오는 중…</Text>
    </View>
  ) : (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.toneTitle}>업종 톤</Text>
        <View style={styles.toneWrap}>
          <ChipGrid
            items={TONES}
            keyOf={(item) => `tone-${item}`}
            testID="tone-grid"
            renderItem={(item) => {
              const active = tone === item;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`업종 톤 ${SALES_TONE_LABELS[item]}`}
                  accessibilityState={{ selected: active }}
                  onPress={() => setTone(item)}
                  style={({ pressed }) => [
                    styles.toneCard,
                    active && styles.toneCardActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[styles.toneLabel, active && styles.toneLabelActive]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                  >
                    {SALES_TONE_LABELS[item]}
                  </Text>
                </Pressable>
              );
            }}
          />
        </View>
        <Text style={styles.toneHint}>{SALES_TONE_HINTS[tone]}</Text>

        <View style={styles.rule} />

        <View style={styles.stepHead}>
          <Text style={styles.stepHeadLabel}>01 상호·이름</Text>
          <Text style={styles.required}>필수</Text>
        </View>
        {field('', '상호', name, setName, NAME_PLACEHOLDER[tone], { maxLength: 40 })}

        <Text style={styles.stepLabel}>02 한 줄 소개</Text>
        <Text style={styles.stepHint}>손님이 처음 읽는 한 문장입니다. 비워도 괜찮습니다.</Text>
        {field('', '한 줄 소개', tagline, setTagline, TAGLINE_PLACEHOLDER[tone], { maxLength: 80 })}

        <Text style={styles.stepLabel}>03 핵심 강점 3가지</Text>
        <Text style={styles.stepHint}>짧은 말로 적어 주세요. 문장은 AI가 다듬습니다.</Text>
        {strengths.map((value, index) => (
          <View key={`strength-${index}`} style={styles.strengthRow}>
            <Text style={styles.strengthNumber}>{index + 1}</Text>
            <TextInput
              style={[styles.input, styles.strengthInput]}
              accessibilityLabel={`강점 ${index + 1}`}
              value={value}
              onChangeText={(next) => setStrength(index, next)}
              placeholder={STRENGTH_PLACEHOLDERS[index]}
              placeholderTextColor={colors.placeholder}
              maxLength={40}
            />
          </View>
        ))}

        <Text style={styles.stepLabel}>04 연락처</Text>
        <Text style={styles.stepHint}>손님이 누르면 바로 전화·카톡·예약으로 이어집니다.</Text>
        {field('전화번호', '전화번호', phone, setPhone, '예: 010-0000-0000', {
          keyboardType: 'phone-pad',
          maxLength: 30,
          testID: 'sales-phone-input',
        })}
        {field('영업시간 (선택)', '영업시간', hours, setHours, '예: 매일 08:00–20:00 · 월요일 휴무', {
          maxLength: 60,
          testID: 'sales-hours-input',
        })}
        {field('카카오톡 (선택)', '카카오톡', kakao, setKakao, '예: @momobakery', {
          keyboardType: 'url',
          maxLength: 120,
        })}
        {field('네이버 플레이스·블로그 (선택)', '네이버', naver, setNaver, '예: blog.naver.com/...', {
          keyboardType: 'url',
          maxLength: 160,
        })}
        {field('예약 링크 (선택)', '예약 링크', booking, setBooking, '예: 네이버 예약 주소', {
          keyboardType: 'url',
          maxLength: 200,
        })}

        <Text style={styles.stepLabel}>05 대표 사진 (선택)</Text>
        <Text style={styles.stepHint}>넣으면 광고페이지와 홍보 카드 맨 위에 들어갑니다. 비워 두면 사진 없이 깔끔한 글자형으로 만들어집니다.</Text>
        <View style={styles.photoRow}>
          {photo ? (
            <Image source={{ uri: photo }} style={styles.photoThumb} resizeMode="cover" />
          ) : (
            <View style={[styles.photoThumb, styles.photoEmpty]}>
              <Ionicons name="image-outline" size={26} color={colors.textFaint} />
            </View>
          )}
          <View style={styles.photoActions}>
            <Pressable
              accessibilityLabel="대표 사진 고르기"
              onPress={() => void pickPhoto()}
              style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]}
            >
              <Ionicons name="images-outline" size={19} color={colors.text} />
              <Text style={styles.smallButtonLabel}>사진 고르기</Text>
            </Pressable>
            {photo ? (
              <Pressable
                accessibilityLabel="대표 사진 지우기"
                onPress={() => setPhoto(null)}
                style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]}
              >
                <Text style={styles.smallButtonLabel}>지우기</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <Text style={styles.note}>
          AI가 소개 문장을 다듬습니다. 가격·실적은 지어내지 않고, 민감한 개인정보는 넣지
          마세요.
        </Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {generating ? (
          <View style={styles.busyBox}>
            <DirectorLoading
              size={128}
              message="광고페이지를 만들고 있어요…"
              testID="director-loading"
            />
            <Text style={styles.busyNote}>손님께 보낼 링크까지 한 번에 만들고 있습니다.</Text>
          </View>
        ) : null}

        <Pressable
          testID="sales-build-button"
          accessibilityLabel={siteId ? '다시 만들고 링크 갱신' : '광고페이지 만들고 링크 받기'}
          onPress={() => void build()}
          disabled={!canGenerate}
          style={({ pressed }) => [
            styles.primary,
            pressed && styles.pressed,
            !canGenerate && styles.primaryDisabled,
          ]}
        >
          <Ionicons name="globe-outline" size={22} color={colors.onAccent} />
          <Text style={styles.primaryText}>
            {siteId ? '다시 만들고 링크 갱신' : '광고페이지 만들고 링크 받기'}
          </Text>
        </Pressable>

        <Text style={styles.footerNote}>
          만들면 실제 https 주소가 나옵니다. 손님 문자·카톡에 그대로 붙여 넣으세요.
        </Text>

        <View style={styles.recentBlock}>
          <Text style={styles.recentTitle}>내가 만든 광고페이지</Text>
          {recent.length === 0 ? (
            <Text style={styles.recentEmpty}>아직 없습니다. 위에서 첫 광고페이지를 만들어 보세요.</Text>
          ) : (
            recent.map((document) => (
              <Pressable
                key={document.id}
                accessibilityLabel={`최근 광고페이지 ${document.title}`}
                onPress={() => nav.push({ name: 'salesSite', siteId: document.id })}
                style={({ pressed }) => [styles.recentRow, pressed && styles.pressed]}
              >
                <View style={styles.recentText}>
                  <Text style={styles.recentName} numberOfLines={1}>
                    {document.title}
                  </Text>
                  <Text style={styles.recentMeta} numberOfLines={1}>
                    {document.meta.siteUrl
                      ? prettyUrl(document.meta.siteUrl)
                      : `링크 미발급 · ${formatRelativeTime(document.updatedAt)}`}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={22} color={colors.textMuted} />
              </Pressable>
            ))
          )}
        </View>

        <View style={{ height: spacing.xxl }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader
        eyebrow="영업본부장"
        title={siteId ? '광고페이지 고치기' : '매장 광고페이지 만들기'}
        subtitle={siteId ? '고치면 같은 링크에 바로 반영됩니다' : '가게 이야기만 적으면 됩니다'}
        onBack={nav.back}
      />
      {body}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  loadingText: { fontSize: 17, color: colors.textMuted },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  lede: {
    ...typeScale.helper,
    marginTop: spacing.sm,
    color: colors.textMuted,
  },
  toneTitle: {
    ...typeScale.section,
    color: colors.text,
  },
  toneWrap: { marginTop: spacing.sm },
  toneCard: {
    width: '100%',
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  toneCardActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  toneLabel: { ...typeScale.chip, color: colors.text },
  toneLabelActive: { color: colors.onAccent },
  toneHint: {
    ...typeScale.helper,
    marginTop: spacing.sm,
    color: colors.textMuted,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.divider,
    marginTop: spacing.xl,
  },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xl },
  stepLabel: {
    ...typeScale.section,
    color: colors.text,
    marginTop: spacing.xl,
  },
  stepHeadLabel: { ...typeScale.section, color: colors.text },
  stepHint: {
    ...typeScale.helper,
    color: colors.textMuted,
    marginTop: 4,
    marginBottom: spacing.sm,
  },
  required: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.danger,
  },
  fieldBlock: { gap: 6, marginTop: spacing.sm },
  fieldLabel: { fontSize: 15.5, fontWeight: '600', color: colors.textMuted },
  input: {
    minHeight: 58,
    ...noFocusRing,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...typeScale.body,
    color: colors.text,
  },
  strengthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: 10,
  },
  strengthNumber: {
    width: 26,
    fontSize: 17,
    fontWeight: '700',
    color: colors.textMuted,
    textAlign: 'center',
  },
  strengthInput: { flex: 1, marginTop: 0 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
  photoThumb: {
    width: 92,
    height: 92,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  photoEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  photoActions: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', flex: 1 },
  smallButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  smallButtonLabel: { fontSize: 16.5, fontWeight: '700', color: colors.text },
  note: {
    ...typeScale.helper,
    marginTop: spacing.xl,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    color: colors.textMuted,
  },
  error: { marginTop: spacing.md, ...typeScale.helper, color: colors.danger },
  busyBox: {
    marginTop: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
  },
  busyNote: {
    ...typeScale.helper,
    color: colors.textMuted,
    textAlign: 'center',
    paddingBottom: spacing.sm,
  },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: spacing.xl,
    minHeight: 62,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  primaryDisabled: { opacity: 0.32 },
  primaryText: { ...typeScale.button, color: colors.onAccent },
  footerNote: {
    ...typeScale.helper,
    marginTop: spacing.md,
    color: colors.textMuted,
    textAlign: 'center',
  },
  recentBlock: {
    marginTop: spacing.xxl,
    paddingTop: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  recentTitle: {
    ...typeScale.section,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  recentEmpty: {
    ...typeScale.helper,
    color: colors.textMuted,
    paddingVertical: spacing.md,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  recentText: { flex: 1, gap: 3 },
  recentName: { fontSize: 18.5, fontWeight: '700', color: colors.text },
  recentMeta: { fontSize: 15.5, color: colors.textMuted },
  pressed: { opacity: 0.65 },
});
