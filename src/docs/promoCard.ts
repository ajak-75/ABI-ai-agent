/**
 * 가게 홍보 카드 이미지 (v4.2).
 *
 * 손님 문자·카톡에 같이 보낼 카드 한 장. 화면의 캔버스에서 직접 그려 PNG/JPEG
 * 로 뽑기 때문에 서버·외부 이미지가 필요 없고, 가게 정보가 바뀌면 그대로 다시
 * 그린다. 이 HTML은 숨은 WebView(앱) 또는 숨은 iframe(웹 미리보기)에서 실행되고,
 * 완성된 이미지를 아래 postMessage 규약으로 돌려준다.
 *
 *   { abi: 'promo-card', id, data: 'data:image/jpeg;base64,…' }
 */

export const PROMO_CARD_WIDTH = 1080;
export const PROMO_CARD_HEIGHT = 1350;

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
  /** 대표 사진 (data URL) — 없으면 글자만으로 만든 카드 */
  photo: string | null;
}

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Self-contained card renderer. `requestId` is echoed back so one hidden host can
 * serve several requests in a row without mixing up answers.
 */
export function promoCardHtml(data: PromoCardData, requestId: string): string {
  const payload = {
    requestId,
    width: PROMO_CARD_WIDTH,
    height: PROMO_CARD_HEIGHT,
    businessName: data.businessName.slice(0, 40),
    tagline: data.tagline.slice(0, 90),
    kicker: data.kicker.slice(0, 24),
    strengths: data.strengths.slice(0, 3).map((item) => item.slice(0, 40)),
    phone: data.phone.slice(0, 24),
    link: data.link.slice(0, 60),
    accent: data.accent,
    accentInk: data.accentInk,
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
  var FONT = '"Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", "Helvetica Neue", sans-serif';
  var PAD = 84;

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

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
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

  function drawCover(image) {
    var boxW = W, boxH = 700;
    var scale = Math.max(boxW / image.width, boxH / image.height);
    var drawW = image.width * scale;
    var drawH = image.height * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, boxW, boxH);
    ctx.clip();
    ctx.drawImage(image, (boxW - drawW) / 2, (boxH - drawH) / 2, drawW, drawH);
    ctx.restore();
  }

  function drawFrame() {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#EDEDE8';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, W - 56, H - 56);
  }

  function drawTextBlocks(hasPhoto) {
    var top = hasPhoto ? 700 : 0;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // 업종 + 짧은 액센트 선
    ctx.fillStyle = data.accent;
    ctx.fillRect(PAD, top + 96, 46, 3);
    ctx.fillStyle = data.accentInk;
    ctx.font = '700 24px ' + FONT;
    ctx.fillText(data.kicker.toUpperCase(), PAD, top + 152);

    // 상호
    var nameSize = hasPhoto ? 64 : 82;
    ctx.fillStyle = '#111111';
    ctx.font = '700 ' + nameSize + 'px ' + FONT;
    var nameLines = wrap(data.businessName, W - PAD * 2).slice(0, 2);
    var y = top + 152 + nameSize + 46;
    nameLines.forEach(function (line) {
      ctx.fillText(line, PAD, y);
      y += nameSize * 1.16;
    });

    // 한 줄 소개
    if (data.tagline) {
      ctx.fillStyle = '#4A4A52';
      ctx.font = '400 33px ' + FONT;
      y += 12;
      wrap(data.tagline, W - PAD * 2).slice(0, 3).forEach(function (line) {
        ctx.fillText(line, PAD, y);
        y += 33 * 1.5;
      });
    }

    // 핵심 강점 3
    if (data.strengths.length) {
      y += 34;
      ctx.strokeStyle = '#EFEFEB';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(PAD, y);
      ctx.lineTo(W - PAD, y);
      ctx.stroke();
      y += 34;

      data.strengths.forEach(function (item, index) {
        ctx.fillStyle = '#A1A1AA';
        ctx.font = '700 22px ' + FONT;
        ctx.fillText('0' + (index + 1), PAD, y + 26);
        ctx.fillStyle = '#111111';
        ctx.font = '500 30px ' + FONT;
        var lines = wrap(item, W - PAD * 2 - 78).slice(0, 2);
        lines.forEach(function (line, lineIndex) {
          ctx.fillText(line, PAD + 62, y + 26 + lineIndex * 40);
        });
        y += 26 + Math.max(1, lines.length) * 40 + 26;
      });
    }
  }

  function drawFooter() {
    var baseY = H - 196;
    ctx.strokeStyle = '#EFEFEB';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PAD, baseY);
    ctx.lineTo(W - PAD, baseY);
    ctx.stroke();

    if (data.phone) {
      ctx.fillStyle = '#111111';
      ctx.font = '700 40px ' + FONT;
      ctx.fillText(data.phone, PAD, baseY + 76);
    }
    if (data.link) {
      ctx.fillStyle = '#9A9AA0';
      ctx.font = '400 26px ' + FONT;
      ctx.fillText(data.link, PAD, baseY + 128);
    }
    ctx.fillStyle = '#C7C7CE';
    ctx.font = '700 22px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText('A B I', W - PAD, baseY + 76);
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
    drawFrame();
    if (data.photo) {
      var image = new Image();
      image.onload = function () {
        drawCover(image);
        drawTextBlocks(true);
        drawFooter();
        finish();
      };
      image.onerror = function () {
        drawTextBlocks(false);
        drawFooter();
        finish();
      };
      image.src = data.photo;
      return;
    }
    drawTextBlocks(false);
    drawFooter();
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
