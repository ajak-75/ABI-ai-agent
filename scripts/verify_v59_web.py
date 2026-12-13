#!/usr/bin/env python3
"""
ABI v5.9.1 웹 검증 (390×844 · 실제 흐름).

앱을 열면 바로 아비 영업본부장 화면인지, 하단 탭·온보딩이 사라졌는지, 글자가
충분히 큰지, 가게 정보를 적으면 실제 https 링크·인사말·홍보 카드가 나오고
수정해도 같은 주소가 유지되는지를 한 번에 확인한다.

사용: work/.toolchain/runpw.sh scripts/verify_v59_web.py
"""
import http.server
import json
import os
import socketserver
import sys
import threading
import urllib.request
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")
DOWNLOADS = "/workspace/downloads"
PORT = 8099

results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("OK   " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))


def serve():
    handler = lambda *a, **kw: http.server.SimpleHTTPRequestHandler(  # noqa: E731
        *a, directory=DIST, **kw
    )
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def main():
    if not os.path.isdir(DIST):
        print("dist/ 가 없습니다 — npx expo export --platform web 먼저")
        return 1
    httpd = serve()
    errors = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            ctx = browser.new_context(
                viewport={"width": 390, "height": 844},
                device_scale_factor=2,
                is_mobile=True,
                has_touch=True,
                permissions=["clipboard-read", "clipboard-write"],
            )
            page = ctx.new_page()
            page.on(
                "console",
                lambda m: errors.append((m.type, m.text)) if m.type == "error" else None,
            )
            page.on("pageerror", lambda e: errors.append(("pageerror", str(e))))
            page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle", timeout=60000)

            # 1) 앱을 열면 바로 영업본부장 화면 — 탭도 온보딩도 없다.
            page.wait_for_selector("text=아비 영업본부장", timeout=30000)
            check("앱 첫 화면이 아비 영업본부장", True)
            body = page.inner_text("body")
            for old in ["직원", "대화", "문서·앱", "할일", "회사", "시작하기", "AI 직원 사령부"]:
                check(f"이전 화면 '{old}' 없음", old not in body)
            check("하단 탭 바 없음", page.locator("[role=tablist], [role=tab]").count() == 0)

            # 2) 글자 크기 — 안경 없이 읽는 크기인지 실제 계산값으로 확인.
            sizes = page.evaluate(
                """() => {
                  const pick = (text) => {
                    const all = [...document.querySelectorAll('div,span')];
                    const el = all.find((n) => n.textContent.trim() === text && n.children.length === 0);
                    return el ? parseFloat(getComputedStyle(el).fontSize) : null;
                  };
                  const inputs = [...document.querySelectorAll('input,textarea')];
                  const build = document.querySelector('[data-testid=sales-build-button]');
                  const buildText = build ? [...build.querySelectorAll('div,span')].find((n) => n.children.length === 0) : null;
                  return {
                    hero: pick('아비 영업본부장'),
                    section: pick('01 상호·이름'),
                    helper: pick('손님이 처음 읽는 한 문장입니다. 비워도 괜찮습니다.'),
                    input: inputs.length ? parseFloat(getComputedStyle(inputs[0]).fontSize) : null,
                    button: buildText ? parseFloat(getComputedStyle(buildText).fontSize) : null,
                    buttonH: build ? build.getBoundingClientRect().height : null,
                    chip: pick('매장·음식점'),
                  };
                }"""
            )
            print("   font sizes:", json.dumps(sizes, ensure_ascii=False))
            check("제목 28px 이상", (sizes["hero"] or 0) >= 28, str(sizes["hero"]))
            check("섹션 제목 18px 이상", (sizes["section"] or 0) >= 18, str(sizes["section"]))
            check("설명문 15px 이상", (sizes["helper"] or 0) >= 15, str(sizes["helper"]))
            check("입력창 글자 17px 이상", (sizes["input"] or 0) >= 17, str(sizes["input"]))
            check("버튼 글자 17px 이상", (sizes["button"] or 0) >= 17, str(sizes["button"]))
            check("버튼 높이 54px 이상", (sizes["buttonH"] or 0) >= 54, str(sizes["buttonH"]))
            check("업종 칩 16px 이상", (sizes["chip"] or 0) >= 16, str(sizes["chip"]))

            avatar = page.get_by_test_id("director-character")
            check("영업본부장 아바타 보임", avatar.count() == 1 and avatar.first.is_visible())
            box = avatar.first.bounding_box() if avatar.count() else None
            check("아바타가 충분히 큼(80dp 이상)", bool(box) and box["width"] >= 80, str(box and round(box["width"])))
            check(
                "아바타 그림이 실제로 로드됨",
                avatar.locator("img").count() == 1
                and bool(avatar.locator("img").first.get_attribute("src", timeout=5000)),
            )
            geo = page.evaluate(
                """() => {
                  const t = [...document.querySelectorAll('div,span')].find(
                    (n) => n.textContent.trim() === '아비 영업본부장' && n.children.length === 0
                  );
                  const a = document.querySelector('[data-testid=director-character]');
                  if (!t || !a) return null;
                  const tb = t.getBoundingClientRect();
                  const ab = a.getBoundingClientRect();
                  return {t: [tb.x, tb.y, tb.width, tb.height], a: [ab.x, ab.y, ab.width, ab.height]};
                }"""
            )
            check(
                "아바타와 제목이 나란히",
                bool(geo) and abs((geo["a"][1] + geo["a"][3] / 2) - (geo["t"][1] + geo["t"][3] / 2)) < 40,
                json.dumps(geo),
            )

            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v591-home.png"))

            # 3) 가게 이야기 입력 → 홈페이지 만들기
            page.get_by_label("상호").fill("모모네 빵집")
            page.get_by_label("한 줄 소개").fill("매일 아침 굽는 무첨가 빵")
            page.get_by_label("강점 1").fill("매일 아침 직접 굽습니다")
            page.get_by_label("강점 2").fill("주차와 포장이 편합니다")
            page.get_by_label("강점 3").fill("예약 손님은 기다리지 않습니다")
            page.get_by_label("전화번호").fill("010-4024-5785")
            page.get_by_test_id("sales-build-button").last.click()

            # 3-1) 만드는 동안 본부장이 노트북으로 일하는 그림
            try:
                page.wait_for_selector("[data-testid=director-loading]", timeout=10000)
                page.screenshot(path=os.path.join(DOWNLOADS, "abi-v591-loading.png"))
                check("만드는 동안 아바타 로딩", True)
            except Exception:  # noqa: BLE001
                check("만드는 동안 아바타 로딩", False, "10초 안에 잡히지 않음")

            # 4) 발송 키트 — 실제 링크
            page.wait_for_selector("[data-testid=sales-site-url]", timeout=120000)
            url = page.get_by_test_id("sales-site-url").get_attribute("aria-label")
            check("실제 https 링크 발급", bool(url) and url.startswith("https://"), str(url))
            try:
                req = urllib.request.Request(url, headers={"user-agent": "ABI-verify"})
                with urllib.request.urlopen(req, timeout=30) as resp:
                    status = resp.status
                    html = resp.read().decode("utf-8", "replace")
                check("링크가 200으로 열림", status == 200, str(status))
                check("홈페이지에 상호가 들어 있음", "모모네 빵집" in html and "매일 아침 직접" in html)
                check("홈페이지에 연락처 링크", "tel:" in html)
            except Exception as exc:  # noqa: BLE001
                check("링크가 200으로 열림", False, repr(exc))
                html = ""

            page.wait_for_timeout(2500)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v591-sendkit.png"))

            # 5) 인사말 — 자동 작성되고 고칠 수 있다
            greeting = page.get_by_label("손님용 인사말")
            text = greeting.input_value()
            check("인사말 자동 작성", "모모네 빵집" in text and len(text) > 20, text.replace("\n", " / ")[:80])

            # 6) 링크 복사
            page.get_by_test_id("sales-copy-link").click()
            page.wait_for_timeout(600)
            clip = page.evaluate("() => navigator.clipboard.readText()")
            check("링크 복사 = 실제 주소", clip.strip() == url.strip(), clip[:70])

            # 7) 인사말+링크 복사
            greeting.fill(text + "\n이번 주 토요일에도 문을 엽니다.")
            page.get_by_test_id("sales-copy-greeting").click()
            page.wait_for_timeout(600)
            clip2 = page.evaluate("() => navigator.clipboard.readText()")
            check(
                "인사말+링크 복사에 둘 다 들어감",
                "토요일에도" in clip2 and url in clip2,
                clip2[-60:].replace("\n", " / "),
            )

            # 8) 홍보 카드 1080×1350
            card = page.get_by_test_id("sales-card-image")
            card.wait_for(state="visible", timeout=90000)
            src = card.get_attribute("src") or card.locator("img").first.get_attribute("src") or ""
            check("홍보 카드 이미지 생성", src.startswith("data:image"), src[:40])
            if src.startswith("data:image"):
                import base64

                head, b64 = src.split(",", 1)
                raw = base64.b64decode(b64)
                # PNG/JPEG 헤더에서 크기를 읽는다.
                w = h = 0
                if raw[:8] == b"\x89PNG\r\n\x1a\n":
                    w = int.from_bytes(raw[16:20], "big")
                    h = int.from_bytes(raw[20:24], "big")
                elif raw[:2] == b"\xff\xd8":
                    i = 2
                    while i < len(raw) - 9:
                        if raw[i] != 0xFF:
                            i += 1
                            continue
                        marker = raw[i + 1]
                        length = int.from_bytes(raw[i + 2 : i + 4], "big")
                        if marker in (0xC0, 0xC1, 0xC2):
                            h = int.from_bytes(raw[i + 5 : i + 7], "big")
                            w = int.from_bytes(raw[i + 7 : i + 9], "big")
                            break
                        i += 2 + length
                check("카드가 1080×1350", (w, h) == (1080, 1350), f"{w}×{h}")

            # 9) 아래쪽 — 미리보기·수정 버튼
            page.evaluate(
                """() => {
                  const el = [...document.querySelectorAll('div,span')].find(
                    (n) => n.textContent.trim() === '04 만든 홈페이지 미리보기' && n.children.length === 0
                  );
                  if (el) el.scrollIntoView({ block: 'start' });
                }"""
            )
            page.wait_for_timeout(1200)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v591-sendkit-lower.png"))
            check("홈페이지 미리보기 있음", page.get_by_test_id("sales-site-frame").count() == 1)
            for gone in ["HTML 파일", "코드 복사", "PDF·인쇄"]:
                check(f"개발자용 버튼 '{gone}' 제거", page.get_by_text(gone, exact=True).count() == 0)

            # 10) 고쳐도 같은 주소
            page.get_by_label("홈페이지 내용 고치기").click()
            page.wait_for_timeout(1500)
            dupes = page.evaluate("""() => [...document.querySelectorAll('[aria-label=\"한 줄 소개\"]')].map((n) => ({v: n.value, r: n.getBoundingClientRect().toJSON(), vis: !!(n.offsetWidth||n.offsetHeight)}))""")
            print("   한 줄 소개 inputs:", json.dumps(dupes, ensure_ascii=False))
            page.get_by_label("강점 3").last.fill("천연발효종으로 천천히 숙성합니다")
            page.get_by_test_id("sales-build-button").last.click()
            page.wait_for_selector("[data-testid=sales-site-url]", timeout=120000)
            page.wait_for_timeout(1500)
            url2 = page.get_by_test_id("sales-site-url").get_attribute("aria-label")
            check("수정해도 같은 주소", url2 == url, f"{url} → {url2}")
            try:
                req2 = urllib.request.Request(url2, headers={"user-agent": "ABI-verify"})
                with urllib.request.urlopen(req2, timeout=30) as resp:
                    html2 = resp.read().decode("utf-8", "replace")
                check("수정 내용이 링크에 반영", "천연발효종" in html2)
            except Exception as exc:  # noqa: BLE001
                check("수정 내용이 링크에 반영", False, repr(exc))

            browser.close()
    finally:
        httpd.shutdown()

    real_errors = [e for e in errors if "favicon" not in e[1]]
    check("콘솔 오류 없음", len(real_errors) == 0, str(real_errors[:3]))

    passed = sum(1 for _, ok, _ in results if ok)
    print(f"\nRESULT: {passed}/{len(results)} checks passed")
    if passed != len(results):
        for name, ok, detail in results:
            if not ok:
                print("  FAILED:", name, detail)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
