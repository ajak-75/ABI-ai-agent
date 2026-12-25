import { Ionicons } from '@expo/vector-icons';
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
  View,
} from 'react-native';

import { colors, fonts, v6Type } from '../../theme';
import { DirectorCharacter } from '../components/DirectorCharacter';
import { FlowHeader } from '../components/FlowHeader';
import { noFocusRing } from '../inputStyles';
import type { StoreFormValues } from './salesFlowShared';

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

/**
 * 02 / 03 — 가게 정보를 적어 주세요 (v6.0).
 *
 * 이름 하나만 있으면 나머지는 영업본부장이 채운다. 전화번호·한 줄 소개는 선택,
 * 업종·주소·영업시간·대표 메뉴·사진은 `더 적기 ⌄` 안에 접어 둔다.
 * 입력은 기존 사이트 빌더의 필드로 그대로 이어진다(salesFlowShared.ts).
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
  const [moreOpen, setMoreOpen] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const pickPhoto = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setPhotoError('사진을 넣으려면 사진 접근을 허용해 주세요. 사진 없이도 만들어집니다.');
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
        setPhotoError('사진을 읽지 못했습니다. 다른 사진으로 다시 시도해 주세요.');
        return;
      }
      const mime = asset.mimeType && asset.mimeType.startsWith('image/') ? asset.mimeType : 'image/jpeg';
      onChange({ photo: `data:${mime};base64,${asset.base64}` });
      setPhotoError(null);
    } catch (caught) {
      setPhotoError(caught instanceof Error ? caught.message : '사진을 불러오지 못했습니다.');
    }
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
          <Text style={styles.headline} testID="v6-step2-headline">
            가게 정보를{'\n'}적어 주세요
          </Text>
          <View style={styles.subrow}>
            <Text style={styles.subtitle}>
              이름만 주시면, 나머지는{'\n'}영업본부장이 채울게요.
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
            {field('intro', '한 줄 소개', '예: 매일 아침 빵을 구워요', {
              maxLength: 60,
              testID: 'v6-intro-input',
            })}
          </View>

          <View style={styles.moreWrap}>
            <Pressable
              testID="v6-more-toggle"
              accessibilityRole="button"
              accessibilityLabel="더 적기 — 업종, 주소, 영업시간, 대표 메뉴, 사진"
              accessibilityState={{ expanded: moreOpen }}
              onPress={() => setMoreOpen((open) => !open)}
              style={({ pressed }) => [styles.moreToggle, pressed && styles.pressed]}
            >
              <Text style={styles.moreLabel}>더 적기</Text>
              <Ionicons
                name="chevron-down"
                size={20}
                color={moreOpen ? colors.accent : '#3F372D'}
                style={[styles.chev, moreOpen && styles.chevOpen]}
              />
            </Pressable>
            {moreOpen ? (
              <View style={styles.morePanel} testID="v6-more-panel">
                {field('kind', '업종', '예: 베이커리', {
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
                {field('menu', '대표 메뉴', '예: 소금빵 3,500원', {
                  maxLength: 60,
                  testID: 'v6-menu-input',
                })}

                <View style={styles.photoRow}>
                  <View style={styles.labelRow}>
                    <Text style={styles.label}>사진</Text>
                    <Text style={styles.opt}>선택</Text>
                  </View>
                  {values.photo ? (
                    <View style={styles.photoChosen}>
                      <Image source={{ uri: values.photo }} style={styles.photoThumb} resizeMode="cover" />
                      <Pressable
                        testID="v6-photo-button"
                        accessibilityRole="button"
                        accessibilityLabel="사진 바꾸기"
                        onPress={() => void pickPhoto()}
                        style={({ pressed }) => [styles.photoBtn, styles.photoBtnInline, pressed && styles.pressed]}
                      >
                        <Text style={styles.photoBtnText}>사진 바꾸기</Text>
                      </Pressable>
                      <Pressable
                        testID="v6-photo-clear"
                        accessibilityRole="button"
                        accessibilityLabel="사진 지우기"
                        onPress={() => onChange({ photo: null })}
                        style={({ pressed }) => [styles.photoClear, pressed && styles.pressed]}
                      >
                        <Text style={styles.photoClearText}>지우기</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <Pressable
                      testID="v6-photo-button"
                      accessibilityRole="button"
                      accessibilityLabel="사진 넣기"
                      onPress={() => void pickPhoto()}
                      style={({ pressed }) => [styles.photoBtn, pressed && styles.pressed]}
                    >
                      <Text style={styles.photoBtnText}>사진 넣기</Text>
                    </Pressable>
                  )}
                  {photoError ? <Text style={styles.hintText}>{photoError}</Text> : null}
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
            accessibilityLabel={editing ? '소개 다시 만들기' : '소개 만들기'}
            onPress={onSubmit}
            style={({ pressed }) => [styles.primaryBtn, styles.submit, pressed && styles.pressed]}
          >
            <Text style={styles.primaryLabel}>{editing ? '소개 다시 만들기' : '소개 만들기'}</Text>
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
    color: '#7C7164',
  },
  input: {
    height: 54,
    marginTop: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#A39C90',
    backgroundColor: '#FDFCF7',
    fontFamily: fonts.sans,
    fontSize: 17,
    color: colors.text,
    ...noFocusRing,
  },
  inputFocus: {
    borderColor: colors.accent,
    backgroundColor: colors.surface,
  },
  inputError: { borderColor: '#B0563F' },
  hintText: {
    marginTop: 6,
    marginLeft: 2,
    fontFamily: fonts.sans,
    fontSize: 13.5,
    color: '#A04B36',
  },
  moreWrap: {
    marginTop: 18,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#E2DACE',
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
    color: '#453C32',
  },
  chev: { transform: [{ rotate: '0deg' }] },
  chevOpen: { transform: [{ rotate: '180deg' }] },
  morePanel: { paddingTop: 2, paddingBottom: 22 },
  photoRow: { marginTop: 19 },
  photoChosen: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  photoThumb: { width: 52, height: 52, borderRadius: 8, backgroundColor: colors.surfaceMuted },
  photoBtn: {
    height: 50,
    width: '100%',
    marginTop: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#8F887C',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  photoBtnInline: { flex: 1, width: 'auto', marginTop: 0, height: 44 },
  photoBtnText: { fontFamily: fonts.sansBold, fontSize: 16, color: '#3F372D' },
  photoClear: { paddingHorizontal: 10, paddingVertical: 10 },
  photoClearText: { fontFamily: fonts.sans, fontSize: 14.5, color: colors.textMuted },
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
  pressed: { opacity: 0.82 },
});
