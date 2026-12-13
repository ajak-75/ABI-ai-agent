/**
 * 홍보 카드 캡처 (웹 미리보기).
 *
 * react-native-webview는 네이티브 전용이라, 브라우저에서는 같은 카드 HTML을
 * 숨은 iframe에서 실행하고 postMessage로 이미지를 받는다. 앱과 똑같은 캔버스
 * 코드가 돌기 때문에 미리보기 검증이 실제 카드와 같다.
 */

import { promoCardHtml } from '../../docs/promoCard';
import type { PromoCardData } from '../../docs/promoCard';

let seed = 0;

export function renderPromoCard(data: PromoCardData): Promise<string | null> {
  if (typeof document === 'undefined') return Promise.resolve(null);

  return new Promise((resolve) => {
    seed += 1;
    const id = `card-${seed}`;
    const frame = document.createElement('iframe');
    frame.title = 'abi-promo-card';
    frame.setAttribute('data-testid', 'promo-card-frame');
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    frame.style.cssText =
      'position:fixed;left:-10px;top:-10px;width:2px;height:2px;opacity:0;border:0;';

    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      clearTimeout(timer);
      frame.remove();
    };

    const onMessage = (event: MessageEvent) => {
      const raw = typeof event.data === 'string' ? event.data : '';
      if (!raw) return;
      let payload: { abi?: string; id?: string; data?: string } | null = null;
      try {
        payload = JSON.parse(raw) as { abi?: string; id?: string; data?: string };
      } catch {
        return;
      }
      if (!payload || payload.abi !== 'promo-card' || payload.id !== id) return;
      cleanup();
      resolve(typeof payload.data === 'string' ? payload.data : null);
    };

    const timer = setTimeout(() => {
      cleanup();
      resolve(null);
    }, 20000);

    window.addEventListener('message', onMessage);
    frame.srcdoc = promoCardHtml(data, id);
    document.body.appendChild(frame);
  });
}

export function PromoCardHost() {
  return null;
}
