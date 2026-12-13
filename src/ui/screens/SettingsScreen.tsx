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
import { AccountLinkCard } from '../components/AccountLinkCard';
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
const APP_VERSION = Constants.expoConfig?.version ?? '5.1.0';

/**
 * 내 가게 — 사장님이 볼 것만 크게, 기술적인 건 맨 아래 "본부장 점검"으로 접어둔다.
 * 말은 짧게, 챙길 건 다 챙긴다.
 */
export function SettingsScreen() {
  const { profile, staff, director, brandTitle, version, updateProfile, reload, bumpVersion, restartFromOnboarding } = useApp();
  const [companyName, setCompanyName] = useState(profile.companyName);
  const [ownerName, setOwnerName] = useState(profile.ownerName);
  const [industry, setIndustry] = useState(profile.industry);
  const [rules, setRules] = useState(profile.rules);
  const [tagline, setTagline] = useState(profile.tagline ?? '');
  const [strengthsText, setStrengthsText] = useState((profile.strengths ?? []).join('\n'));
  const [phone, setPhone] = useState(profile.phone ?? '');
  const [kakao, setKakao] = useState(profile.kakao ?? '');
  const [naver, setNaver] = useState(profile.naver ?? '');
  const [booking, setBooking] = useState(profile.booking ?? '');
  const [directorName, setDirectorName] = useState(director?.name ?? '');
  const [brandDraft, setBrandDraft] = useState(brandTitle);
  const [brain, setBrain] = useState<BrainSettings>(DEFAULT_BRAIN);
  const [keyDraft, setKeyDraft] = useState('');
  const [keyHint, setKeyHint] = useState<string | null>(null);
  const [keyStored, setKeyStored] = useState(false);
  const [counts, setCounts] = useState({ tasks: 0, done: 0, messages: 0, documents: 0, miniApps: 0 });
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [promiseOpen, setPromiseOpen] = useState(false);
  const [checkOpen, setCheckOpen] = useState(false);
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
    setTagline(profile.tagline ?? '');
    setStrengthsText((profile.strengths ?? []).join('\n'));
    setPhone(profile.phone ?? '');
    setKakao(profile.kakao ?? '');
    setNaver(profile.naver ?? '');
    setBooking(profile.booking ?? '');
  }, [profile]);

  useEffect(() => {
    if (director) setDirectorName(director.name);
  }, [director]);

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
      await updateProfile({
        companyName,
        ownerName,
        industry,
        rules,
        tagline,
        strengths: strengthsText.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 3),
        phone,
        kakao,
        naver,
        booking,
      });
      if (director && directorName.trim() && directorName.trim() !== director.name) {
        const store2 = await getStore();
        await store2.updateStaff(director.id, { name: directorName.trim() });
        await reload();
      }
      const store = await getStore();
      await store.recordAudit('profile.company_saved', companyName || brandTitle);
      setNotice('저장했습니다. 제가 알아서 쓰겠습니다.');
    } finally {
      setSaving(false);
    }
  };

  const saveBrand = async () => {
    if (!brandDraft.trim()) return;
    await updateProfile({ brandTitle: brandDraft });
    setNotice(`이름을 "${brandDraft.trim()}"(으)로 바꿨습니다.`);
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
      setNotice('기본 연결로 바꿨습니다. 그냥 맡기시면 됩니다.');
    } else if (provider === 'local') {
      setKeyStored(false);
      setKeyHint(null);
      setNotice('폰 안에서만 일하게 바꿨습니다.');
    } else {
      setKeyStored(await hasBrainKey(provider));
      setKeyHint(await brainKeyHint(provider));
      setNotice(
        (await hasBrainKey(provider))
          ? `${BRAIN_PROVIDER_LABELS[provider]}로 바꿨습니다.`
          : `${BRAIN_PROVIDER_LABELS[provider]} 키를 저장하면 쓸 수 있습니다. 없으면 제가 바로 답합니다.`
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
          ? `연결이 안 됐어요: ${caught.message.slice(0, 90)} — 제가 바로 이어서 일합니다.`
          : '연결이 안 됐어요 — 제가 바로 이어서 일합니다.'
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
      setNotice('키를 안전하게 저장했습니다. 화면에는 다시 보이지 않습니다.');
    } else {
      setNotice('이 폰에서는 키를 안전하게 저장할 수 없습니다.');
    }
    await refresh();
  };

  const removeKey = () => {
    if (brain.provider === 'local') return;
    confirmAction(
      {
        title: '키를 지울까요?',
        message: '키만 지우고 다른 자료는 그대로 둡니다.',
        confirmLabel: '지우기',
      },
      () => {
        void (async () => {
          await deleteBrainKey(brain.provider);
          const store = await getStore();
          await store.recordAudit('brain.key_deleted', brain.provider);
          setNotice('키를 지웠습니다.');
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
      `자료를 복사했습니다. 메모장에 붙여넣어 보관하세요. (직원 ${staff.length}명 · 만든 것 ${documents.length}건 · 미니앱 ${miniApps.length}개)`
    );
  };

  const clearConversations = () => {
    confirmAction(
      {
        title: '대화 기록을 모두 지울까요?',
        message: '대화 기록만 지워집니다. 가게 정보와 만든 것은 남습니다.',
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
        title: '전부 지우고 처음부터 할까요?',
        message: '본부장·대화·가게 정보가 모두 지워지고, 첫 설정 화면부터 다시 시작합니다.',
        confirmLabel: '전부 지우기',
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
        title: '전부 지우고 처음부터 할까요?',
        message: '가게 정보와 만든 자료가 사라집니다. 본부장 이름은 그대로 이어집니다.',
        confirmLabel: '전부 지우기',
      },
      () => {
        void (async () => {
          await factoryReset();
          await reload();
          bumpVersion();
          setNotice('전부 지웠습니다. 본부장은 그대로 출근해 있습니다.');
        })();
      }
    );
  };

  const smallAction = (label: string, onPress: () => void, danger = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.smallAction, pressed && styles.pressed]}
    >
      <Text style={[styles.smallActionLabel, danger && styles.smallActionDanger]}>{label}</Text>
    </Pressable>
  );

  return (
    <Screen title="내 가게">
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
              <Ionicons name="information-circle-outline" size={18} color={colors.accent} />
              <Text style={styles.noticeText}>{notice}</Text>
            </View>
          ) : null}

          <SectionHeader title="가게 정보" caption="한 번 넣어두면 본부장이 매번 안 물어봐요" />
          <Card style={styles.formCard}>
            <Text style={styles.label}>본부장 이름</Text>
            <View style={styles.inlineRow}>
              <TextInput
                style={[styles.input, styles.inlineInput]}
                value={directorName}
                onChangeText={setDirectorName}
                placeholder="본부장 이름"
                placeholderTextColor={colors.textFaint}
                maxLength={20}
              />
              <PrimaryButton
                label="변경"
                small
                onPress={() => void saveCompany()}
                disabled={!directorName.trim() || directorName.trim() === director?.name}
              />
            </View>
            <Text style={styles.hint}>
              사장님이 붙인 이름입니다. 바꾸면 그 이름으로 일하겠습니다.
            </Text>

            <Text style={styles.label}>가게 이름</Text>
            <TextInput
              style={styles.input}
              value={companyName}
              onChangeText={setCompanyName}
              placeholder="예: 행복빵집"
              placeholderTextColor={colors.textFaint}
            />

            <Text style={styles.label}>사장님 이름</Text>
            <TextInput
              style={styles.input}
              value={ownerName}
              onChangeText={setOwnerName}
              placeholder="예: 김사장"
              placeholderTextColor={colors.textFaint}
            />

            <Text style={styles.label}>무슨 가게인가요</Text>
            <TextInput
              style={styles.input}
              value={industry}
              onChangeText={setIndustry}
              placeholder="예: 빵집, 옷가게"
              placeholderTextColor={colors.textFaint}
            />

            <Text style={styles.label}>한 줄 소개</Text>
            <TextInput
              style={styles.input}
              value={tagline}
              onChangeText={setTagline}
              placeholder="예: 매일 아침 굽는 무첨가 빵"
              placeholderTextColor={colors.textFaint}
            />

            <Text style={styles.label}>자랑할 점 세 가지 (한 줄에 하나)</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={strengthsText}
              onChangeText={setStrengthsText}
              placeholder={'예: 매일 아침 직접 굽습니다\n주차와 포장이 쉽습니다\n예약하면 기다리지 않아요'}
              placeholderTextColor={colors.textFaint}
              multiline
            />

            <Text style={styles.label}>전화번호</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="예: 010-0000-0000"
              placeholderTextColor={colors.textFaint}
              keyboardType="phone-pad"
            />

            <Text style={styles.label}>카카오톡</Text>
            <TextInput
              style={styles.input}
              value={kakao}
              onChangeText={setKakao}
              placeholder="카카오톡 아이디 (있으면 적어주세요)"
              placeholderTextColor={colors.textFaint}
            />

            <Text style={styles.label}>네이버</Text>
            <TextInput
              style={styles.input}
              value={naver}
              onChangeText={setNaver}
              placeholder="네이버 주소 (있으면 적어주세요)"
              placeholderTextColor={colors.textFaint}
            />

            <Text style={styles.hint}>
              전화·카카오톡·네이버는 홈페이지에 나옵니다. 예약은 홈페이지에서 바로 받습니다.
            </Text>

            <Text style={styles.label}>본부장에게 꼭 지킬 것</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={rules}
              onChangeText={setRules}
              placeholder="예: 과장 표현은 쓰지 마세요. 가격은 확인하고 적어주세요."
              placeholderTextColor={colors.textFaint}
              multiline
            />

            <PrimaryButton
              label={saving ? '저장 중…' : '가게 정보 저장'}
              onPress={() => void saveCompany()}
              loading={saving}
              style={styles.saveButton}
            />
          </Card>

          <SectionHeader title="구글 계정" caption="폰을 바꿔도 가게 정보 되찾기" />
          <AccountLinkCard mode="settings" />

          {/* 본부장이 꼭 지키는 약속 — 한 줄만 보이고 자세한 내용은 접어둔다 */}
          <Card style={styles.foldCard}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="본부장이 꼭 지키는 약속 자세히 보기"
              accessibilityState={{ expanded: promiseOpen }}
              onPress={() => setPromiseOpen((value) => !value)}
              style={({ pressed }) => [styles.foldHeader, pressed && styles.pressed]}
            >
              <View style={styles.foldText}>
                <Text style={styles.foldTitle}>본부장이 꼭 지키는 약속</Text>
                <Text style={styles.foldCaption}>모르는 건 지어내지 않겠습니다.</Text>
              </View>
              <Ionicons
                name={promiseOpen ? 'chevron-up' : 'chevron-down'}
                size={22}
                color={colors.textFaint}
              />
            </Pressable>
            {promiseOpen ? (
              <View style={styles.foldBody}>
                <View style={styles.policyHeader}>
                  <View style={styles.lockBadge}>
                    <Ionicons name="lock-closed" size={14} color={colors.warning} />
                    <Text style={styles.lockText}>항상 지킵니다</Text>
                  </View>
                  <Chip label="확인하고, 거짓 없이" tone="warning" />
                </View>
                <Text style={styles.policySummary}>{NO_HALLUCINATION_SUMMARY}</Text>
                {LOCKED_POLICY.map((rule) => (
                  <View key={rule.title} style={styles.ruleRow}>
                    <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                    <View style={styles.ruleText}>
                      <Text style={styles.ruleTitle}>{rule.title}</Text>
                      <Text style={styles.ruleDetail}>{rule.detail}</Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
          </Card>

          <SectionHeader title="자료" caption="이 폰 안에 저장됩니다" />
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
              <Text style={styles.dataLabel}>만든 것</Text>
              <Text style={styles.dataValue}>{counts.documents}건</Text>
            </View>
            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>미니앱</Text>
              <Text style={styles.dataValue}>{counts.miniApps}개</Text>
            </View>
            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>저장 위치</Text>
              <Text style={[styles.dataValue, styles.dataValueSmall]}>
                가게 자료는 이 폰 안에, 홈페이지와 예약은 링크 서버에
              </Text>
            </View>
          </Card>

          {/* 본부장 점검 — AI 연결 같은 기술 부분은 맨 아래로 접어둔다 */}
          <Card style={styles.foldCard}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="본부장 점검 열기"
              accessibilityState={{ expanded: checkOpen }}
              onPress={() => setCheckOpen((value) => !value)}
              style={({ pressed }) => [styles.foldHeader, pressed && styles.pressed]}
            >
              <View style={styles.foldText}>
                <Text style={styles.foldTitle}>본부장 점검</Text>
                <Text style={styles.foldCaption}>사장님은 안 보셔도 돼요. 제가 알아서 합니다.</Text>
              </View>
              <Ionicons
                name={checkOpen ? 'chevron-up' : 'chevron-down'}
                size={22}
                color={colors.textFaint}
              />
            </Pressable>

            {checkOpen ? (
              <View style={styles.foldBody}>
                <View style={styles.brainStatus}>
                  <View style={[styles.statusDot, brain.provider === 'auto' && styles.statusDotOn]} />
                  <Text style={styles.brainStatusText}>
                    {brain.provider === 'auto' ? AUTO_BRAIN_LABEL : BRAIN_PROVIDER_LABELS[brain.provider]}
                  </Text>
                </View>
                <Text style={styles.hint}>
                  {brain.provider === 'auto'
                    ? '무료 공용 AI 두뇌에 자동으로 연결됩니다. 홈페이지·인스타·스레드 글·고객 답장 문구를 실제 AI가 씁니다. 연결이 지연되면 내장 엔진이 이어받습니다. 연락처는 AI에게 보내지 않지만, 주민번호·계좌번호 같은 민감한 정보는 넣지 마세요.'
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
                  accessibilityState={{ expanded: advancedOpen }}
                  onPress={() => setAdvancedOpen((value) => !value)}
                  style={styles.advancedToggle}
                >
                  <Text style={styles.advancedLabel}>고급 설정 (선택)</Text>
                  <Ionicons
                    name={advancedOpen ? 'chevron-up' : 'chevron-down'}
                    size={18}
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
              </View>
            ) : null}
          </Card>

          {/* 맨 아래 작은 글씨 — 백업·지우기·앱 정보 */}
          <View style={styles.bottomSmall}>
            {smallAction('자료 복사해 두기', () => void backup())}
            {smallAction('대화만 지우기', clearConversations)}
            {smallAction('전부 지우고 처음부터', resetAll, true)}
            {smallAction('전부 지우고 첫 화면부터 다시', resetToWelcome, true)}
            <Text style={styles.bottomNote}>
              전부 지우면 가게 정보와 만든 자료가 사라집니다. 첫 화면부터 다시는 본부장 이름까지
              지워집니다.
            </Text>
          </View>

          <View style={styles.appInfo}>
            <Text style={styles.appName}>{brandTitle}</Text>
            <Text style={styles.appMeta}>
              {APP_NAME} v{APP_VERSION} · Pastel Studio · 한 가게의 영업 본부장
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
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    marginBottom: spacing.md,
  },
  noticeText: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.text },
  formCard: { gap: spacing.xs },
  label: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.md,
  },
  input: {
    height: 54,
    ...noFocusRing,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    fontSize: 17,
    color: colors.text,
  },
  multiline: { height: 96, paddingTop: spacing.md, textAlignVertical: 'top' },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  inlineInput: { flex: 1 },
  hint: { fontSize: 15, lineHeight: 21, color: colors.textFaint, marginTop: 4 },
  saveButton: { marginTop: spacing.lg },
  foldCard: { marginTop: spacing.xl },
  foldHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 52,
  },
  foldText: { flex: 1, gap: 2 },
  foldTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  foldCaption: { fontSize: 15, lineHeight: 21, color: colors.textMuted },
  foldBody: { gap: spacing.sm, marginTop: spacing.md },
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
  brainStatusText: { fontSize: 17, fontWeight: '700', color: colors.text },
  pingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
  pingMessage: { flex: 1, marginTop: 0 },
  advancedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  advancedLabel: { fontSize: 15, fontWeight: '600', color: colors.textMuted },
  providerRow: { flexDirection: 'row', gap: 6, marginTop: spacing.xs },
  providerButton: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    alignItems: 'center',
  },
  providerButtonActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  providerLabel: { fontSize: 15, fontWeight: '600', color: colors.textMuted },
  providerLabelActive: { color: colors.onAccent },
  keyStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  keyStatus: { fontSize: 15, fontWeight: '700', color: colors.textMuted },
  keyDelete: { fontSize: 15, fontWeight: '800', color: colors.danger },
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
  switchTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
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
  lockText: { fontSize: 14, fontWeight: '800', color: colors.warning },
  policySummary: { fontSize: 17, lineHeight: 24, fontWeight: '700', color: colors.text },
  ruleRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  ruleText: { flex: 1, gap: 1 },
  ruleTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  ruleDetail: { fontSize: 15, lineHeight: 21, color: colors.textMuted },
  dataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  dataLabel: { fontSize: 17, color: colors.textMuted, fontWeight: '600' },
  dataValue: { fontSize: 17, color: colors.text, fontWeight: '700', textAlign: 'right' },
  dataValueSmall: { flex: 1, fontSize: 15, lineHeight: 21, fontWeight: '600' },
  bottomSmall: { marginTop: spacing.xxl, gap: spacing.xs },
  smallAction: { minHeight: 44, justifyContent: 'center' },
  smallActionLabel: { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  smallActionDanger: { color: colors.danger },
  bottomNote: { fontSize: 14, lineHeight: 20, color: colors.textFaint, marginTop: spacing.sm },
  appInfo: { alignItems: 'center', gap: 3, marginTop: spacing.xxl, marginBottom: spacing.lg },
  appName: { fontSize: 15, fontWeight: '600', color: colors.text },
  appMeta: { fontSize: 14, color: colors.textFaint, textAlign: 'center' },
  pressed: { opacity: 0.65 },
});
