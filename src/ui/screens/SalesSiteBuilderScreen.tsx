import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from '@react-navigation/native';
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
import type { SalesSiteInput } from '../../docs/salesTemplate';
import { prettyUrl } from '../../docs/hosting';
import { getStore, formatRelativeTime } from '../../store';
import type { SalesTone, VaultDocument } from '../../store/types';
import { SALES_TONE_HINTS, SALES_TONE_LABELS } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { noFocusRing } from '../inputStyles';
import { BackHeader } from '../components/BackHeader';
import { useAppNav } from '../navigation';

const TONES: SalesTone[] = ['store', 'teacher', 'b2b', 'pro'];

const NAME_PLACEHOLDER: Record<SalesTone, string> = {
  store: '예: 모모네 빵집',
  teacher: '예: 다정 요가 클래스',
  b2b: '예: 단짠살림 유통',
  pro: '예: 서정일 세차 컨설팅',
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
 * 아비 영업본부장의 첫 화면 (v4.2).
 *
 * 앱을 열면 바로 이 화면이다 — 가게 이야기를 몇 칸 적으면 홈페이지가 만들어지고,
 * 결과 화면에서 실제 링크·인사말·홍보 카드를 손님께 보낼 수 있다. 같은 화면을
 * `salesBuilder` 경로로 열면 기존 사이트 수정 모드가 된다(뒤로 헤더 포함).
 */
export function SalesSiteBuilderScreen({
  siteId,
  embedded = false,
}: {
  siteId?: string;
  embedded?: boolean;
}) {
  const nav = useAppNav();
  const { bumpVersion, version } = useApp();

  const [loading, setLoading] = useState(Boolean(siteId));
  const [tone, setTone] = useState<SalesTone>('store');
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [strengths, setStrengths] = useState<string[]>(['', '', '']);
  const [phone, setPhone] = useState('');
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
    setRecent(documents.filter((document) => document.kind === 'sales_page').slice(0, 3));
  }, [siteId]);

  useFocusEffect(
    useCallback(() => {
      void loadRecent();
    }, [loadRecent, version])
  );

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
        setError('대표 사진을 넣으려면 사진 접근을 허용해 주세요. 사진 없이도 카드는 만들어집니다.');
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
      const input: SalesSiteInput = {
        businessName: clean(name),
        tagline: clean(tagline),
        strengths: strengths.map(clean).filter(Boolean),
        phone: clean(phone),
        kakao: clean(kakao),
        naver: clean(naver),
        booking: clean(booking),
        tone,
      };
      const generated = await generateSalesSite(input);
      const meta = {
        ...generated.meta,
        salesCopy: generated.copy,
        photo: photo ?? undefined,
        // 홈페이지 내용이 바뀌었으니 링크에 다시 올리고, 인사말도 새로 쓴다.
        needsPublish: true,
        greeting: undefined,
        greetingSource: undefined,
        coverStamp: undefined,
        ...host,
      };
      const store = await getStore();
      if (siteId) {
        const updated = await store.updateDocument(siteId, {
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
      nav.push({ name: 'salesSite', siteId: saved.id });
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
    options: { keyboardType?: 'default' | 'phone-pad' | 'url'; maxLength?: number } = {}
  ) => (
    <View style={styles.fieldBlock}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TextInput
        style={styles.input}
        accessibilityLabel={accessibilityLabel}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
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
        {embedded ? (
          <View style={styles.intro}>
            <Text style={styles.brandLine}>ABI · SALES DIRECTOR</Text>
            <Text style={styles.display}>아비 영업본부장</Text>
            <Text style={styles.lede}>
              가게 이야기를 몇 줄 적어 주세요. 1페이지 홈페이지와 실제 링크, 손님께 보낼
              인사말과 홍보 카드까지 한 번에 만들어 드립니다.
            </Text>
          </View>
        ) : null}

        <Text style={styles.eyebrowLine}>업종 톤</Text>
        <View style={styles.toneGrid}>
          {TONES.map((item) => {
            const active = tone === item;
            return (
              <Pressable
                key={item}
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
                <Text style={[styles.toneLabel, active && styles.toneLabelActive]}>
                  {SALES_TONE_LABELS[item]}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.toneHint}>{SALES_TONE_HINTS[tone]}</Text>

        <View style={styles.rule} />

        <Text style={styles.stepLabel}>
          01 — 상호 · 이름 <Text style={styles.required}>필수</Text>
        </Text>
        {field('', '상호', name, setName, NAME_PLACEHOLDER[tone], {
          maxLength: 40,
        })}

        <Text style={styles.stepLabel}>02 — 한 줄 소개</Text>
        <Text style={styles.stepHint}>
          고객이 처음 읽는 한 문장입니다. 비워 두면 AI가 강점으로 문장을 만듭니다.
        </Text>
        {field('', '한 줄 소개', tagline, setTagline, TAGLINE_PLACEHOLDER[tone], {
          maxLength: 80,
        })}

        <Text style={styles.stepLabel}>03 — 핵심 강점 3가지</Text>
        <Text style={styles.stepHint}>
          짧은 말로 적어 주세요. 문장은 AI가 다듬고, 없으면 적은 그대로 씁니다.
        </Text>
        {strengths.map((value, index) => (
          <View key={`strength-${index}`} style={styles.strengthRow}>
            <Text style={styles.strengthNumber}>0{index + 1}</Text>
            <TextInput
              style={[styles.input, styles.strengthInput]}
              accessibilityLabel={`강점 ${index + 1}`}
              value={value}
              onChangeText={(next) => setStrength(index, next)}
              placeholder={STRENGTH_PLACEHOLDERS[index]}
              placeholderTextColor={colors.textFaint}
              maxLength={40}
            />
          </View>
        ))}

        <Text style={styles.stepLabel}>04 — 연락처</Text>
        <Text style={styles.stepHint}>
          손님이 누르면 바로 전화·카톡·예약으로 이어지도록 링크로 걸어 둡니다.
        </Text>
        <TextInput
          style={styles.input}
          testID="sales-phone-input"
          accessibilityLabel="전화번호"
          value={phone}
          onChangeText={setPhone}
          placeholder="예: 010-0000-0000"
          placeholderTextColor={colors.textFaint}
          keyboardType="phone-pad"
          maxLength={30}
        />
        {field(
          '카카오톡 ID · 오픈채팅 링크',
          '카카오톡',
          kakao,
          setKakao,
          '예: @momobakery 또는 open.kakao.com/o/...',
          { keyboardType: 'url', maxLength: 120 }
        )}
        {field(
          '네이버 플레이스 · 블로그',
          '네이버',
          naver,
          setNaver,
          '예: blog.naver.com/... 또는 가게 이름',
          { keyboardType: 'url', maxLength: 160 }
        )}
        {field('예약 링크', '예약 링크', booking, setBooking, '예: 네이버 예약·구글 폼 주소', {
          keyboardType: 'url',
          maxLength: 200,
        })}

        <Text style={styles.stepLabel}>05 — 가게 대표 사진 (선택)</Text>
        <Text style={styles.stepHint}>
          넣으면 홍보 카드 위쪽에 들어갑니다. 없으면 글자만으로 고급스러운 카드를 그립니다.
        </Text>
        <View style={styles.photoRow}>
          {photo ? (
            <Image source={{ uri: photo }} style={styles.photoThumb} resizeMode="cover" />
          ) : (
            <View style={[styles.photoThumb, styles.photoEmpty]}>
              <Ionicons name="image-outline" size={18} color={colors.textFaint} />
            </View>
          )}
          <View style={styles.photoActions}>
            <Pressable
              accessibilityLabel="대표 사진 고르기"
              onPress={() => void pickPhoto()}
              style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]}
            >
              <Ionicons name="images-outline" size={13} color={colors.text} />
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

        <View style={styles.aiNote}>
          <Ionicons name="sparkles-outline" size={13} color={colors.textMuted} />
          <Text style={styles.aiNoteText}>
            기본 AI 두뇌가 소개 문구를 다듬고, 연결이 안 되면 적어 주신 말 그대로 단정한
            1페이지를 만듭니다. 없는 실적·가격은 지어내지 않습니다. 무료 공용 AI를 거치므로
            민감한 개인정보는 넣지 마세요.
          </Text>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {generating ? (
          <View style={styles.busyBox}>
            <ActivityIndicator size="small" color={colors.text} />
            <Text style={styles.busyText}>홈페이지를 만들고 있어요…</Text>
          </View>
        ) : null}

        <Pressable
          accessibilityLabel={siteId ? '다시 만들고 링크 갱신' : '홈페이지 만들고 링크 받기'}
          onPress={() => void build()}
          disabled={!canGenerate}
          style={({ pressed }) => [
            styles.primary,
            pressed && styles.pressed,
            !canGenerate && styles.primaryDisabled,
          ]}
        >
          <Ionicons name="globe-outline" size={15} color={colors.onAccent} />
          <Text style={styles.primaryText}>
            {siteId ? '다시 만들고 링크 갱신' : '홈페이지 만들고 링크 받기'}
          </Text>
        </Pressable>

        <Text style={styles.footerNote}>
          만들면 실제 https 주소가 발급됩니다. 손님 문자·카톡에 그대로 붙여 넣을 수 있어요.
        </Text>

        {recent.length > 0 ? (
          <View style={styles.recentBlock}>
            <Text style={styles.recentTitle}>최근에 만든 홈페이지</Text>
            {recent.map((document) => (
              <Pressable
                key={document.id}
                accessibilityLabel={`최근 홈페이지 ${document.title}`}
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
                <Ionicons name="chevron-forward" size={14} color={colors.textFaint} />
              </Pressable>
            ))}
          </View>
        ) : null}

        <View style={{ height: spacing.xxl }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );

  if (embedded) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        {body}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader
        eyebrow="SALES DIRECTOR"
        title={siteId ? '영업 사이트 수정' : '내 가게 영업 사이트'}
        subtitle={siteId ? '고치면 같은 링크에 바로 반영됩니다' : '4칸만 채우면 바로 완성됩니다'}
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
  loadingText: { fontSize: 12, color: colors.textMuted },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  intro: { marginBottom: spacing.lg },
  brandLine: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2.2,
    color: colors.textFaint,
  },
  display: {
    marginTop: 10,
    fontSize: 27,
    fontWeight: '600',
    letterSpacing: -0.8,
    color: colors.text,
  },
  lede: {
    marginTop: spacing.sm,
    fontSize: 12.5,
    lineHeight: 20,
    color: colors.textMuted,
    maxWidth: 360,
  },
  eyebrowLine: {
    marginTop: spacing.md,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: colors.textMuted,
  },
  toneGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.sm },
  toneCard: {
    paddingHorizontal: spacing.md,
    paddingVertical: 9,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  toneCardActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  toneLabel: { fontSize: 11.5, fontWeight: '600', letterSpacing: 0.05, color: colors.textMuted },
  toneLabelActive: { color: colors.onAccent },
  toneHint: {
    marginTop: spacing.sm,
    fontSize: 11,
    lineHeight: 16,
    color: colors.textFaint,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.divider,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  stepLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: colors.textMuted,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  stepHint: {
    fontSize: 10.5,
    lineHeight: 16,
    color: colors.textFaint,
    marginTop: -spacing.xs,
    marginBottom: spacing.sm,
  },
  required: { color: colors.danger, fontWeight: '700' },
  fieldBlock: { gap: 5 },
  fieldLabel: { fontSize: 10.5, color: colors.textFaint, letterSpacing: 0.1 },
  input: {
    minHeight: 46,
    ...noFocusRing,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 14,
    color: colors.text,
  },
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 6 },
  strengthNumber: {
    width: 18,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: colors.textFaint,
  },
  strengthInput: { flex: 1 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  photoThumb: { width: 64, height: 64, borderRadius: radius.md, backgroundColor: colors.surfaceMuted },
  photoEmpty: { alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  photoActions: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  smallButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  smallButtonLabel: { fontSize: 11, fontWeight: '600', color: colors.text },
  aiNote: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xl,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  aiNoteText: { flex: 1, fontSize: 11, lineHeight: 17, color: colors.textMuted },
  error: { marginTop: spacing.md, fontSize: 11.5, lineHeight: 17, color: colors.danger },
  busyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  busyText: { fontSize: 11.5, fontWeight: '600', color: colors.text },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.lg,
    height: 50,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  primaryDisabled: { opacity: 0.3 },
  primaryText: { fontSize: 14, fontWeight: '700', letterSpacing: 0.1, color: colors.onAccent },
  footerNote: {
    marginTop: spacing.md,
    fontSize: 10.5,
    lineHeight: 16,
    color: colors.textFaint,
    textAlign: 'center',
  },
  recentBlock: {
    marginTop: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  recentTitle: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: colors.textMuted,
    marginBottom: spacing.xs,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  recentText: { flex: 1, gap: 2 },
  recentName: { fontSize: 13, fontWeight: '600', color: colors.text },
  recentMeta: { fontSize: 10.5, color: colors.textFaint },
  pressed: { opacity: 0.7 },
});
