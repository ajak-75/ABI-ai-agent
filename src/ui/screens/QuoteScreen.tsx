import { useMemo, useState } from 'react';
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

import { generateDocument } from '../../docs/generator';
import { getStore } from '../../store';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { BackHeader } from '../components/BackHeader';
import { noFocusRing } from '../inputStyles';
import { useAppNav } from '../navigation';

function parseInitial(text?: string): { item: string; quantity: string; unit: string } {
  if (!text) return { item: '', quantity: '1', unit: '' };
  const qty = text.match(/수량\s*([0-9]+)/) ?? text.match(/([0-9]+)\s*개/);
  const amount = text.match(/([0-9][0-9,]*)\s*원/);
  const quoted = text.match(/["“]([^"”]+)["”]/);
  const topic = text.match(/주제\s*[:：]?\s*([^,，]+)/);
  const item = (quoted?.[1] ?? topic?.[1] ?? '')
    .replace(/견적서|만들어\s*줘|만들어\s*봐/g, '')
    .trim();
  return {
    item,
    quantity: qty ? qty[1] : '1',
    unit: amount ? amount[1].replace(/,/g, '') : '',
  };
}

function won(value: number): string {
  return `${Math.round(value).toLocaleString('ko-KR')}원`;
}

/**
 * 견적서 — 품목·수량·단가 칸이 분리된 구조화 폼.
 * 합계는 입력 즉시 코드로 계산해 보여주고, 제목은 "품목명 견적서"로 고정된다.
 */
export function QuoteScreen({ initialText }: { initialText?: string }) {
  const nav = useAppNav();
  const { profile, director, bumpVersion } = useApp();
  const initial = useMemo(() => parseInitial(initialText), [initialText]);
  const [item, setItem] = useState(initial.item);
  const [quantity, setQuantity] = useState(initial.quantity);
  const [unit, setUnit] = useState(initial.unit);
  const [client, setClient] = useState('');
  const [taxIncluded, setTaxIncluded] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const qty = Math.max(0, Number(quantity.replace(/[^0-9]/g, '')) || 0);
  const unitPrice = Math.max(0, Number(unit.replace(/[^0-9]/g, '')) || 0);
  const total = qty * unitPrice;
  const supply = taxIncluded ? Math.round(total / 1.1) : total;
  const vat = taxIncluded ? total - supply : Math.round(total * 0.1);
  const grandTotal = taxIncluded ? total : total + vat;
  const ready = item.trim().length > 0 && qty > 0 && unitPrice > 0;

  const create = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const generated = await generateDocument(
        {
          kind: 'quote',
          topic: item.trim(),
          client: client.trim() || undefined,
          amount: unitPrice,
          quantity: qty,
          taxIncluded,
          staffId: director?.id ?? null,
          staffName: director?.name ?? null,
        },
        profile
      );
      const store = await getStore();
      const saved = await store.createDocument({
        kind: 'quote',
        title: `${item.trim()} 견적서`,
        text: generated.text,
        html: generated.html,
        staffId: director?.id ?? null,
        staffName: director?.name ?? null,
        meta: { ...generated.meta, topic: item.trim(), quantity: qty, amount: unitPrice, taxIncluded },
      });
      bumpVersion();
      nav.replace({ name: 'viewer', documentId: saved.id });
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : '견적서를 만들지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  const field = (
    label: string,
    value: string,
    onChange: (value: string) => void,
    placeholder: string,
    numeric = false
  ) => (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        style={[styles.input, noFocusRing]}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        keyboardType={numeric ? 'number-pad' : 'default'}
        maxLength={numeric ? 12 : 60}
      />
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader
        title="견적서 만들어주세요"
        subtitle={director ? `${director.name} 본부장` : '영업 본부장'}
        onBack={nav.back}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {field('품목명', item, setItem, '예: 실리콘 찜기')}
        <View style={styles.row}>
          <View style={styles.half}>{field('수량', quantity, setQuantity, '예: 10', true)}</View>
          <View style={styles.half}>{field('단가 (원)', unit, setUnit, '예: 12900', true)}</View>
        </View>
        {field('거래처 (선택)', client, setClient, '예: 행복상회')}

        <View style={styles.taxRow}>
          <Text style={styles.label}>부가세</Text>
          <View style={styles.taxChips}>
            {[
              { value: true, label: '포함' },
              { value: false, label: '별도' },
            ].map((option) => (
              <Pressable
                key={option.label}
                accessibilityRole="button"
                accessibilityState={{ selected: taxIncluded === option.value }}
                onPress={() => setTaxIncluded(option.value)}
                style={({ pressed }) => [
                  styles.chip,
                  taxIncluded === option.value && styles.chipSelected,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.chipLabel,
                    taxIncluded === option.value && styles.chipLabelSelected,
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.summary}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>공급가액</Text>
            <Text style={styles.summaryValue}>{won(supply)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>부가세</Text>
            <Text style={styles.summaryValue}>{won(vat)}</Text>
          </View>
          <View style={[styles.summaryRow, styles.summaryTotal]}>
            <Text style={styles.totalLabel}>합계</Text>
            <Text style={styles.totalValue}>{won(grandTotal)}</Text>
          </View>
        </View>

        {notice ? <Text style={styles.notice}>{notice}</Text> : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => void create()}
          disabled={busy || !ready}
          style={({ pressed }) => [
            styles.primary,
            pressed && styles.pressed,
            (busy || !ready) && styles.disabled,
          ]}
        >
          {busy ? (
            <ActivityIndicator color={colors.onAccent} />
          ) : (
            <Text style={styles.primaryLabel}>견적서 만들기</Text>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg },
  field: { gap: spacing.sm },
  label: { fontSize: 16, fontWeight: '700', color: colors.text },
  input: {
    minHeight: 56,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    fontSize: 17,
    color: colors.text,
    backgroundColor: colors.surfaceMuted,
  },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
  taxRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  taxChips: { flexDirection: 'row', gap: spacing.sm },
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
  chipLabel: { fontSize: 16, fontWeight: '600', color: colors.text },
  chipLabelSelected: { color: colors.onAccent },
  summary: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryLabel: { fontSize: 16, color: colors.textMuted },
  summaryValue: { fontSize: 16, color: colors.text },
  summaryTotal: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderStrong,
    paddingTop: spacing.sm,
  },
  totalLabel: { fontSize: 18, fontWeight: '700', color: colors.text },
  totalValue: { fontSize: 20, fontWeight: '800', color: colors.text },
  notice: { fontSize: 15, color: colors.danger },
  primary: {
    minHeight: 58,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryLabel: { fontSize: 18, fontWeight: '700', color: colors.onAccent },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.65 },
});
