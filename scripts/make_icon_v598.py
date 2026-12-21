#!/usr/bin/env python3
"""ABI v5.9.8 — 새 `A·BI` 아이콘 (딥 네이비 + 샴페인 골드) 에셋 생성.

소스: downloads/abi-icon-navy-gold-dot.png (1024×1024 RGB)
  · 흰 바탕 위에 딥 네이비 둥근 판 + 샴페인 골드 3D `A·BI` 글자.

이번 판 원칙 (2026-12-21):
  · 안드로이드 홈 화면에서 흰 테두리 없이 꽉 차 보이게 — 모든 에셋의 바탕은
    소스에서 실측한 딥 네이비 그라디언트(#1C2B41 → #162235).
  · adaptive-icon foreground: 투명 바탕 + 골드 글자만. 66% safe zone(676px) 안에
    글자 상자(폭 600px)가 들어가 어떤 런처 마스크에서도 잘림 0px.
  · 글자는 소스에서 '골드기(goldness)'로 알파를 뽑고, 네이비 배경을 언믹싱해
    새 바탕 위에서도 후광 없이 얹는다.
  · 결과:
      assets/icon.png                    1024  레거시·스토어 아이콘 (네이비 + 글자)
      assets/adaptive-icon.png           1024  안드로이드 foreground (투명 + 글자)
      assets/android-icon-foreground.png  512  같은 구성
      assets/android-icon-background.png  512  단색 딥 네이비 #1C2B41
      assets/android-icon-monochrome.png 1024  테마 아이콘 실루엣
      assets/splash-icon.png             1024  스플래시 (투명 + 글자, 크게)
      assets/favicon.png                   96  파비콘

사용: python3 scripts/make_icon_v598.py
"""
import os

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_CANDIDATES = [
    os.path.join(ROOT, ".scratch", "abi-icon-navy-gold-dot.png"),
    "/workspace/downloads/abi-icon-navy-gold-dot.png",
]
SRC = next((path for path in SRC_CANDIDATES if os.path.exists(path)), SRC_CANDIDATES[-1])

ASSETS = os.path.join(ROOT, "assets")

# 소스 실측 색 — 왼쪽 위 #1C2B41 → 오른쪽 아래 #162235 (둘 다 소스 픽셀에서 뽑은 값)
NAVY_LIGHT = (28, 43, 65)   # #1C2B41
NAVY_DARK = (22, 34, 53)    # #162235
FLAT_NAVY = (28, 43, 65)

src = Image.open(SRC).convert("RGB")
W, H = src.size
arr = np.asarray(src).astype(np.float32)

# ── 1. 골드 글자 추출 ────────────────────────────────────────────────────
# 글자 상자 (실측): x 252..767, y 403..619 — 둘레 여유 24px를 두고 자른다.
L, T, R, B = 228, 379, 792, 644
roi = arr[T:B, L:R]

# 골드기 = 빨강이 파랑보다 얼마나 큰가. 네이비 배경은 음수, 골드는 크게 양수.
goldness = roi[:, :, 0] - roi[:, :, 2]
# 부드러운 알파: -8 이하는 0, 30 이상은 1 (가장자리·어두운 베벨까지 포함)
alpha = np.clip((goldness + 8.0) / 38.0, 0.0, 1.0)
# 아주 낮은 알파의 바탕 얼룩은 버린다
alpha[alpha < 0.06] = 0.0

# 배경(네이비) 색 추정: 알파가 낮은 픽셀만으로 큰 가우시안 블러 → 국소 네이비
bg_mask = (alpha < 0.05).astype(np.float32)
bg_num = np.stack(
    [np.asarray(Image.fromarray((roi[:, :, c] * bg_mask).astype(np.uint8)).filter(ImageFilter.GaussianBlur(18)), dtype=np.float32)
     for c in range(3)],
    axis=2,
)
bg_den = np.asarray(Image.fromarray((bg_mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(18)), dtype=np.float32) / 255.0
local_bg = np.clip(bg_num / np.maximum(bg_den[..., None], 1e-3), 0, 255)

# 언믹싱: C = a*F + (1-a)*BG  →  F = (C - (1-a)*BG) / a
safe_a = np.maximum(alpha, 1e-3)[..., None]
fore = np.clip((roi - local_bg * (1.0 - alpha[..., None])) / safe_a, 0, 255)

# 글자 가장자리 부드럽게 (아주 약하게)
alpha_img = Image.fromarray((alpha * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(0.6))
alpha_np = np.asarray(alpha_img, dtype=np.float32) / 255.0
alpha_np[alpha_np < 0.04] = 0.0

rgba = np.dstack([fore, alpha_np * 255.0]).astype(np.uint8)
letters_full = Image.fromarray(rgba, "RGBA")

# 내용 상자로 바짝 자른다
bbox = Image.fromarray((alpha_np * 255).astype(np.uint8), "L").point(lambda v: 255 if v > 10 else 0).getbbox()
letters = letters_full.crop(bbox)
lw, lh = letters.size
print("source", src.size, "| letters bbox", bbox, "| size", letters.size, "| ratio %.3f" % (lw / lh))


def navy_gradient(size: int) -> Image.Image:
    """왼쪽 위 #1C2B41 → 오른쪽 아래 #162235 대각선 그라디언트."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    t = (xx + yy) / (2.0 * (size - 1))
    # 가운데가 살짝 더 진하게 (소스 판의 은은한 광택)
    t = np.clip(t, 0, 1)[..., None]
    light = np.array(NAVY_LIGHT, dtype=np.float32)
    dark = np.array(NAVY_DARK, dtype=np.float32)
    rgb = light * (1 - t) + dark * t
    return Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB")


def scaled_letters(target_width: int) -> Image.Image:
    ratio = target_width / lw
    return letters.resize((target_width, max(1, int(round(lh * ratio)))), Image.LANCZOS)


def compose(size: int, width_ratio: float, background: bool) -> Image.Image:
    """글자를 가운데에 얹는다. background=True면 딥 네이비 그라디언트 바탕."""
    layer = scaled_letters(int(round(size * width_ratio)))
    if background:
        out = navy_gradient(size).convert("RGBA")
    else:
        out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.alpha_composite(layer, ((size - layer.width) // 2, (size - layer.height) // 2))
    return out


# ── 2. 결과물 ─────────────────────────────────────────────────────────────
# 레거시·스토어 아이콘: 꽉 찬 딥 네이비 + 글자 60% (사방 여백 충분, 흰 테두리 0)
compose(1024, 0.60, True).convert("RGB").save(os.path.join(ASSETS, "icon.png"))

# adaptive foreground: 투명 + 글자 58.6% (600px < 66% safe zone 676px)
compose(1024, 600 / 1024, False).save(os.path.join(ASSETS, "adaptive-icon.png"))
compose(512, 600 / 1024, False).save(os.path.join(ASSETS, "android-icon-foreground.png"))

# adaptive background: 단색 딥 네이비
Image.new("RGBA", (512, 512), FLAT_NAVY + (255,)).save(os.path.join(ASSETS, "android-icon-background.png"))

# 테마 아이콘(단색 실루엣) — 글자 알파만
mono_layer = scaled_letters(int(1024 * 600 / 1024))
solid = Image.new("RGBA", mono_layer.size, (0, 0, 0, 255))
solid.putalpha(mono_layer.split()[-1])
mono = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
mono.alpha_composite(solid, ((1024 - mono_layer.width) // 2, (1024 - mono_layer.height) // 2))
mono.save(os.path.join(ASSETS, "android-icon-monochrome.png"))

# 스플래시: 투명 + 글자 크게(82%) — app.json 스플래시 바탕을 딥 네이비 #162235로
compose(1024, 0.82, False).save(os.path.join(ASSETS, "splash-icon.png"))

# 파비콘: 네이비 + 글자 62%
compose(96, 0.62, True).convert("RGB").save(os.path.join(ASSETS, "favicon.png"))

# ── 3. 검증 출력 ──────────────────────────────────────────────────────────
fg = Image.open(os.path.join(ASSETS, "adaptive-icon.png"))
fg_alpha = np.asarray(fg.split()[-1])
ys, xs = np.where(fg_alpha > 20)
safe = 1024 * 0.66
print("adaptive letters bbox: x %d..%d (w %d)  y %d..%d (h %d)" % (xs.min(), xs.max(), xs.max() - xs.min() + 1, ys.min(), ys.max(), ys.max() - ys.min() + 1))
print("safe zone 66%%: %.1f px | letters width %d (%.1f%%) | clipped %d px" % (
    safe, xs.max() - xs.min() + 1, (xs.max() - xs.min() + 1) / 1024 * 100,
    max(0, (512 - xs.min()) - int(safe / 2)) + max(0, (xs.max() - 512) - int(safe / 2)),
))

icon = np.asarray(Image.open(os.path.join(ASSETS, "icon.png")).convert("RGB"))
corners = [tuple(int(v) for v in icon[y, x]) for x, y in [(0, 0), (1023, 0), (0, 1023), (1023, 1023)]]
print("icon corner colours:", corners)
whiteish = int(((icon.min(axis=2) > 235)).sum())
print("icon near-white pixels:", whiteish)
print("done")
