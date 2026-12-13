#!/usr/bin/env python3
"""
ABI v5.9.4 웹 검증 (390×844 · 실제 클릭 흐름).

첫 화면 네 버튼 → 매장 홈페이지 만들기(실제 https 링크) → 발송 키트 →
매장 링크 다시 열기 → SNS 글 → 고객 답장을 차례로 눌러 실제 동작을 확인하고,
만들어진 홈페이지를 모바일 390 폭으로 열어 상·하단까지 캡처한다.

사용: /workspace/work/.toolchain/runpw.sh scripts/verify_v593_web.py
"""
import http.server
import json
import os
import socketserver
import sys
import threading
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")
DOWNLOADS = os.environ.get("ABI_SHOTS", "/workspace/downloads")
PORT = 8099

results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("OK   " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))


def get(url):
    request = urllib.request.Request(url, headers={"user-agent": "ABI-verify"})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.status, response.read().decode("utf-8", "replace")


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

            # ── 1. 첫 화면: 아바타 + 큰 제목 + 네 버튼 ─────────────
            page.wait_for_selector("text=아비 영업본부장", timeout=30000)
            check("첫 화면이 아비 영업본부장", True)
            body = page.inner_text("body")
            for old in ["직원", "대화", "문서·앱", "할일", "회사", "AI 직원 사령부"]:
                check(f"이전 화면 '{old}' 없음", old not in body)
            check("하단 탭 바 없음", page.locator("[role=tablist], [role=tab]").count() == 0)

            titles = {
                "build": "매장 홈페이지 만들기",
                "send": "매장 링크 문자·카톡 보내기",
                "sns": "SNS 글 써 드릴게요",
                "reply": "고객 답장 써 드릴게요",
            }
            for key, label in titles.items():
                card = page.get_by_test_id(f"home-feature-{key}")
                check(f"첫 화면 버튼 {label}", card.count() == 1 and label in card.inner_text())

            avatar = page.get_by_test_id("director-character")
            box = avatar.first.bounding_box() if avatar.count() else None
            check("영업본부장 아바타 보임", avatar.count() == 1 and box and box["width"] >= 80, str(box and round(box["width"])))
            frame = page.evaluate(
                """() => {
                  const el = document.querySelector('[data-testid=director-character]');
                  const s = getComputedStyle(el);
                  return {bg: s.backgroundColor, border: s.borderTopWidth + ' ' + s.borderTopColor,
                          radius: s.borderTopLeftRadius, transform: s.transform};
                }"""
            )
            check("아바타 바탕이 순백", frame["bg"] in ("rgb(255, 255, 255)", "rgba(255, 255, 255, 1)"), frame["bg"])
            check("아바타 얇은 테두리", frame["border"].startswith("1px") and "229" in frame["border"], frame["border"])

            geo = page.evaluate(
                """() => {
                  const t = [...document.querySelectorAll('div,span')].find(
                    (n) => n.textContent.trim() === '아비 영업본부장' && n.children.length === 0);
                  const a = document.querySelector('[data-testid=director-character]');
                  if (!t || !a) return null;
                  const tb = t.getBoundingClientRect(); const ab = a.getBoundingClientRect();
                  return {t: [tb.x, tb.y, tb.width, tb.height], a: [ab.x, ab.y, ab.width, ab.height],
                          hero: parseFloat(getComputedStyle(t).fontSize),
                          card: parseFloat(getComputedStyle(document.querySelector('[data-testid=home-feature-build] div div')).fontSize || '0')};
                }"""
            )
            print("   geometry:", json.dumps(geo))
            check("아바타와 제목이 나란히", bool(geo) and abs((geo["a"][1] + geo["a"][3] / 2) - (geo["t"][1] + geo["t"][3] / 2)) < 40)
            check("제목 28px 이상", bool(geo) and geo["hero"] >= 28, str(geo and geo["hero"]))
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v594-home.png"))

            # ── 2. 매장이 없을 때 02번은 안내문 ────────────────
            page.get_by_test_id("home-feature-send").click()
            page.wait_for_timeout(400)
            check("매장 없이 02번 → 안내", page.get_by_test_id("home-hint").count() == 1)

            # ── 3. 01번 → 입력 화면 → 실제 링크 ────────────────
            page.get_by_test_id("home-feature-build").click()
            page.wait_for_selector("text=01 상호·이름", timeout=30000)
            page.wait_for_timeout(600)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v594-builder.png"))
            page.get_by_label("상호").fill("모모네 빵집")
            page.get_by_label("한 줄 소개").fill("매일 아침 굽는 무첨가 빵")
            page.get_by_label("강점 1").fill("매일 아침 직접 굽습니다")
            page.get_by_label("강점 2").fill("주차와 포장이 편합니다")
            page.get_by_label("강점 3").fill("예약 손님은 기다리지 않습니다")
            page.get_by_label("전화번호").fill("010-0000-0000")
            page.get_by_test_id("sales-build-button").click()
            try:
                page.wait_for_selector("[data-testid=director-loading]", timeout=10000)
                page.screenshot(path=os.path.join(DOWNLOADS, "abi-v594-loading.png"))
                check("만드는 동안 노트북 아바타", True)
            except Exception:  # noqa: BLE001
                check("만드는 동안 노트북 아바타", False, "10초 안에 잡히지 않음")

            page.wait_for_selector("[data-testid=sales-site-url]", timeout=150000)
            url = page.get_by_test_id("sales-site-url").get_attribute("aria-label")
            check("실제 https 링크", bool(url) and url.startswith("https://"), str(url))
            status, html = get(url)
            check("링크 200", status == 200, str(status))
            check("홈페이지에 상호", "모모네 빵집" in html)
            check("업종별 에디토리얼 디자인", "background: #FAF9F6" in html and "Noto Serif KR" in html and "hero-card store" in html)
            check("AI 그라데이션 없음", "linear-gradient" not in html)
            page.wait_for_timeout(2500)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v594-sendkit.png"))

            # ── 4. 만들어진 홈페이지를 모바일로 직접 열어 상·하단 캡처 ──
            site = ctx.new_page()
            site.goto(url, wait_until="networkidle", timeout=60000)
            site.wait_for_timeout(1500)
            site.screenshot(path=os.path.join(DOWNLOADS, "abi-v594-published-top.png"))
            site.evaluate("() => window.scrollTo(0, document.body.scrollHeight)")
            site.wait_for_timeout(800)
            site.screenshot(path=os.path.join(DOWNLOADS, "abi-v594-published-bottom.png"))
            # 하단 고정 바는 viewport 캡처에 담고, 전체 페이지 그림에서는 한 번만 보이도록 숨긴다.
            site.evaluate(
                """() => { const s = document.createElement('style'); s.textContent = '.bar{display:none !important}'; document.head.appendChild(s); }"""
            )
            site.evaluate("() => window.scrollTo(0, 0)")
            site.wait_for_timeout(400)
            site.screenshot(path=os.path.join(DOWNLOADS, "abi-v594-published-site.png"), full_page=True)
            site.close()

            # ── 5. 뒤로 → 02번이 같은 매장을 바로 연다 ───────────
            page.get_by_label("뒤로").last.click()
            page.wait_for_selector("[data-testid=sales-site-url]", state="detached", timeout=15000)
            page.wait_for_timeout(600)
            chips = page.locator('[data-testid^=home-shop-]')
            check(
                "첫 화면에 지금 보는 매장",
                chips.count() >= 1 and "모모네 빵집" in chips.first.inner_text(),
                str(chips.count()),
            )
            page.get_by_test_id("home-feature-send").click()
            page.wait_for_selector("[data-testid=sales-site-url]", timeout=60000)
            page.wait_for_timeout(800)
            url2 = page.get_by_test_id("sales-site-url").get_attribute("aria-label")
            check("02번이 만든 매장 링크를 바로 연다", url2 == url, f"{url} vs {url2}")
            page.get_by_label("뒤로").last.click()
            page.wait_for_timeout(700)

            # ── 6. 03번 SNS 글 ────────────────────────────────
            page.get_by_test_id("home-feature-sns").click()
            page.wait_for_selector("text=01 올릴 곳", timeout=30000)
            for label in ["스레드", "인스타그램", "당근 동네소식", "네이버 소식"]:
                check(f"SNS 채널 칩 {label}", page.get_by_text(label, exact=True).count() >= 1)
            page.get_by_test_id("sns-channel-instagram").click()
            page.get_by_label("홍보할 내용").fill("오늘 구운 소금빵 1+1 이벤트")
            page.get_by_test_id("sns-write-button").click()
            page.wait_for_selector("[data-testid=sns-result]", timeout=150000)
            sns_text = page.get_by_test_id("sns-result").inner_text()
            check("SNS 글이 나옴", len(sns_text) > 40, sns_text.replace("\n", " / ")[:90])
            check("SNS 글에 매장 이름", "모모네 빵집" in sns_text)
            check("SNS 글에 해시태그", "#" in sns_text)
            check("SNS 글에 사장님 말", "소금빵" in sns_text)
            page.get_by_test_id("sns-copy").click()
            page.wait_for_timeout(600)
            clip = page.evaluate("() => navigator.clipboard.readText()")
            check("SNS 글 복사", clip.strip() == sns_text.strip(), clip[:60])
            page.evaluate(
                """() => {
                  const el = [...document.querySelectorAll('div,span')].find(
                    (n) => n.textContent.trim() === '02 홍보할 내용 한 줄' && n.children.length === 0);
                  if (el) el.scrollIntoView({ block: 'start' });
                }"""
            )
            page.wait_for_timeout(600)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v594-sns.png"))
            page.get_by_label("뒤로").last.click()
            page.wait_for_timeout(700)

            # ── 7. 04번 고객 답장 ─────────────────────────────
            page.get_by_test_id("home-feature-reply").click()
            page.wait_for_selector("text=01 어떤 문의인가요", timeout=30000)
            page.get_by_test_id("reply-situation-review").click()
            page.wait_for_timeout(300)
            filled = page.get_by_label("손님이 보낸 말").input_value()
            check("상황 칩이 손님 말 예시를 채움", len(filled) > 8, filled)
            page.get_by_test_id("reply-write-button").click()
            page.wait_for_selector("[data-testid=reply-result]", timeout=150000)
            reply_text = page.get_by_test_id("reply-result").inner_text()
            check("답장이 나옴", len(reply_text) > 30, reply_text.replace("\n", " / ")[:90])
            check("답장이 인사로 시작", reply_text.strip().startswith("안녕하세요"))
            check("답장에 매장 이름", "모모네 빵집" in reply_text)
            check("답장에 확인되지 않은 약속 없음", "가능합니다" not in reply_text)
            page.get_by_test_id("reply-copy").click()
            page.wait_for_timeout(600)
            clip2 = page.evaluate("() => navigator.clipboard.readText()")
            check("답장 복사", clip2.strip() == reply_text.strip(), clip2[:60])
            page.evaluate("() => window.scrollTo(0, 0)")
            page.wait_for_timeout(600)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v594-reply.png"))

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
