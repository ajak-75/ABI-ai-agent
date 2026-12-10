import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  brainKeyHint,
  deleteBrainKey,
  hasBrainKey,
  saveBrainKey,
} from '../../brain/keyStore';
import { LOCKED_POLICY, NO_HALLUCINATION_SUMMARY } from '../../brain/policy';
import { factoryReset, getStore, loadBrain, saveBrain } from '../../store';
import type { BrainProvider, BrainSettings } from '../../store/types';
import { BRAIN_PROVIDER_LABELS, DEFAULT_BRAIN } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { SectionHeader } from '../components/SectionHeader';

const PROVIDERS: BrainProvider[] = ['local', 'groq', 'gemini'];

export function SettingsScreen() {
  const { profile, staff, brandTitle, updateProfile, reload, bumpVersion } = useApp();
  const [companyName, setCompanyName] = useState(profile.companyName);
  const [ownerName, setOwnerName] = useState(profile.ownerName);
  const [industry, setIndustry] = useState(profile.industry);
  const [rules, setRules] = useState(profile.rules);
  const [brandDraft, setBrandDraft] = useState(brandTitle);
  const [brain, setBrain] = useState<BrainSettings>(DEFAULT_BRAIN);
  const [keyDraft, setKeyDraft] = useState('');
  const [keyHint, setKeyHint] = useState<string | null>(null);
  const [keyStored, setKeyStored] = useState(false);
  const [counts, setCounts] = useState({ tasks: 0, done: 0, messages: 0 });
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setBrandDraft(brandTitle);
  }, [brandTitle]);

  useEffect(() => {
    setCompanyName(profile.companyName);
    setOwnerName(profile.ownerName);
    setIndustry(profile.industry);
    setRules(profile.rules);
  }, [profile]);

  const refresh = useCallback(async () => {
    const next = await loadBrain();
    setBrain(next);
    if (next.provider !== 'local') {
      setKeyStored(await hasBrainKey(next.provider));
      setKeyHint(await brainKeyHint(next.provider));
    } else {
      setKeyStored(false);
      setKeyHint(null);
    }

    const store = await getStore();
    const tasks = await store.listTasks();
    setCounts({
      tasks: tasks.length,
      done: tasks.filter((task) => task.status === 'done').length,
      messages: staff.length,
    });
  }, [staff.length]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  const saveCompany = async () => {
    setSaving(true);
    try {
      await updateProfile({ companyName, ownerName, industry, rules });
      const store = await getStore();
      await store.recordAudit('profile.company_saved', companyName || brandTitle);
      setNotice('회사 정보를 저장했습니다. 모든 직원 보고에 반영됩니다.');
    } finally {
      setSaving(false);
    }
  };

  const saveBrand = async () => {
    if (!brandDraft.trim()) return;
    await updateProfile({ brandTitle: brandDraft });
    setNotice(`회사 이름을 "${brandDraft.trim()}"(으)로 바꿨습니다.`);
  };

  const changeProvider = async (provider: BrainProvider) => {
    const next: BrainSettings = { ...brain, provider };
    setBrain(next);
    await saveBrain(next);
    const store = await getStore();
    await store.recordAudit('brain.provider', provider);
    setKeyDraft('');
    if (provider !== 'local') {
      setKeyStored(await hasBrainKey(provider));
      setKeyHint(await brainKeyHint(provider));
      setNotice(
        (await hasBrainKey(provider))
          ? `${BRAIN_PROVIDER_LABELS[provider]}로 전환했습니다.`
          : `${BRAIN_PROVIDER_LABELS[provider]} 키를 저장해야 작동합니다. 없으면 내장 엔진이 답합니다.`
      );
    } else {
      setKeyStored(false);
      setKeyHint(null);
      setNotice('내장 로컬 엔진으로 전환했습니다. API 키·네트워크 없이 0원으로 동작합니다.');
    }
  };

  const saveKey = async () => {
    if (brain.provider === 'local') return;
    if (!keyDraft.trim()) return;
    const saved = await saveBrainKey(brain.provider, keyDraft);
    setKeyDraft('');
    if (saved) {
      const store = await getStore();
      await store.recordAudit('brain.key_saved', brain.provider);
      setNotice('키를 기기 보안 저장소에 저장했습니다. 화면에는 다시 표시되지 않습니다.');
    } else {
      setNotice('이 기기에서는 보안 저장소를 사용할 수 없습니다.');
    }
    await refresh();
  };

  const removeKey = () => {
    if (brain.provider === 'local') return;
    Alert.alert('API 키를 삭제할까요?', '키만 지우고 다른 데이터는 그대로 둡니다.', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            await deleteBrainKey(brain.provider);
            const store = await getStore();
            await store.recordAudit('brain.key_deleted', brain.provider);
            setNotice('API 키를 삭제했습니다.');
            await refresh();
          })();
        },
      },
    ]);
  };

  const toggleGrounding = async (value: boolean) => {
    const next = { ...brain, searchGrounding: value };
    setBrain(next);
    await saveBrain(next);
  };

  const backup = async () => {
    const payload = {
      app: 'AbiCEO',
      exportedAt: new Date().toISOString(),
      brandTitle,
      profile,
      staff,
    };
    await Clipboard.setStringAsync(JSON.stringify(payload, null, 2));
    setNotice('백업 JSON을 복사했습니다. 메모 앱이나 메일로 보관하세요.');
  };

  const clearConversations = () => {
    Alert.alert('대화 기록을 모두 지울까요?', '직원 업무실·회의 대화만 삭제됩니다. 직원과 할 일은 남습니다.', [
      { text: '취소', style: 'cancel' },
      {
        text: '지우기',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            const store = await getStore();
            await store.clearConversations();
            await store.recordAudit('data.conversations_cleared');
            setNotice('대화 기록을 지웠습니다.');
            bumpVersion();
          })();
        },
      },
    ]);
  };

  const resetAll = () => {
    Alert.alert(
      '전체 초기화할까요?',
      '직원·대화·할 일·설정이 모두 사라지고 스타터 직원 4명으로 다시 시작합니다.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '초기화',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              await factoryReset();
              await reload();
              bumpVersion();
              setNotice('초기화했습니다. 스타터 직원 4명이 다시 채용되었습니다.');
            })();
          },
        },
      ]
    );
  };

  return (
    <Screen title="회사·설정" subtitle="회사 프로필 · AI 두뇌 · 절대 원칙 · 데이터">
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {notice ? (
            <View style={styles.notice}>
              <Ionicons name="information-circle-outline" size={15} color={colors.accent} />
              <Text style={styles.noticeText}>{notice}</Text>
            </View>
          ) : null}

          <SectionHeader title="내 회사" caption="모든 직원의 호칭과 보고에 바로 반영됩니다" />
          <Card style={styles.formCard}>
            <Text style={styles.label}>회사 이름 (CEO 타이틀)</Text>
            <View style={styles.inlineRow}>
              <TextInput
                style={[styles.input, styles.inlineInput]}
                value={brandDraft}
                onChangeText={setBrandDraft}
                placeholder="AbiCEO"
                placeholderTextColor={colors.textFaint}
                maxLength={20}
              />
              <PrimaryButton
                label="변경"
                small
                onPress={() => void saveBrand()}
                disabled={!brandDraft.trim() || brandDraft.trim() === brandTitle}
              />
            </View>
            <Text style={styles.hint}>
              예: 모모CEO로 바꾸면 직원들이 "모모CEO님, 보고드립니다"로 답합니다. 상단 헤더의 이름을 눌러도 바꿀 수 있습니다.
            </Text>

            <Text style={styles.label}>회사명</Text>
            <TextInput
              style={styles.input}
              value={companyName}
              onChangeText={setCompanyName}
              placeholder="예: 단짠살림"
              placeholderTextColor={colors.textFaint}
            />

            <Text style={styles.label}>대표자명</Text>
            <TextInput
              style={styles.input}
              value={ownerName}
              onChangeText={setOwnerName}
              placeholder="예: 송진아"
              placeholderTextColor={colors.textFaint}
            />

            <Text style={styles.label}>주력 업종</Text>
            <TextInput
              style={styles.input}
              value={industry}
              onChangeText={setIndustry}
              placeholder="예: 생활용품 소싱·스마트스토어·콘텐츠"
              placeholderTextColor={colors.textFaint}
            />

            <Text style={styles.label}>공통 규칙 (직원 시스템 프롬프트에 자동 주입)</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={rules}
              onChangeText={setRules}
              placeholder="예: 저가 상품에 지친 구매자를 위한 상품만 다룬다. 샘플 확인 뒤 등록한다. 과장 표현 금지."
              placeholderTextColor={colors.textFaint}
              multiline
            />

            <PrimaryButton
              label={saving ? '저장 중…' : '회사 정보 저장'}
              onPress={() => void saveCompany()}
              loading={saving}
              style={styles.saveButton}
            />
          </Card>

          <SectionHeader title="AI 두뇌" caption="0원 로컬 엔진 ↔ 무료 API 키" />
          <Card style={styles.formCard}>
            <View style={styles.providerRow}>
              {PROVIDERS.map((provider) => {
                const active = provider === brain.provider;
                return (
                  <Pressable
                    key={provider}
                    onPress={() => void changeProvider(provider)}
                    style={[styles.providerButton, active && styles.providerButtonActive]}
                  >
                    <Text style={[styles.providerLabel, active && styles.providerLabelActive]}>
                      {provider === 'local' ? '로컬 (0원)' : provider === 'groq' ? 'Groq 무료' : 'Gemini 무료'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.hint}>
              {brain.provider === 'local'
                ? 'API 키 없이 동작합니다. 계산·문구·일정·CS 초안을 내장 규칙으로 만들고, 답변 전 공개 웹을 조회합니다.'
                : `${BRAIN_PROVIDER_LABELS[brain.provider]} · 키가 없거나 호출이 실패하면 내장 엔진으로 자동 전환합니다.`}
            </Text>

            {brain.provider !== 'local' ? (
              <>
                <View style={styles.keyStatusRow}>
                  <Text style={styles.keyStatus}>
                    {keyStored ? `키 저장됨 ${keyHint ?? ''}` : '저장된 키 없음'}
                  </Text>
                  {keyStored ? (
                    <Pressable onPress={removeKey}>
                      <Text style={styles.keyDelete}>삭제</Text>
                    </Pressable>
                  ) : null}
                </View>
                <View style={styles.inlineRow}>
                  <TextInput
                    style={[styles.input, styles.inlineInput]}
                    value={keyDraft}
                    onChangeText={setKeyDraft}
                    placeholder="API 키 입력 (저장 후 다시 표시되지 않음)"
                    placeholderTextColor={colors.textFaint}
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <PrimaryButton
                    label="저장"
                    small
                    onPress={() => void saveKey()}
                    disabled={!keyDraft.trim()}
                  />
                </View>
                <Text style={styles.hint}>
                  {Platform.OS === 'web'
                    ? '웹 미리보기에서는 브라우저 저장소(localStorage)에만 저장됩니다. Android 앱에서는 Keystore에 저장됩니다.'
                    : '키는 Android Keystore(expo-secure-store)에만 저장되고, 앱 화면·로그·SQLite에는 남지 않습니다.'}
                </Text>

                {brain.provider === 'gemini' ? (
                  <View style={styles.switchRow}>
                    <View style={styles.switchText}>
                      <Text style={styles.switchTitle}>Google Search Grounding</Text>
                      <Text style={styles.hint}>Gemini가 실제 구글 검색 결과를 인용하게 합니다.</Text>
                    </View>
                    <Switch
                      value={brain.searchGrounding}
                      onValueChange={(value) => void toggleGrounding(value)}
                      trackColor={{ true: colors.accent, false: colors.borderStrong }}
                      thumbColor={colors.surface}
                    />
                  </View>
                ) : null}
              </>
            ) : null}
          </Card>

          <SectionHeader title="전 직원 절대 원칙" caption="잠금 · 사용자가 끌 수 없음" />
          <Card style={styles.policyCard}>
            <View style={styles.policyHeader}>
              <View style={styles.lockBadge}>
                <Ionicons name="lock-closed" size={12} color={colors.warning} />
                <Text style={styles.lockText}>잠금</Text>
              </View>
              <Chip label="서치 필수 · 거짓 금지" tone="warning" />
            </View>
            <Text style={styles.policySummary}>{NO_HALLUCINATION_SUMMARY}</Text>
            {LOCKED_POLICY.map((rule) => (
              <View key={rule.title} style={styles.ruleRow}>
                <Ionicons name="checkmark-circle" size={14} color={colors.success} />
                <View style={styles.ruleText}>
                  <Text style={styles.ruleTitle}>{rule.title}</Text>
                  <Text style={styles.ruleDetail}>{rule.detail}</Text>
                </View>
              </View>
            ))}
          </Card>

          <SectionHeader title="데이터" caption="기기 안에만 저장됩니다" />
          <Card style={styles.formCard}>
            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>직원</Text>
              <Text style={styles.dataValue}>{staff.length}명</Text>
            </View>
            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>할 일</Text>
              <Text style={styles.dataValue}>
                {counts.tasks}건 (완료 {counts.done})
              </Text>
            </View>
            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>저장 위치</Text>
              <Text style={styles.dataValue}>기기 내부 (SQLite / 웹 미리보기 localStorage)</Text>
            </View>

            <View style={styles.buttonRow}>
              <PrimaryButton label="백업 JSON 복사" variant="secondary" small onPress={() => void backup()} style={styles.halfButton} />
              <PrimaryButton label="대화만 지우기" variant="secondary" small onPress={clearConversations} style={styles.halfButton} />
            </View>
            <PrimaryButton label="전체 초기화 (스타터 4명 재채용)" variant="danger" small onPress={resetAll} style={styles.resetButton} />
          </Card>

          <View style={styles.appInfo}>
            <Text style={styles.appName}>{brandTitle}</Text>
            <Text style={styles.appMeta}>AbiCEO v2.0.0 · 1인 사업자 AI 직원 사령부</Text>
            <Text style={styles.appMeta}>앱 ID com.ajak75.androidaiagent</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
    marginBottom: spacing.md,
  },
  noticeText: { flex: 1, fontSize: 11.5, lineHeight: 17, color: colors.accent, fontWeight: '600' },
  formCard: { gap: spacing.xs },
  label: { fontSize: 11.5, fontWeight: '800', color: colors.textMuted, marginTop: spacing.sm },
  input: {
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.md,
    fontSize: 14,
    color: colors.text,
  },
  multiline: { height: 84, paddingTop: spacing.sm, textAlignVertical: 'top' },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  inlineInput: { flex: 1 },
  hint: { fontSize: 10.5, lineHeight: 16, color: colors.textFaint, marginTop: 3 },
  saveButton: { marginTop: spacing.md },
  providerRow: { flexDirection: 'row', gap: spacing.sm },
  providerButton: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: 'center',
  },
  providerButtonActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  providerLabel: { fontSize: 11.5, fontWeight: '800', color: colors.textMuted },
  providerLabelActive: { color: colors.onAccent },
  keyStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  keyStatus: { fontSize: 11.5, fontWeight: '700', color: colors.textMuted },
  keyDelete: { fontSize: 11.5, fontWeight: '800', color: colors.danger },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  switchText: { flex: 1, gap: 2 },
  switchTitle: { fontSize: 13, fontWeight: '700', color: colors.text },
  policyCard: { gap: spacing.sm },
  policyHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  lockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.warningSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  lockText: { fontSize: 10, fontWeight: '800', color: colors.warning },
  policySummary: { fontSize: 12, lineHeight: 18, fontWeight: '700', color: colors.text },
  ruleRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  ruleText: { flex: 1, gap: 1 },
  ruleTitle: { fontSize: 12, fontWeight: '700', color: colors.text },
  ruleDetail: { fontSize: 11, lineHeight: 16, color: colors.textMuted },
  dataRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3 },
  dataLabel: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  dataValue: { fontSize: 12, color: colors.text, fontWeight: '700' },
  buttonRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  halfButton: { flex: 1 },
  resetButton: { marginTop: spacing.sm },
  appInfo: { alignItems: 'center', gap: 2, marginTop: spacing.xl },
  appName: { fontSize: 14, fontWeight: '800', color: colors.text },
  appMeta: { fontSize: 10.5, color: colors.textFaint },
});
