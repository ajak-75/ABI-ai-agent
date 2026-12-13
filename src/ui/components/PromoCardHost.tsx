/**
 * 홍보 카드 캡처 호스트 (Android/iOS).
 *
 * 화면에 보이지 않는 WebView 하나가 카드 캔버스를 실행하고, 완성된 이미지를
 * postMessage로 돌려준다. 캡처를 요청하는 쪽은 `renderPromoCard()`만 부르면 되고,
 * 호스트는 App 루트에 한 번만 달아 둔다.
 */

import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { promoCardHtml } from '../../docs/promoCard';
import type { PromoCardData } from '../../docs/promoCard';

type Resolver = (value: string | null) => void;

let mountHost: ((html: string | null) => void) | null = null;
const waiters = new Map<string, Resolver>();
let seed = 0;

export function renderPromoCard(data: PromoCardData): Promise<string | null> {
  return new Promise((resolve) => {
    if (!mountHost) {
      resolve(null);
      return;
    }
    seed += 1;
    const id = `card-${seed}`;
    const timer = setTimeout(() => {
      waiters.delete(id);
      resolve(null);
    }, 20000);
    waiters.set(id, (value) => {
      clearTimeout(timer);
      resolve(value);
    });
    mountHost(promoCardHtml(data, id));
  });
}

export function PromoCardHost() {
  const [html, setHtml] = useState<string | null>(null);

  useEffect(() => {
    mountHost = setHtml;
    return () => {
      mountHost = null;
    };
  }, []);

  if (!html) return null;

  return (
    <View style={styles.host} pointerEvents="none">
      <WebView
        source={{ html, baseUrl: 'https://abi.local/' }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled={false}
        allowFileAccess={false}
        mixedContentMode="never"
        style={styles.web}
        onMessage={(event) => {
          try {
            const payload = JSON.parse(event.nativeEvent.data) as {
              abi?: string;
              id?: string;
              data?: string;
            };
            if (payload.abi !== 'promo-card' || !payload.id) return;
            const resolver = waiters.get(payload.id);
            if (!resolver) return;
            waiters.delete(payload.id);
            resolver(typeof payload.data === 'string' ? payload.data : null);
          } catch {
            // Not our message — a page script may post other things.
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 0, top: 0, width: 2, height: 2, opacity: 0 },
  web: { width: 2, height: 2, backgroundColor: 'transparent' },
});
