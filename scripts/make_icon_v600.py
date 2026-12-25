#!/usr/bin/env python3
"""ABI v6.0 — 통일 `A·BI` 아이콘 (#1D608B 슬레이트 블루 + 샴페인 골드) 에셋 생성.

소스: downloads/abi-icon-navy-gold-dot.png (1024×1024 RGB, 흰 바탕 위 둥근 판 + 골드 3D A·BI)
승인된 v6 프리뷰 아이콘(work/abi-v6-preview/assets/abi-icon-unified-512.png)과 같은 변환:
  · 네이비(#1C2B41 계열) 픽셀만 (−9, +43, +66) 만큼 올려 슬레이트 블루 #1D608B 계열로.
  · 골드 글자는 손대지 않는다.
  · 흰 바탕은 가장자리에서 연결된 것만 투명으로(둥근 모서리 유지), 경계는 흰색 언믹싱.

결과물:
  assets/icon.png                    1024  레거시·스토어 아이콘 (둥근 판 + 골드 글자)
  assets/adaptive-icon.png           1024  안드로이드 foreground (투명 + 글자 600px = 66% 안전 영역 안)
  assets/android-icon-foreground.png 512  같은 구성
  assets/android-icon-background.png 512  단색 #1D608B
  assets/android-icon-monochrome.png 1024 테마 아이콘 실루엣 (글자 알파만)
  assets/splash-icon.png             1024 스플래시 (둥근 판 그대로 — 바탕 #FCF9F2)
  assets/favicon.png                   96 파비콘
  downloads/abi-v600-icon-preview.png     검수용 (원형·스쿼클 마스크에서 잘림 0 확인)

사용: python3 scripts/make_icon_v600.py
"""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_CANDIDATES = [
    "/workspace/downloads/abi-icon-navy-gold-dot.png",
    os.path.join(ROOT, ".scratch", "abi-icon-navy-gold-dot.png"),
]
SRC = next((path for path in SRC_CANDIDATES if os.path.exists(path)), SRC_CANDIDATES[-1])
ASSETS = os.path.join(ROOT, "assets")

BLUE = (29, 96, 139)        # #1D608B — 통일 CTA·아이콘 바탕
SHIFT = np.array([-9, 43, 66], np.float32)   # navy → #1D608B (프리뷰 아이콘과 같은 값)

rgb = np.asarray(Image.open(SRC).convert("RGB")).astype(np.float32)
H, W, _ = rgb.shape

# ── 1. 흰 바탕 → 투명 (가장자리와 연결된 것만) ─────────────────────────────
mn = rgb.min(axis=2)
cand = mn >= 238.0
lab, _n = ndimage.label(cand, structure=np.ones((3, 3), int))
border = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
border = border[border > 0]
bg = np.isin(lab, border)
fg = ~bg

# ── 2. 네이비 → #1D608B (골드 글자는 그대로) ──────────────────────────────
out = rgb.copy()
navy = fg & ((rgb[..., 2] - rgb[..., 0]) > 4)
out[navy] = np.clip(rgb[navy] + SHIFT, 0, 255)

# 경계 페더: 거리 기반 알파 + 흰색 언믹싱
dist = ndimage.distance_transform_edt(fg)
band = fg & (dist <= 2.0)
a = np.clip(dist / 2.0, 0.0, 1.0)
for c in range(3):
    out[..., c] = np.where(band, np.clip((out[..., c] - (1 - a) * 255) / np.maximum(a, 1e-3), 0, 255), out[..., c])
alpha = np.where(band, a * 255.0, np.where(bg, 0.0, 255.0)).astype(np.float32)

ys, xs = np.where(alpha > 8)
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
squircle = np.dstack([out[y0:y1 + 1, x0:x1 + 1], alpha[y0:y1 + 1, x0:x1 + 1]]).astype(np.float32)
print("squircle crop", squircle.shape[1], squircle.shape[0])


def resize_rgba(arr, size):
    """Premultiplied Lanczos resize — 투명 가장자리에 검은 테두리가 끼지 않는다."""
    al = arr[..., 3:4] / 255.0
    pm = arr[..., :3] * al
    chans = [
        np.asarray(Image.fromarray(pm[..., i].astype(np.float32), mode="F").resize((size, size), Image.LANCZOS), dtype=np.float32)
        for i in range(3)
    ]
    ar = np.clip(
        np.asarray(Image.fromarray(al[..., 0].astype(np.float32), mode="F").resize((size, size), Image.LANCZOS), dtype=np.float32),
        0.0, 1.0,
    )
    rgb_out = np.where(ar[..., None] > 1e-4, np.stack(chans, -1) / np.maximum(ar[..., None], 1e-6), 0.0)
    return np.dstack([np.clip(rgb_out, 0, 255), ar * 255])


def squircle_master(size, fill_ratio=0.9375):
    content = int(round(size * fill_ratio))
    cr = resize_rgba(squircle, content)
    master = np.zeros((size, size, 4), np.float32)
    off = (size - content) // 2
    master[off:off + content, off:off + content] = cr
    return master


def to_img(arr):
    return Image.fromarray(np.clip(np.rint(arr), 0, 255).astype(np.uint8), "RGBA")


# ── 3. 골드 글자만 떼어내기 (adaptive foreground · monochrome · 레거시 아이콘 용) ──
# 글자 상자 (v5.9.8에서 실측): 원본 1024 기준 x 252..767, y 403..619 — 여유 24px.
L, T, R, B = 228, 379, 792, 644
roi = out[T:B, L:R]          # 이미 네이비→#1D608B로 바꾼 원본 (경계 포함)
goldness = roi[..., 0] - roi[..., 2]
la = np.clip((goldness + 8.0) / 38.0, 0.0, 1.0)
la[la < 0.06] = 0.0
# 글자 상자 밖(모서리 베벨 등)의 밝은 테두리 조각은 버린다 — 가운데 큰 글자 덩어리만 남김
glyph_mask = la > 0.06
lab_g, n_g = ndimage.label(glyph_mask, structure=np.ones((3, 3), int))
if n_g > 0:
    sizes = ndimage.sum(glyph_mask, lab_g, index=np.arange(1, n_g + 1))
    keep_ids = [i + 1 for i, size in enumerate(sizes) if size >= 400]  # 글자 획 크기 이상만
    keep = np.isin(lab_g, keep_ids)
    keep = ndimage.binary_dilation(keep, iterations=3)
    la = np.where(keep, la, 0.0)
bg_mask = (la < 0.05).astype(np.float32)
bg_num = np.stack(
    [np.asarray(Image.fromarray((roi[..., c] * bg_mask).astype(np.uint8)).filter(ImageFilter.GaussianBlur(18)), dtype=np.float32) for c in range(3)],
    axis=2,
)
bg_den = np.asarray(Image.fromarray((bg_mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(18)), dtype=np.float32) / 255.0
local_bg = np.clip(bg_num / np.maximum(bg_den[..., None], 1e-3), 0, 255)
safe_a = np.maximum(la, 1e-3)[..., None]
fore = np.clip((roi - local_bg * (1.0 - la[..., None])) / safe_a, 0, 255)
la_img = Image.fromarray((la * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(0.6))
la_np = np.asarray(la_img, dtype=np.float32) / 255.0
la_np[la_np < 0.04] = 0.0
letters_full = Image.fromarray(np.dstack([fore, la_np * 255.0]).astype(np.uint8), "RGBA")
bbox = Image.fromarray((la_np * 255).astype(np.uint8), "L").point(lambda v: 255 if v > 10 else 0).getbbox()
letters = letters_full.crop(bbox)
lw, lh = letters.size
ratio = lw / lh
print("gold letters bbox", bbox, "size", letters.size, "ratio %.3f" % ratio)


def letters_layer(size, target_width):
    """투명 캔버스 가운데에 글자(폭 target_width)를 얹는다."""
    h = max(1, int(round(target_width / ratio)))
    layer = letters.resize((target_width, h), Image.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.alpha_composite(layer, ((size - target_width) // 2, (size - h) // 2))
    return canvas


def blue_gradient(size):
    """왼쪽 위 밝은 #1D608B → 오른쪽 아래 진한 #185176 대각선 그라디언트 (원본 판의 은은한 광택)."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    t = ((xx + yy) / (2.0 * (size - 1)))[..., None]
    light = np.array([36, 106, 150], np.float32)
    dark = np.array([19, 80, 117], np.float32)
    rgb_g = light * (1 - t) + dark * t
    return Image.fromarray(np.clip(rgb_g, 0, 255).astype(np.uint8), "RGB")


# ── 4. 결과물 ────────────────────────────────────────────────────────────
# 레거시·스토어 아이콘: 꽉 찬 #1D608B 그라디언트 + 글자 60% (투명 모서리 없음)
legacy = blue_gradient(1024).convert("RGBA")
legacy.alpha_composite(letters_layer(1024, int(round(1024 * 0.60))))
legacy.convert("RGB").save(os.path.join(ASSETS, "icon.png"))

# 스플래시: 프리뷰와 같은 둥근 판 그대로 (바탕 #FCF9F2 위에 220dp)
to_img(squircle_master(1024)).save(os.path.join(ASSETS, "splash-icon.png"))

# 파비콘: 둥근 판 96
squircle_96 = to_img(squircle_master(96))
fav = Image.new("RGBA", (96, 96), BLUE + (255,))
fav.alpha_composite(squircle_96)
fav.convert("RGB").save(os.path.join(ASSETS, "favicon.png"))

# adaptive foreground: 글자 폭 600px(58.6%) — 66% 안전 영역(676px) 안
letters_layer(1024, 600).save(os.path.join(ASSETS, "adaptive-icon.png"))
letters_layer(512, 300).save(os.path.join(ASSETS, "android-icon-foreground.png"))
Image.new("RGBA", (512, 512), BLUE + (255,)).save(os.path.join(ASSETS, "android-icon-background.png"))

# 테마 아이콘(단색 실루엣) — 글자 알파만
mono_layer = letters_layer(1024, 600)
solid = Image.new("RGBA", mono_layer.size, (0, 0, 0, 255))
solid.putalpha(mono_layer.split()[-1])
mono = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
mono.alpha_composite(solid)
mono.save(os.path.join(ASSETS, "android-icon-monochrome.png"))

# ── 5. 검증 출력 ──────────────────────────────────────────────────────────
fg_img = Image.open(os.path.join(ASSETS, "adaptive-icon.png"))
al = np.asarray(fg_img.split()[-1])
ys2, xs2 = np.where(al > 20)
safe = 1024 * 0.66
print("adaptive letters bbox: x %d..%d (w %d)  y %d..%d (h %d)" % (
    xs2.min(), xs2.max(), xs2.max() - xs2.min() + 1, ys2.min(), ys2.max(), ys2.max() - ys2.min() + 1))
print("safe zone 66%%: %.1f px | letters width %d (%.1f%%) | clipped %d px" % (
    safe, xs2.max() - xs2.min() + 1, (xs2.max() - xs2.min() + 1) / 1024 * 100,
    max(0, (512 - xs2.min()) - int(safe / 2)) + max(0, (xs2.max() - 512) - int(safe / 2))))

icon = np.asarray(Image.open(os.path.join(ASSETS, "icon.png")).convert("RGB"))
corners = [tuple(int(v) for v in icon[y, x]) for x, y in [(0, 0), (1023, 0), (0, 1023), (1023, 1023)]]
print("icon corner colours:", corners, "| centre:", tuple(int(v) for v in icon[512, 512]))

# 검수 시트 — 홈 화면 마스크(원형·스쿼클·사각)에서 잘림 확인
preview = Image.new("RGB", (1180, 300), (252, 249, 242))
d = ImageDraw.Draw(preview)
adaptive_full = Image.new("RGBA", (1024, 1024), BLUE + (255,))
adaptive_full.alpha_composite(letters_layer(1024, 600))
for i, (label, src_img) in enumerate([("adaptive (#1D608B bg + letters 600px)", adaptive_full),
                                      ("legacy icon.png (full-bleed)", Image.open(os.path.join(ASSETS, "icon.png")).convert("RGBA"))]):
    for j, mask in enumerate(["circle", "squircle", "square"]):
        tile = src_img.resize((180, 180), Image.LANCZOS)
        m = Image.new("L", (180, 180), 0)
        dm = ImageDraw.Draw(m)
        if mask == "circle":
            dm.ellipse((0, 0, 179, 179), fill=255)
        elif mask == "squircle":
            dm.rounded_rectangle((0, 0, 179, 179), radius=54, fill=255)
        else:
            dm.rectangle((0, 0, 179, 179), fill=255)
        bg_tile = Image.new("RGBA", (180, 180), (231, 224, 212, 255))
        bg_tile.paste(tile, (0, 0), m)
        preview.paste(bg_tile.convert("RGB"), (20 + j * 200 + i * 590, 62))
        d.text((20 + j * 200 + i * 590, 26), label[:34], fill=(50, 42, 34))
        d.text((20 + j * 200 + i * 590, 42), mask, fill=(101, 92, 83))
preview.save("/workspace/downloads/abi-v600-icon-preview.png")
print("preview → downloads/abi-v600-icon-preview.png")
print("done")
