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
import {
  salesToneDefaults,
  storeSubtypeOf,
  type StoreSubtype,
} from '../../docs/salesTemplate';
import type { SalesTone } from '../../store/types';
import { colors, fitHeadlineSize, fonts, HEADLINE_EM, HEADLINE_MAX_SCALE, v6Type } from '../../theme';
import { DirectorCharacter } from '../components/DirectorCharacter';
import { FlowHeader } from '../components/FlowHeader';
import { noFocusRing } from '../inputStyles';
import { toneFromKind, type StoreFormValues } from './salesFlowShared';

type FieldKey = 'name' | 'phone' | 'intro' | 'kind' | 'addr' | 'hours' | 'menu';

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

const PHOTO_MODES = [
  { key: 'upload', label: '내 사진 올리기' },
  { key: 'none', label: '사진 없이 글자로만' },
] as const;

/** v6.2.2 — 본인 사진 + 텍스트만. 업종 기본 사진(예전 '기본 사진')은 완전히 빠졌다. */
const PHOTO_HELPER = '가게·대표 메뉴 사진이 있으면 넣어 주세요. 없으면 깔끔한 글자형으로 만들어요.';
const PHOTO_FALLBACK_NOTE = '사진 없이 깔끔한 글자형으로 만들어집니다.';

/** v6.2.1 — 접힌 칸의 예약·주차 원터치 칩 (미선택이면 안내를 숨긴다). */
const RESERVE_CHOICES: Array<{ key: StoreFormValues['reserve']; label: string }> = [
  { key: '', label: '미선택(안내 숨김)' },
  { key: 'yes', label: '가능' },
  { key: 'no', label: '불가(현장 방문)' },
];
const PARKING_CHOICES: Array<{ key: StoreFormValues['parking']; label: string }> = [
  { key: '', label: '미선택(안내 숨김)' },
  { key: 'yes', label: '가능' },
  { key: 'no', label: '불가' },
  { key: 'paid', label: '인근 유료 주차' },
];

/** v6.2.2 — 입력 칸 예시도 업종·세부 업종을 따라간다 (해장국집에 "소금빵" 예시가 뜨지 않도록). */
const TONE_INTRO_PLACEHOLDERS: Record<SalesTone, string> = {
  store: '예: 매일 아침 빵을 구워요',
  pro: '예: 1:1 예약제 살롱이에요',
  teacher: '예: 손으로 만든 그릇과 꽃을 팝니다',
  b2b: '예: 에어컨 청소·수리를 합니다',
};
const TONE_MENU_PLACEHOLDERS: Record<SalesTone, string> = {
  store: '예: 소금빵 3,500원',
  pro: '예: 시술명 50,000원',
  teacher: '예: 작품명 30,000원',
  b2b: '예: 서비스명 50,000원',
};
const STORE_INTRO_PLACEHOLDERS: Record<StoreSubtype, string> = {
  'korean-soup': '예: 매일 뼈를 우려낸 해장국',
  korean: '예: 매일 정갈한 한식을 차려요',
  cafe: '예: 매일 원두를 내려요',
  bakery: '예: 매일 아침 빵을 구워요',
  general: '예: 동네에서 필요한 것을 안내해요',
};
const STORE_MENU_PLACEHOLDERS: Record<StoreSubtype, string> = {
  'korean-soup': '예: 뼈 해장국 10,000원',
  korean: '예: 삼겹살 15,000원',
  cafe: '예: 아메리카노 4,000원',
  bakery: '예: 소금빵 3,500원',
  general: '예: 대표 상품 10,000원',
};

/**
 * 02 / 03 — 기본 정보만 알려 주세요 (v6.1.1).
 *
 * 이름 하나만 있으면 나머지는 영업본부장이 채운다. 전화번호·한 줄 소개는 선택,
 * 업종·주소·영업시간·대표 메뉴는 `더 적기 ⌄` 안에 접어 둔다.
 * 대표 사진은 이 화면에서 바로 보이게 올렸다(v6.1) — v6.2.2: 내 사진 올리기 / 사진 없이 글자로만.
 * 올린 사진은 자동으로 긴 변 1200px 이하·JPEG로 줄이고, 그래도 580KB를 넘으면
 * 한 번 더 줄여서 base64 인라인 한도(620KB) 안에 반드시 들어오게 한다.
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
  const [focused, setFocused] = useState<FieldKey | null>(null);
  const [focusedStrength, setFocusedStrength] = useState<number | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const { width: windowWidth, fontScale } = useWindowDimensions();
  // v6.1.2 — '기본 정보만 / 알려 주세요' 두 줄이 좁은 폰·큰 글씨에서도 한 줄씩 들어오게 계산한다.
  const headlineSize = fitHeadlineSize(windowWidth, fontScale, HEADLINE_EM.stepTwo, 42, 28);
  const headlineLine = Math.round(headlineSize * (51 / 42));
  // 본부장 52 + 간격 10을 빼고 남는 폭에 부제가 두 줄로 깔끔하게 들어오게 맞춘다.
  const subSize = fitHeadlineSize(windowWidth, fontScale, 8.0, 21, 14, 62);
  const subLineHeight = Math.round(subSize * (30 / 21));

  const tone = toneFromKind(values.kind);
  // v6.2.2 — 매장(store)은 이름·메뉴·소개 글에서 세부 업종을 바로 읽는다(해장국·한식·카페·베이커리·일반).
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
  // v7.0 — 사진 모드는 딱 두 가지: 'upload'(내 사진 올리기) · 'none'(글자형, 기본값).
  const photoMode: 'upload' | 'none' = values.photoMode === 'upload' ? 'upload' : 'none';
  // v6.2.1 · v6.2.2 — 업종·세부 업종 기본값(강점 3줄 자리표시 · 질문 제목 · 한 줄 안내 예시)
  const toneDefaults = salesToneDefaults(tone, subtype);
  const introPlaceholder =
    tone === 'store' && subtype ? STORE_INTRO_PLACEHOLDERS[subtype] : TONE_INTRO_PLACEHOLDERS[tone];
  const menuPlaceholder =
    tone === 'store' && subtype ? STORE_MENU_PLACEHOLDERS[subtype] : TONE_MENU_PLACEHOLDERS[tone];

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
    // 지운 뒤에는 빈 화면이 아니라 글자형(사진 없이)으로 돌아간다.
    onChange({ photo: null, photoMode: 'none' });
  };

  const field = (
    key: FieldKey,
    label: string,
    placeholder: string,
    options: {
      required?: boolean;
      hint?: string;
      maxLength?: number;
      keyboardType?: 'default' | 'phone-pad';
      testID: string;
      accessibilityLabel?: string;
      hasError?: boolean;
      errorText?: string;
    }
  ) => (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.opt}>{options.required ? '필수' : '선택'}</Text>
      </View>
      <TextInput
        testID={options.testID}
        accessibilityLabel={options.accessibilityLabel ?? label}
        style={[
          styles.input,
          focused === key && styles.inputFocus,
          options.hasError && styles.inputError,
        ]}
        value={values[key] as string}
        onChangeText={(next) => {
          onChange({ [key]: next } as Partial<StoreFormValues>);
          if (key === 'name' && nameError) onNameErrorClear();
        }}
        onFocus={() => setFocused(key)}
        onBlur={() => setFocused((current) => (current === key ? null : current))}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        keyboardType={options.keyboardType ?? 'default'}
        maxLength={options.maxLength ?? 60}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="done"
      />
      {options.hasError && options.errorText ? <Text style={styles.hintText}>{options.errorText}</Text> : null}
    </View>
  );

  return (
    <View style={styles.screen}>
      <FlowHeader stepLabel="02 / 03" onBack={onBack} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text
            style={[styles.headline, { fontSize: headlineSize, lineHeight: headlineLine }]}
            maxFontSizeMultiplier={HEADLINE_MAX_SCALE}
            testID="v6-step2-headline"
          >
            기본 정보만{'\n'}알려 주세요
          </Text>
          <View style={styles.subrow}>
            <Text
              style={[styles.subtitle, { fontSize: subSize, lineHeight: subLineHeight }]}
              maxFontSizeMultiplier={HEADLINE_MAX_SCALE}
              testID="v6-step2-subtitle"
            >
              비워 둔 칸은 알아서{'\n'}깔끔하게 채울게요.
            </Text>
            <DirectorCharacter size={52} accessibilityLabel="전담 영업 본부장 캐릭터" testID="v6-step2-director" />
          </View>

          <View style={styles.form}>
            {field('name', '가게 이름', '예: 모모네 빵집', {
              required: true,
              maxLength: 30,
              testID: 'v6-name-input',
              hasError: nameError,
              errorText: '가게 이름을 적어 주세요.',
            })}
            {field('phone', '전화번호', '예: 010-0000-0000', {
              keyboardType: 'phone-pad',
              maxLength: 20,
              testID: 'v6-phone-input',
            })}
            {field('intro', '한 줄 소개', introPlaceholder, {
              maxLength: 60,
              testID: 'v6-intro-input',
            })}
          </View>

          {/* ── 대표 사진 (v6.1) — 접힘 없이 02 화면에 바로 보인다 ───────── */}
          <View style={styles.photoBlock} testID="v6-photo-block">
            <View style={styles.labelRow}>
              <Text style={styles.label}>대표 사진</Text>
              <Text style={styles.opt}>선택</Text>
            </View>
            <Text style={styles.previewHint} testID="v6-photo-helper">
              {PHOTO_HELPER}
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
                    style={({ pressed }) => [
                      styles.modePill,
                      active && styles.modePillActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.modePillText, active && styles.modePillTextActive]}>
                      {mode.label}
                    </Text>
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
                    <Text style={styles.previewHint}>광고페이지 맨 위에 크게 보여요.</Text>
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
                  <Text style={styles.previewHint}>
                    사진은 자동으로 가볍게 줄여서(긴 변 1200px 이하) 넣어요. 고르지 않으면 글자형으로
                    깔끔하게 만듭니다.
                  </Text>
                </View>
              )
            ) : null}

            {photoMode === 'none' ? (
              <Text style={styles.previewHint} testID="v6-photo-none-hint">
                사진 없이 글자만으로 깔끔한 광고페이지를 만듭니다.
              </Text>
            ) : null}

            {photoBusy ? <Text style={styles.previewHint}>사진을 줄이는 중…</Text> : null}
            {photoError ? (
              <Text style={styles.hintText} testID="v6-photo-error">
                {photoError}
              </Text>
            ) : null}
          </View>

          <View style={styles.moreWrap}>
            <Pressable
              testID="v6-more-toggle"
              accessibilityRole="button"
              accessibilityLabel="영업시간, 강점, 자주 묻는 질문 더 넣기"
              accessibilityState={{ expanded: moreOpen }}
              onPress={() => setMoreOpen((open) => !open)}
              style={({ pressed }) => [styles.moreToggle, pressed && styles.pressed]}
            >
              <Text style={styles.moreLabel}>영업시간 · 강점 · 자주 묻는 질문 더 넣기</Text>
              <Ionicons
                name="chevron-down"
                size={20}
                color={moreOpen ? colors.accent : colors.text}
                style={[styles.chev, moreOpen && styles.chevOpen]}
              />
            </Pressable>
            {moreOpen ? (
              <View style={styles.morePanel} testID="v6-more-panel">
                {field('kind', '업종', '예: 베이커리 · 한식당 · 카페', {
                  maxLength: 30,
                  testID: 'v6-kind-input',
                })}
                {field('addr', '주소', '예: 동네 골목길 12', {
                  maxLength: 60,
                  testID: 'v6-addr-input',
                })}
                {field('hours', '영업시간', '예: 매일 09:00 – 19:00', {
                  maxLength: 40,
                  testID: 'v6-hours-input',
                })}
                {field('menu', '대표 메뉴', menuPlaceholder, {
                  maxLength: 60,
                  testID: 'v6-menu-input',
                })}

                {/* v6.2.1 — 가게 강점 3줄: 비워 둔 줄은 업종 기본 문구로 채워진다 */}
                <View style={styles.field} testID="v6-strengths-block">
                  <View style={styles.labelRow}>
                    <Text style={styles.label}>가게 강점 3줄</Text>
                    <Text style={styles.opt}>선택</Text>
                  </View>
                  {[0, 1, 2].map((index) => (
                    <TextInput
                      key={index}
                      testID={`v6-strength-input-${index + 1}`}
                      accessibilityLabel={`가게 강점 ${index + 1}`}
                      style={[
                        styles.input,
                        styles.strengthInput,
                        focusedStrength === index && styles.inputFocus,
                      ]}
                      value={values.strengths[index] ?? ''}
                      onChangeText={(next) => {
                        const list = [
                          values.strengths[0] ?? '',
                          values.strengths[1] ?? '',
                          values.strengths[2] ?? '',
                        ];
                        list[index] = next;
                        onChange({ strengths: list });
                      }}
                      onFocus={() => setFocusedStrength(index)}
                      onBlur={() => setFocusedStrength((current) => (current === index ? null : current))}
                      placeholder={toneDefaults.strengths[index]}
                      placeholderTextColor={colors.placeholder}
                      maxLength={40}
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="done"
                    />
                  ))}
                  <Text style={styles.helperNeutral}>
                    비워 두면 업종에 맞는 기본 문구가 들어가요. 틀린 것만 고쳐 주세요.
                  </Text>
                </View>

                {/* v6.2.1 — 예약 가능? · 주차 가능? 원터치 칩 */}
                <View style={styles.field} testID="v6-reserve-block">
                  <View style={styles.labelRow}>
                    <Text style={styles.label}>예약 가능?</Text>
                    <Text style={styles.opt}>선택</Text>
                  </View>
                  <View style={styles.chipRow} accessibilityRole="radiogroup" accessibilityLabel="예약 가능?">
                    {RESERVE_CHOICES.map((choice) => {
                      const active = values.reserve === choice.key;
                      return (
                        <Pressable
                          key={choice.key || 'none'}
                          testID={`v6-reserve-${choice.key || 'none'}`}
                          accessibilityRole="button"
                          accessibilityLabel={`예약 ${choice.label}`}
                          accessibilityState={{ selected: active }}
                          aria-selected={active}
                          onPress={() => onChange({ reserve: choice.key })}
                          style={({ pressed }) => [
                            styles.chip,
                            active && styles.chipActive,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            {choice.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.field} testID="v6-parking-block">
                  <View style={styles.labelRow}>
                    <Text style={styles.label}>주차 가능?</Text>
                    <Text style={styles.opt}>선택</Text>
                  </View>
                  <View style={styles.chipRow} accessibilityRole="radiogroup" accessibilityLabel="주차 가능?">
                    {PARKING_CHOICES.map((choice) => {
                      const active = values.parking === choice.key;
                      return (
                        <Pressable
                          key={choice.key || 'none'}
                          testID={`v6-parking-${choice.key || 'none'}`}
                          accessibilityRole="button"
                          accessibilityLabel={`주차 ${choice.label}`}
                          accessibilityState={{ selected: active }}
                          aria-selected={active}
                          onPress={() => onChange({ parking: choice.key })}
                          style={({ pressed }) => [
                            styles.chip,
                            active && styles.chipActive,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            {choice.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* v6.2.1 — 한 줄 자주 묻는 안내: 업종별 질문의 답으로 들어간다 */}
                <View style={styles.field} testID="v6-extra-faq-block">
                  <View style={styles.labelRow}>
                    <Text style={styles.label}>자주 묻는 질문 한 줄</Text>
                    <Text style={styles.opt}>선택</Text>
                  </View>
                  <TextInput
                    testID="v6-extra-faq-input"
                    accessibilityLabel="자주 묻는 질문 한 줄"
                    style={[styles.input, styles.extraFaqInput]}
                    value={values.extraFaq}
                    onChangeText={(next) => onChange({ extraFaq: next })}
                    placeholder={toneDefaults.extraFaqPlaceholder}
                    placeholderTextColor={colors.placeholder}
                    maxLength={120}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                  />
                  <Text style={styles.helperNeutral}>
                    「{toneDefaults.faqQuestion}」 답변으로 들어가요.
                  </Text>
                </View>
              </View>
            ) : null}
          </View>

          {error ? (
            <Text style={styles.error} testID="v6-form-error">
              {error}
            </Text>
          ) : null}

          <Pressable
            testID="v6-submit"
            accessibilityRole="button"
            accessibilityLabel={editing ? '광고페이지 다시 만들기' : '광고페이지 만들기'}
            onPress={onSubmit}
            style={({ pressed }) => [styles.primaryBtn, styles.submit, pressed && styles.pressed]}
          >
            <Text style={styles.primaryLabel}>{editing ? '광고페이지 다시 만들기' : '광고페이지 만들기'}</Text>
            <Ionicons name="arrow-forward" size={19} color={colors.onAccent} />
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: 28, paddingBottom: 40 },
  headline: { ...v6Type.headline, marginTop: 32 },
  subrow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 12,
  },
  subtitle: { ...v6Type.subtitle, flex: 1 },
  form: { marginTop: 14 },
  field: { marginTop: 15 },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  label: v6Type.label,
  opt: {
    fontFamily: fonts.sans,
    fontSize: 14,
    fontWeight: '500',
    color: colors.textMuted,
  },
  input: {
    height: 54,
    marginTop: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.field,
    fontFamily: fonts.sans,
    fontSize: 17,
    color: colors.text,
    ...noFocusRing,
  },
  inputFocus: {
    borderColor: colors.accent,
    backgroundColor: colors.surface,
  },
  inputError: { borderColor: colors.danger },
  hintText: {
    marginTop: 8,
    marginLeft: 2,
    fontFamily: fonts.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.danger,
  },
  photoBlock: { marginTop: 26 },
  modeRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  modePill: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modePillActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accent,
  },
  modePillText: {
    fontFamily: fonts.sansBold,
    fontSize: 15,
    letterSpacing: -0.2,
    color: colors.text,
  },
  modePillTextActive: { color: colors.onAccent },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14 },
  previewCol: { flex: 1, minWidth: 0 },
  previewTitle: {
    fontFamily: fonts.sansBold,
    fontSize: 15.5,
    letterSpacing: -0.2,
    color: colors.text,
  },
  previewHint: {
    marginTop: 4,
    fontFamily: fonts.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.textMuted,
  },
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
  actionBtnText: {
    fontFamily: fonts.sansBold,
    fontSize: 15,
    letterSpacing: -0.2,
    color: colors.text,
  },
  clearBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: { fontFamily: fonts.sans, fontSize: 14.5, color: colors.textMuted },
  moreWrap: {
    marginTop: 22,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.divider,
  },
  moreToggle: {
    height: 51,
    paddingHorizontal: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  moreLabel: {
    fontFamily: fonts.sans,
    fontSize: 17,
    fontWeight: '500',
    letterSpacing: -0.17,
    color: colors.text,
  },
  chev: { transform: [{ rotate: '0deg' }] },
  chevOpen: { transform: [{ rotate: '180deg' }] },
  morePanel: { paddingTop: 2, paddingBottom: 22 },
  strengthInput: { marginTop: 8 },
  extraFaqInput: { marginTop: 8, fontSize: 16 },
  helperNeutral: {
    marginTop: 7,
    marginLeft: 2,
    fontFamily: fonts.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.textMuted,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: {
    minHeight: 42,
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { borderColor: colors.accent, backgroundColor: colors.accent },
  chipText: { fontFamily: fonts.sansBold, fontSize: 14.5, letterSpacing: -0.2, color: colors.text },
  chipTextActive: { color: colors.onAccent },
  error: {
    marginTop: 14,
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 22,
    color: colors.danger,
  },
  primaryBtn: {
    height: 63,
    borderRadius: 8,
    paddingLeft: 21,
    paddingRight: 24,
    backgroundColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  submit: { marginTop: 23 },
  primaryLabel: { ...v6Type.button, color: colors.onAccent },
  // v6.2.0 — Emil: 누르는 순간 0.97로 살짝 눌리는 촉감 피드백
  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
});
