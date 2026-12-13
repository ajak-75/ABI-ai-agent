import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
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

import { generateDocument } from '../../docs/generator';
import { generateMiniApp } from '../../docs/miniApps';
import { getStore } from '../../store';
import type { DocumentKind } from '../../store/types';
import {
  DOCUMENT_GROUPS,
  DOCUMENT_KIND_LABELS,
  MINI_APP_TEMPLATES,
} from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { noFocusRing } from '../inputStyles';
import { BackHeader } from '../components/BackHeader';
import { MiniSwitch } from '../components/MiniSwitch';
import { Monogram } from '../components/Monogram';
import { useAppNav } from '../navigation';

const TOPIC_HINTS: Partial<Record<DocumentKind, string>> = {
  quote: '예: 실리콘 찜기 2종 · 수량 100 · 단가 5,900원',
  purchase_order: '예: 실리콘 찜기 2종 · 수량 100 · 단가 5,900원',
  statement: '예: 12월 실리콘 찜기 납품',
  contract: '예: 상세페이지 제작 용역',
  business_plan: '예: 단짠살림 스마트스토어 6개월 계획',
  minutes: '예: 12월 소싱 회의',
  proposal: '예: 맘카페 공동구매 제안',
  detail_page: '예: 실리콘 찜기 2종 · 판매가 19,900원',
  card_news: '예: 오래 쓰는 주방용품 고르는 3가지 기준',
  deck: '예: 단짠살림 2027 성장 전략',
};

const KIND_PLACEHOLDER: Partial<Record<DocumentKind, string>> = {
  quote: '견적서',
  purchase_order: '발주서',
  statement: '거래명세표',
  contract: '계약서',
  business_plan: '사업계획서',
  minutes: '회의록',
  proposal: '제안서',
  detail_page: '상세페이지',
  card_news: '카드뉴스',
  deck: 'PPT 발표자료',
};

export function ComposerScreen({
  mode,
  kind: initialKind,
  templateId: initialTemplateId,
}: {
  mode: 'document' | 'miniapp';
  kind?: DocumentKind;
  templateId?: string;
}) {
  const nav = useAppNav();
  const { profile, staff, activeStaff, bumpVersion } = useApp();

  const [kind, setKind] = useState<DocumentKind>(initialKind ?? 'quote');
  const [topic, setTopic] = useState('');
  const [client, setClient] = useState('');
  const [amount, setAmount] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [taxIncluded, setTaxIncluded] = useState(true);
  const [contractType, setContractType] = useState<'nda' | 'service'>('service');
  const [audience, setAudience] = useState('');
  const [notes, setNotes] = useState('');
  const [staffId, setStaffId] = useState<string | null>(
    (activeStaff[0] ?? staff[0])?.id ?? null
  );

  const [templateId, setTemplateId] = useState<string | null>(initialTemplateId ?? null);
  const [prompt, setPrompt] = useState(
    MINI_APP_TEMPLATES.find((item) => item.id === initialTemplateId)?.prompt ?? ''
  );

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const author = staff.find((member) => member.id === staffId) ?? null;
  const isNumeric = kind === 'quote' || kind === 'purchase_order' || kind === 'statement';
  const isMarketing = kind === 'detail_page' || kind === 'card_news' || kind === 'deck';
  const showMoney = isNumeric || kind === 'detail_page';

  const canGenerate = useMemo(() => {
    if (generating) return false;
    if (mode === 'miniapp') return prompt.trim().length >= 4;
    return topic.trim().length >= 2;
  }, [generating, mode, prompt, topic]);

  const generateDoc = async () => {
    if (!canGenerate) return;
    setGenerating(true);
    setError(null);
    try {
      const parsedAmount = Number(amount.replace(/[^0-9]/g, '')) || null;
      const parsedQuantity = Number(quantity.replace(/[^0-9]/g, '')) || 1;
      const generated = await generateDocument(
        {
          kind,
          topic: topic.trim(),
          client: client.trim() || undefined,
          amount: parsedAmount,
          quantity: parsedQuantity,
          taxIncluded,
          contractType,
          audience: audience.trim() || undefined,
          notes: notes.trim() || undefined,
          staffId: author?.id ?? null,
          staffName: author?.name ?? null,
        },
        profile
      );
      const store = await getStore();
      const saved = await store.createDocument({
        kind: generated.kind,
        title: generated.title,
        text: generated.text,
        html: generated.html,
        staffId: author?.id ?? null,
        staffName: author?.name ?? null,
        meta: generated.meta,
      });
      if (generated.aiNote) {
        await store.recordAudit('document.ai_fallback', generated.aiNote);
      }
      bumpVersion();
      nav.replace({ name: 'viewer', documentId: saved.id });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '문서를 만들지 못했습니다.');
    } finally {
      setGenerating(false);
    }
  };

  const generateApp = async () => {
    if (!canGenerate) return;
    setGenerating(true);
    setError(null);
    try {
      const generated = await generateMiniApp({ prompt: prompt.trim(), templateId });
      const store = await getStore();
      const saved = await store.createMiniApp({
        title: generated.title,
        prompt: prompt.trim(),
        kind: generated.kind,
        html: generated.html,
        staffId: author?.id ?? null,
        staffName: author?.name ?? null,
      });
      if (generated.aiNote) {
        await store.recordAudit('miniapp.ai_fallback', generated.aiNote);
      }
      bumpVersion();
      nav.replace({ name: 'miniapp', appId: saved.id });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '미니앱을 만들지 못했습니다.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader
        eyebrow={mode === 'document' ? '문서 제작' : '미니앱 제작'}
        title={mode === 'document' ? `${DOCUMENT_KIND_LABELS[kind]} 만들기` : '나만의 미니앱 만들기'}
        subtitle={
          mode === 'document'
            ? '주제와 조건만 넣으면 기본 AI 두뇌가 실제 문서로 작성합니다'
            : '한 문장으로 말하면 실행되는 도구를 만들어 드립니다'
        }
        onBack={nav.back}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {mode === 'document' ? (
            <>
              <Text style={styles.label}>문서 종류</Text>
              {DOCUMENT_GROUPS.map((group) => (
                <View key={group.id} style={styles.group}>
                  <Text style={styles.groupLabel}>{group.label}</Text>
                  <View style={styles.chipWrap}>
                    {group.kinds.map((item) => {
                      const active = kind === item;
                      return (
                        <Pressable
                          key={item}
                          accessibilityRole="button"
                          accessibilityLabel={`문서 종류 ${DOCUMENT_KIND_LABELS[item]}`}
                          accessibilityState={{ selected: active }}
                          onPress={() => setKind(item)}
                          style={[styles.kindChip, active && styles.kindChipActive]}
                        >
                          <Text style={[styles.kindChipText, active && styles.kindChipTextActive]}>
                            {DOCUMENT_KIND_LABELS[item]}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}

              <Text style={styles.label}>
                주제 · 품목 <Text style={styles.required}>필수</Text>
              </Text>
              <TextInput
                style={styles.input}
                accessibilityLabel="주제"
                value={topic}
                onChangeText={setTopic}
                placeholder={TOPIC_HINTS[kind] ?? `예: ${KIND_PLACEHOLDER[kind] ?? '문서'} 주제`}
                placeholderTextColor={colors.placeholder}
                maxLength={80}
              />

              <Text style={styles.label}>거래처 · 수요자</Text>
              <TextInput
                style={styles.input}
                accessibilityLabel="거래처"
                value={client}
                onChangeText={setClient}
                placeholder="예: 천안 맘카페 (없으면 비워 두세요)"
                placeholderTextColor={colors.placeholder}
                maxLength={40}
              />

              {showMoney ? (
                <>
                  <View style={styles.rowFields}>
                    <View style={styles.half}>
                      <Text style={styles.label}>{kind === 'detail_page' ? '판매가 (원)' : '단가 (원)'}</Text>
                      <TextInput
                        style={styles.input}
                        accessibilityLabel={kind === 'detail_page' ? '판매가' : '단가'}
                        value={amount}
                        onChangeText={setAmount}
                        placeholder={kind === 'detail_page' ? '예: 19900' : '예: 5900'}
                        placeholderTextColor={colors.placeholder}
                        keyboardType="number-pad"
                        maxLength={12}
                      />
                    </View>
                    {isNumeric ? (
                      <View style={styles.half}>
                        <Text style={styles.label}>수량</Text>
                        <TextInput
                          style={styles.input}
                          accessibilityLabel="수량"
                          value={quantity}
                          onChangeText={setQuantity}
                          placeholder="1"
                          placeholderTextColor={colors.placeholder}
                          keyboardType="number-pad"
                          maxLength={6}
                        />
                      </View>
                    ) : null}
                  </View>
                  {isNumeric ? (
                    <View style={styles.switchRow}>
                      <View style={styles.switchText}>
                        <Text style={styles.switchTitle}>부가세 포함 금액으로 계산</Text>
                        <Text style={styles.hint}>
                          끄면 공급가액에 10% 부가세를 더해 합계를 냅니다.
                        </Text>
                      </View>
                      <MiniSwitch
                        value={taxIncluded}
                        onValueChange={setTaxIncluded}
                        accessibilityLabel="부가세 포함"
                      />
                    </View>
                  ) : null}
                </>
              ) : null}

              {kind === 'contract' ? (
                <>
                  <Text style={styles.label}>계약 종류</Text>
                  <View style={styles.chipWrap}>
                    {[
                      { id: 'service' as const, label: '용역계약서' },
                      { id: 'nda' as const, label: '비밀유지계약서(NDA)' },
                    ].map((item) => {
                      const active = contractType === item.id;
                      return (
                        <Pressable
                          key={item.id}
                          onPress={() => setContractType(item.id)}
                          style={[styles.kindChip, active && styles.kindChipActive]}
                        >
                          <Text style={[styles.kindChipText, active && styles.kindChipTextActive]}>
                            {item.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : null}

              {isMarketing ? (
                <>
                  <Text style={styles.label}>대상 고객</Text>
                  <TextInput
                    style={styles.input}
                    accessibilityLabel="대상 고객"
                    value={audience}
                    onChangeText={setAudience}
                    placeholder="예: 30~50대 생활 구매자, 소규모 사업자"
                    placeholderTextColor={colors.placeholder}
                    maxLength={50}
                  />
                </>
              ) : null}

              <Text style={styles.label}>담당 직원</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.staffRow}>
                {staff.map((member) => {
                  const active = member.id === staffId;
                  return (
                    <Pressable
                      key={member.id}
                      onPress={() => setStaffId(member.id)}
                      style={[styles.staffChip, active && styles.staffChipActive]}
                    >
                      <Monogram
                        name={member.name}
                        seed={member.id}
                        color={member.color}
                        size={18}
                        variant={active ? 'onDark' : 'solid'}
                      />
                      <Text style={[styles.staffChipText, active && styles.staffChipTextActive]}>
                        {member.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Text style={styles.label}>추가 요청 (선택)</Text>
              <TextInput
                style={[styles.input, styles.multiline]}
                accessibilityLabel="추가 요청"
                value={notes}
                onChangeText={setNotes}
                placeholder="예: 납품 후 7일 결제, 배송비 별도, 톤은 차분하게"
                placeholderTextColor={colors.placeholder}
                multiline
                maxLength={300}
              />

              <View style={styles.aiNote}>
                <Ionicons name="sparkles-outline" size={13} color={colors.textMuted} />
                <Text style={styles.aiNoteText}>
                  기본 AI 두뇌가 본문을 쓰고, 표·금액·레이아웃은 앱이 직접 계산해 실제 서류로 만듭니다.
                  연결이 안 되면 내장 편집기로 같은 형식의 문서를 만듭니다. 무료 공용 AI를 거치므로 민감한 개인정보는 넣지 마세요.
                </Text>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.label}>추천 템플릿</Text>
              <View style={styles.templateGrid}>
                {MINI_APP_TEMPLATES.map((template) => {
                  const active = templateId === template.id;
                  return (
                    <Pressable
                      key={template.id}
                      accessibilityLabel={`템플릿 ${template.title}`}
                      onPress={() => {
                        setTemplateId(template.id);
                        setPrompt(template.prompt);
                      }}
                      style={[styles.templateCard, active && styles.templateCardActive]}
                    >
                      <Text style={styles.templateTitle}>{template.title}</Text>
                      <Text style={styles.templateCaption}>{template.caption}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.label}>
                만들고 싶은 도구 <Text style={styles.required}>필수</Text>
              </Text>
              <TextInput
                style={[styles.input, styles.promptInput]}
                accessibilityLabel="만들고 싶은 도구"
                value={prompt}
                onChangeText={setPrompt}
                placeholder="예: 동네 빵집 일일 판매 기록장 만들어줘. 날짜, 품목, 수량, 단가, 판매액을 기록하고 오늘 총매출을 보여줘."
                placeholderTextColor={colors.placeholder}
                multiline
                maxLength={500}
              />
              <Text style={styles.hint}>
                값을 입력·계산·체크할 수 있는 실제 HTML/JS 도구로 만들어 보관함에 저장합니다. 입력값은
                이 기기에만 저장됩니다.
              </Text>

              <Text style={styles.label}>담당 직원</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.staffRow}>
                {staff.map((member) => {
                  const active = member.id === staffId;
                  return (
                    <Pressable
                      key={member.id}
                      onPress={() => setStaffId(member.id)}
                      style={[styles.staffChip, active && styles.staffChipActive]}
                    >
                      <Monogram
                        name={member.name}
                        seed={member.id}
                        color={member.color}
                        size={18}
                        variant={active ? 'onDark' : 'solid'}
                      />
                      <Text style={[styles.staffChipText, active && styles.staffChipTextActive]}>
                        {member.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          )}

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {generating ? (
            <View style={styles.busyBox}>
              <ActivityIndicator size="small" color={colors.text} />
              <Text style={styles.busyText}>
                {mode === 'document'
                  ? '기본 AI 두뇌가 문서를 작성하고 있어요…'
                  : '기본 AI 두뇌가 미니앱을 설계하고 있어요…'}
              </Text>
            </View>
          ) : null}

          <Pressable
            accessibilityLabel={mode === 'document' ? '문서 만들기' : '미니앱 만들기'}
            onPress={() => void (mode === 'document' ? generateDoc() : generateApp())}
            disabled={!canGenerate}
            style={({ pressed }) => [
              styles.primary,
              pressed && styles.pressed,
              !canGenerate && styles.primaryDisabled,
            ]}
          >
            <Ionicons
              name={mode === 'document' ? 'sparkles' : 'construct-outline'}
              size={15}
              color={colors.onAccent}
            />
            <Text style={styles.primaryText}>
              {mode === 'document' ? 'AI로 문서 만들기' : 'AI로 미니앱 만들기'}
            </Text>
          </Pressable>

          <View style={{ height: spacing.xxl }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },
  label: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: colors.textMuted,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  required: { color: colors.danger, fontWeight: '700' },
  group: { marginBottom: spacing.sm },
  groupLabel: {
    fontSize: 9.5,
    letterSpacing: 1.1,
    color: colors.textFaint,
    fontWeight: '700',
    marginBottom: 6,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  kindChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  kindChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  kindChipText: { fontSize: 11.5, fontWeight: '600', letterSpacing: 0.05, color: colors.textMuted },
  kindChipTextActive: { color: colors.onAccent },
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
  multiline: { minHeight: 84, textAlignVertical: 'top' },
  promptInput: { minHeight: 116, textAlignVertical: 'top', lineHeight: 21 },
  rowFields: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  switchText: { flex: 1, gap: 2 },
  switchTitle: { fontSize: 12.5, fontWeight: '600', color: colors.text },
  hint: { fontSize: 10.5, lineHeight: 16, letterSpacing: 0.05, color: colors.textFaint, marginTop: 4 },
  staffRow: { gap: 6, alignItems: 'center', paddingVertical: 2 },
  staffChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: 5,
    paddingRight: spacing.md,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  staffChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  staffChipText: { fontSize: 11.5, fontWeight: '600', color: colors.textMuted },
  staffChipTextActive: { color: colors.onAccent },
  aiNote: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xl,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  aiNoteText: { flex: 1, fontSize: 11, lineHeight: 17, color: colors.textMuted },
  templateGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  templateCard: {
    width: '48%',
    minWidth: 140,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: 3,
  },
  templateCardActive: { borderColor: colors.text, borderWidth: 1 },
  templateTitle: { fontSize: 12.5, fontWeight: '600', color: colors.text },
  templateCaption: { fontSize: 10, lineHeight: 14.5, color: colors.textMuted },
  error: {
    marginTop: spacing.lg,
    fontSize: 11.5,
    lineHeight: 17,
    color: colors.danger,
  },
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
    marginTop: spacing.xl,
    height: 50,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  primaryDisabled: { opacity: 0.3 },
  primaryText: { fontSize: 14, fontWeight: '700', letterSpacing: 0.1, color: colors.onAccent },
  pressed: { opacity: 0.75 },
});
