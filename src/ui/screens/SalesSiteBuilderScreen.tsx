import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { getStore } from '../../store';
import type { SalesTone } from '../../store/types';
import { SALES_TONE_HINTS, SALES_TONE_LABELS } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { noFocusRing } from '../inputStyles';
import { BackHeader } from '../components/BackHeader';
import { useAppNav } from '../navigation';

const TONES: SalesTone[] = ['store', 'teacher', 'b2b', 'pro'];

const NAME_PLACEHOLDER: Record<SalesTone, string> = {
  store: '예: 행복빵집',
  teacher: '예: 행복 요가 클래스',
  b2b: '예: 행복유통',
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

export function SalesSiteBuilderScreen({ siteId }: { siteId?: string }) {
  const nav = useAppNav();
  const { bumpVersion, profile, director, updateProfile } = useApp();

  const [loading, setLoading] = useState(Boolean(siteId));
  const [tone, setTone] = useState<SalesTone>(profile.tone ?? 'store');
  const [name, setName] = useState(siteId ? '' : profile.companyName ?? '');
  const [tagline, setTagline] = useState(siteId ? '' : profile.tagline ?? '');
  const [strengths, setStrengths] = useState<string[]>(
    siteId
      ? ['', '', '']
      : [profile.strengths?.[0] ?? '', profile.strengths?.[1] ?? '', profile.strengths?.[2] ?? '']
  );
  const [phone, setPhone] = useState(siteId ? '' : profile.phone ?? '');
  const [kakao, setKakao] = useState(siteId ? '' : profile.kakao ?? '');
  const [naver, setNaver] = useState(siteId ? '' : profile.naver ?? '');
  const [booking, setBooking] = useState(siteId ? '' : profile.booking ?? '');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const canGenerate = useMemo(
    () => !generating && !loading && clean(name).length > 0,
    [generating, loading, name]
  );

  const setStrength = (index: number, value: string) => {
    setStrengths((current) => current.map((item, position) => (position === index ? value : item)));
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
      await updateProfile({
        companyName: input.businessName,
        tagline: input.tagline,
        strengths: input.strengths,
        phone: input.phone,
        kakao: input.kakao,
        naver: input.naver,
        booking: input.booking,
        tone: input.tone,
      });
      const store = await getStore();
      if (siteId) {
        const updated = await store.updateDocument(siteId, {
          title: generated.title,
          text: generated.text,
          html: generated.html,
          meta: generated.meta,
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
        staffId: director?.id ?? null,
        staffName: director?.name ?? null,
        meta: generated.meta,
      });
      if (generated.aiNote) await store.recordAudit('sales_site.ai_fallback', generated.aiNote);
      bumpVersion();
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

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader
        eyebrow="1PAGE SALES SITE"
        title={siteId ? '영업 사이트 수정' : '내 가게 영업 사이트'}
        subtitle={siteId ? '고치고 다시 만들면 바로 반영됩니다' : '4칸만 채우면 바로 완성됩니다'}
        onBack={nav.back}
      />

      {loading ? (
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
            {field('전화번호', '전화번호', phone, setPhone, '예: 010-0000-0000', {
              keyboardType: 'phone-pad',
              maxLength: 30,
            })}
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
                <Text style={styles.busyText}>1페이지 영업 사이트를 만들고 있어요…</Text>
              </View>
            ) : null}

            <Pressable
              accessibilityLabel="영업 사이트 만들기"
              onPress={() => void build()}
              disabled={!canGenerate}
              style={({ pressed }) => [
                styles.primary,
                pressed && styles.pressed,
                !canGenerate && styles.primaryDisabled,
              ]}
            >
              <Ionicons name="sparkles" size={15} color={colors.onAccent} />
              <Text style={styles.primaryText}>
                {siteId ? '다시 만들기' : 'AI로 영업 사이트 만들기'}
              </Text>
            </Pressable>

            <Text style={styles.footerNote}>
              만든 사이트는 기기 보관함에 저장됩니다. 언제든 열어 고치고, HTML 파일로 카톡·드라이브·
              메일로 보낼 수 있습니다.
            </Text>

            <View style={{ height: spacing.xxl }} />
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  loadingText: { fontSize: 14.5, color: colors.textMuted },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  eyebrowLine: {
    fontSize: 13,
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
  toneLabel: { fontSize: 14, fontWeight: '600', letterSpacing: 0.05, color: colors.textMuted },
  toneLabelActive: { color: colors.onAccent },
  toneHint: {
    marginTop: spacing.sm,
    fontSize: 13.5,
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
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: colors.textMuted,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  stepHint: {
    fontSize: 13,
    lineHeight: 16,
    color: colors.textFaint,
    marginTop: -spacing.xs,
    marginBottom: spacing.sm,
  },
  required: { color: colors.danger, fontWeight: '700' },
  fieldBlock: { gap: 5 },
  fieldLabel: { fontSize: 13, color: colors.textFaint, letterSpacing: 0.1 },
  input: {
    minHeight: 46,
    ...noFocusRing,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 15.5,
    color: colors.text,
  },
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  strengthNumber: {
    width: 18,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: colors.textFaint,
  },
  strengthInput: { flex: 1 },
  aiNote: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xl,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  aiNoteText: { flex: 1, fontSize: 13.5, lineHeight: 17, color: colors.textMuted },
  error: { marginTop: spacing.md, fontSize: 14, lineHeight: 17, color: colors.danger },
  busyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  busyText: { fontSize: 14, fontWeight: '600', color: colors.text },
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
  primaryText: { fontSize: 15.5, fontWeight: '700', letterSpacing: 0.1, color: colors.onAccent },
  footerNote: {
    marginTop: spacing.md,
    fontSize: 13,
    lineHeight: 16,
    color: colors.textFaint,
    textAlign: 'center',
  },
  pressed: { opacity: 0.7 },
});
