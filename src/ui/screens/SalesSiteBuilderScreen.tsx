import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useMemo, useRef, useState } from 'react';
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

import { renderSalesSite } from '../../docs/salesTemplate';
import type { SalesCopy, SalesSiteInput } from '../../docs/salesTemplate';
import { SalesCardCapture } from '../../docs/salesCard';
import type { SalesCardCaptureHandle } from '../../docs/salesCard';
import { generateSalesSite } from '../../docs/salesSite';
import { copyHomepageLinkForKakao, publishHomepage } from '../../homepage/api';
import { sendHomepageSms } from '../../homepage/sms';
import { syncAccountBackup } from '../../account/api';
import { AccountLinkCard } from '../components/AccountLinkCard';
import { homepageThemeFor } from '../../homepage/hero';
import type { HeroMode, HomepageTheme } from '../../homepage/hero';
import { buildHomepagePayload } from '../../homepage/model';
import { homepagePhotoDataUrl, keepHomepagePhoto } from '../../homepage/photo';
import { getStore } from '../../store';
import type { DocumentMeta, SalesTone } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { BackHeader } from '../components/BackHeader';
import { DirectorLoading } from '../components/DirectorLoading';
import { noFocusRing } from '../inputStyles';
import { useAppNav } from '../navigation';

interface SavedHomepage {
  docId: string;
  input: SalesSiteInput;
  copy: SalesCopy;
  heroMode: HeroMode;
  palette: HomepageTheme;
}

interface LinkResult {
  docId: string;
  slug: string;
  url: string;
}

function clean(value: string): string {
  return value.trim();
}

/**
 * 홈페이지 만들기 — 히어로는 본부장이 먼저 자동으로 만들어 보여준다.
 * 마음에 안 들면 사장님이 자기 사진으로 바꿀 수 있다.
 * 큰 버튼 하나로 문구 작성, 예약 칸, 링크 발급까지만 한다.
 * 카카오톡으로 보내는 일은 홈의 따로 있는 버튼이 맡는다.
 */
export function SalesSiteBuilderScreen({ siteId }: { siteId?: string }) {
  const nav = useAppNav();
  const { bumpVersion, profile, director, updateProfile } = useApp();
  const directorName = director?.name ?? '';
  const cardRef = useRef<SalesCardCaptureHandle>(null);

  const [currentSiteId, setCurrentSiteId] = useState<string | undefined>(siteId);
  const [existingMeta, setExistingMeta] = useState<DocumentMeta | null>(null);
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
  const [heroMode, setHeroMode] = useState<HeroMode>('auto');
  const [photoUri, setPhotoUri] = useState('');
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState<string | null>(null);
  const [busyStage, setBusyStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedHomepage | null>(null);
  const [result, setResult] = useState<LinkResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  useEffect(() => {
    if (!siteId) return;
    let cancelled = false;
    void (async () => {
      try {
        const store = await getStore();
        const found = await store.getDocument(siteId);
        if (cancelled) return;
        if (!found) {
          setError('홈페이지를 찾지 못했어요. 보관함에서 지워졌을 수 있어요.');
          return;
        }
        const meta = found.meta;
        setExistingMeta(meta);
        setName(meta.businessName ?? found.title);
        setTagline(meta.tagline ?? '');
        const savedStrengths = meta.strengths ?? [];
        setStrengths([savedStrengths[0] ?? '', savedStrengths[1] ?? '', savedStrengths[2] ?? '']);
        setPhone(meta.phone ?? '');
        setPhotoUri(meta.photoUri ?? '');
        setHeroMode(meta.heroMode ?? (meta.photoUri ? 'photo' : 'auto'));
        setTone(meta.tone ?? 'store');
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : '내용을 불러오지 못했어요.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [siteId]);

  const busy = busyStage !== null;
  const palette = useMemo(
    () =>
      homepageThemeFor({
        businessName: name,
        tagline,
        strengths,
        tone,
      }),
    [name, tagline, strengths, tone]
  );
  const canBuild = useMemo(
    () => !busy && !loading && clean(name).length > 0,
    [busy, loading, name]
  );

  const setStrength = (index: number, value: string) => {
    setStrengths((current) => current.map((item, position) => (position === index ? value : item)));
  };

  const pickPhoto = async () => {
    if (busy) return;
    setError(null);
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.55,
        base64: true,
      });
      if (picked.canceled || !picked.assets[0]) return;
      const asset = picked.assets[0];
      if (asset.fileSize && asset.fileSize > 5_500_000) {
        setError('사진이 너무 커요. 조금 작은 사진으로 골라주세요.');
        return;
      }
      const kept = await keepHomepagePhoto({
        uri: asset.uri,
        base64: asset.base64,
        mimeType: asset.mimeType,
      });
      setPhotoUri(kept);
      setPhotoBase64(asset.base64 ?? null);
      setPhotoMime(asset.mimeType ?? null);
      setHeroMode('photo');
    } catch {
      setError('사진을 불러오지 못했어요. 다른 사진으로 다시 골라주세요.');
    }
  };

  const publishHomepageOnly = async (homepage: SavedHomepage) => {
    setBusyStage('홈페이지 주소를 준비하고 있어요…');
    const usePhoto = homepage.heroMode === 'photo';
    const photoDataUrl = usePhoto
      ? await homepagePhotoDataUrl(photoUri, photoBase64, photoMime)
      : null;
    let ogImageDataUrl: string | null = null;
    if (!photoDataUrl) {
      if (!cardRef.current) throw new Error('미리보기 카드를 준비하지 못했어요. 다시 눌러주세요.');
      ogImageDataUrl = await cardRef.current.capture(
        homepage.input,
        homepage.copy,
        homepage.palette
      );
    }

    const published = await publishHomepage({
      slug: existingMeta?.publishedSlug,
      payload: buildHomepagePayload(
        homepage.input,
        homepage.copy,
        directorName,
        homepage.palette
      ),
      photoDataUrl,
      ogImageDataUrl: photoDataUrl ? undefined : ogImageDataUrl,
      clearPhoto: !usePhoto,
    });

    const store = await getStore();
    const current = await store.getDocument(homepage.docId);
    if (current?.meta) {
      const publicInput: SalesSiteInput = {
        ...homepage.input,
        photoUrl: usePhoto
          ? published.photoUrl || photoDataUrl || current.meta.photoUrl
          : undefined,
        publicUrl: published.url,
        reservationEndpoint: published.reservationEndpoint,
      };
      const nextMeta: DocumentMeta = {
        ...current.meta,
        photoUri: usePhoto ? photoUri || undefined : current.meta.photoUri,
        heroMode: homepage.heroMode,
        photoUrl: usePhoto ? published.photoUrl || current.meta.photoUrl : undefined,
        publishedSlug: published.slug,
        publishedUrl: published.url,
        publishedAt: Date.now(),
      };
      await store.updateDocument(homepage.docId, {
        html: renderSalesSite(publicInput, homepage.copy),
        meta: nextMeta,
      });
      setExistingMeta(nextMeta);
    }
    bumpVersion();
    setCopied(false);
    setCopyError(null);
    setResult({ docId: homepage.docId, slug: published.slug, url: published.url });
    setBusyStage(null);
    // 묶어둔 계정이 있으면 최신 홈페이지까지 보관한다. 실패해도 흐름은 계속.
    void syncAccountBackup();
    // 카톡으로 보내는 일은 여기서 자동으로 열지 않는다.
    // 결과 화면의 보내기 버튼이나 홈의 카톡 버튼으로 따로 보낸다.
  };

  const build = async () => {
    if (!canBuild) return;
    setBusyStage(`${directorName || '본부장'} 본부장이 홈페이지를 만들고 있어요…`);
    setError(null);
    setResult(null);
    try {
      const input: SalesSiteInput = {
        businessName: clean(name),
        tagline: clean(tagline),
        strengths: strengths.map(clean).filter(Boolean),
        phone: clean(phone),
        kakao: existingMeta?.kakao ?? profile.kakao ?? '',
        naver: existingMeta?.naver ?? profile.naver ?? '',
        booking: existingMeta?.booking ?? profile.booking ?? '',
        tone,
        photoUrl: heroMode === 'photo' ? photoUri || undefined : undefined,
        heroPalette: palette,
        directorName,
      };
      const generated = await generateSalesSite(input);
      await updateProfile({
        companyName: input.businessName,
        tagline: input.tagline,
        strengths: input.strengths,
        phone: input.phone,
        photoUri: heroMode === 'photo' ? photoUri : profile.photoUri,
        tone: input.tone,
      });

      const store = await getStore();
      const meta: DocumentMeta = {
        ...existingMeta,
        ...generated.meta,
        photoUri:
          heroMode === 'photo' ? photoUri || undefined : existingMeta?.photoUri,
        heroMode,
        photoUrl: heroMode === 'photo' ? existingMeta?.photoUrl : undefined,
        publishedSlug: existingMeta?.publishedSlug,
        publishedUrl: existingMeta?.publishedUrl,
        publishedAt: existingMeta?.publishedAt,
      };
      let docId = currentSiteId;
      if (docId) {
        const updated = await store.updateDocument(docId, {
          title: generated.title,
          text: generated.text,
          html: generated.html,
          meta,
        });
        if (!updated) throw new Error('저장된 홈페이지를 찾지 못했어요.');
      } else {
        const created = await store.createDocument({
          kind: 'sales_page',
          title: generated.title,
          text: generated.text,
          html: generated.html,
          staffId: director?.id ?? null,
          staffName: director?.name ?? null,
          meta,
        });
        docId = created.id;
        setCurrentSiteId(created.id);
      }
      if (generated.aiNote) await store.recordAudit('sales_site.ai_fallback', generated.aiNote);
      bumpVersion();

      const homepage = { docId, input, copy: generated.copy, heroMode, palette };
      setSaved(homepage);
      await publishHomepageOnly(homepage);
    } catch (caught) {
      setBusyStage(null);
      setError(
        caught instanceof Error
          ? caught.message
          : '홈페이지는 만들었지만 홈페이지 주소를 준비하지 못했어요.'
      );
    }
  };

  const retryPublish = async () => {
    if (!saved || busy) return;
    setError(null);
    try {
      await publishHomepageOnly(saved);
    } catch (caught) {
      setBusyStage(null);
      setError(caught instanceof Error ? caught.message : '홈페이지 주소를 준비하지 못했어요.');
    }
  };

  // 카톡은 복사 기능이다. 인사말+홈페이지 링크를 복사하고 안내를 보여준다.
  const copyForKakao = async () => {
    if (!result) return;
    try {
      await copyHomepageLinkForKakao({
        businessName: clean(name),
        tagline: clean(tagline),
        directorName,
        url: result.url,
      });
      setCopyError(null);
      setCopied(true);
    } catch {
      setCopied(false);
      setCopyError('복사가 안 됐어요. 위 홈페이지 주소를 길게 눌러 복사해주세요.');
    }
  };

  const [sendingSms, setSendingSms] = useState(false);
  const [smsNotice, setSmsNotice] = useState<string | null>(null);

  /** 사진이랑 홈페이지 주소를 문자로 보낸다. 번호는 문자 화면에서 고른다. */
  const sendSms = async () => {
    if (!result || sendingSms) return;
    setSendingSms(true);
    setSmsNotice(null);
    try {
      let cardDataUrl: string | null = null;
      if (heroMode !== 'photo' && !existingMeta?.photoUrl && saved && cardRef.current) {
        cardDataUrl = await cardRef.current
          .capture(saved.input, saved.copy)
          .catch(() => null);
      }
      const smsResult = await sendHomepageSms({
        businessName: clean(name) || profile.companyName,
        url: result.url,
        photoUri: heroMode === 'photo' ? photoUri || undefined : undefined,
        photoUrl: existingMeta?.photoUrl,
        cardDataUrl,
      });
      setSmsNotice(smsResult.message);
    } finally {
      setSendingSms(false);
    }
  };

  const copyLink = async () => {
    if (!result) return;
    try {
      await Clipboard.setStringAsync(result.url);
      setCopyError(null);
      setCopied(true);
    } catch {
      setCopied(false);
      setCopyError('복사가 안 됐어요. 위 홈페이지 주소를 길게 눌러 복사해주세요.');
    }
  };

  if (result) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
        <BackHeader
          title="홈페이지 완성했습니다"
          subtitle={director ? `${directorName} 본부장` : '영업 본부장'}
          onBack={nav.back}
        />
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.resultCard}>
            <View style={styles.resultIcon}>
              <Ionicons name="checkmark" size={30} color={colors.onAccent} />
            </View>
            <Text style={styles.resultTitle}>
              {directorName || '본부장'} 본부장입니다.{'\n'}홈페이지 완성했습니다
            </Text>
            <Text style={styles.resultBody}>
              카카오톡에 보내면 사진과 소개가 붙은 카드로 보입니다.
              예약이 들어오면 홈에서 바로 확인하시면 됩니다.
            </Text>
            <View style={styles.linkRow}>
              <Text selectable numberOfLines={1} ellipsizeMode="tail" style={styles.resultUrl}>
                {result.url}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="복사하기"
                onPress={() => void copyLink()}
                style={({ pressed }) => [styles.linkCopyButton, pressed && styles.pressed]}
              >
                <Ionicons
                  name={copied ? 'checkmark-circle' : 'copy-outline'}
                  size={24}
                  color={colors.onAccent}
                />
                <Text style={styles.linkCopyLabel}>{copied ? '복사했어요' : '복사'}</Text>
              </Pressable>
            </View>
          </View>
          {copied ? (
            <Text style={styles.copiedNote}>
              복사했어요. 카톡에 붙여넣어주세요.
            </Text>
          ) : null}
          {copyError ? <Text style={styles.copyError}>{copyError}</Text> : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="문자로 보내기"
            disabled={sendingSms}
            onPress={() => void sendSms()}
            style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
          >
            {sendingSms ? (
              <ActivityIndicator color={colors.text} />
            ) : (
              <Ionicons name="chatbubble-ellipses-outline" size={22} color={colors.text} />
            )}
            <Text style={styles.secondaryText}>문자로 보내기</Text>
          </Pressable>
          <Text style={styles.copiedNote}>사진·인사말·링크가 같이 가요</Text>
          {smsNotice ? <Text style={styles.copiedNote}>{smsNotice}</Text> : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="카카오톡으로 보내기"
            onPress={() => void copyForKakao()}
            style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
          >
            <Ionicons name="copy-outline" size={22} color={colors.text} />
            <Text style={styles.secondaryText}>카카오톡으로 보내기</Text>
          </Pressable>
          <Text style={styles.copiedNote}>누르면 복사돼요. 카톡에 붙여넣으면 사진 카드로 떠요</Text>

          <View style={styles.textActions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => nav.push({ name: 'reservations', siteId: result.docId })}
            >
              <Text style={styles.textAction}>예약 확인하기</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => nav.replace({ name: 'salesSite', siteId: result.docId })}
            >
              <Text style={styles.textAction}>홈페이지 보기</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setResult(null)}>
              <Text style={styles.textAction}>내용 고치기</Text>
            </Pressable>
          </View>

          <AccountLinkCard mode="prompt" />
          <SalesCardCapture ref={cardRef} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader
        title="홈페이지 만들기"
        subtitle={director ? `${directorName} 본부장에게 맡겨주세요` : '본부장에게 맡겨주세요'}
        onBack={nav.back}
      />
      <SalesCardCapture ref={cardRef} />

      {loading ? (
        <View style={styles.center}>
          <DirectorLoading message="저장된 내용을 불러오고 있어요." />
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
            <Text style={styles.lede}>
              맨 위 화면은 제가 먼저 만들어뒀습니다. 짧은 말만 주세요.
            </Text>

            {heroMode === 'photo' && photoUri ? (
              <View
                style={[
                  styles.photoCard,
                  { borderRadius: palette.radius, backgroundColor: palette.paper },
                ]}
              >
                <Image source={{ uri: photoUri }} style={styles.photoPreview} resizeMode="cover" />
                <View
                  style={[
                    styles.photoBand,
                    palette.align === 'center' && styles.heroCenter,
                  ]}
                >
                  <View
                    style={[
                      styles.heroRule,
                      { backgroundColor: palette.accent },
                      palette.align === 'center' && styles.heroRuleCenter,
                    ]}
                  />
                  <Text style={[styles.heroKicker, { color: palette.accentInk }]}>
                    {palette.kicker}
                  </Text>
                  <Text
                    style={[
                      styles.heroName,
                      {
                        color: palette.ink,
                        fontWeight: palette.nameWeight === 800 ? '800' : '700',
                        fontFamily:
                          palette.display === 'serif'
                            ? Platform.OS === 'ios'
                              ? 'AppleMyungjo'
                              : 'serif'
                            : undefined,
                        textAlign: palette.align,
                      },
                    ]}
                  >
                    {clean(name) || '가게 이름'}
                  </Text>
                  {clean(tagline) ? (
                    <Text
                      style={[
                        styles.heroTagline,
                        { color: palette.muted, textAlign: palette.align },
                      ]}
                    >
                      {clean(tagline)}
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : (
              <View
                style={[
                  styles.heroCard,
                  {
                    backgroundColor: palette.heroBg,
                    borderRadius: palette.radius,
                  },
                  palette.align === 'center' && styles.heroCenter,
                ]}
              >
                <Text
                  aria-hidden
                  style={[
                    styles.heroMark,
                    {
                      color: palette.heroMark,
                      fontFamily:
                        palette.display === 'serif'
                          ? Platform.OS === 'ios'
                            ? 'AppleMyungjo'
                            : 'serif'
                          : undefined,
                    },
                  ]}
                >
                  {Array.from(clean(name) || '가')[0]}
                </Text>
                <View
                  style={[
                    styles.heroRule,
                    {
                      backgroundColor:
                        palette.layout === 'poster' ? palette.heroInk : palette.accent,
                    },
                    palette.align === 'center' && styles.heroRuleCenter,
                  ]}
                />
                <Text
                  style={[
                    styles.heroKicker,
                    {
                      color:
                        palette.layout === 'poster'
                          ? palette.heroMuted
                          : palette.accentInk,
                    },
                  ]}
                >
                  {palette.kicker}
                </Text>
                <Text
                  style={[
                    styles.heroName,
                    {
                      color: palette.heroInk,
                      fontWeight: palette.nameWeight === 800 ? '800' : '700',
                      fontFamily:
                        palette.display === 'serif'
                          ? Platform.OS === 'ios'
                            ? 'AppleMyungjo'
                            : 'serif'
                          : undefined,
                      textAlign: palette.align,
                    },
                  ]}
                >
                  {clean(name) || '가게 이름'}
                </Text>
                {clean(tagline) ? (
                  <Text
                    style={[
                      styles.heroTagline,
                      { color: palette.heroMuted, textAlign: palette.align },
                    ]}
                  >
                    {clean(tagline)}
                  </Text>
                ) : null}
              </View>
            )}

            {heroMode === 'photo' && photoUri ? (
              <View style={styles.heroActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="사진 바꾸기"
                  onPress={() => void pickPhoto()}
                  style={({ pressed }) => [styles.heroActionButton, pressed && styles.pressed]}
                >
                  <Text style={styles.heroActionText}>사진 바꾸기</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="자동 카드로 되돌리기"
                  onPress={() => setHeroMode('auto')}
                  style={({ pressed }) => [styles.heroActionButton, pressed && styles.pressed]}
                >
                  <Text style={styles.heroActionText}>자동 카드로 되돌리기</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="내 사진 넣기"
                onPress={() => void pickPhoto()}
                style={({ pressed }) => [styles.photoPickButton, pressed && styles.pressed]}
              >
                <Ionicons name="image-outline" size={22} color={colors.text} />
                <Text style={styles.photoPickText}>내 사진 넣기</Text>
              </Pressable>
            )}
            <Text style={styles.heroNote}>
              {heroMode === 'photo' && photoUri
                ? '카카오톡 카드에도 이 사진이 나옵니다.'
                : '이 카드가 홈페이지 맨 위와 카카오톡 카드에 나옵니다.'}
            </Text>

            <Text style={styles.label}>가게 이름</Text>
            <TextInput
              style={[styles.input, noFocusRing]}
              accessibilityLabel="가게 이름"
              value={name}
              onChangeText={setName}
              placeholder="가게 이름을 적어주세요"
              placeholderTextColor={colors.textFaint}
              maxLength={40}
            />

            <Text style={styles.label}>한 줄 소개</Text>
            <TextInput
              style={[styles.input, noFocusRing]}
              accessibilityLabel="한 줄 소개"
              value={tagline}
              onChangeText={setTagline}
              placeholder="짧은 한 문장이면 됩니다"
              placeholderTextColor={colors.textFaint}
              maxLength={80}
            />

            <Text style={styles.label}>자랑할 점 세 가지</Text>
            {strengths.map((value, index) => (
              <TextInput
                key={`strength-${index}`}
                style={[styles.input, styles.strengthInput, noFocusRing]}
                accessibilityLabel={`자랑할 점 ${index + 1}`}
                value={value}
                onChangeText={(next) => setStrength(index, next)}
                placeholder={`${index + 1}. 짧게 적어주세요`}
                placeholderTextColor={colors.textFaint}
                maxLength={40}
              />
            ))}

            <Text style={styles.label}>가게 전화번호</Text>
            <TextInput
              style={[styles.input, noFocusRing]}
              accessibilityLabel="가게 전화번호"
              value={phone}
              onChangeText={setPhone}
              placeholder="010-0000-0000"
              placeholderTextColor={colors.textFaint}
              keyboardType="phone-pad"
              maxLength={30}
            />

            {error ? (
              <View style={styles.errorCard}>
                <Text style={styles.error}>{error}</Text>
                {saved ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="홈페이지 완성하기"
                    onPress={() => void retryPublish()}
                    style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
                  >
                    <Text style={styles.retryText}>홈페이지 완성하기</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {busy ? <DirectorLoading message={busyStage ?? '잠깐만 기다려요. 내가 만들고 있어요.'} /> : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="홈페이지 만들기"
              onPress={() => void build()}
              disabled={!canBuild}
              style={({ pressed }) => [
                styles.primary,
                pressed && styles.pressed,
                !canBuild && styles.primaryDisabled,
              ]}
            >
              {busy ? (
                <>
                  <ActivityIndicator color={colors.onAccent} />
                  <Text style={styles.primaryText}>{busyStage}</Text>
                </>
              ) : (
                <>
                  <Ionicons name="link" size={22} color={colors.onAccent} />
                  <Text style={styles.primaryText}>홈페이지 만들기</Text>
                </>
              )}
            </Pressable>
            <Text style={styles.footerNote}>
              누르시면 홈페이지, 예약 칸, 보낼 주소까지 제가 준비하겠습니다. 카톡으로 보내는 건 따로 눌러주세요.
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
  loadingText: { fontSize: 17, color: colors.textMuted },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  lede: { fontSize: 18, lineHeight: 27, color: colors.text, marginBottom: spacing.lg },
  photoCard: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  photoPreview: { width: '100%', height: 240 },
  photoBand: { padding: spacing.xl, gap: spacing.sm },
  heroCard: {
    minHeight: 230,
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
    overflow: 'hidden',
  },
  heroCenter: { alignItems: 'center' },
  heroMark: {
    position: 'absolute',
    right: -12,
    top: 18,
    fontSize: 150,
    lineHeight: 160,
    fontWeight: '700',
  },
  heroRule: { width: 36, height: 3, marginBottom: spacing.xs },
  heroRuleCenter: { alignSelf: 'center' },
  heroKicker: { fontSize: 14, fontWeight: '700', letterSpacing: 2.4 },
  heroName: { fontSize: 34, lineHeight: 42, fontWeight: '700', color: colors.text },
  heroTagline: { fontSize: 17, lineHeight: 26, color: colors.textMuted },
  heroActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  heroActionButton: {
    flex: 1,
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  heroActionText: { fontSize: 17, fontWeight: '700', color: colors.text, textAlign: 'center' },
  photoPickButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 60,
    marginTop: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  photoPickText: { fontSize: 17, fontWeight: '700', color: colors.text },
  heroNote: {
    marginTop: spacing.sm,
    fontSize: 17,
    lineHeight: 25,
    color: colors.textMuted,
    textAlign: 'center',
  },
  label: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  input: {
    minHeight: 58,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: 17,
    color: colors.text,
  },
  strengthInput: { marginBottom: spacing.sm },
  errorCard: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
    gap: spacing.md,
  },
  error: { fontSize: 17, lineHeight: 25, color: colors.danger },
  retryButton: {
    minHeight: 50,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: { fontSize: 17, fontWeight: '700', color: colors.text },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.xl,
    minHeight: 64,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.lg,
  },
  primaryDisabled: { opacity: 0.3 },
  primaryText: { fontSize: 18, fontWeight: '700', color: colors.onAccent, textAlign: 'center' },
  secondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    minHeight: 60,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  secondaryText: { fontSize: 17, fontWeight: '700', color: colors.text },
  footerNote: {
    marginTop: spacing.md,
    fontSize: 17,
    lineHeight: 25,
    color: colors.textMuted,
    textAlign: 'center',
  },
  resultCard: {
    alignItems: 'center',
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceMuted,
    gap: spacing.md,
  },
  resultIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultTitle: {
    fontSize: 25,
    lineHeight: 34,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  resultBody: { fontSize: 17, lineHeight: 26, color: colors.textMuted, textAlign: 'center' },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: spacing.md,
  },
  resultUrl: { flex: 1, fontSize: 17, lineHeight: 24, fontWeight: '600', color: colors.text },
  linkCopyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 62,
    minWidth: 104,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.lg,
  },
  linkCopyLabel: { fontSize: 18, fontWeight: '700', color: colors.onAccent },
  textActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xxl,
    marginTop: spacing.xl,
  },
  textAction: { fontSize: 17, fontWeight: '700', color: colors.textMuted, paddingVertical: spacing.sm },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.xl,
    minHeight: 68,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.lg,
  },
  copyButtonText: { fontSize: 19, fontWeight: '800', color: colors.onAccent },
  copiedNote: {
    marginTop: spacing.md,
    fontSize: 17,
    lineHeight: 25,
    color: colors.textMuted,
    textAlign: 'center',
  },
  copyError: {
    marginTop: spacing.md,
    fontSize: 17,
    lineHeight: 25,
    color: colors.danger,
    textAlign: 'center',
  },
  pressed: { opacity: 0.65 },
});
