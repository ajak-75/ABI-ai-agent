import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { shareText } from '../../docs/export';
import { composeShareText, generateGreeting, localGreeting } from '../../docs/greeting';
import { prettyUrl, publishSalesSite } from '../../docs/hosting';
import { splitLegacySalesPages } from '../../docs/legacySites';
import type { PromoCardData } from '../../docs/promoCard';
import { generateSalesSite } from '../../docs/salesSite';
import { resolveSalesPhoto, salesKickerFor, salesToneStyle, storeSubtypeOf } from '../../docs/salesTemplate';
import type { SalesCopy, SalesSiteInput } from '../../docs/salesTemplate';
import { findSameShopName } from '../../docs/shopIndex';
import { trialBadgeLabel, TRIAL_COPY } from '../../docs/trial';
import { getStore } from '../../store';
import type { DocumentMeta, VaultDocument } from '../../store/types';
import { colors, fitHeadlineSize, fonts, HEADLINE_EM, HEADLINE_MAX_SCALE, v6Type } from '../../theme';
import { useApp } from '../AppContext';
import { confirmAction, confirmActionAsync } from '../confirm';
import { DirectorCharacter } from '../components/DirectorCharacter';
import { FlowHeader } from '../components/FlowHeader';
import { renderPromoCard } from '../components/PromoCardHost';
import { useAppNav } from '../navigation';
import { SalesFlowLoading } from './SalesFlowLoading';
import { SalesFlowStepThree } from './SalesFlowStepThree';
import { SalesFlowStepTwo } from './SalesFlowStepTwo';
import { SnsWriterScreen } from './SnsWriterScreen';
import {
  EMPTY_FORM,
  copyFromDoc,
  formFromDoc,
  inputFromDoc,
  salesInputFromForm,
  sleep,
} from './salesFlowShared';
import type { LinkState, StoreFormValues } from './salesFlowShared';

type FlowStep = 1 | 2 | 'loading' | 3 | 4;

/** v7.1 — 확정 1→2→3 흐름 일러스트(assets/flow-123-skyblue.webp) */
const FLOW_IMAGE = require('../../../assets/flow-123-skyblue.webp');
const FLOW_LABELS = [
  { no: '1', label: '광고페이지', testID: 'v71-flow-1' },
  { no: '2', label: '카톡·문자', testID: 'v71-flow-2' },
  { no: '3', label: 'SNS 글', testID: 'v71-flow-3' },
] as const;

type HostBits = Pick<DocumentMeta, 'siteUrl' | 'hostId' | 'hostKey'>;

/** 링크 발급이 성공한 뒤 화면에 보여 줄 최소 로딩 시간 — 타자 치는 본부장을 볼 수 있게. */
const MIN_LOADING_MS = 1900;

/**
 * ABI v6.0 첫 화면 — "우리 가게를 손님에게 소개해요" 3단계 흐름.
 *
 *   01 / 03  우리 가게 광고페이지, 한 번에 완성해요 → [시작하기 →]
 *   02 / 03  기본 정보만 알려 주세요        → [광고페이지 만들기 →]
 *   loading  노트북 타자 치는 영업본부장    → "잠시만요. 영업본부장이 광고페이지를 꾸미고 있어요."
 *   03 / 03  우리 가게 광고페이지가 준비됐어요 → [완성된 화면 보기 →] · [손님 카톡으로 보내기 →]
 *
 * 조용한 링크(SNS 글 쓰기 · 고객 답장 쓰기)는 기존 SNS·고객 답장 화면으로 이어지고,
 * 1→2→3→4 바통터치는 그 화면들 안에서 그대로 동작한다.
 * 만든 가게 보기 · × 지우기 · 같은 상호 중복 방지 · 14일 무료 체험 안내도 그대로다.
 */
export function SalesHomeScreen() {
  const nav = useAppNav();
  const insets = useSafeAreaInsets();
  const { version, bumpVersion, trialDaysLeft } = useApp();
  const { width: windowWidth, fontScale } = useWindowDimensions();
  // v6.1.2 — 360·320dp 좁은 폰이나 큰 글씨 설정에서도 '한 번에 완성해요'가 한 줄에 머물게 폭으로 크기를 맞춘다.
  // v7.1 — 첫 줄 '우리 가게 광고페이지,'(약 9em)가 320dp에서도 낱말 가운데로 끊기지 않게 그 폭으로 맞춘다.
  const displaySize = fitHeadlineSize(windowWidth, fontScale, 9.0, 30, 22);
  const displayLineHeight = Math.round(displaySize * 1.28);
  // 부제도 320dp에서 '요.'만 떨어지지 않게 폭에 맞춰 줄인다.
  const subSize = fitHeadlineSize(windowWidth, fontScale, 12.6, 17, 13);
  const subLineHeight = Math.round(subSize * (26 / 17));

  const [step, setStep] = useState<FlowStep>(1);
  const [sites, setSites] = useState<VaultDocument[]>([]);
  const [form, setForm] = useState<StoreFormValues>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameError, setNameError] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [site, setSite] = useState<VaultDocument | null>(null);
  const [link, setLink] = useState<LinkState>({ status: 'publishing' });
  const [notice, setNotice] = useState<string | null>(null);
  const [caption, setCaption] = useState('광고페이지를 만들고 있어요');
  const [savedOpen, setSavedOpen] = useState(false);
  const [trialOpen, setTrialOpen] = useState(false);

  const mountedRef = useRef(true);
  const runIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      runIdRef.current += 1;
    };
  }, []);

  const loadSites = useCallback(async () => {
    const store = await getStore();
    const documents = await store.listDocuments();
    // 옛 `*.workers.dev` 주소가 남은 매장은 목록에 올리지 않는다(켤 때 한 번 지운다).
    const pages = splitLegacySalesPages(documents)
      .kept.filter((document) => document.kind === 'sales_page')
      .sort((a, b) => b.updatedAt - a.updatedAt);
    setSites(pages);
  }, []);

  useEffect(() => {
    void loadSites();
  }, [loadSites, version]);

  // SNS·고객 답장 화면의 [첫 화면으로](nav.reset) → 01 단계로 돌아간다.
  const resetSeenRef = useRef(nav.resetCount);
  useEffect(() => {
    if (nav.resetCount !== resetSeenRef.current) {
      resetSeenRef.current = nav.resetCount;
      setStep(1);
      setNotice(null);
    }
  }, [nav.resetCount]);

  // Android 뒤로 가기 — 02·03 에서는 01 로 돌아간다. 로딩 중에는 막는다.
  useEffect(() => {
    if (nav.stack.length > 0) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 2 || step === 3) {
        setStep(1);
        setNotice(null);
        return true;
      }
      if (step === 4) {
        setStep(3);
        setNotice(null);
        return true;
      }
      if (step === 'loading') return true;
      return false;
    });
    return () => subscription.remove();
  }, [nav.stack.length, step]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3600);
    return () => clearTimeout(timer);
  }, [notice]);

  const openNew = useCallback(() => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setNameError(false);
    setFormError(null);
    setNotice(null);
    setStep(2);
  }, []);

  /** 저장된 매장의 링크를 새로 발급/갱신한다 (03 화면 '다시 시도' · 저장 매장 열기). */
  const publishDoc = useCallback(
    async (doc: VaultDocument) => {
      runIdRef.current += 1;
      const runId = runIdRef.current;
      const alive = () => mountedRef.current && runIdRef.current === runId;
      try {
        let result = await publishSalesSite({
          html: doc.html,
          hostId: doc.meta.hostId,
          hostKey: doc.meta.hostKey,
        });
        if (!result.ok && (result.code === 'forbidden' || result.code === 'not_found')) {
          result = await publishSalesSite({ html: doc.html });
        }
        if (!alive()) return;
        if (result.ok) {
          const store = await getStore();
          const current = await store.getDocument(doc.id);
          if (current) {
            const updated = await store.updateDocument(doc.id, {
              meta: {
                ...current.meta,
                siteUrl: result.url,
                hostId: result.id,
                hostKey: result.key ?? current.meta.hostKey,
                needsPublish: false,
                publishedAt: result.updatedAt,
                coverStamp: undefined,
              },
            });
            if (updated && alive()) setSite(updated);
          }
          setLink({ status: 'live', url: result.url });
          bumpVersion();
        } else {
          setLink({ status: 'failed', message: result.message });
        }
      } catch (caught) {
        if (!alive()) return;
        setLink({
          status: 'failed',
          message: caught instanceof Error ? caught.message : '링크를 만들지 못했습니다.',
        });
      }
    },
    [bumpVersion]
  );

  const openSaved = useCallback(
    (doc: VaultDocument) => {
      setSavedOpen(false);
      setNotice(null);
      setSite(doc);
      if (doc.meta.siteUrl && !doc.meta.needsPublish) {
        setLink({ status: 'live', url: doc.meta.siteUrl });
        setStep(3);
        return;
      }
      setLink({ status: 'publishing' });
      setStep(3);
      void publishDoc(doc);
    },
    [publishDoc]
  );

  const editSaved = useCallback((doc: VaultDocument) => {
    setSavedOpen(false);
    setEditingId(doc.id);
    setForm(formFromDoc(doc));
    setNameError(false);
    setFormError(null);
    setNotice(null);
    setStep(2);
  }, []);

  const removeSite = useCallback(
    (doc: VaultDocument) => {
      confirmAction(
        {
          title: `'${doc.title}' 매장을 지울까요?`,
          message: '이 매장의 광고페이지 내용과 링크가 함께 지워집니다. 되돌릴 수 없습니다.',
          confirmLabel: '지우기',
        },
        () => {
          void (async () => {
            const store = await getStore();
            await store.deleteDocument(doc.id);
            await loadSites();
            setSite((current) => (current && current.id === doc.id ? null : current));
            setStep((current) => (current === 3 ? 1 : current));
            bumpVersion();
          })();
        }
      );
    },
    [bumpVersion, loadSites]
  );

  /** AI가 쓴 인사말이 더 나으면 조용히 바꿔 둔다 — 실패하면 로컬 인사말이 그대로 남는다. */
  const refineGreeting = useCallback(
    async (runId: number, docId: string, input: SalesSiteInput, copy: SalesCopy, localText: string) => {
      try {
        const result = await generateGreeting(input, copy);
        if (!mountedRef.current || runIdRef.current !== runId) return;
        if (result.source !== 'auto' || !result.text.trim()) return;
        if (result.text.trim() === localText.trim()) return;
        const store = await getStore();
        const current = await store.getDocument(docId);
        if (!current) return;
        const updated = await store.updateDocument(docId, {
          meta: { ...current.meta, greeting: result.text, greetingSource: 'auto' },
        });
        if (updated && mountedRef.current && runIdRef.current === runId) {
          setSite((prev) => (prev && prev.id === docId ? updated : prev));
        }
      } catch {
        // 로컬 인사말이 이미 저장되어 있다.
      }
    },
    []
  );

  /** 카톡 링크 미리보기(1200×630)를 홍보 카드로 올린다 — 실패해도 링크는 살아 있다. */
  const refreshCover = useCallback(async (runId: number, docId: string, url: string) => {
    try {
      const store = await getStore();
      const doc = await store.getDocument(docId);
      if (!doc || !doc.meta.hostId || !doc.meta.hostKey) return;
      const input = inputFromDoc(doc.meta, doc.title);
      const copy = copyFromDoc(doc.meta, doc.title);
      const tone = salesToneStyle(input.tone);
      const data: PromoCardData = {
        businessName: copy.headline || input.businessName,
        tagline: copy.tagline || input.tagline,
        kicker: salesKickerFor(input.tone, input.tone === 'store' ? storeSubtypeOf(input) : null),
        strengths: copy.strengths
          .map((item) => item.title)
          .filter(Boolean)
          .slice(0, 3),
        phone: input.phone,
        link: url.replace(/^https?:\/\//, ''),
        accent: tone.accent,
        accentInk: tone.accentInk,
        tone: input.tone,
        // 글자형(none) 모드에서는 홍보 카드가 글자 카드로 그려진다. 사장님 사진('upload')만 카드에 넣는다.
        photo: resolveSalesPhoto(input, doc.meta.photo ?? null).mode === 'upload' ? (doc.meta.photo ?? null) : null,
      };
      const image = await renderPromoCard(data);
      if (!image || !mountedRef.current || runIdRef.current !== runId) return;
      const result = await publishSalesSite({
        html: doc.html,
        cover: image,
        hostId: doc.meta.hostId,
        hostKey: doc.meta.hostKey,
      });
      if (result.ok) {
        const fresh = await store.getDocument(docId);
        if (fresh) {
          const stamp = `${fresh.updatedAt}:${fresh.meta.photo ? fresh.meta.photo.length : 0}`;
          await store.updateDocument(docId, { meta: { ...fresh.meta, coverStamp: stamp } });
        }
      }
    } catch {
      // 미리보기 카드는 보너스 — 링크는 이미 동작한다.
    }
  }, []);

  /** 02 → 로딩 → 03: 생성 · 저장 · 링크 발급을 한 번에. */
  const runFlow = useCallback(
    async (job: { values: StoreFormValues; targetId: string | null; baseHost: HostBits }) => {
      runIdRef.current += 1;
      const runId = runIdRef.current;
      const alive = () => mountedRef.current && runIdRef.current === runId;
      const started = Date.now();

      setCaption('광고페이지를 만들고 있어요');
      setNotice(null);
      setLink({ status: 'publishing' });
      setStep('loading');

      try {
        const input = salesInputFromForm(job.values);
        const generated = await generateSalesSite(input, {
          photo: job.values.photo,
          photoMode: job.values.photoMode,
        });
        if (!alive()) return;

        const store = await getStore();
        const prev = job.targetId ? await store.getDocument(job.targetId) : null;
        const localGreet = localGreeting(input, generated.copy);
        const meta: DocumentMeta = {
          ...(prev?.meta ?? {}),
          ...generated.meta,
          salesCopy: generated.copy,
          photo: job.values.photo ?? undefined,
          needsPublish: true,
          greeting: localGreet,
          greetingSource: 'local',
          coverStamp: undefined,
          ...job.baseHost,
        };

        let docId: string;
        if (job.targetId && prev) {
          const updated = await store.updateDocument(job.targetId, {
            title: generated.title,
            text: generated.text,
            html: generated.html,
            meta,
          });
          if (!updated) throw new Error('저장된 가게를 찾지 못했습니다.');
          docId = updated.id;
        } else {
          const created = await store.createDocument({
            kind: 'sales_page',
            title: generated.title,
            text: generated.text,
            html: generated.html,
            staffId: null,
            staffName: null,
            meta,
          });
          docId = created.id;
        }
        if (!alive()) return;
        if (generated.aiNote) await store.recordAudit('sales_site.ai_fallback', generated.aiNote);

        setCaption('광고페이지 주소를 만들고 있어요');
        let result = await publishSalesSite({
          html: generated.html,
          hostId: job.baseHost.hostId,
          hostKey: job.baseHost.hostKey,
        });
        if (!result.ok && (result.code === 'forbidden' || result.code === 'not_found')) {
          result = await publishSalesSite({ html: generated.html });
        }

        let doc = await store.getDocument(docId);
        if (result.ok) {
          const updated = await store.updateDocument(docId, {
            meta: {
              ...meta,
              siteUrl: result.url,
              hostId: result.id,
              hostKey: result.key ?? job.baseHost.hostKey,
              needsPublish: false,
              publishedAt: result.updatedAt,
              coverStamp: undefined,
            },
          });
          if (updated) doc = updated;
        }
        if (!alive()) return;

        const left = MIN_LOADING_MS - (Date.now() - started);
        if (left > 0) await sleep(left);
        if (!alive()) return;
        if (!doc) throw new Error('가게를 저장하지 못했습니다.');

        setSite(doc);
        setLink(result.ok ? { status: 'live', url: result.url } : { status: 'failed', message: result.message });
        setStep(3);
        bumpVersion();

        // 화면이 뜬 뒤 조용히: AI 인사말 다듬기 · 카톡 미리보기 카드
        void refineGreeting(runId, docId, input, generated.copy, localGreet);
        if (result.ok) void refreshCover(runId, docId, result.url);
      } catch (caught) {
        if (!alive()) return;
        setFormError(caught instanceof Error ? caught.message : '광고페이지를 만들지 못했습니다.');
        setStep(2);
      }
    },
    [bumpVersion, refineGreeting, refreshCover]
  );

  const submitForm = useCallback(async () => {
    const shopName = form.name.trim();
    if (!shopName) {
      setNameError(true);
      return;
    }
    setNameError(false);
    setFormError(null);
    const values: StoreFormValues = { ...form, name: shopName };

    const store = await getStore();
    let targetId: string | null = editingId;
    let baseHost: HostBits = {};

    if (targetId) {
      const existing = await store.getDocument(targetId);
      if (existing) {
        baseHost = {
          siteUrl: existing.meta.siteUrl,
          hostId: existing.meta.hostId,
          hostKey: existing.meta.hostKey,
        };
      }
    } else {
      // 같은 상호의 매장이 이미 있으면 새로 쌓지 않고 그 매장을 고칠지 물어본다.
      const same = await findSameShopName(store, shopName);
      if (same) {
        const editExisting = await confirmActionAsync({
          title: `'${same.title}' 매장이 이미 있습니다`,
          message:
            '지금 적은 내용으로 그 매장을 고칠까요? 「새로 만들기」를 누르면 매장이 하나 더 생깁니다.',
          confirmLabel: '그 매장 고치기',
          cancelLabel: '새로 만들기',
        });
        if (editExisting) {
          targetId = same.id;
          baseHost = {
            siteUrl: same.meta.siteUrl,
            hostId: same.meta.hostId,
            hostKey: same.meta.hostKey,
          };
        }
      }
    }

    void runFlow({ values, targetId, baseHost });
  }, [editingId, form, runFlow]);

  const viewCustomer = useCallback(async () => {
    const url = link.status === 'live' ? link.url : site?.meta.siteUrl ?? null;
    if (!url) {
      if (link.status === 'failed' && site) void publishDoc(site);
      setNotice('광고페이지 주소를 만들고 있어요. 잠시만 기다려 주세요.');
      return;
    }
    if (site && link.status !== 'live') setLink({ status: 'live', url });
    try {
      await Linking.openURL(url);
    } catch {
      setNotice('링크를 열지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
    }
  }, [link, publishDoc, site]);

  const shareKakao = useCallback(async () => {
    const url = link.status === 'live' ? link.url : site?.meta.siteUrl ?? null;
    if (!url) {
      if (link.status === 'failed' && site) void publishDoc(site);
      setNotice('광고페이지 주소를 만들고 있어요. 잠시만 기다려 주세요.');
      return;
    }
    if (site && link.status !== 'live') setLink({ status: 'live', url });

    const greeting =
      site?.meta.greeting?.trim() ||
      (site ? localGreeting(inputFromDoc(site.meta, site.title), copyFromDoc(site.meta, site.title)) : '');
    const text = composeShareText(greeting, url);

    const result = await shareText(text, site?.title ?? '가게 안내');
    if (result.ok) {
      setNotice('공유 창을 열었어요. 카톡에서 받을 분만 골라 보내세요.');
      if (site) {
        const store = await getStore();
        const current = await store.getDocument(site.id);
        if (current) {
          const updated = await store.updateDocument(site.id, {
            meta: { ...current.meta, sharedAt: Date.now() },
          });
          if (updated) setSite(updated);
        }
        bumpVersion();
      }
      return;
    }

    // 공유 시트를 쓸 수 없는 기기(웹 미리보기 등)에서는 복사로 대신한다 — 기존 복사 흐름.
    try {
      await Clipboard.setStringAsync(text);
      setNotice('인사말과 링크를 복사했습니다. 카카오톡에 붙여넣어 보내세요.');
    } catch {
      setNotice(result.message);
    }
  }, [bumpVersion, link, publishDoc, site]);

  /** 3페이지(03 / 03) — 지금 만든(또는 저장된) 가게의 5문답 답으로 SNS 글 초안을 만든다. */
  const goSns = useCallback(() => {
    setNotice(null);
    if (site) {
      setStep(4);
      return;
    }
    const latest = sites[0];
    if (latest) {
      setSite(latest);
      setStep(4);
      return;
    }
    setNotice('1페이지에서 광고페이지를 먼저 만들면 그 답으로 SNS 글을 써 드려요.');
  }, [site, sites]);

  /** 1→2→3 흐름 라벨 — 각 단계를 직접 눌러 이동한다. */
  const tapFlow = useCallback(
    (no: 1 | 2 | 3) => {
      setNotice(null);
      if (no === 1) {
        openNew();
        return;
      }
      if (!site && sites.length === 0) {
        setNotice('1페이지에서 광고페이지를 먼저 만들면 이어서 할 수 있어요.');
        return;
      }
      const target = site ?? sites[0];
      if (!target) return;
      if (no === 2) {
        openSaved(target);
        return;
      }
      setSite(target);
      setStep(4);
    },
    [openNew, openSaved, site, sites]
  );

  const goReply = useCallback(() => {
    nav.push({ name: 'reply', siteId: site?.id });
  }, [nav, site]);

  const badgeLabel = trialBadgeLabel(trialDaysLeft);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {step === 1 ? (
        <View style={styles.screen}>
          <FlowHeader stepLabel="01 / 03" />
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.stepOneContent}
            showsVerticalScrollIndicator={false}
            testID="v6-step1"
          >
            <View style={styles.stepOneInner}>
              <View style={styles.stepOneBody}>
                <Text
                  style={[styles.display, { fontSize: displaySize, lineHeight: displayLineHeight }]}
                  maxFontSizeMultiplier={HEADLINE_MAX_SCALE}
                  testID="v6-step1-headline"
                >
                  우리 가게 광고페이지,{'\n'}한 번에 완성해요
                </Text>

                {/* v7.1 — 확정 1→2→3 흐름 일러스트(진한 하늘색 #1D608B 양복 본부장) + 단계 라벨 */}
                <Image
                  source={FLOW_IMAGE}
                  style={[styles.flowImage, { height: Math.round((windowWidth - 56) * 630 / 1120) }]}
                  resizeMode="contain"
                  accessibilityLabel="1 광고페이지, 2 카톡·문자, 3 SNS 글 — 영업본부장이 하나씩 도와드려요"
                  testID="v71-flow-image"
                />
                <View style={styles.flowLabels}>
                  {FLOW_LABELS.map((item) => (
                    <Pressable
                      key={item.no}
                      testID={item.testID}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.no} ${item.label}`}
                      onPress={() => tapFlow(Number(item.no) as 1 | 2 | 3)}
                      style={({ pressed }) => [styles.flowLabel, pressed && styles.pressed]}
                    >
                      <View style={styles.flowNo}>
                        <Text style={styles.flowNoText}>{item.no}</Text>
                      </View>
                      <Text
                        style={styles.flowLabelText}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.82}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <Text
                  style={[styles.stepOneSubtitle, { fontSize: subSize, lineHeight: subLineHeight }]}
                  maxFontSizeMultiplier={HEADLINE_MAX_SCALE}
                  testID="v6-step1-subtitle"
                >
                  가게 이름만 알려 주세요.{'\n'}나머지는 영업본부장이 챙길게요.
                </Text>
                {notice ? (
                  <Text style={styles.stepOneNotice} testID="v71-home-notice">
                    {notice}
                  </Text>
                ) : null}
              </View>

              <View style={[styles.band, { paddingBottom: Math.max(insets.bottom, 14) }]}>
                <Pressable
                  testID="v6-start"
                  accessibilityRole="button"
                  accessibilityLabel="광고페이지 만들기 시작"
                  onPress={openNew}
                  style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.primaryLabel}>시작하기</Text>
                  <Ionicons name="arrow-forward" size={19} color={colors.onAccent} />
                </Pressable>

                <View style={styles.quietRow}>
                  {sites.length > 0 ? (
                    <>
                      <Pressable
                        testID="v6-view-saved"
                        accessibilityRole="button"
                        accessibilityLabel="만든 가게 보기"
                        onPress={() => setSavedOpen(true)}
                        hitSlop={6}
                        style={({ pressed }) => [styles.quietBtn, pressed && styles.pressed]}
                      >
                        <Text style={styles.quietText}>만든 가게 보기</Text>
                      </Pressable>
                      <Text style={styles.dot} aria-hidden>
                        ·
                      </Text>
                    </>
                  ) : null}
                  <Pressable
                    testID="v6-quiet-sns"
                    accessibilityRole="button"
                    accessibilityLabel="SNS 글 쓰기"
                    onPress={goSns}
                    hitSlop={6}
                    style={({ pressed }) => [styles.quietBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.quietText}>SNS 글 쓰기</Text>
                  </Pressable>
                  <Text style={styles.dot} aria-hidden>
                    ·
                  </Text>
                  <Pressable
                    testID="v6-quiet-reply"
                    accessibilityRole="button"
                    accessibilityLabel="고객 답장 쓰기"
                    onPress={goReply}
                    hitSlop={6}
                    style={({ pressed }) => [styles.quietBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.quietText}>고객 답장 쓰기</Text>
                  </Pressable>
                </View>

                <Pressable
                  testID="trial-badge"
                  accessibilityRole="button"
                  accessibilityLabel={`무료 체험 안내 — ${badgeLabel}`}
                  onPress={() => setTrialOpen(true)}
                  hitSlop={8}
                  style={({ pressed }) => [styles.trialLine, pressed && styles.pressed]}
                >
                  <Ionicons name="hourglass-outline" size={12} color={colors.textFaint} />
                  <Text style={styles.trialText}>{badgeLabel}</Text>
                  <Text style={styles.trialDot}>·</Text>
                  <Text style={styles.trialText}>이용 안내</Text>
                  <Ionicons name="chevron-forward" size={12} color={colors.textFaint} />
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
      ) : null}

      {step === 2 ? (
        <SalesFlowStepTwo
          values={form}
          onChange={(patch) => setForm((current) => ({ ...current, ...patch }))}
          onBack={() => {
            setStep(1);
            setFormError(null);
          }}
          onSubmit={() => void submitForm()}
          error={formError}
          nameError={nameError}
          onNameErrorClear={() => setNameError(false)}
          editing={Boolean(editingId)}
        />
      ) : null}

      {step === 'loading' ? <SalesFlowLoading caption={caption} /> : null}

      {step === 3 && site ? (
        <SalesFlowStepThree
          site={site}
          storeName={site.meta.businessName ?? site.title}
          link={link}
          notice={notice}
          onBack={() => {
            setStep(1);
            setNotice(null);
          }}
          onViewCustomer={() => void viewCustomer()}
          onShareKakao={() => void shareKakao()}
          onSns={goSns}
          onReply={goReply}
          onRetryPublish={() => {
            if (site) {
              setLink({ status: 'publishing' });
              void publishDoc(site);
            }
          }}
        />
      ) : null}

      {step === 4 && site ? (
        <SnsWriterScreen
          embedded
          siteId={site.id}
          onBack={() => {
            setStep(3);
            setNotice(null);
          }}
          onReply={goReply}
        />
      ) : null}

      {/* 만든 가게 목록 — 보기 · 고치기 · × 지우기 */}
      <Modal
        visible={savedOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSavedOpen(false)}
      >
        <View style={styles.sheetBackdrop}>
          <Pressable
            style={styles.sheetDismiss}
            accessibilityLabel="만든 가게 닫기"
            onPress={() => setSavedOpen(false)}
          />
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) + 14 }]} testID="saved-sheet">
            <View style={styles.sheetGrabber} />
            <Text style={styles.savedTitle}>만든 가게</Text>
            <Text style={styles.savedHint}>
              가게를 누르면 그 가게의 완성 화면이 열립니다. 필요 없는 가게는 × 로 지우세요.
            </Text>
            <ScrollView showsVerticalScrollIndicator={false} style={styles.savedList}>
              {sites.length === 0 ? (
                <Text style={styles.savedEmpty}>아직 만든 가게가 없습니다.</Text>
              ) : (
                sites.map((item) => (
                  <View key={item.id} style={styles.savedRow} testID={`saved-row-${item.id}`}>
                    <Pressable
                      testID={`saved-open-${item.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.title} 열기`}
                      onPress={() => openSaved(item)}
                      style={({ pressed }) => [styles.savedMain, pressed && styles.pressed]}
                    >
                      <Text style={styles.savedName} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={styles.savedMeta} numberOfLines={1}>
                        {item.meta.siteUrl ? prettyUrl(item.meta.siteUrl) : '링크 미발급'}
                      </Text>
                    </Pressable>
                    <Pressable
                      testID={`saved-edit-${item.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.title} 고치기`}
                      onPress={() => editSaved(item)}
                      hitSlop={6}
                      style={({ pressed }) => [styles.savedEdit, pressed && styles.pressed]}
                    >
                      <Text style={styles.savedEditText}>고치기</Text>
                    </Pressable>
                    <Pressable
                      testID={`saved-remove-${item.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={`매장 ${item.title} 지우기`}
                      onPress={() => removeSite(item)}
                      hitSlop={10}
                      style={({ pressed }) => [styles.savedRemove, pressed && styles.pressed]}
                    >
                      <Ionicons name="close" size={18} color={colors.textMuted} />
                    </Pressable>
                  </View>
                ))
              )}
            </ScrollView>
            <Pressable
              testID="saved-close"
              accessibilityRole="button"
              accessibilityLabel="만든 가게 닫기 버튼"
              onPress={() => setSavedOpen(false)}
              style={({ pressed }) => [styles.sheetClose, pressed && styles.pressed]}
            >
              <Text style={styles.sheetCloseText}>닫기</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* 14일 무료 체험 안내 시트 — 결제 버튼 없음, 안내만 한다 */}
      <Modal
        visible={trialOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setTrialOpen(false)}
      >
        <View style={styles.sheetBackdrop}>
          <Pressable
            style={styles.sheetDismiss}
            accessibilityLabel="이용 안내 닫기"
            onPress={() => setTrialOpen(false)}
          />
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) + 14 }]} testID="trial-sheet">
            <View style={styles.sheetGrabber} />
            <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
              <Text style={styles.sheetEyebrow}>{TRIAL_COPY.eyebrow}</Text>
              <Text style={styles.sheetTitle}>{TRIAL_COPY.title}</Text>
              <Text style={styles.sheetLead}>{TRIAL_COPY.lead}</Text>

              <View style={styles.sheetRule} />
              <Text style={styles.sheetBlockTitle}>{TRIAL_COPY.keepTitle}</Text>
              <Text style={styles.sheetBody}>{TRIAL_COPY.keepBody}</Text>
              <Text style={styles.sheetNote}>{TRIAL_COPY.keepNote}</Text>

              <View style={styles.sheetRule} />
              <View style={styles.sheetPlanHead}>
                <Text style={styles.sheetBlockTitle}>{TRIAL_COPY.planTitle}</Text>
                <Text style={styles.sheetPrice}>{TRIAL_COPY.planPrice}</Text>
              </View>
              {TRIAL_COPY.planItems.map((item, index) => (
                <View key={item} style={styles.sheetItemRow}>
                  <Text style={styles.sheetItemNo}>{`0${index + 1}`}</Text>
                  <Text style={styles.sheetItemText}>{item}</Text>
                </View>
              ))}
              <Text style={[styles.sheetNote, styles.sheetNoteSpaced]}>{TRIAL_COPY.note}</Text>
            </ScrollView>
            <Pressable
              testID="trial-close"
              accessibilityRole="button"
              accessibilityLabel="이용 안내 닫기 버튼"
              onPress={() => setTrialOpen(false)}
              style={({ pressed }) => [styles.sheetClose, pressed && styles.pressed]}
            >
              <Text style={styles.sheetCloseText}>{TRIAL_COPY.close}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },

  /* ── 01 / 03 ─────────────────────────────────────────────── */
  stepOneContent: { flexGrow: 1 },
  stepOneInner: { flex: 1 },
  stepOneBody: { paddingHorizontal: 28 },
  // v6.1.2 — 제목을 Noto Sans KR Bold로 바꾸고, 크기는 fitHeadlineSize가 폭·글씨 배율에 맞춰 정한다(최대 40).
  display: { ...v6Type.display, fontSize: 30, lineHeight: 38, letterSpacing: -0.8, marginTop: 18 },
  stepOneSubtitle: { ...v6Type.subtitle, marginTop: 12 },
  flowImage: { width: '100%', marginTop: 8 },
  flowLabels: { flexDirection: 'row', gap: 8, marginTop: 4 },
  flowLabel: {
    flex: 1,
    minHeight: 58,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: colors.band,
    borderWidth: 1,
    borderColor: colors.border,
  },
  flowNo: {
    width: 21,
    height: 21,
    borderRadius: 11,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flowNoText: { fontFamily: fonts.sansBold, fontSize: 12.5, lineHeight: 16, color: colors.onAccent },
  flowLabelText: { fontFamily: fonts.sansBold, fontSize: 13.5, letterSpacing: -0.2, color: colors.accent, maxWidth: '100%' },
  stepOneNotice: { marginTop: 8, fontFamily: fonts.sans, fontSize: 13.5, lineHeight: 20, color: colors.accent },
  // v6.1.2 — 본부장을 절대 위치로 띄우지 않고 세로 흐름 안에 둔다(글과 겹침 0).
  // minHeight 152 = 위 여유 22 + 캐릭터 108 + 아래 여유 22.
  airy: {
    flex: 1,
    minHeight: 152,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    paddingRight: 28,
  },
  directorOne: { marginTop: 22, marginBottom: 22 },
  band: {
    backgroundColor: colors.band,
    paddingTop: 34,
    paddingHorizontal: 28,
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
  primaryLabel: { ...v6Type.button, color: colors.onAccent },
  quietRow: {
    marginTop: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  quietBtn: { paddingVertical: 6, paddingHorizontal: 9 },
  quietText: v6Type.quiet,
  dot: { color: colors.textFaint, fontSize: 12, lineHeight: 16 },
  trialLine: {
    marginTop: 6,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  trialText: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    color: colors.textFaint,
  },
  trialDot: { fontFamily: fonts.sans, fontSize: 12, color: colors.textFaint },
  // v6.2.0 — Emil: 누르는 순간 0.97로 살짝 눌리는 촉감 피드백
  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },

  /* ── 시트 (만든 가게 · 무료 체험 안내) ────────────────────── */
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(50,42,34,0.42)' },
  sheetDismiss: { flex: 1 },
  sheet: {
    maxHeight: '90%',
    paddingHorizontal: 28,
    paddingTop: 10,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: colors.background,
  },
  sheetGrabber: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    marginBottom: 16,
  },
  sheetEyebrow: {
    fontFamily: fonts.sansBold,
    fontSize: 12.5,
    letterSpacing: 2.4,
    color: colors.textFaint,
  },
  sheetTitle: {
    fontFamily: fonts.sansBold,
    fontSize: 22,
    lineHeight: 31,
    letterSpacing: -0.4,
    color: colors.text,
    marginTop: 8,
  },
  sheetLead: {
    fontFamily: fonts.sans,
    fontSize: 15.5,
    lineHeight: 23.5,
    color: colors.textMuted,
    marginTop: 8,
  },
  sheetRule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.divider,
    marginVertical: 18,
  },
  sheetBlockTitle: {
    fontFamily: fonts.sansBold,
    fontSize: 15,
    letterSpacing: 0.2,
    color: colors.textMuted,
  },
  sheetBody: {
    fontFamily: fonts.sansBold,
    fontSize: 17,
    lineHeight: 25,
    color: colors.text,
    marginTop: 6,
  },
  sheetNote: {
    fontFamily: fonts.sans,
    fontSize: 14.5,
    lineHeight: 21,
    color: colors.textMuted,
    marginTop: 6,
  },
  sheetNoteSpaced: { marginTop: 18 },
  sheetPlanHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 6,
  },
  sheetPrice: { fontFamily: fonts.sansBold, fontSize: 19, letterSpacing: -0.3, color: colors.text },
  sheetItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  sheetItemNo: {
    width: 24,
    fontFamily: fonts.sansBold,
    fontSize: 14,
    letterSpacing: 0.4,
    color: colors.textMuted,
    paddingTop: 2,
  },
  sheetItemText: { flex: 1, fontFamily: fonts.sans, fontSize: 15.5, lineHeight: 23, color: colors.text },
  sheetClose: {
    marginTop: 18,
    minHeight: 56,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCloseText: { ...v6Type.button, fontSize: 18, color: colors.text },

  /* 만든 가게 목록 */
  savedTitle: {
    fontFamily: fonts.heading,
    fontSize: 26,
    lineHeight: 34,
    color: colors.text,
  },
  savedHint: {
    fontFamily: fonts.sans,
    fontSize: 14.5,
    lineHeight: 21,
    color: colors.textMuted,
    marginTop: 6,
  },
  savedList: { marginTop: 12 },
  savedEmpty: {
    fontFamily: fonts.sans,
    fontSize: 15.5,
    color: colors.textMuted,
    paddingVertical: 20,
  },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  savedMain: { flex: 1, gap: 2, paddingVertical: 4 },
  savedName: { fontFamily: fonts.sansBold, fontSize: 18, color: colors.text },
  savedMeta: { fontFamily: fonts.sans, fontSize: 14, color: colors.textMuted },
  savedEdit: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  savedEditText: { fontFamily: fonts.sansBold, fontSize: 14, color: colors.text },
  savedRemove: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
