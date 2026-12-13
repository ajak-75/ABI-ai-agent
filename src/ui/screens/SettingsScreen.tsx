import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import { useCallback, useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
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
import { pingAutoBrain } from '../../brain/llm';
import { LOCKED_POLICY, NO_HALLUCINATION_SUMMARY } from '../../brain/policy';
import { factoryReset, getStore, loadBrain, saveBrain } from '../../store';
import type { BrainProvider, BrainSettings } from '../../store/types';
import { AUTO_BRAIN_LABEL, BRAIN_PROVIDER_LABELS, DEFAULT_BRAIN } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { confirmAction } from '../confirm';
import { noFocusRing } from '../inputStyles';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { PrimaryButton } from '../components/PrimaryButton';
import { MiniSwitch } from '../components/MiniSwitch';
import { Screen } from '../components/Screen';
import { SectionHeader } from '../components/SectionHeader';

const PROVIDERS: BrainProvider[] = ['auto', 'local', 'groq', 'gemini'];
const PROVIDER_SHORT: Record<BrainProvider, string> = {
  auto: '자동 연결',
  local: '내장 (0원)',
  groq: 'Groq',
  gemini: 'Gemini',
};

const APP_NAME = 'ABI';
const APP_VERSION = Constants.expoConfig?.version ?? '4.1.0';

export function SettingsScreen() {
  const { profile, staff, brandTitle, version, updateProfile, reload, bumpVersion, restartFromOnboarding } = useApp();
  const [companyName, setCompanyName] = useState(profile.companyName);
  const [ownerName, setOwnerName] = useState(profile.ownerName);
  const [industry, setIndustry] = useState(profile.industry);
  const [rules, setRules] = useState(profile.rules);
  const [brandDraft, setBrandDraft] = useState(brandTitle);
  const [brain, setBrain] = useState<BrainSettings>(DEFAULT_BRAIN);
  const [keyDraft, setKeyDraft] = useState('');
  const [keyHint, setKeyHint] = useState<string | null>(null);
  const [keyStored, setKeyStored] = useState(false);
  const [counts, setCounts] = useState({ tasks: 0, done: 0, messages: 0, documents: 0, miniApps: 0 });
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [pinging, setPinging] = useState(false);
  const [pingMessage, setPingMessage] = useState<string | null>(null);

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
    if (next.provider === 'groq' || next.provider === 'gemini') {
      setKeyStored(await hasBrainKey(next.provider));
      setKeyHint(await brainKeyHint(next.provider));
    } else {
      setKeyStored(false);
      setKeyHint(null);
    }

    const store = await getStore();
    const [tasks, documents, miniApps] = await Promise.all([
      store.listTasks(),
      store.listDocuments(),
      store.listMiniApps(),
    ]);
    setCounts({
      tasks: tasks.length,
      done: tasks.filter((task) => task.status === 'done').length,
      messages: staff.length,
      documents: documents.length,
      miniApps: miniApps.length,
    });
  }, [staff.length]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  useEffect(() => {
    void refresh();
  }, [refresh, version]);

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
    if (provider === 'auto') {
      setKeyStored(false);
      setKeyHint(null);
      setPingMessage(null);
      setNotice('기본 AI 두뇌로 전환했습니다. 키 없이 실제 LLM으로 동작합니다.');
    } else if (provider === 'local') {
      setKeyStored(false);
      setKeyHint(null);
      setNotice('내장 로컬 엔진으로 전환했습니다. 네트워크 없이 0원으로 동작합니다.');
    } else {
      setKeyStored(await hasBrainKey(provider));
      setKeyHint(await brainKeyHint(provider));
      setNotice(
        (await hasBrainKey(provider))
          ? `${BRAIN_PROVIDER_LABELS[provider]}로 전환했습니다.`
          : `${BRAIN_PROVIDER_LABELS[provider]} 키를 저장하면 사용할 수 있습니다. 없으면 내장 엔진이 답합니다.`
      );
    }
  };

  const pingBrain = async () => {
    if (pinging) return;
    setPinging(true);
    setPingMessage(null);
    try {
      const result = await pingAutoBrain();
      setPingMessage(`연결됨 · ${result.model} · ${Math.round(result.latencyMs / 100) / 10}초`);
    } catch (caught) {
      setPingMessage(
        caught instanceof Error
          ? `연결 실패: ${caught.message.slice(0, 90)} — 내장 엔진으로 자동 전환됩니다.`
          : '연결 실패 — 내장 엔진으로 자동 전환됩니다.'
      );
    } finally {
      setPinging(false);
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
    confirmAction(
      {
        title: 'API 키를 삭제할까요?',
        message: '키만 지우고 다른 데이터는 그대로 둡니다.',
        confirmLabel: '삭제',
      },
      () => {
        void (async () => {
          await deleteBrainKey(brain.provider);
          const store = await getStore();
          await store.recordAudit('brain.key_deleted', brain.provider);
          setNotice('API 키를 삭제했습니다.');
          await refresh();
        })();
      }
    );
  };

  const toggleGrounding = async (value: boolean) => {
    const next = { ...brain, searchGrounding: value };
    setBrain(next);
    await saveBrain(next);
  };

  const backup = async () => {
    const store = await getStore();
    const [tasks, documents, miniApps] = await Promise.all([
      store.listTasks(),
      store.listDocuments(),
      store.listMiniApps(),
    ]);
    const payload = {
      app: APP_NAME,
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      brandTitle,
      profile,
      staff,
      tasks,
      documents,
      miniApps,
    };
    await Clipboard.setStringAsync(JSON.stringify(payload, null, 2));
    setNotice(
      `백업 JSON을 복사했습니다. 직원 ${staff.length}명 · 문서 ${documents.length}건 · 미니앱 ${miniApps.length}개`
    );
  };

  const clearConversations = () => {
    confirmAction(
      {
        title: '대화 기록을 모두 지울까요?',
        message: '직원 업무실·회의 대화만 삭제됩니다. 직원과 할 일은 남습니다.',
        confirmLabel: '지우기',
      },
      () => {
        void (async () => {
          const store = await getStore();
          await store.clearConversations();
          await store.recordAudit('data.conversations_cleared');
          setNotice('대화 기록을 지웠습니다.');
          bumpVersion();
        })();
      }
    );
  };

  const resetToWelcome = () => {
    confirmAction(
      {
        title: '초기 화면(신규 회원)으로 리셋할까요?',
        message: '직원·대화·할 일·회사 정보가 모두 지워지고, 신규 회원처럼 첫 설정 화면부터 다시 시작합니다.',
        confirmLabel: '리셋',
      },
      () => {
        void (async () => {
          await restartFromOnboarding();
        })();
      }
    );
  };

  const resetAll = () => {
    confirmAction(
      {
        title: '전체 초기화할까요?',
        message: '직원·대화·할 일·설정이 모두 사라지고 스타터 직원 4명으로 다시 시작합니다.',
        confirmLabel: '초기화',
      },
      () => {
        void (async () => {
          await factoryReset();
          await reload();
          bumpVersion();
          setNotice('초기화했습니다. 스타터 직원 4명이 다시 채용되었습니다.');
        })();
      }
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
                placeholder="ABI"
                placeholderTextColor={colors.placeholder}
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
              placeholderTextColor={colors.placeholder}
            />

            <Text style={styles.label}>대표자명</Text>
            <TextInput
              style={styles.input}
              value={ownerName}
              onChangeText={setOwnerName}
              placeholder="예: 단짠살림 대표"
              placeholderTextColor={colors.placeholder}
            />

            <Text style={styles.label}>주력 업종</Text>
            <TextInput
              style={styles.input}
              value={industry}
              onChangeText={setIndustry}
              placeholder="예: 생활용품 소싱·스마트스토어·콘텐츠"
              placeholderTextColor={colors.placeholder}
            />

            <Text style={styles.label}>공통 규칙 (직원 시스템 프롬프트에 자동 주입)</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={rules}
              onChangeText={setRules}
              placeholder="예: 저가 상품에 지친 구매자를 위한 상품만 다룬다. 샘플 확인 뒤 등록한다. 과장 표현 금지."
              placeholderTextColor={colors.placeholder}
              multiline
            />

            <PrimaryButton
              label={saving ? '저장 중…' : '회사 정보 저장'}
              onPress={() => void saveCompany()}
              loading={saving}
              style={styles.saveButton}
            />
          </Card>

          <SectionHeader title="AI 두뇌" caption="설치 직후 자동 연결 · 키 입력 없음" />
          <Card style={styles.formCard}>
            <View style={styles.brainStatus}>
              <View style={[styles.statusDot, brain.provider === 'auto' && styles.statusDotOn]} />
              <Text style={styles.brainStatusText}>
                {brain.provider === 'auto' ? AUTO_BRAIN_LABEL : BRAIN_PROVIDER_LABELS[brain.provider]}
              </Text>
            </View>
            <Text style={styles.hint}>
              {brain.provider === 'auto'
                ? '무료 공용 AI 두뇌에 자동으로 연결됩니다. 직원 1:1 대화·전체 회의·1페이지 영업 사이트·사업 서류·PPT·상세페이지·카드뉴스·미니앱이 실제 LLM으로 만들어집니다. 연결이 지연되면 내장 엔진이 이어받습니다. 무료 공용 AI를 거치므로 주민번호·계좌번호 같은 민감한 정보는 넣지 마세요.'
                : brain.provider === 'local'
                  ? '네트워크 없이 내장 규칙으로 답합니다. 문서·미니앱 틀은 그대로 동작합니다.'
                  : `${BRAIN_PROVIDER_LABELS[brain.provider]} · 호출이 실패하면 내장 엔진으로 자동 전환합니다.`}
            </Text>

            {brain.provider === 'auto' ? (
              <View style={styles.pingRow}>
                <PrimaryButton
                  label={pinging ? '확인 중…' : '연결 확인'}
                  variant="secondary"
                  small
                  onPress={() => void pingBrain()}
                  loading={pinging}
                />
                {pingMessage ? <Text style={[styles.hint, styles.pingMessage]}>{pingMessage}</Text> : null}
              </View>
            ) : null}

            <Pressable
              accessibilityLabel="고급 설정"
              onPress={() => setAdvancedOpen((value) => !value)}
              style={styles.advancedToggle}
            >
              <Text style={styles.advancedLabel}>고급 설정 (선택)</Text>
              <Ionicons
                name={advancedOpen ? 'chevron-up' : 'chevron-down'}
                size={14}
                color={colors.textFaint}
              />
            </Pressable>

            {advancedOpen ? (
              <>
                <Text style={styles.hint}>
                  직접 발급한 키가 있으면 바꿀 수 있습니다. 기본값은 자동 연결이라 아무것도 넣지 않아도 됩니다.
                </Text>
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
                          {PROVIDER_SHORT[provider]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {brain.provider === 'groq' || brain.provider === 'gemini' ? (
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
                        placeholder="선택 사항 · 내 키 입력"
                        placeholderTextColor={colors.placeholder}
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
                        <MiniSwitch
                          value={brain.searchGrounding}
                          onValueChange={(value) => void toggleGrounding(value)}
                          accessibilityLabel="Google Search Grounding"
                        />
                      </View>
                    ) : null}
                  </>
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
              <Text style={styles.dataLabel}>문서</Text>
              <Text style={styles.dataValue}>{counts.documents}건</Text>
            </View>
            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>미니앱</Text>
              <Text style={styles.dataValue}>{counts.miniApps}개</Text>
            </View>
            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>저장 위치</Text>
              <Text style={styles.dataValue}>기기 내부 (SQLite / 웹 미리보기 localStorage)</Text>
            </View>

            <View style={styles.buttonRow}>
              <PrimaryButton label="백업 JSON 복사" variant="secondary" small onPress={() => void backup()} style={styles.halfButton} />
              <PrimaryButton label="대화만 지우기" variant="secondary" small onPress={clearConversations} style={styles.halfButton} />
            </View>
            <PrimaryButton label="전체 초기화 (스타터 4명 재채용)" variant="secondary" small onPress={resetAll} style={styles.resetButton} />
          </Card>

          <SectionHeader title="처음부터 다시" caption="신규 회원처럼 첫 설정 화면부터 테스트합니다" />
          <Card style={styles.formCard}>
            <Text style={styles.resetNote}>
              호칭과 시작 방식을 다시 고르고 싶을 때 쓰세요. 직원·대화·할일·문서·미니앱·회사 정보가 모두
              지워지고 초기 회원의 환영 화면으로 돌아갑니다.
            </Text>
            <PrimaryButton
              label="초기 화면(신규 회원)으로 리셋"
              variant="secondary"
              small
              onPress={resetToWelcome}
              style={styles.resetButton}
            />
          </Card>

          <View style={styles.appInfo}>
            <Text style={styles.appName}>{brandTitle}</Text>
            <Text style={styles.appMeta}>
              {APP_NAME} v{APP_VERSION} · Pastel Studio · 1인 사업자 AI 직원 사령부 · 1페이지 영업 사이트
            </Text>
            <Text style={styles.appMeta}>앱 ID com.ajak75.androidaiagent</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl, paddingTop: spacing.xs },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    marginBottom: spacing.md,
  },
  noticeText: { flex: 1, fontSize: 11.5, lineHeight: 17, color: colors.text, letterSpacing: 0.1 },
  formCard: { gap: spacing.xs },
  label: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 0.6,
    color: colors.textMuted,
    marginTop: spacing.md,
  },
  input: {
    height: 46,
    ...noFocusRing,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    fontSize: 13.5,
    color: colors.text,
  },
  multiline: { height: 88, paddingTop: spacing.md, textAlignVertical: 'top' },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  inlineInput: { flex: 1 },
  hint: { fontSize: 10.5, lineHeight: 16, letterSpacing: 0.1, color: colors.textFaint, marginTop: 4 },
  saveButton: { marginTop: spacing.lg },
  brainStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: spacing.sm,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.textFaint,
  },
  statusDotOn: { backgroundColor: colors.success },
  brainStatusText: { fontSize: 14, fontWeight: '700', letterSpacing: -0.2, color: colors.text },
  pingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
  pingMessage: { flex: 1, marginTop: 0 },
  advancedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  advancedLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 0.4, color: colors.textMuted },
  providerRow: { flexDirection: 'row', gap: 6, marginTop: spacing.xs },
  providerButton: {
    flex: 1,
    paddingVertical: spacing.sm + 1,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    alignItems: 'center',
  },
  providerButtonActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  providerLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 0.2, color: colors.textMuted },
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
  resetButton: { marginTop: spacing.md },
  resetNote: {
    fontSize: 11.5,
    lineHeight: 18,
    letterSpacing: 0.1,
    color: colors.textMuted,
  },
  appInfo: { alignItems: 'center', gap: 3, marginTop: spacing.xxl, marginBottom: spacing.lg },
  appName: { fontSize: 13, fontWeight: '600', letterSpacing: 0.2, color: colors.text },
  appMeta: { fontSize: 10, letterSpacing: 0.2, color: colors.textFaint },
});
