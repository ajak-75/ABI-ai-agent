/**
 * 가게 홍보 카드 · 카톡 링크 미리보기 그림 (v5.9.5).
 *
 * 손님 문자·카톡에 같이 보낼 카드 한 장이자, `og:image`로 쓰이는 그림이다.
 * 카카오톡은 og:image를 가로 1.91:1로 **세로 정중앙을 잘라** 보여주기 때문에,
 * 세로 카드(1080×1350)는 가운데 빈 곳만 잘려 하얀 네모가 됐다. 그래서 카드는
 * 카톡 표준 비율 **1200×630**으로 그리고, 가운데에 상호·한 줄 소개를 크게 둔다.
 *
 * 배경은 생성된 매장 광고페이지와 같은 업종별 색(크림·아이보리·블랙·로즈), 얽은
 * 안쪽 프레임, 가운데 뒤의 은은한 인주빛 배경 타이포(v7.1 — 01 히어로와 같은 장치,
 * 상호 핵심어 지니·엄가네), 가운데 큰 상호명과 한 줄 소개. 사장님이
 * 올린 대표 사진이 있으면 사진 풀블리드 + 상호 오버레이로 바뀌고 배경 타이포는 그리지 않는다.
 *
 * 이 HTML은 숨은 WebView(앱) 또는 숨은 iframe(웹 미리보기)에서 실행되고,
 * 완성된 이미지를 아래 postMessage 규약으로 돌려준다.
 *
 *   { abi: 'promo-card', id, data: 'data:image/jpeg;base64,…' }
 */

import { extractBgWordmark, salesHeroPalette, salesToneFont } from './salesTemplate';
import type { SalesTone } from '../store/types';
/** 카카오톡·페이스북 링크 미리보기 표준 비율 (1.91:1). */
export const PROMO_CARD_WIDTH = 1200;
export const PROMO_CARD_HEIGHT = 630;

export interface PromoCardData {
  businessName: string;
  tagline: string;
  /** 업종 (매장·음식점 / 강사·클래스 …) */
  kicker: string;
  strengths: string[];
  phone: string;
  /** 손님에게 보일 짧은 주소 (abi-sites…/abcd1234) */
  link: string;
  accent: string;
  accentInk: string;
  /** 업종 색 — 광고페이지 히어로와 같은 크림·아이보리·블랙·로즈. */
  tone?: SalesTone;
  /** 대표 사진 (data URL) — 없으면 글자만으로 만든 카드 */
  photo: string | null;
}

/** Self-contained card renderer, 1200×630 (Kakao link preview ratio). */
export function promoCardHtml(data: PromoCardData, requestId: string): string {
  const tone: SalesTone = data.tone ?? 'store';
  const palette = salesHeroPalette(tone);
  const font = salesToneFont(tone);
  const payload = {
    requestId,
    width: PROMO_CARD_WIDTH,
    height: PROMO_CARD_HEIGHT,
    businessName: data.businessName.slice(0, 40),
    tagline: data.tagline.slice(0, 90),
    kicker: data.kicker.slice(0, 24),
    phone: data.phone.slice(0, 24),
    link: data.link.slice(0, 60),
    accent: data.accent,
    accentInk: data.accentInk,
    bg: palette.bg,
    ink: palette.ink,
    muted: palette.muted,
    line: palette.line,
    fontFamily: font.family,
    fontWeight: font.weight,
    // v7.1 — 01 히어로와 같은 핵심어(지니·엄가네). 비면 배경 타이포 없이 빈 한지로 둔다.
    bgWordmark: extractBgWordmark(data.businessName),
    photo: data.photo ?? null,
  };

  // JSON은 <script> 안에 들어가므로 <, >, & 를 이스케이프한다 — 상호에
  // '</script>'가 들어와도 캔버스 스크립트가 끊기지 않는다.
  const payloadJson = JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>ABI promo card</title>
<style>html,body{margin:0;padding:0;background:#fff}canvas{display:block}</style></head>
<body>
<canvas id="card" width="${PROMO_CARD_WIDTH}" height="${PROMO_CARD_HEIGHT}"></canvas>
<script>
(function () {
  var data = ${payloadJson};
  var W = data.width, H = data.height;
  var canvas = document.getElementById('card');
  var ctx = canvas.getContext('2d');
  var FONT = '"Apple SD Gothic Neo", "Pretendard", "Noto Sans KR", "Malgun Gothic", "Helvetica Neue", sans-serif';
  var SERIF = data.fontFamily + ', "Noto Serif KR", "Apple SD Gothic Neo", serif';
  var PAD = 74;

  function post(message) {
    var raw = JSON.stringify(message);
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      window.ReactNativeWebView.postMessage(raw);
    } else if (window.parent && window.parent !== window) {
      window.parent.postMessage(raw, '*');
    } else {
      window.__abiCard = raw;
    }
  }

  function wrap(text, maxWidth) {
    var chars = Array.from(text);
    var lines = [];
    var line = '';
    for (var i = 0; i < chars.length; i += 1) {
      var next = line + chars[i];
      if (ctx.measureText(next).width > maxWidth && line) {
        lines.push(line.replace(/\\s+$/, ''));
        line = chars[i] === ' ' ? '' : chars[i];
      } else {
        line = next;
      }
    }
    if (line) lines.push(line.replace(/\\s+$/, ''));
    return lines;
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBackground() {
    ctx.fillStyle = data.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = data.line;
    ctx.lineWidth = 2;
    ctx.strokeRect(30, 30, W - 60, H - 60);
  }

  /**
   * v7.1 — 01 광고페이지 히어로와 같은 장치. 상호 핵심어(지니·엄가네)를 카드 가운데
   * 뒤쪽에 아주 은은한 인주빛(rgba(158,43,32,0.09))으로 크게 깐다.
   * 예전 모서리의 흐린 첫 글자 워터마크(지)는 없앴다 — 글자 위에 걸쳐 얼룩처럼 보였다.
   */
  function drawBgWordmark() {
    var word = data.bgWordmark;
    if (!word) return;
    var n = Math.max(1, Array.from(word).length);
    // 01 히어로처럼 글자 수와 상관없이 전체 폭이 비슷하게 — 카드 폭의 66%, 한 글자 400px 상한.
    // 세로 가운데보다 살짝 위(H*0.47)에 두어 아래 전화·링크 줄(기준선 H-118)을 넘지 않는다.
    var size = Math.min(Math.round((W * 0.66) / n), 400);
    ctx.save();
    ctx.fillStyle = 'rgba(158, 43, 32, 0.09)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 ' + size + 'px ' + SERIF;
    ctx.fillText(word, W / 2, Math.round(H * 0.47));
    ctx.restore();
  }

  function drawPhoto(image) {
    var scale = Math.max(W / image.width, H / image.height);
    var drawW = image.width * scale;
    var drawH = image.height * scale;
    ctx.drawImage(image, (W - drawW) / 2, (H - drawH) / 2, drawW, drawH);
    // 사진 위에서도 상호가 읽히게 어두운 막을 한 겹.
    ctx.fillStyle = 'rgba(12, 12, 12, 0.44)';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 2;
    ctx.strokeRect(30, 30, W - 60, H - 60);
  }

  /** 가운데 정렬 — 상호와 한 줄 소개가 카톡 1.91:1 크롭 안에 꽉 차게. */
  function drawCenter(hasPhoto) {
    var ink = hasPhoto ? '#FFFFFF' : data.ink;
    var muted = hasPhoto ? 'rgba(255, 255, 255, 0.84)' : data.muted;
    var accent = hasPhoto ? 'rgba(255, 255, 255, 0.9)' : data.accent;
    var maxW = W - PAD * 2 - 60;
    var kickerSize = 21;
    var nameSize = 78;
    var tagSize = 27;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    ctx.font = '700 ' + nameSize + 'px ' + SERIF;
    var nameLines = wrap(data.businessName.trim() || ' ', maxW).slice(0, 2);
    ctx.font = '400 ' + tagSize + 'px ' + FONT;
    var tagLines = data.tagline.trim() ? wrap(data.tagline.trim(), maxW).slice(0, 2) : [];

    var nameLineH = nameSize * 1.16;
    var tagLineH = tagSize * 1.5;
    var blockH =
      3 + 22 + kickerSize + 22 + nameLines.length * nameLineH + (tagLines.length ? 16 + tagLines.length * tagLineH : 0);
    // 아래 전화·링크 줄과 겹치지 않게 위로 조금 올린다.
    var y = Math.max(74, (H - 120 - blockH) / 2);

    ctx.fillStyle = accent;
    ctx.fillRect(W / 2 - 26, y, 52, 3);
    y += 3 + 22;

    ctx.fillStyle = hasPhoto ? 'rgba(255, 255, 255, 0.9)' : data.muted;
    ctx.font = '700 ' + kickerSize + 'px ' + FONT;
    ctx.fillText(data.kicker.replace(/\\s*·\\s*/g, '  ·  '), W / 2, y);
    y += kickerSize + 22;

    ctx.fillStyle = ink;
    ctx.font = '700 ' + nameSize + 'px ' + SERIF;
    nameLines.forEach(function (line) {
      ctx.fillText(line, W / 2, y);
      y += nameLineH;
    });

    if (tagLines.length) {
      y += 16;
      ctx.fillStyle = muted;
      ctx.font = '400 ' + tagSize + 'px ' + FONT;
      tagLines.forEach(function (line) {
        ctx.fillText(line, W / 2, y);
        y += tagLineH;
      });
    }
  }

  function drawFooter(hasPhoto) {
    var ink = hasPhoto ? '#FFFFFF' : data.ink;
    var muted = hasPhoto ? 'rgba(255, 255, 255, 0.72)' : data.muted;
    var line = hasPhoto ? 'rgba(255, 255, 255, 0.28)' : data.line;
    var baseY = H - 118;

    ctx.strokeStyle = line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PAD, baseY);
    ctx.lineTo(W - PAD, baseY);
    ctx.stroke();

    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    if (data.phone) {
      ctx.fillStyle = ink;
      ctx.font = '700 30px ' + FONT;
      ctx.fillText(data.phone, PAD, baseY + 58);
    }

    ctx.textAlign = 'right';
    if (data.link) {
      ctx.fillStyle = muted;
      ctx.font = '400 22px ' + FONT;
      ctx.fillText(data.link, W - PAD, baseY + 56);
    }
    ctx.fillStyle = muted;
    ctx.font = '700 17px ' + FONT;
    ctx.fillText('A B I', W - PAD, baseY + 22);
    ctx.textAlign = 'left';
  }

  function finish() {
    var dataUrl;
    try {
      dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    } catch (error) {
      post({ abi: 'promo-card', id: data.requestId, error: 'canvas' });
      return;
    }
    post({ abi: 'promo-card', id: data.requestId, data: dataUrl });
  }

  function render() {
    drawBackground();
    if (data.photo) {
      var image = new Image();
      image.onload = function () {
        drawPhoto(image);
        drawCenter(true);
        drawFooter(true);
        finish();
      };
      image.onerror = function () {
        drawBgWordmark();
        drawCenter(false);
        drawFooter(false);
        finish();
      };
      image.src = data.photo;
      return;
    }
    drawBgWordmark();
    drawCenter(false);
    drawFooter(false);
    finish();
  }

  // 웹폰트가 늦게 준비되면 글자 폭이 달라지므로 준비를 한 번 기다린다.
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(render).catch(render);
  } else {
    render();
  }
})();
</script>
</body></html>`;
}
