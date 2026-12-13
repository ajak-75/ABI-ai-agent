"""ABI 앱 아이콘 비율 보정 (v4.2).

대표님 피드백: "실제 앱으로 보니 앱 아이콘이 글자 비율이 조금 안 맞아서 안 이뻐!"
→ 삼성 스쿼클 마스크 안에서 ABI 글자가 테두리에 바짝 닿던 문제.

기존 3D 글자(아이콘 원본)에서 글자만 뽑아 알파를 만들고, adaptive icon의
66% safe zone 안에 여유 있게(글자 폭 ≈ 55%) 다시 앉힌다. 배경은 웜 아이보리.

원본은 git HEAD의 assets/icon.png 를 .scratch/icon_original.png 로 꺼내 쓴다
(이 스크립트를 다시 돌려도 결과가 같도록).

결과물:
  assets/icon.png                    1024  레거시·웹 아이콘 (아이보리 + 글자)
  assets/adaptive-icon.png           1024  안드로이드 foreground (투명 + 글자)
  assets/android-icon-foreground.png  512  같은 구성
  assets/android-icon-background.png  512  단색 아이보리
  assets/android-icon-monochrome.png 1024  테마 아이콘용 실루엣
  assets/splash-icon.png             1024  스플래시 (투명 + 글자)
  assets/favicon.png                   96
"""

from PIL import Image, ImageFilter

SRC = ".scratch/icon_original.png"
IVORY = (250, 247, 242)

src = Image.open(SRC).convert("RGB")
W, H = src.size
lum = src.convert("L")
lum_px = lum.load()

# --- 1. 글자 영역만 남기기 -------------------------------------------------
# 글자 몸통(밝기 <120)의 외곽 상자에 30px 여유. 아이콘 판의 그림자 곡선은 버린다.
core = lum.point(lambda v: 255 if v < 120 else 0)
left, top, right, bottom = core.getbbox()
left, top = max(0, left - 30), max(0, top - 30)
right, bottom = min(W, right + 30), min(H, bottom + 30)
print("letter window:", (left, top, right, bottom))

# --- 2. 밝기 램프로 알파 ----------------------------------------------------
# 140 이하는 불투명, 200 이상은 투명, 사이는 부드럽게 (하이라이트·가장자리).
import numpy as np

arr = np.asarray(src).astype(np.float32)
lum_arr = np.asarray(lum).astype(np.float32)

# 아이콘 판의 아이보리(배경) 색 — 글자 둘레에서 중간값으로 잡는다.
ring = arr[60:100, 200:800].reshape(-1, 3)
bg_color = np.median(ring, axis=0)
print("plate colour:", bg_color)

alpha_arr = np.zeros((H, W), dtype=np.float32)
window = np.zeros((H, W), dtype=bool)
window[top:bottom, left:right] = True
value = lum_arr
soft = np.clip((200 - value) / 60.0, 0.0, 1.0)
alpha_arr = np.where(window, soft, 0.0)

# 가장자리에서 하얗게 번지는 띠를 지운다: 낮은 알파는 배경 얼룩이므로 버린다.
alpha_arr[alpha_arr < 0.22] = 0.0

# 원본은 아이보리 바탕에 글자가 섞여 있다. a로 나눠 글자 고유색을 되살린다
# (그대로 쓰면 새 바탕에서 글자 둘레에 베이지 후광이 남는다).
safe = np.maximum(alpha_arr, 1e-3)[..., None]
unmixed = (arr - bg_color * (1 - alpha_arr[..., None])) / safe
unmixed = np.clip(unmixed, 0, 255)
unmixed = np.where(alpha_arr[..., None] > 0, unmixed, 0)

# 자를 때 생기는 직선 절단면을 부드럽게
fade = 14
mask_fade = np.ones((H, W), dtype=np.float32)
for edge in (top, bottom):
    for i in range(fade):
        y0 = edge + i if edge == top else edge - 1 - i
        mask_fade[y0, left:right] = min(1.0, (i + 1) / fade)
for edge in (left, right):
    for i in range(fade):
        x0 = edge + i if edge == left else edge - 1 - i
        mask_fade[top:bottom, x0] = np.minimum(mask_fade[top:bottom, x0], (i + 1) / fade)
alpha_arr = alpha_arr * mask_fade

alpha = Image.fromarray((alpha_arr * 255).astype(np.uint8), "L").filter(
    ImageFilter.GaussianBlur(0.8)
)
letters = Image.fromarray(unmixed.astype(np.uint8), "RGB").convert("RGBA")
letters.putalpha(alpha)
bbox = alpha.point(lambda v: 255 if v > 18 else 0).getbbox()
print("letters bbox:", bbox)
letters = letters.crop(bbox)
lw, lh = letters.size
print("letters size:", letters.size, "ratio %.3f" % (lw / lh))


def scaled(target_width: int) -> Image.Image:
    """글자 층을 target_width에 맞춰 비율 유지 축소 (LANCZOS)."""
    ratio = target_width / lw
    return letters.resize((target_width, max(1, int(round(lh * ratio)))), Image.LANCZOS)


def compose(size: int, letters_width: float, background=None) -> Image.Image:
    """가운데 정렬 + 부드러운 그림자. background=None이면 투명."""
    layer = scaled(int(size * letters_width))
    out = Image.new("RGBA", (size, size), background if background else (0, 0, 0, 0))

    # 그림자는 글자 층보다 큰 판에 그려야 가장자리에서 직선으로 잘리지 않는다.
    pad = max(16, size // 24)
    blur = max(6, size // 70)
    big_alpha = Image.new("L", (layer.width + pad * 2, layer.height + pad * 2), 0)
    big_alpha.paste(layer.split()[-1], (pad, pad))
    big_alpha = big_alpha.filter(ImageFilter.GaussianBlur(blur))
    shadow = Image.new("RGBA", big_alpha.size, (20, 16, 12, 0))
    shadow.putalpha(big_alpha.point(lambda v: int(v * 0.16)))

    out.alpha_composite(
        shadow,
        (
            (size - big_alpha.width) // 2,
            (size - big_alpha.height) // 2 + max(4, size // 100),
        ),
    )
    out.alpha_composite(layer, ((size - layer.width) // 2, (size - layer.height) // 2))
    return out


# --- 3. 결과물 -------------------------------------------------------------
# 레거시 아이콘: 아이보리 바탕 + 글자 (테두리에 닿지 않게 58%)
compose(1024, 0.62, IVORY + (255,)).convert("RGB").save("assets/icon.png")

# 안드로이드 adaptive foreground: 66% safe zone(676px) 안에 55% = 563px
compose(1024, 0.60).save("assets/adaptive-icon.png")
compose(512, 0.60).save("assets/android-icon-foreground.png")

# 배경 레이어
Image.new("RGBA", (512, 512), IVORY + (255,)).save("assets/android-icon-background.png")

# 테마 아이콘(단색 실루엣)
mono_layer = scaled(int(1024 * 0.60))
solid = Image.new("RGBA", mono_layer.size, (0, 0, 0, 255))
solid.putalpha(mono_layer.split()[-1])
mono = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
mono.alpha_composite(solid, ((1024 - mono_layer.width) // 2, (1024 - mono_layer.height) // 2))
mono.save("assets/android-icon-monochrome.png")

# 스플래시: 투명 바탕 + 글자
compose(1024, 0.66).save("assets/splash-icon.png")

# 파비콘
compose(96, 0.70, IVORY + (255,)).convert("RGB").save("assets/favicon.png")

print("done")
