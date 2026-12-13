import { forwardRef, useImperativeHandle, useRef } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { WebViewMessageEvent } from 'react-native-webview';
import { sharePngDataUrl } from './export';
import type { ExportResult } from './export';
import { salesCardCanvasScript, salesCardData } from './salesTemplate';
import type { HomepageTheme, SalesCopy, SalesSiteInput } from './salesTemplate';

/**
 * 대표 이미지 카드(PNG) 캡처 (발견 9).
 *
 * 기존 의존성에는 화면 캡처(react-native-view-shot)가 없고 expo-print는
 * PDF만 만든다. 그래서 숨은 WebView 안에서 캔버스에 카드를 직접 그려
 * PNG data URL로 받는다. 한글 글꼴은 기기 시스템 글꼴을 쓰므로 별도
 * 폰트 파일이 필요 없고, 연락처는 기기 밖으로 나가지 않는다.
 *
 * 사용법 (UI):
 *   const cardRef = useRef<SalesCardCaptureHandle>(null);
 *   ...
 *   <SalesCardCapture ref={cardRef} />
 *   // [사진 카드 공유] 버튼
 *   await cardRef.current?.captureAndShare(input, copy);
 *   // [HTML 파일 공유] 버튼은 기존 shareHtmlFile 그대로 (버튼 분리).
 *
 * 한계: WebView가 마운트돼 있어야 하고, 첫 캡처는 WebView 로딩만큼
 * 늦을 수 있다. 실패하면 shareSalesCardPdf(export.ts)로 폴백할 수 있다.
 */

export interface SalesCardCaptureHandle {
  /** PNG data URL을 만든다. 실패하면 reject. */
  capture: (input: SalesSiteInput, copy?: SalesCopy, palette?: HomepageTheme) => Promise<string>;
  /** 만들어서 바로 사진으로 공유한다. */
  captureAndShare: (input: SalesSiteInput, copy?: SalesCopy) => Promise<ExportResult>;
}

interface PendingCapture {
  id: number;
  resolve: (dataUrl: string) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

const CAPTURE_TIMEOUT_MS = 8000;

export const SalesCardCapture = forwardRef<SalesCardCaptureHandle>(
  function SalesCardCapture(_props, ref) {
    const webViewRef = useRef<any>(null);
    const pendingRef = useRef<PendingCapture | null>(null);
    const sequenceRef = useRef(0);
    const readyRef = useRef(false);
    const queuedRef = useRef<Array<() => void>>([]);

    const runCapture = (
      input: SalesSiteInput,
      copy?: SalesCopy,
      palette?: HomepageTheme
    ): Promise<string> =>
      new Promise<string>((resolve, reject) => {
        if (pendingRef.current) {
          reject(new Error('사진 카드를 만드는 중입니다. 잠시 후 다시 눌러 주세요.'));
          return;
        }
        const id = ++sequenceRef.current;
        const timer = setTimeout(() => {
          if (pendingRef.current?.id === id) pendingRef.current = null;
          reject(new Error('사진 카드를 만드는 데 시간이 오래 걸립니다.'));
        }, CAPTURE_TIMEOUT_MS);
        pendingRef.current = { id, resolve, reject, timer };
        const script = salesCardCanvasScript(salesCardData(input, copy, palette));
        webViewRef.current?.injectJavaScript(
          `(function(){try{var url=${script};` +
            `window.ReactNativeWebView.postMessage(JSON.stringify({id:${id},dataUrl:url}));` +
            `}catch(e){window.ReactNativeWebView.postMessage(JSON.stringify({id:${id},error:String(e&&e.message||e)}));}})();true;`
        );
      });

    const capture = (
      input: SalesSiteInput,
      copy?: SalesCopy,
      palette?: HomepageTheme
    ): Promise<string> => {
      if (readyRef.current) return runCapture(input, copy, palette);
      return new Promise<string>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error('사진 카드 준비가 늦어지고 있습니다. 다시 눌러 주세요.')),
          CAPTURE_TIMEOUT_MS
        );
        queuedRef.current.push(() => {
          clearTimeout(timer);
          runCapture(input, copy, palette).then(resolve, reject);
        });
      });
    };

    useImperativeHandle(ref, () => ({
      capture,
      captureAndShare: async (input, copy) => {
        try {
          const dataUrl = await capture(input, copy);
          const name = input.businessName.trim() || '내 가게';
          return await sharePngDataUrl(dataUrl, `${name} 카드`, `${name} 대표 카드`);
        } catch (caught) {
          return {
            ok: false,
            message:
              caught instanceof Error ? caught.message : '사진 카드를 만들지 못했습니다.',
          };
        }
      },
    }));

    const onMessage = (event: WebViewMessageEvent) => {
      const pending = pendingRef.current;
      if (!pending) return;
      try {
        const payload = JSON.parse(event.nativeEvent.data) as {
          id?: number;
          dataUrl?: string;
          error?: string;
        };
        if (payload.id !== pending.id) return;
        pendingRef.current = null;
        clearTimeout(pending.timer);
        if (payload.dataUrl) pending.resolve(payload.dataUrl);
        else pending.reject(new Error(payload.error || '사진 카드를 만들지 못했습니다.'));
      } catch {
        pendingRef.current = null;
        clearTimeout(pending.timer);
        pending.reject(new Error('사진 카드를 만들지 못했습니다.'));
      }
    };

    const onLoadEnd = () => {
      readyRef.current = true;
      const queued = queuedRef.current;
      queuedRef.current = [];
      queued.forEach((run) => run());
    };

    return (
      <View
        pointerEvents="none"
        style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }}
      >
        <WebView
          ref={webViewRef}
          source={{ html: '<!DOCTYPE html><html><body></body></html>' }}
          onMessage={onMessage}
          onLoadEnd={onLoadEnd}
          javaScriptEnabled
          originWhitelist={['*']}
        />
      </View>
    );
  }
);
