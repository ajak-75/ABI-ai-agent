#!/usr/bin/env python3
"""pages/ 의 Pages 함수 번들을 zip 하나로 묶는다 (Direct Upload용).

    python3 scripts/build_pages_bundle.py

결과: pages/abi-pages.zip (_worker.js + index.html + stock/*.webp + stock/*.jpg)
대시보드 → Workers & Pages → abi-biz → Create deployment 에 올린다.
(v6.1 — 업종별 기본 사진 4종 pages/stock/*.webp 도 함께 묶는다.)
"""
import os
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES = os.path.join(ROOT, "pages")
OUT = os.path.join(PAGES, "abi-pages.zip")
STOCK = [
    "bakery.webp", "beauty.webp", "boutique.webp", "service.webp",
    "bakery.jpg", "beauty.jpg", "boutique.jpg", "service.jpg",
] + [
    f"{tone}-gallery-{n}.webp" for tone in ("bakery", "beauty", "boutique", "service") for n in (1, 2)
]


def main():
    files = ["_worker.js", "index.html"] + [f"stock/{name}" for name in STOCK]
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as bundle:
        for name in files:
            bundle.write(os.path.join(PAGES, name), name)
    print(f"{OUT} ({os.path.getsize(OUT)} bytes) — {', '.join(files)}")


if __name__ == "__main__":
    main()
