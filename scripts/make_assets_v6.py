#!/usr/bin/env python3
"""ABI v6.0 — 승인된 v6 프리뷰 애니메이션 프레임(6장) + 헤더 배지 아이콘을 TS data URI로 박는다.

원본:
  work/abi-v6-preview/assets/anim/{idle_open,idle_blink,type_a,type_b,type_c_open,type_c}.webp
  work/abi-v6-preview/assets/abi-icon-unified-512.png   (헤더 배지 — 30dp → 96px로 줄여 3x 대응)
  work/abi-v6-preview/assets/anim/anim-manifest.json    (idle 5,200ms · typing 2,440ms 타임라인)

출력: src/ui/components/directorAssetsV6.ts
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

FRAMES = {
    "idleOpen": "idle_open.webp",
    "idleBlink": "idle_blink.webp",
    "typeA": "type_a.webp",
    "typeB": "type_b.webp",
    "typeCOpen": "type_c_open.webp",
    "typeC": "type_c.webp",
}


def b64(path: str) -> str:
    return base64.b64encode(open(path, "rb").read()).decode("ascii")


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


manifest = json.load(open(os.path.join(ANIM, "anim-manifest.json"), encoding="utf-8"))
idle = manifest["idleLoop"]
typing = manifest["typingLoop"]
idle_steps = [{"frame": step["frame"], "ms": step["ms"]} for step in idle["timeline"]]
TYPE_KEY = {"type_a": "a", "type_b": "b", "type_c_open": "c_open", "type_c": "c"}
type_steps = [{"frame": TYPE_KEY[step["frame"]], "ms": step["ms"]} for step in typing["timeline"]]
print("idle total", sum(s["ms"] for s in idle_steps), "typing total", sum(s["ms"] for s in type_steps))

badge_png = resize_rgba(os.path.join(PREVIEW, "abi-icon-unified-512.png"), 96)
badge_b64 = base64.b64encode(badge_png).decode("ascii")

lines = []
lines.append("/**")
lines.append(" * ABI v6.0 — 전담 영업본부장 애니메이션 프레임 + 헤더 A·BI 배지 (base64 data URI).")
lines.append(" *")
lines.append(" * 승인된 v6 프리뷰(work/abi-v6-preview)의 512×512 WebP 프레임 6장을 그대로 박았다.")
lines.append(" *   idle   : idle_open / idle_blink                — 5,200ms 루프 (눈 깜빡임)")
lines.append(" *   typing : type_a / type_b / type_c_open / type_c — 2,440ms 루프 (노트북 타자)")
lines.append(" * 데이터 URI라 Metro·오프라인 APK 어디서도 이미지 파일 없이 그대로 뜬다.")
lines.append(" * 원본을 바꿀 때는 scripts/make_assets_v6.py 를 다시 돌린다.")
lines.append(" */")
lines.append("")
lines.append("export const DIRECTOR_V6_FRAMES = {")
for key, fname in FRAMES.items():
    data = b64(os.path.join(ANIM, fname))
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
