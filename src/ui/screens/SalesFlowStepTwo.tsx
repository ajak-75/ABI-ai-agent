import { Ionicons } from '@expo/vector-icons';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import {
  PHOTO_RESIZE_STEPS,
  fitLongestSide,
  isPhotoWithinLimit,
  jpegDataUrl,
  shouldRetryPhoto,
  MAX_INLINE_PHOTO,
  PHOTO_RETRY_TARGET,
} from '../../docs/photoResize';
import { salesToneDefaults, storeSubtypeOf, type StoreSubtype } from '../../docs/salesTemplate';
import type { SalesTone } from '../../store/types';
import { colors, fitHeadlineSize, fonts, HEADLINE_MAX_SCALE, v6Type } from '../../theme';
import { DirectorCharacter } from '../components/DirectorCharacter';
import { FlowHeader } from '../components/FlowHeader';
import { noFocusRing } from '../inputStyles';
import { keepAll } from '../keepAll';
import {
  toneFromKind,
  type StoreFaqDraft,
  type StoreFormValues,
  type StoreProduct,
} from './salesFlowShared';

interface SalesFlowStepTwoProps {
  values: StoreFormValues;
  onChange: (patch: Partial<StoreFormValues>) => void;
  onBack: () => void;
  onSubmit: () => void;
  /** 저장·생성 중 막힌 이유 (서버 오류 등). */
  error?: string | null;
  /** 가게 이름이 비었을 때 빨간 안내를 띄운다. */
  nameError: boolean;
  onNameErrorClear: () => void;
  /** 저장된 가게를 고치는 중인가. */
  editing?: boolean;
}

const TOTAL_Q = 5;

/** v7.1 — 1/5 세부 업종 칩 (직접 입력도 언제나 가능하다). */
const KIND_CHIPS = [
  '한식당',
  '해장국·국밥',
  '카페',
  '베이커리',
  '미용실',
  '네일·피부',
  '공방·클래스',
  '청소·수리·출장',
  '세탁·수선',
];

/** v7.1 — 본부장 한 줄 멘트 (질문마다 짧게 하나). */
const DIRECTOR_LINES = [
  '어떤 가게인지 알려 주세요. 이름부터 시작할게요.',
  '손님이 가장 많이 찾는 메뉴 3~6가지를 알려 주세요.',
  '우리 가게만의 진짜 강점을 2~3가지 적어 주세요.',
  '손님이 궁금해할 이용 안내를 골라 주세요.',
  '자주 묻는 질문 3개와 사진 방식을 골라 주세요.',
];

const QUESTION_TITLES = [
  '어떤 가게인가요?',
  '대표 메뉴는\n무엇인가요?',
  '우리 가게만의\n진짜 강점은요?',
  '손님께 알려 줄\n이용 안내예요',
  '자주 묻는 질문과\n사진 방식이에요',
];

/** 2/5 자리표시 — 업종 톤에 맞는 예시(해장국집에 빵 예시가 뜨지 않게). */
function productPlaceholder(tone: SalesTone): StoreProduct {
  if (tone === 'pro') return { name: '예: 피부 측정 상담', price: '0원', note: '예: 1:1 상담 포함' };
  if (tone === 'teacher') return { name: '예: 도자기 원데이 클래스', price: '45,000원', note: '예: 2시간, 재료 포함' };
  if (tone === 'b2b') return { name: '예: 벽걸이 에어컨 청소', price: '90,000원', note: '예: 완전분해 세척' };
  return { name: '예: 뼈 해장국', price: '10,000원', note: '예: 매일 아침 우려낸 국물' };
}

/** 3/5 강점 칩 — 업종에 맞는 말만. 누르면 다음 빈 칸에 들어간다. */
const STRENGTH_CHIPS: Record<SalesTone, string[]> = {
  store: ['매일 아침 직접 만듦', '국내산 재료', '당일 생산', '포장 가능', '단체석 있음', '주차 가능'],
  pro: ['1:1 충분한 상담', '예약제 운영', '성분 좋은 제품만', '꼼꼼한 마무리', '주차 가능'],
  teacher: ['직접 만든 작품', '소량 제작', '원데이 클래스', '맞춤 주문 가능', '포장·배송'],
  b2b: ['현장 방문 상담', '작업 전 견적 안내', '완료 후 확인', 'A/S 보장', '당일 처리'],
};

/** 4/5 원터치 칩. */
const HOURS_CHIPS = ['매일 09:00 – 21:00', '평일 09:00 – 19:00', '24시간'];
const CLOSED_CHIPS = ['연중무휴', '일요일 휴무', '월요일 휴무'];
const RESERVE_CHIPS: Array<{ key: StoreFormValues['reserve']; label: string }> = [
  { key: 'yes', label: '예약 가능' },
  { key: 'no', label: '예약 없이 방문' },
];
const PARKING_CHIPS: Array<{ key: StoreFormValues['parking']; label: string }> = [
  { key: 'yes', label: '주차 가능' },
  { key: 'no', label: '주차 불가' },
  { key: 'paid', label: '인근 유료 주차' },
];

const PHOTO_MODES = [
  { key: 'none', label: '① 글자형 (기본)' },
  { key: 'upload', label: '② 내 사진 올리기형' },
] as const;

const PHOTO_HELPER = '가게·대표 메뉴 사진이 있으면 넣어 주세요. 없으면 깔끔한 글자형으로 만들어요.';
const PHOTO_FALLBACK_NOTE = '사진 없이 깔끔한 글자형으로 만들어집니다.';

function padProducts(list: StoreProduct[] | undefined): StoreProduct[] {
  const rows = (list ?? []).map((item) => ({ name: item.name ?? '', price: item.price ?? '', note: item.note ?? '' }));
  while (rows.length < 3) rows.push({ name: '', price: '', note: '' });
  return rows.slice(0, 6);
}

function padFaqs(list: StoreFaqDraft[] | undefined): StoreFaqDraft[] {
  const rows = (list ?? []).map((item) => ({ q: item.q ?? '', a: item.a ?? '' }));
  while (rows.length < 3) rows.push({ q: '', a: '' });
  return rows.slice(0, 3);
}

/**
 * 01 / 03 — 1페이지 · 5문답 가게 인터뷰 (v7.1).
 *
 * 설문지처럼 길게 나열하지 않는다. 한 화면에 질문 하나만 —
 *   `#1D608B` 진행 막대(1/5 ~ 5/5) + 진한 하늘색 양복 본부장의 짧은 한 줄 + 칩·입력 + [이전] [다음].
 *   1/5 기본 정보 (상호 · 세부 업종 · 주소/지역 · 전화)
 *   2/5 대표 상품/서비스 Top 3~6 (이름 · 가격 · 한 줄 특징)
 *   3/5 진짜 강점 & 약속 2~3 (칩 + 직접 입력, 가짜 후기·별점 0)
 *   4/5 손님 이용 안내 (영업시간 · 휴무 · 예약 · 주차)
 *   5/5 자주 묻는 질문 3개 + ① 글자형(기본) / ② 내 사진 올리기형 (업종 기본 사진 0)
 * 건너뛴 항목은 `skip`에 남겨 광고페이지가 지어내지 않도록 한다.
 * 사진은 올린 그대로 긴 변 1200px 이하 JPEG로 줄여(EXIF 제거) 인라인 한도 안에 넣는다.
 */
export function SalesFlowStepTwo({
  values,
  onChange,
  onBack,
  onSubmit,
  error,
  nameError,
  onNameErrorClear,
  editing = false,
}: SalesFlowStepTwoProps) {
  const [q, setQ] = useState(0);
  const [localNameErr, setLocalNameErr] = useState(false);
  const [focused, setFocused] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const { width: windowWidth, fontScale } = useWindowDimensions();

  const titleSize = fitHeadlineSize(windowWidth, fontScale, 7.6, 32, 24);
  const titleLine = Math.round(titleSize * 1.26);

  const tone = toneFromKind(values.kind);
  const subtype: StoreSubtype | null =
    tone === 'store'
      ? storeSubtypeOf({
          kind: values.kind,
          businessName: values.name,
          tagline: values.intro,
          menu: values.menu,
          strengths: values.strengths,
        })
      : null;
  const photoMode: 'upload' | 'none' = values.photoMode === 'upload' ? 'upload' : 'none';
  const toneDefaults = salesToneDefaults(tone, subtype);
  const products = padProducts(values.products);
  const faqItems = padFaqs(values.faqItems);
  const skip = values.skip ?? { products: false, strengths: false, faq: false };
  const pPlace = productPlaceholder(tone);
  const strengthChips = STRENGTH_CHIPS[tone];
  const strengthPlaceholders = tone && toneDefaults.strengths.length >= 3
    ? toneDefaults.strengths
    : ['예: 매일 아침 직접 만듦', '예: 국내산 재료만', '예: 포장 가능'];

  /** 고른 사진을 단계별로 줄인다: 1200px·0.78 → (580KB 넘으면) 960px·0.68 → 800px·0.6. */
  const shrinkPhoto = async (asset: ImagePicker.ImagePickerAsset): Promise<string | null> => {
    const width = asset.width ?? 0;
    const height = asset.height ?? 0;
    let last: string | null = null;
    for (let index = 0; index < PHOTO_RESIZE_STEPS.length; index += 1) {
      const step = PHOTO_RESIZE_STEPS[index];
      const context = ImageManipulator.manipulate(asset.uri, { maxWidth: 2400, maxHeight: 2400 });
      const fit = fitLongestSide(width, height, step.maxSide);
      if (fit) context.resize({ width: fit.width, height: fit.height });
      const rendered = await context.renderAsync();
      const saved = await rendered.saveAsync({
        compress: step.quality,
        format: SaveFormat.JPEG,
        base64: true,
      });
      if (!saved.base64) return null;
      const dataUrl = jpegDataUrl(saved.base64);
      last = dataUrl;
      if (dataUrl.length <= PHOTO_RETRY_TARGET) return dataUrl;
      if (!shouldRetryPhoto(dataUrl.length, index)) break;
    }
    if (last && isPhotoWithinLimit(last, MAX_INLINE_PHOTO)) return last;
    return null;
  };

  const applyAsset = async (asset: ImagePicker.ImagePickerAsset) => {
    setPhotoBusy(true);
    try {
      // ImageManipulator로 다시 저장하면 EXIF(GPS·촬영 정보)는 사라진다.
      const dataUrl = await shrinkPhoto(asset);
      if (!dataUrl) {
        onChange({ photo: null, photoMode: 'none' });
        setPhotoError(`사진이 너무 커서 넣지 못했어요. ${PHOTO_FALLBACK_NOTE}`);
        return;
      }
      onChange({ photo: dataUrl, photoMode: 'upload' });
      setPhotoError(null);
    } catch {
      onChange({ photo: null, photoMode: 'none' });
      setPhotoError(`사진을 줄이지 못해 넣지 못했어요. ${PHOTO_FALLBACK_NOTE}`);
    } finally {
      setPhotoBusy(false);
    }
  };

  const pickFromGallery = async () => {
    if (photoBusy) return;
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setPhotoError(`사진을 넣으려면 사진 접근을 허용해 주세요. ${PHOTO_FALLBACK_NOTE}`);
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
        exif: false,
        base64: false,
      });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset?.uri) {
        setPhotoError(`사진을 읽지 못했습니다. 다른 사진으로 다시 시도해 주세요. ${PHOTO_FALLBACK_NOTE}`);
        return;
      }
      await applyAsset(asset);
    } catch (caught) {
      setPhotoError(
        caught instanceof Error
          ? `${caught.message} ${PHOTO_FALLBACK_NOTE}`
          : `사진을 불러오지 못했습니다. ${PHOTO_FALLBACK_NOTE}`
      );
    }
  };

  const takeWithCamera = async () => {
    if (photoBusy) return;
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setPhotoError(`카메라 권한을 허용하면 바로 찍어서 넣을 수 있어요. ${PHOTO_FALLBACK_NOTE}`);
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
        exif: false,
        base64: false,
      });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset?.uri) {
        setPhotoError(`사진을 읽지 못했습니다. 다시 찍어 주세요. ${PHOTO_FALLBACK_NOTE}`);
        return;
      }
      await applyAsset(asset);
    } catch (caught) {
      setPhotoError(
        caught instanceof Error
          ? `${caught.message} ${PHOTO_FALLBACK_NOTE}`
          : `카메라를 열지 못했습니다. 사진을 안 올려도 글자형으로 만들어집니다.`
      );
    }
  };

  const chooseMode = (mode: StoreFormValues['photoMode']) => {
    setPhotoError(null);
    onChange({ photoMode: mode });
  };

  const clearPhoto = () => {
    setPhotoError(null);
    onChange({ photo: null, photoMode: 'none' });
  };

  /* ── 값 바꾸기 도우미 ─────────────────────────────────────────── */

  const setProduct = (index: number, patch: Partial<StoreProduct>) => {
    const list = padProducts(values.products).slice();
    list[index] = { ...list[index], ...patch };
    onChange({ products: list, skip: { ...skip, products: false } });
  };

  const addProductRow = () => {
    const list = padProducts(values.products).slice();
    if (list.length >= 6) return;
    list.push({ name: '', price: '', note: '' });
    onChange({ products: list });
  };

  const removeProductRow = (index: number) => {
    const list = padProducts(values.products).filter((_, i) => i !== index);
    onChange({ products: padProducts(list) });
  };

  const setStrength = (index: number, text: string) => {
    const list = [values.strengths[0] ?? '', values.strengths[1] ?? '', values.strengths[2] ?? ''];
    list[index] = text;
    onChange({ strengths: list, skip: { ...skip, strengths: false } });
  };

  const toggleStrengthChip = (label: string) => {
    const list = [values.strengths[0] ?? '', values.strengths[1] ?? '', values.strengths[2] ?? ''];
    const at = list.findIndex((item) => item.trim() === label);
    if (at >= 0) {
      list[at] = '';
    } else {
      const empty = list.findIndex((item) => !item.trim());
      if (empty < 0) list[2] = label;
      else list[empty] = label;
    }
    onChange({ strengths: list, skip: { ...skip, strengths: false } });
  };

  const setFaq = (index: number, patch: Partial<StoreFaqDraft>) => {
    const list = padFaqs(values.faqItems).slice();
    list[index] = { ...list[index], ...patch };
    onChange({ faqItems: list, skip: { ...skip, faq: false } });
  };

  const toggleReserve = (key: StoreFormValues['reserve']) => {
    onChange({ reserve: values.reserve === key ? '' : key });
  };
  const toggleParking = (key: StoreFormValues['parking']) => {
    onChange({ parking: values.parking === key ? '' : key });
  };

  /* ── 이동 ─────────────────────────────────────────────────────── */

  const goPrev = () => {
    if (q === 0) {
      onBack();
      return;
    }
    setFocused(null);
    setQ((n) => Math.max(0, n - 1));
  };

  const goNext = () => {
    if (q === 0 && !values.name.trim()) {
      setLocalNameErr(true);
      return;
    }
    setLocalNameErr(false);
    setFocused(null);
    if (q < TOTAL_Q - 1) setQ((n) => n + 1);
  };

  /** 건너뛰기 — 이 질문의 답을 비우고 '건너뜀'으로 표시한 뒤 다음으로. */
  const skipQuestion = () => {
    setFocused(null);
    if (q === 1) {
      onChange({ products: padProducts([]), menu: '', skip: { ...skip, products: true } });
    } else if (q === 2) {
      onChange({ strengths: ['', '', ''], skip: { ...skip, strengths: true } });
    } else if (q === 3) {
      onChange({ hours: '', closed: '', reserve: '', parking: '' });
    } else if (q === 4) {
      onChange({ faqItems: padFaqs([]), skip: { ...skip, faq: true } });
    }
    if (q < TOTAL_Q - 1) setQ((n) => n + 1);
  };

  const canSkip = q === 1 || q === 2 || q === 3 || q === 4;
  const hasSkipMark =
    (q === 1 && skip.products) ||
    (q === 2 && skip.strengths) ||
    (q === 4 && skip.faq);
  const isLast = q === TOTAL_Q - 1;
  const showNameErr = (nameError || localNameErr) && !values.name.trim();

  /* ── 조각 ─────────────────────────────────────────────────────── */

  const input = (
    key: string,
    value: string,
    placeholder: string,
    onText: (next: string) => void,
    opts: {
      label?: string;
      required?: boolean;
      maxLength?: number;
      keyboardType?: 'default' | 'phone-pad';
      testID?: string;
      accessibilityLabel?: string;
      multiline?: boolean;
    } = {}
  ) => (
    <View style={styles.field}>
      {opts.label ? (
        <View style={styles.labelRow}>
          <Text style={styles.fieldLabel}>{opts.label}</Text>
          {opts.required ? <Text style={styles.req}>필수</Text> : null}
        </View>
      ) : null}
      <TextInput
        testID={opts.testID}
        accessibilityLabel={opts.accessibilityLabel ?? opts.label ?? placeholder}
        style={[styles.input, focused === key && styles.inputFocus, opts.multiline && styles.inputMulti]}
        value={value}
        onChangeText={onText}
        onFocus={() => setFocused(key)}
        onBlur={() => setFocused((cur) => (cur === key ? null : cur))}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        keyboardType={opts.keyboardType ?? 'default'}
        maxLength={opts.maxLength ?? 60}
        autoCapitalize="none"
        autoCorrect={false}
        multiline={opts.multiline}
        textAlignVertical={opts.multiline ? 'top' : 'center'}
        returnKeyType="done"
      />
    </View>
  );

  const chip = (
    key: string,
    label: string,
    active: boolean,
    onPress: () => void,
    testID?: string
  ) => (
    <Pressable
      key={key}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={styles.screen}>
      <FlowHeader stepLabel="01 / 03" onBack={q === 0 ? onBack : goPrev} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          testID="v71-interview"
        >
          {/* 진행 막대 — 1/5 ~ 5/5 (진한 하늘색 #1D608B) */}
          <View style={styles.progressRow} testID="v71-progress">
            <View style={styles.progressTrack} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: TOTAL_Q, now: q + 1 }}>
              {Array.from({ length: TOTAL_Q }).map((_, i) => (
                <View key={i} style={[styles.progressSeg, i <= q && styles.progressSegOn]} />
              ))}
            </View>
            <Text style={styles.progressLabel} testID="v71-progress-label">
              {q + 1} / {TOTAL_Q}
            </Text>
          </View>

          <Text
            style={[styles.title, { fontSize: titleSize, lineHeight: titleLine }]}
            maxFontSizeMultiplier={HEADLINE_MAX_SCALE}
            testID="v71-question-title"
          >
            {QUESTION_TITLES[q]}
          </Text>

          {/* 진한 하늘색 양복 본부장 + 짧은 한 줄 */}
          <View style={styles.directorRow}>
            <DirectorCharacter size={62} accessibilityLabel="전담 영업 본부장 캐릭터" testID="v71-director" />
            <View style={styles.speech}>
              <Text style={styles.speechText} testID="v71-director-line">
                {keepAll(DIRECTOR_LINES[q])}
              </Text>
            </View>
          </View>

          {/* ── 1/5 기본 정보 ─────────────────────────────────────── */}
          {q === 0 ? (
            <View style={styles.block} testID="v71-q1">
              <View style={styles.field}>
                <View style={styles.labelRow}>
                  <Text style={styles.fieldLabel}>가게 이름</Text>
                  <Text style={styles.req}>필수</Text>
                </View>
                <TextInput
                  testID="v6-name-input"
                  accessibilityLabel="가게 이름"
                  style={[styles.input, focused === 'name' && styles.inputFocus, showNameErr && styles.inputError]}
                  value={values.name}
                  onChangeText={(next) => {
                    onChange({ name: next });
                    if (localNameErr) setLocalNameErr(false);
                    if (nameError) onNameErrorClear();
                  }}
                  onFocus={() => setFocused('name')}
                  onBlur={() => setFocused((cur) => (cur === 'name' ? null : cur))}
                  placeholder="예: 지니네 뼈해장국"
                  placeholderTextColor={colors.placeholder}
                  maxLength={30}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                />
                {showNameErr ? (
                  <Text style={styles.errorHint} testID="v6-name-error">
                    가게 이름을 적어 주세요.
                  </Text>
                ) : null}
              </View>

              <View style={styles.field}>
                <View style={styles.labelRow}>
                  <Text style={styles.fieldLabel}>어떤 가게인가요?</Text>
                  <Text style={styles.opt}>칩을 누르거나 직접 적어 주세요</Text>
                </View>
                <View style={styles.chipRow}>
                  {KIND_CHIPS.map((label) =>
                    chip(`kind-${label}`, label, values.kind.trim() === label, () => onChange({ kind: values.kind.trim() === label ? '' : label }), `v71-kind-${label}`)
                  )}
                </View>
                {input('kind', values.kind, '예: 한식당 · 미용실 · 세탁소', (next) => onChange({ kind: next }), {
                  testID: 'v6-kind-input',
                  accessibilityLabel: '업종 직접 입력',
                  maxLength: 30,
                })}
              </View>

              {input('addr', values.addr, '예: 천안시 서북구 동네길 12', (next) => onChange({ addr: next }), {
                label: '주소 / 지역',
                testID: 'v6-addr-input',
                maxLength: 60,
              })}
              {input('phone', values.phone, '예: 010-0000-0000', (next) => onChange({ phone: next }), {
                label: '전화번호',
                testID: 'v6-phone-input',
                keyboardType: 'phone-pad',
                maxLength: 20,
              })}
            </View>
          ) : null}

          {/* ── 2/5 대표 상품/서비스 ───────────────────────────────── */}
          {q === 1 ? (
            <View style={styles.block} testID="v71-q2">
              <Text style={styles.help}>
                {keepAll('이름만 적어도 돼요. 가격·특징은 아는 만큼만 적어 주세요.')}
              </Text>
              {products.map((item, index) => (
                <View key={index} style={styles.productCard} testID={`v71-product-${index + 1}`}>
                  <View style={styles.productHead}>
                    <Text style={styles.productNo}>{`0${index + 1}`}</Text>
                    {products.length > 3 ? (
                      <Pressable
                        testID={`v71-product-remove-${index + 1}`}
                        accessibilityRole="button"
                        accessibilityLabel={`상품 ${index + 1} 지우기`}
                        onPress={() => removeProductRow(index)}
                        hitSlop={8}
                        style={({ pressed }) => [styles.rowRemove, pressed && styles.pressed]}
                      >
                        <Ionicons name="close" size={16} color={colors.textMuted} />
                      </Pressable>
                    ) : null}
                  </View>
                  <TextInput
                    testID={`v71-product-name-${index + 1}`}
                    accessibilityLabel={`대표 상품 ${index + 1} 이름`}
                    style={[styles.input, styles.productInput, focused === `pn-${index}` && styles.inputFocus]}
                    value={item.name}
                    onChangeText={(next) => setProduct(index, { name: next })}
                    onFocus={() => setFocused(`pn-${index}`)}
                    onBlur={() => setFocused((cur) => (cur === `pn-${index}` ? null : cur))}
                    placeholder={pPlace.name}
                    placeholderTextColor={colors.placeholder}
                    maxLength={24}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="next"
                  />
                  <View style={styles.productRow}>
                    <TextInput
                      testID={`v71-product-price-${index + 1}`}
                      accessibilityLabel={`대표 상품 ${index + 1} 가격`}
                      style={[styles.input, styles.productPrice, focused === `pp-${index}` && styles.inputFocus]}
                      value={item.price}
                      onChangeText={(next) => setProduct(index, { price: next })}
                      onFocus={() => setFocused(`pp-${index}`)}
                      onBlur={() => setFocused((cur) => (cur === `pp-${index}` ? null : cur))}
                      placeholder={pPlace.price}
                      placeholderTextColor={colors.placeholder}
                      maxLength={16}
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="next"
                    />
                    <TextInput
                      testID={`v71-product-note-${index + 1}`}
                      accessibilityLabel={`대표 상품 ${index + 1} 한 줄 특징`}
                      style={[styles.input, styles.productNote, focused === `pt-${index}` && styles.inputFocus]}
                      value={item.note}
                      onChangeText={(next) => setProduct(index, { note: next })}
                      onFocus={() => setFocused(`pt-${index}`)}
                      onBlur={() => setFocused((cur) => (cur === `pt-${index}` ? null : cur))}
                      placeholder={pPlace.note}
                      placeholderTextColor={colors.placeholder}
                      maxLength={20}
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="done"
                    />
                  </View>
                </View>
              ))}
              {products.length < 6 ? (
                <Pressable
                  testID="v71-product-add"
                  accessibilityRole="button"
                  accessibilityLabel="대표 상품 한 줄 더 추가"
                  onPress={addProductRow}
                  style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
                >
                  <Ionicons name="add" size={18} color={colors.accent} />
                  <Text style={styles.addBtnText}>한 줄 더 추가</Text>
                </Pressable>
              ) : null}
              <Text style={styles.note}>
                {keepAll('여기 적은 상품과 가격만 광고페이지에 들어가요. 안 적은 건 지어내지 않아요.')}
              </Text>
            </View>
          ) : null}

          {/* ── 3/5 진짜 강점 & 약속 ───────────────────────────────── */}
          {q === 2 ? (
            <View style={styles.block} testID="v71-q3">
              <Text style={styles.help}>{keepAll('칩을 누르면 아래 칸에 들어가요. 직접 적어도 돼요.')}</Text>
              <View style={styles.chipRow}>
                {strengthChips.map((label) =>
                  chip(
                    `st-${label}`,
                    label,
                    values.strengths.some((s) => s.trim() === label),
                    () => toggleStrengthChip(label),
                    `v71-strength-chip-${label}`
                  )
                )}
              </View>
              {[0, 1, 2].map((index) => (
                <TextInput
                  key={index}
                  testID={`v71-strength-${index + 1}`}
                  accessibilityLabel={`진짜 강점 ${index + 1}`}
                  style={[styles.input, styles.strengthInput, focused === `st-${index}` && styles.inputFocus]}
                  value={values.strengths[index] ?? ''}
                  onChangeText={(next) => setStrength(index, next)}
                  onFocus={() => setFocused(`st-${index}`)}
                  onBlur={() => setFocused((cur) => (cur === `st-${index}` ? null : cur))}
                  placeholder={index < 2 ? `예: ${strengthPlaceholders[index]}` : '예: 세 번째 강점 (선택)'}
                  placeholderTextColor={colors.placeholder}
                  maxLength={40}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                />
              ))}
              <Text style={styles.note}>
                {keepAll('가짜 후기·별점은 넣지 않아요. 사장님이 아는 진짜 강점만 적어 주세요.')}
              </Text>
            </View>
          ) : null}

          {/* ── 4/5 손님 이용 안내 ─────────────────────────────────── */}
          {q === 3 ? (
            <View style={styles.block} testID="v71-q4">
              <Text style={styles.fieldLabel}>영업시간</Text>
              <View style={styles.chipRow}>
                {HOURS_CHIPS.map((label) =>
                  chip(`hours-${label}`, label, values.hours.trim() === label, () => onChange({ hours: values.hours.trim() === label ? '' : label }), `v71-hours-${label}`)
                )}
              </View>
              {input('hours', values.hours, '예: 매일 09:00 – 21:00', (next) => onChange({ hours: next }), {
                testID: 'v6-hours-input',
                accessibilityLabel: '영업시간 직접 입력',
                maxLength: 40,
              })}

              <Text style={[styles.fieldLabel, styles.fieldLabelGap]}>휴무</Text>
              <View style={styles.chipRow}>
                {CLOSED_CHIPS.map((label) =>
                  chip(`closed-${label}`, label, values.closed.trim() === label, () => onChange({ closed: values.closed.trim() === label ? '' : label }), `v71-closed-${label}`)
                )}
              </View>
              {input('closed', values.closed, '예: 월요일 휴무', (next) => onChange({ closed: next }), {
                testID: 'v71-closed-input',
                accessibilityLabel: '휴무 직접 입력',
                maxLength: 24,
              })}

              <Text style={[styles.fieldLabel, styles.fieldLabelGap]}>예약</Text>
              <View style={styles.chipRow} accessibilityRole="radiogroup" accessibilityLabel="예약 가능?">
                {RESERVE_CHIPS.map((choice) =>
                  chip(`reserve-${choice.key}`, choice.label, values.reserve === choice.key, () => toggleReserve(choice.key), `v6-reserve-${choice.key}`)
                )}
              </View>

              <Text style={[styles.fieldLabel, styles.fieldLabelGap]}>주차</Text>
              <View style={styles.chipRow} accessibilityRole="radiogroup" accessibilityLabel="주차 가능?">
                {PARKING_CHIPS.map((choice) =>
                  chip(`parking-${choice.key}`, choice.label, values.parking === choice.key, () => toggleParking(choice.key), `v6-parking-${choice.key}`)
                )}
              </View>
              <Text style={styles.note}>
                {keepAll('고른 것만 광고페이지에 보여요. 안 고르면 그 안내는 숨겨요.')}
              </Text>
            </View>
          ) : null}

          {/* ── 5/5 FAQ 3개 + 사진 방식 ─────────────────────────────── */}
          {q === 4 ? (
            <View style={styles.block} testID="v71-q5">
              <Text style={styles.help}>{keepAll('손님이 자주 묻는 질문 3개에 사장님의 답을 적어 주세요.')}</Text>
              {faqItems.map((item, index) => (
                <View key={index} style={styles.faqCard} testID={`v71-faq-${index + 1}`}>
                  <Text style={styles.faqLabel}>{`질문 ${index + 1}`}</Text>
                  <TextInput
                    testID={`v71-faq-q-${index + 1}`}
                    accessibilityLabel={`자주 묻는 질문 ${index + 1}`}
                    style={[styles.input, focused === `fq-${index}` && styles.inputFocus]}
                    value={item.q}
                    onChangeText={(next) => setFaq(index, { q: next })}
                    onFocus={() => setFocused(`fq-${index}`)}
                    onBlur={() => setFocused((cur) => (cur === `fq-${index}` ? null : cur))}
                    placeholder={
                      index === 0
                        ? '예: 미리 예약할 수 있나요?'
                        : index === 1
                          ? '예: 주차가 가능한가요?'
                          : '예: 포장도 되나요?'
                    }
                    placeholderTextColor={colors.placeholder}
                    maxLength={80}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="next"
                  />
                  <TextInput
                    testID={`v71-faq-a-${index + 1}`}
                    accessibilityLabel={`자주 묻는 질문 ${index + 1} 답`}
                    style={[styles.input, styles.inputMulti, focused === `fa-${index}` && styles.inputFocus]}
                    value={item.a}
                    onChangeText={(next) => setFaq(index, { a: next })}
                    onFocus={() => setFocused(`fa-${index}`)}
                    onBlur={() => setFocused((cur) => (cur === `fa-${index}` ? null : cur))}
                    placeholder={keepAll('예: 네, 전화로 미리 말씀해 주시면 준비해 드려요.')}
                    placeholderTextColor={colors.placeholder}
                    maxLength={300}
                    multiline
                    textAlignVertical="top"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              ))}
              <Text style={styles.note}>
                {keepAll('질문과 답을 둘 다 적은 것만 들어가요. 비워 둔 질문은 지어내지 않아요.')}
              </Text>

              {/* 사진 방식 — ① 글자형(기본) / ② 내 사진 올리기형 (업종 기본 사진 0) */}
              <View style={styles.photoBlock} testID="v6-photo-block">
                <Text style={styles.fieldLabel}>사진 방식</Text>
                <Text style={styles.photoHint} testID="v6-photo-helper">
                  {keepAll(PHOTO_HELPER)}
                </Text>
                <View style={styles.modeRow} accessibilityRole="tablist">
                  {PHOTO_MODES.map((mode) => {
                    const active = photoMode === mode.key;
                    return (
                      <Pressable
                        key={mode.key}
                        testID={`v6-photo-mode-${mode.key}`}
                        accessibilityRole="button"
                        accessibilityLabel={`대표 사진 ${mode.label}`}
                        accessibilityState={{ selected: active }}
                        onPress={() => chooseMode(mode.key)}
                        style={({ pressed }) => [styles.modePill, active && styles.modePillActive, pressed && styles.pressed]}
                      >
                        <Text style={[styles.modePillText, active && styles.modePillTextActive]}>{mode.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                {photoMode === 'upload' ? (
                  values.photo ? (
                    <View style={styles.previewRow} testID="v6-photo-custom-preview">
                      <Image source={{ uri: values.photo }} style={styles.photoThumb} resizeMode="cover" />
                      <View style={styles.previewCol}>
                        <Text style={styles.previewTitle}>내 사진이 들어갑니다</Text>
                        <Text style={styles.photoHint}>{keepAll('광고페이지 맨 위에 크게 보여요.')}</Text>
                        <View style={styles.actionRow}>
                          <Pressable
                            testID="v6-photo-gallery"
                            accessibilityRole="button"
                            accessibilityLabel="사진 바꾸기 — 갤러리에서 고르기"
                            onPress={() => void pickFromGallery()}
                            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
                          >
                            <Text style={styles.actionBtnText}>바꾸기</Text>
                          </Pressable>
                          <Pressable
                            testID="v6-photo-clear"
                            accessibilityRole="button"
                            accessibilityLabel="사진 지우기"
                            onPress={clearPhoto}
                            style={({ pressed }) => [styles.clearBtn, pressed && styles.pressed]}
                          >
                            <Text style={styles.clearBtnText}>지우기</Text>
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.customEmpty}>
                      <View style={styles.actionRow}>
                        <Pressable
                          testID="v6-photo-gallery"
                          accessibilityRole="button"
                          accessibilityLabel="갤러리에서 고르기"
                          onPress={() => void pickFromGallery()}
                          style={({ pressed }) => [styles.actionBtn, styles.actionBtnGrow, pressed && styles.pressed]}
                        >
                          <Ionicons name="images-outline" size={18} color={colors.text} />
                          <Text style={styles.actionBtnText}>갤러리에서 고르기</Text>
                        </Pressable>
                        <Pressable
                          testID="v6-photo-camera"
                          accessibilityRole="button"
                          accessibilityLabel="카메라로 찍기"
                          onPress={() => void takeWithCamera()}
                          style={({ pressed }) => [styles.actionBtn, styles.actionBtnGrow, pressed && styles.pressed]}
                        >
                          <Ionicons name="camera-outline" size={18} color={colors.text} />
                          <Text style={styles.actionBtnText}>카메라로 찍기</Text>
                        </Pressable>
                      </View>
                      <Text style={styles.photoHint}>
                        {keepAll('사진은 자동으로 가볍게 줄여서(긴 변 1200px 이하) 넣어요. 고르지 않으면 글자형으로 깔끔하게 만듭니다.')}
                      </Text>
                    </View>
                  )
                ) : (
                  <Text style={styles.photoHint} testID="v6-photo-none-hint">
                    {keepAll('사진 없이 글자만으로 깔끔한 광고페이지를 만듭니다.')}
                  </Text>
                )}
                {photoBusy ? <Text style={styles.photoHint}>사진을 줄이는 중…</Text> : null}
                {photoError ? (
                  <Text style={styles.errorHint} testID="v6-photo-error">
                    {keepAll(photoError)}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : null}

          {error ? (
            <Text style={styles.error} testID="v6-form-error">
              {keepAll(error)}
            </Text>
          ) : null}

          {/* ── 이전 / 다음(마지막은 광고페이지 만들기) ─────────────── */}
          {hasSkipMark ? (
            <Text style={styles.skipMark} testID="v71-skip-mark">
              {keepAll('이 질문은 건너뛰었어요. 광고페이지에서 지어내지 않고 빼 둡니다.')}
            </Text>
          ) : null}
          <View style={styles.navRow}>
            <Pressable
              testID="v71-prev"
              accessibilityRole="button"
              accessibilityLabel={q === 0 ? '첫 화면으로' : '이전 질문'}
              onPress={goPrev}
              style={({ pressed }) => [styles.prevBtn, pressed && styles.pressed]}
            >
              <Ionicons name="chevron-back" size={18} color={colors.text} />
              <Text style={styles.prevLabel}>{q === 0 ? '그만두기' : '이전'}</Text>
            </Pressable>
            {isLast ? (
              <Pressable
                testID="v6-submit"
                accessibilityRole="button"
                accessibilityLabel={editing ? '광고페이지 다시 만들기' : '광고페이지 만들기'}
                onPress={onSubmit}
                style={({ pressed }) => [styles.nextBtn, pressed && styles.pressed]}
              >
                <Text style={styles.nextLabel}>{keepAll(editing ? '광고페이지 다시 만들기' : '광고페이지 만들기')}</Text>
                <Ionicons name="arrow-forward" size={18} color={colors.onAccent} />
              </Pressable>
            ) : (
              <Pressable
                testID="v71-next"
                accessibilityRole="button"
                accessibilityLabel="다음 질문"
                onPress={goNext}
                style={({ pressed }) => [styles.nextBtn, pressed && styles.pressed]}
              >
                <Text style={styles.nextLabel}>{keepAll('다음')}</Text>
                <Ionicons name="arrow-forward" size={18} color={colors.onAccent} />
              </Pressable>
            )}
          </View>
          {canSkip && !isLast ? (
            <Pressable
              testID="v71-skip"
              accessibilityRole="button"
              accessibilityLabel="이 질문 건너뛰기"
              onPress={skipQuestion}
              hitSlop={8}
              style={({ pressed }) => [styles.skipBtn, pressed && styles.pressed]}
            >
              <Text style={styles.skipText}>이 질문 건너뛰기</Text>
            </Pressable>
          ) : null}
          {q === 0 ? (
            <Text style={styles.stepHelp}>
              {keepAll('다음에서 대표 메뉴·강점·이용 안내·FAQ를 이어서 물어봐요. 다섯 질문이면 끝나요.')}
            </Text>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: 28, paddingBottom: 44 },
  progressRow: { marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  progressTrack: { flex: 1, flexDirection: 'row', gap: 4 },
  progressSeg: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.border },
  progressSegOn: { backgroundColor: colors.accent },
  progressLabel: {
    fontFamily: fonts.sansBold,
    fontSize: 13,
    letterSpacing: 0.2,
    color: colors.accent,
    minWidth: 30,
    textAlign: 'right',
  },
  title: { ...v6Type.headline, marginTop: 16, letterSpacing: -0.6 },
  directorRow: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  speech: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.band,
  },
  speechText: { fontFamily: fonts.sansBold, fontSize: 15, lineHeight: 22, letterSpacing: -0.2, color: colors.text },
  block: { marginTop: 16 },
  field: { marginTop: 14 },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  fieldLabel: { fontFamily: fonts.sansBold, fontSize: 18, lineHeight: 26, letterSpacing: -0.2, color: colors.text },
  fieldLabelGap: { marginTop: 18 },
  req: { fontFamily: fonts.sansBold, fontSize: 12.5, color: colors.accent, letterSpacing: 0.2 },
  opt: { fontFamily: fonts.sans, fontSize: 13, color: colors.textMuted },
  input: {
    height: 52,
    marginTop: 8,
    paddingHorizontal: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.field,
    fontFamily: fonts.sans,
    fontSize: 17,
    color: colors.text,
    ...noFocusRing,
  },
  inputMulti: { height: 88, paddingTop: 12, paddingBottom: 12 },
  inputFocus: { borderColor: colors.accent, backgroundColor: colors.surface },
  inputError: { borderColor: colors.danger },
  errorHint: { marginTop: 8, fontFamily: fonts.sans, fontSize: 13.5, lineHeight: 20, color: colors.danger },
  help: { fontFamily: fonts.sans, fontSize: 14.5, lineHeight: 21, color: colors.textMuted, marginBottom: 2 },
  note: { marginTop: 12, fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.textMuted },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: {
    minHeight: 40,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { borderColor: colors.accent, backgroundColor: colors.accent },
  chipText: { fontFamily: fonts.sansBold, fontSize: 14, letterSpacing: -0.2, color: colors.text },
  chipTextActive: { color: colors.onAccent },
  productCard: {
    marginTop: 12,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.field,
  },
  productHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 18 },
  productNo: { fontFamily: fonts.sansBold, fontSize: 12.5, letterSpacing: 0.4, color: colors.textMuted },
  rowRemove: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  productInput: { marginTop: 4 },
  productRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  productPrice: { marginTop: 0, flex: 0.8, minWidth: 0 },
  productNote: { marginTop: 0, flex: 1.4, minWidth: 0 },
  addBtn: {
    marginTop: 12,
    height: 46,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.accent,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addBtnText: { fontFamily: fonts.sansBold, fontSize: 14.5, color: colors.accent },
  strengthInput: { marginTop: 10 },
  faqCard: {
    marginTop: 12,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.field,
  },
  faqLabel: { fontFamily: fonts.sansBold, fontSize: 13, letterSpacing: 0.2, color: colors.textMuted },
  photoBlock: { marginTop: 24 },
  photoHint: { marginTop: 6, fontFamily: fonts.sans, fontSize: 13.5, lineHeight: 20, color: colors.textMuted },
  modeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  modePill: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modePillActive: { borderColor: colors.accent, backgroundColor: colors.accent },
  modePillText: { fontFamily: fonts.sansBold, fontSize: 14.5, letterSpacing: -0.2, color: colors.text },
  modePillTextActive: { color: colors.onAccent },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14 },
  previewCol: { flex: 1, minWidth: 0 },
  previewTitle: { fontFamily: fonts.sansBold, fontSize: 15.5, letterSpacing: -0.2, color: colors.text },
  photoThumb: {
    width: 76,
    height: 76,
    borderRadius: 8,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  customEmpty: { marginTop: 14 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  actionBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.field,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionBtnGrow: { flexGrow: 1, flexBasis: 140 },
  actionBtnText: { fontFamily: fonts.sansBold, fontSize: 15, letterSpacing: -0.2, color: colors.text },
  clearBtn: { minHeight: 44, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  clearBtnText: { fontFamily: fonts.sans, fontSize: 14.5, color: colors.textMuted },
  skipMark: { marginTop: 14, fontFamily: fonts.sans, fontSize: 13.5, lineHeight: 20, color: colors.textMuted },
  navRow: { marginTop: 22, flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  prevBtn: {
    height: 58,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  prevLabel: { fontFamily: fonts.sansBold, fontSize: 16, color: colors.text },
  nextBtn: {
    flex: 1,
    minHeight: 58,
    borderRadius: 8,
    paddingLeft: 20,
    paddingRight: 18,
    backgroundColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  nextLabel: { fontFamily: fonts.sansBold, fontSize: 18, letterSpacing: -0.3, color: colors.onAccent, flexShrink: 1 },
  skipBtn: { marginTop: 8, alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 12 },
  skipText: { fontFamily: fonts.sans, fontSize: 14.5, color: colors.textMuted, textDecorationLine: 'underline' },
  stepHelp: { marginTop: 14, fontFamily: fonts.sans, fontSize: 13.5, lineHeight: 20, color: colors.textMuted, textAlign: 'center' },
  error: { marginTop: 14, fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.danger },
  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
});
