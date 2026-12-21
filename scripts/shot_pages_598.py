#!/usr/bin/env python3
"""v5.9.8 — 생성 매장 광고페이지 4종(크림·로즈·아이보리·블랙)을 390×844로 렌더해 캡처.

  .scratch/pages598/{prefix}-{tone}.html 을 브라우저로 열어
    downloads/abi-v598-page-{prefix}-{theme}.png   (전체 페이지, 390 폭)
    downloads/abi-v598-page-{prefix}.png           (4종 나란히 비교 시트)

  theme = cream(store) · ivory(teacher) · black(b2b) · rose(pro)

사용: /workspace/work/.toolchain/runpw.sh scripts/shot_pages_598.py before
      /workspace/work/.toolchain/runpw.sh scripts/shot_pages_598.py after
"""
import json
import os
import sys

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES = os.path.join(ROOT, ".scratch", "pages598")
DOWNLOADS = os.environ.get("ABI_SHOTS", "/workspace/downloads")
TONES = ["store", "pro", "teacher", "b2b"]

with open(os.path.join(PAGES, "theme-map.json"), encoding="utf-8") as handle:
    THEME = json.load(handle)


def capture(prefix: str, tone: str) -> str:
    theme = THEME.get(tone, tone)
    src = os.path.join(PAGES, f"{prefix}-{tone}.html")
    out = os.path.join(DOWNLOADS, f"abi-v598-page-{prefix}-{theme}.png")
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(
            viewport={"width": 390, "height": 844},
            device_scale_factor=2,
            is_mobile=True,
            has_touch=True,
        )
        page = ctx.new_page()
        page.goto("file://" + src, wait_until="networkidle", timeout=60000)
        page.evaluate("() => document.fonts.ready.then(() => true)")
        page.wait_for_timeout(1200)
        # 전체 페이지 캡처에서는 고정 바가 첫 화면 위치에 겹쳐 보인다 — 페이지 맨 아래에
        # 실제로 스크롤을 끝까지 내렸을 때처럼 놓고 찍는다.
        page.add_style_tag(content=".page{position:relative} .bar{position:absolute!important; bottom:0!important}")
        page.wait_for_timeout(200)
        page.screenshot(path=out, full_page=True)
        browser.close()
    return out


def contact_sheet(paths, out):
    images = [Image.open(path) for path in paths]
    target_w = 390
    resized = []
    for image in images:
        ratio = target_w / image.width
        resized.append(image.resize((target_w, int(image.height * ratio)), Image.LANCZOS))
    height = max(image.height for image in resized)
    gap = 18
    sheet = Image.new("RGB", (target_w * len(resized) + gap * (len(resized) - 1), height), (232, 230, 226))
    x = 0
    for image in resized:
        sheet.paste(image, (x, 0))
        x += target_w + gap
    sheet.save(out)
    return out


def main():
    prefix = sys.argv[1] if len(sys.argv) > 1 else "before"
    shots = [capture(prefix, tone) for tone in TONES]
    sheet = contact_sheet(shots, os.path.join(DOWNLOADS, f"abi-v598-page-{prefix}.png"))
    print("saved:", sheet)
    for shot in shots:
        print("  ", shot, os.path.getsize(shot))


if __name__ == "__main__":
    main()
