#!/usr/bin/env python3
"""ABI v7.1 — 영업본부장 6프레임 양복 색을 `#1D608B`(진한 하늘색)으로 통일해 TS data URI로 박는다.

원본 프레임(얼굴·표정·자세·손·선화·비율·배경 100% 그대로):
  work/abi-v6-preview/assets/anim/{idle_open,idle_blink,type_a,type_b,type_c_open,type_c}.png
  work/abi-v6-preview/assets/anim/anim-manifest.json   (idle 5,200ms · typing 2,440ms 타임라인)
  work/abi-v6-preview/assets/abi-icon-unified-512.png  (헤더 배지 — 30dp → 96px)

양복 재색 규칙(v7.1):
  · 남색 양복 픽셀만 골라(파랑 우세 + 어두움 + 채도) 명도(L)를 유지한 채
    `#1D608B` 기준 톤(그림자 #123D5B → 중간 #1D608B → 하이라이트 #4C93C0)으로 바꾼다.
  · 얼굴·머리·셔츠·손·넥타이(어두운 남색 그대로)·명찰·배지·노트북은 건드리지 않는다.
  · 넥타이는 자리(고정 사각형)로 빼고, 노트북은 색 조건(b-r>=18 · b/g>1.25 또는 b-r>=12 · b/g>1.36)으로 빠진다.

출력: src/ui/components/directorAssetsV6.ts (v7.1 — 같은 상수 이름·타임라인 유지)
"""
import base64
import io
import json
import os

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PREVIEW = os.path.join(os.path.dirname(ROOT), "abi-v6-preview", "assets")
ANIM = os.path.join(PREVIEW, "anim")
OUT = os.path.join(ROOT, "src", "ui", "components", "directorAssetsV6.ts")
QA_DIR = os.path.join(os.path.dirname(ROOT), "abi-v71-preview", "assets")
QA_OUT = os.path.join(ROOT, "src", "ui", "components", "directorAssetsV6.ts")

# 승인 색 — 앱 통일 CTA와 같은 진한 하늘색.
TARGET = np.array([0x1D, 0x60, 0x8B], dtype=np.float32)      # #1D608B
SHADOW = np.array([0x12, 0x3D, 0x5B], dtype=np.float32)      # #123D5B (접힌 곳)
HIGHLIGHT = np.array([0x4C, 0x93, 0xC0], dtype=np.float32)   # #4C93C0 (빛 받는 곳)
L_SHADOW, L_MID, L_HIGH = 18.0, 41.0, 88.0                    # 원본 양복 명도 실측

FRAMES = {
    "idleOpen": "idle_open.png",
    "idleBlink": "idle_blink.png",
    "typeA": "type_a.png",
    "typeB": "type_b.png",
    "typeCOpen": "type_c_open.png",
    "typeC": "type_c.png",
}

# 넥타이(어두운 남색 그대로) — 프레임 자세별 자리.
#   · idle  : (x0, x1) 고정 구간 y 328..412, 그 아래는 넥타이 끝(458)을 향해 좁아지는 사다리꼴
#   · typing: 손·노트북에 가려지기 전까지(x 250..284, y 312..406)
TIE_IDLE = dict(y0=328, y_mid=412, y1=458, x0=240, x1=272, bx0=254, bx1=258)
TIE_TYPE = dict(y0=312, y_mid=406, y1=406, x0=250, x1=284, bx0=250, bx1=284)
TIE_BOXES = {
    "idle_open": TIE_IDLE, "idle_blink": TIE_IDLE,
    "type_a": TIE_TYPE, "type_b": TIE_TYPE, "type_c_open": TIE_TYPE, "type_c": TIE_TYPE,
}
# 명찰(영업 본부장)은 흰 바탕·회색 글씨라 파란 양복 마스크에 애초에 안 잡힌다 — 자리 상자로 자르지 않는다.


def suit_mask(a: np.ndarray) -> np.ndarray:
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx = a.max(axis=2)
    # 파랑 우세가 뚜렷한 양복(1) 또는 아주 어두운 양복 접힘(2). 노트북(b/g≈1.1)은 둘 다에서 빠진다.
    strong = (b - r >= 18) & (b / np.maximum(g, 1) > 1.25)
    deep = (b - r >= 12) & (b / np.maximum(g, 1) > 1.36)
    return (strong | deep) & (g >= r - 6) & (b > 30) & (mx < 175)


def tie_mask(shape, tie: dict) -> np.ndarray:
    m = np.zeros(shape[:2], dtype=bool)
    for y in range(tie["y0"], tie["y1"] + 1):
        if y <= tie["y_mid"] or tie["y1"] == tie["y_mid"]:
            x0, x1 = tie["x0"], tie["x1"]
        else:
            t = (y - tie["y_mid"]) / float(tie["y1"] - tie["y_mid"])
            x0 = tie["x0"] + (tie["bx0"] - tie["x0"]) * t
            x1 = tie["x1"] + (tie["bx1"] - tie["x1"]) * t
        m[y, int(round(x0)):int(round(x1)) + 1] = True
    return m


def recolor(a: np.ndarray, tie: dict) -> np.ndarray:
    out = a.copy()
    m = suit_mask(a)
    m &= ~tie_mask(a.shape, tie)
    lum = 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]
    # 명도 → 색 (그림자 ~ 중간 ~ 하이라이트 선형 보간)
    t = np.clip((lum - L_SHADOW) / (L_MID - L_SHADOW), 0, 1)[..., None]
    low = SHADOW + (TARGET - SHADOW) * t
    t2 = np.clip((lum - L_MID) / (L_HIGH - L_MID), 0, 1)[..., None]
    col = low + (HIGHLIGHT - low) * t2
    out[m] = col[m]
    return np.clip(np.rint(out), 0, 255).astype(np.uint8)


def wrap(data: str, width: int = 110) -> str:
    chunks = [data[i:i + width] for i in range(0, len(data), width)]
    return "\n".join("    '%s' +" % chunk for chunk in chunks[:-1]) + "\n    '%s'" % chunks[-1]


def resize_rgba(path: str, size: int) -> bytes:
    im = np.asarray(Image.open(path).convert("RGBA")).astype(np.float32)
    a = im[..., 3:4] / 255.0
    pm = im[..., :3] * a
    chans = [np.asarray(Image.fromarray(pm[..., i].astype(np.float32), mode="F").resize((size, size), Image.LANCZOS), dtype=np.float32) for i in range(3)]
    ar = np.clip(np.asarray(Image.fromarray(a[..., 0].astype(np.float32), mode="F").resize((size, size), Image.LANCZOS), dtype=np.float32), 0, 1)
    rgb = np.where(ar[..., None] > 1e-4, np.stack(chans, -1) / np.maximum(ar[..., None], 1e-6), 0)
    out = np.dstack([np.clip(rgb, 0, 255), ar * 255])
    buf = io.BytesIO()
    Image.fromarray(np.clip(np.rint(out), 0, 255).astype(np.uint8), "RGBA").save(buf, "PNG", optimize=True)
    return buf.getvalue()


def main():
    os.makedirs(QA_DIR, exist_ok=True)
    manifest = json.load(open(os.path.join(ANIM, "anim-manifest.json"), encoding="utf-8"))
    idle = manifest["idleLoop"]
    typing = manifest["typingLoop"]
    idle_steps = [{"frame": step["frame"], "ms": step["ms"]} for step in idle["timeline"]]
    TYPE_KEY = {"type_a": "a", "type_b": "b", "type_c_open": "c_open", "type_c": "c"}
    type_steps = [{"frame": TYPE_KEY[step["frame"]], "ms": step["ms"]} for step in typing["timeline"]]

    frames: dict[str, bytes] = {}
    webps: dict[str, bytes] = {}
    for key, fname in FRAMES.items():
        src = os.path.join(ANIM, fname)
        a = np.asarray(Image.open(src).convert("RGB")).astype(np.float32)
        out = recolor(a, TIE_BOXES[fname[:-4]])
        im = Image.fromarray(out, "RGB")
        im.save(os.path.join(QA_DIR, fname.replace(".png", "-v71.png")), optimize=True)
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=92, method=6)
        webps[key] = buf.getvalue()
        frames[key] = webps[key]
        changed = int((np.abs(out.astype(np.int16) - a.astype(np.int16)).max(axis=2) > 0).sum())
        print(f"{fname:16s} recolor px={changed:6d} webp={len(webps[key]):6d}")

    # 6프레임 나란히 비교 시트 (QA)
    order = ["idleOpen", "idleBlink", "typeA", "typeB", "typeCOpen", "typeC"]
    tile = 300
    sheet = Image.new("RGB", (tile * 6 + 10 * 5, tile), (235, 235, 235))
    for i, k in enumerate(order):
        im = Image.open(io.BytesIO(webps[k])).convert("RGB").resize((tile, tile), Image.LANCZOS)
        sheet.paste(im, (i * (tile + 10), 0))
    sheet.save(os.path.join(QA_DIR, "qa_frames_v71_strip.png"))

    badge_png = resize_rgba(os.path.join(PREVIEW, "abi-icon-unified-512.png"), 96)
    badge_b64 = base64.b64encode(badge_png).decode("ascii")

    lines = []
    lines.append("/**")
    lines.append(" * ABI v7.1 — 전담 영업본부장 애니메이션 프레임 + 헤더 A·BI 배지 (base64 data URI).")
    lines.append(" *")
    lines.append(" * v7.1 (2026-12-31) — 승인된 1→2→3 흐름 일러스트(abi-v71-flow-123-skyblue.png)와 같은")
    lines.append(" * 진한 하늘색 양복(#1D608B)으로 6프레임의 양복 자켓·소매 색만 바꿨다. 얼굴·표정·자세·손·")
    lines.append(" * 선화·비율·배경은 v6 원본 그대로이고, 넥타이·명찰·노트북은 건드리지 않았다.")
    lines.append(" *   idle   : idle_open / idle_blink                — 5,200ms 루프 (눈 깜빡임)")
    lines.append(" *   typing : type_a / type_b / type_c_open / type_c — 2,440ms 루프 (노트북 타자)")
    lines.append(" * 원본을 바꿀 때는 scripts/make_assets_v71.py 를 다시 돌린다.")
    lines.append(" */")
    lines.append("")
    lines.append("export const DIRECTOR_V6_FRAMES = {")
    for key in FRAMES:
        data = base64.b64encode(frames[key]).decode("ascii")
        lines.append(f"  {key}: 'data:image/webp;base64,' +")
        lines.append(wrap(data) + ",")
    lines.append("} as const;")
    lines.append("")
    lines.append("/** 헤더 30dp 배지 — 승인된 #1D608B 통일 A·BI 아이콘(96px PNG). */")
    lines.append("export const ICON_BADGE_V6_URI =")
    lines.append("  'data:image/png;base64,' +")
    lines.append(wrap(badge_b64) + ";")
    lines.append("")
    lines.append("export type IdleFrame = 'open' | 'blink';")
    lines.append("export type TypingFrame = 'a' | 'b' | 'c_open' | 'c';")
    lines.append("")
    lines.append("export interface FrameStep<T extends string> {")
    lines.append("  frame: T;")
    lines.append("  ms: number;")
    lines.append("}")
    lines.append("")
    lines.append("/** anim-manifest.json idleLoop.timeline (5,200ms). */")
    lines.append("export const IDLE_TIMELINE: ReadonlyArray<FrameStep<IdleFrame>> = [")
    for step in idle_steps:
        f = "open" if step["frame"] == "idle_open" else "blink"
        lines.append(f"  {{ frame: '{f}', ms: {step['ms']} }},")
    lines.append("];")
    lines.append("")
    lines.append("/** anim-manifest.json typingLoop.timeline (2,440ms). */")
    lines.append("export const TYPING_TIMELINE: ReadonlyArray<FrameStep<TypingFrame>> = [")
    for step in type_steps:
        lines.append(f"  {{ frame: '{step['frame']}', ms: {step['ms']} }},")
    lines.append("];")
    lines.append("")

    with open(OUT, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print("wrote", OUT, os.path.getsize(OUT), "bytes; badge png", len(badge_png), "bytes")


if __name__ == "__main__":
    main()
