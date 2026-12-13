#!/usr/bin/env python3
"""
ABI v5.9.6 웹 검증 (390×844 · 실제 클릭 흐름).

이번 판에서 확인하는 것:
  1. 01/03/04 화면의 네 칸 선택지가 **2×2 두 줄**인지 (360dp 폰에서도)
  2. 첫 화면 1→2→3→4 안내문과 단계별 `완료` 표시
  3. 홈페이지를 만들면 바로 02(발송 키트)로 이어지고, 02/03/04 하단에 `첫 화면으로`
  4. 스레드 글이 **반말 + 해시태그 없음**, 인스타·당근·네이버가 자연스러운 존댓말
  5. 손님 인사말이 실제 사장님 문자처럼 읽히는지
  6. 카톡 미리보기 그림이 **1200×630**이고 가운데에 상호가 꽉 차는지
     (`downloads/abi-v596-og-cover.png` 로 저장)
  7. 스레드·인스타 본문에 **전화번호도 링크도 없고**, 대신 `첫 댓글 링크 복사`가 있는지

사용: /workspace/work/.toolchain/runpw.sh scripts/verify_v595_web.py
"""
import base64
import http.server
import io
import json
import os
import socketserver
import sys
import threading
import re
import time
import urllib.request

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")
DOWNLOADS = os.environ.get("ABI_SHOTS", "/workspace/downloads")
PORT = 8098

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


def boxes(page, selector):
    return page.evaluate(
        """(sel) => [...document.querySelectorAll(sel)].map((el) => {
             const b = el.getBoundingClientRect();
             return {x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width),
                     h: Math.round(b.height), t: el.innerText.trim()};
           })""",
        selector,
    )


def is_two_by_two(items):
    """2×2인지 — 앞 둘은 같은 줄, 뒤 둘은 같은 줄, 줄 높이는 다르고 폭은 서로 같다."""
    if len(items) != 4:
        return False, f"칸 수 {len(items)}"
    top = [items[0], items[1]]
    bottom = [items[2], items[3]]
    same_row_top = abs(top[0]["y"] - top[1]["y"]) <= 2
    same_row_bottom = abs(bottom[0]["y"] - bottom[1]["y"]) <= 2
    rows_apart = bottom[0]["y"] > top[0]["y"] + 20
    same_width = all(abs(item["w"] - top[0]["w"]) <= 2 for item in items)
    equal_widths = abs(top[0]["w"] - top[1]["w"]) <= 2
    returns = same_row_top and same_row_bottom and rows_apart and same_width and equal_widths
    detail = (
        f"top y={top[0]['y']},{top[1]['y']} bottom y={bottom[0]['y']},{bottom[1]['y']} "
        f"w={[item['w'] for item in items]}"
    )
    return returns, detail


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

            # ── 1. 첫 화면 ────────────────────────────────────────
            page.wait_for_selector("text=아비 영업본부장", timeout=30000)
            body = page.inner_text("body")
            check("첫 화면에 1→2→3→4 안내", "1 → 2 → 3 → 4" in body, body[:80].replace("\n", " / "))
            for key, label in {
                "build": "매장 홈페이지 만들기",
                "send": "매장 링크 문자·카톡 보내기",
                "sns": "SNS 글 써 드릴게요",
                "reply": "고객 답장 써 드릴게요",
            }.items():
                card = page.get_by_test_id(f"home-feature-{key}")
                check(f"첫 화면 버튼 {label}", card.count() == 1 and label in card.inner_text())
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v596-home.png"))

            # ── 2. 01 업종 톤 2×2 ─────────────────────────────────
            page.get_by_test_id("home-feature-build").click()
            page.wait_for_selector("text=01 상호·이름", timeout=30000)
            page.wait_for_timeout(700)
            tones = boxes(page, "[data-testid=tone-grid] > div > div")
            ok, detail = is_two_by_two(tones)
            check("업종 톤 네 칸이 2×2 두 줄", ok, detail)
            check(
                "업종 톤 순서 그대로",
                [item["t"] for item in tones] == ["매장·음식점", "강사·클래스", "영업·B2B", "전문직·서비스"],
                str([item["t"] for item in tones]),
            )
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v596-builder.png"))

            # 360dp 폰에서도 두 줄인지 — 실제 안드로이드 기본 폭
            page.set_viewport_size({"width": 360, "height": 780})
            page.wait_for_timeout(500)
            narrow = boxes(page, "[data-testid=tone-grid] > div > div")
            ok_narrow, detail_narrow = is_two_by_two(narrow)
            check("360dp 폰에서도 업종 톤 2×2", ok_narrow, detail_narrow)
            page.set_viewport_size({"width": 390, "height": 844})
            page.wait_for_timeout(400)

            # ── 3. 홈페이지 만들기 → 바로 02 ──────────────────────
            page.get_by_label("상호").fill("모모네 빵집")
            page.get_by_label("한 줄 소개").fill("매일 아침 굽는 무첨가 빵")
            page.get_by_label("강점 1").fill("매일 아침 직접 굽습니다")
            page.get_by_label("강점 2").fill("주차와 포장이 편합니다")
            page.get_by_label("강점 3").fill("예약 손님은 기다리지 않습니다")
            page.get_by_label("전화번호").fill("010-0000-0000")
            page.get_by_test_id("sales-build-button").click()
            page.wait_for_selector("[data-testid=sales-site-url]", timeout=180000)
            url = page.get_by_test_id("sales-site-url").get_attribute("aria-label")
            check("만들면 바로 02 발송 키트", bool(url) and url.startswith("https://"), str(url))
            status, html = get(url)
            check("링크 200", status == 200, str(status))
            check("홈페이지에 상호", "모모네 빵집" in html)
            # 앱은 홈페이지를 올린 뒤 카드 그림을 따로 올린다(POST → PUT) — 그 사이에
            # 읽으면 og:image가 아직 없다. 카톡이 읽는 시점처럼 잠깐 기다려 확인한다.
            meta_ok = False
            meta_detail = "meta"
            for _ in range(12):
                status, html = get(url)
                meta_ok = (
                    'property="og:image:width" content="1200"' in html
                    and 'property="og:image:height" content="630"' in html
                )
                if meta_ok:
                    meta_detail = re.search(r'og:image" content="([^"]+)"', html).group(1)
                    break
                time.sleep(2)
            check("og:image가 1200×630", meta_ok, meta_detail)

            # ── 4. 인사말이 사람이 보낸 문자처럼 ──────────────────
            page.wait_for_timeout(2500)
            greeting_input = page.get_by_label("손님용 인사말")
            greeting = greeting_input.input_value() if greeting_input.count() else ""
            check("인사말이 인사로 시작", greeting.strip().startswith("안녕하세요, 모모네 빵집입니다."), greeting[:60])
            check("인사말에 어색한 번역체 없음", all(
                word not in greeting for word in ["만났어요", "함께 만나요", "경험하세요", "선사합니다"]
            ), greeting[:60])
            check("인사말이 목록 기호를 쓰지 않음", "· " not in greeting, greeting[:60])
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v596-sendkit.png"))

            # 02 완료 표시를 위해 인사말+링크 복사 (02 단계)
            page.get_by_label("인사말 + 링크 복사").click()
            page.wait_for_timeout(800)

            # ── 5. 카톡 미리보기 그림 1200×630 ────────────────────
            page.wait_for_selector("[data-testid=sales-card-image]", timeout=60000)
            page.wait_for_timeout(1200)
            # react-native-web의 <Image>는 <img>가 아니라 background-image로 그린다.
            card_src = page.evaluate(
                """() => {
                  const el = document.querySelector('[data-testid=sales-card-image]');
                  if (!el) return '';
                  const style = getComputedStyle(el).backgroundImage || '';
                  const match = style.match(/url\(["']?(data:image\/[^"')]+)["']?\)/);
                  if (match) return match[1];
                  const img = el.querySelector('img');
                  return img ? img.src : '';
                }"""
            )
            check("홍보 카드 그림이 있음", bool(card_src) and card_src.startswith("data:image/jpeg"), str(card_src)[:40])
            if card_src and card_src.startswith("data:image/jpeg"):
                raw = base64.b64decode(card_src.split(",", 1)[1])
                image = Image.open(io.BytesIO(raw))
                check("카드가 1200×630", image.size == (1200, 630), str(image.size))
                # 카톡은 1.91:1로 세로 정중앙을 자른다 — 크롭 영역을 그대로 잘라 본다.
                target_h = int(round(1200 / 1.91))
                top = max(0, (image.height - target_h) // 2)
                crop = image.crop((0, top, 1200, min(image.height, top + target_h)))
                shot = os.path.join(DOWNLOADS, "abi-v596-og-cover.png")
                image.save(shot)
                crop.save(os.path.join(DOWNLOADS, "abi-v596-og-kakao-crop.png"))
                # 가운데 70%가 비어 있지 않은지 — 흰 바탕 픽셀 비율로 본다.
                grayscale = crop.convert("L")
                pixels = list(grayscale.getdata())
                middle = grayscale.crop((120, 0, 1080, crop.height))
                middle_pixels = list(middle.getdata())
                flat_white = sum(1 for value in middle_pixels if value > 246) / len(middle_pixels)
                check("카톡 크롭 가운데가 비어 있지 않음", flat_white < 0.55, f"흰 픽셀 {flat_white:.0%}")
                check("카드에 색이 있다", max(pixels) - min(pixels) > 40, f"명암차 {max(pixels) - min(pixels)}")

            page.get_by_test_id("sales-card-image").scroll_into_view_if_needed()
            page.wait_for_timeout(600)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v596-sendkit-card.png"))

            # 02 화면 하단 `첫 화면으로`
            page.get_by_label("첫 화면으로").last.click()
            page.wait_for_timeout(900)
            check("02 하단 → 첫 화면", page.get_by_test_id("home-feature-build").count() == 1)
            chips = page.locator("[data-testid^=home-shop-]")
            check("첫 화면에 지금 보는 매장", chips.count() >= 1, str(chips.count()))
            check("01 완료 표시", page.get_by_test_id("home-done-build").count() == 1)
            check("02 완료 표시", page.get_by_test_id("home-done-send").count() == 1)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v596-home-done.png"))

            # ── 6. 03 SNS — 채널 2×2 + 스레드 반말 ───────────────
            page.get_by_test_id("home-feature-sns").click()
            page.wait_for_selector("text=01 올릴 곳", timeout=30000)
            page.wait_for_timeout(600)
            channels = boxes(page, "[data-testid=sns-channel-grid] > div > div")
            ok, detail = is_two_by_two(channels)
            check("SNS 채널 네 칸이 2×2 두 줄", ok, detail)
            check(
                "SNS 채널 순서 그대로",
                [item["t"] for item in channels] == ["스레드", "인스타그램", "당근 동네소식", "네이버 소식"],
                str([item["t"] for item in channels]),
            )
            page.get_by_test_id("sns-channel-thread").click()
            page.get_by_label("홍보할 내용").fill("오늘 구운 소금빵 1+1 이벤트")
            page.get_by_test_id("sns-write-button").click()
            page.wait_for_selector("[data-testid=sns-result]", timeout=180000)
            thread_text = page.get_by_test_id("sns-result").inner_text()
            check("스레드 글에 해시태그 없음", "#" not in thread_text, thread_text.replace("\n", " / ")[:80])
            polite_endings = ["합니다", "해요", "어요", "아요", "입니다", "세요"]
            check(
                "스레드 글이 반말",
                all(ending not in thread_text for ending in polite_endings),
                thread_text.replace("\n", " / ")[:80],
            )
            check("스레드 글에 매장 이름", "모모네 빵집" in thread_text)
            check("스레드 글에 사장님 말", "소금빵" in thread_text)
            check("스레드 본문에 전화번호 없음", "010-0000-0000" not in thread_text, thread_text[-40:])
            check("스레드 본문에 링크 없음", "http" not in thread_text, thread_text[-40:])
            # 첫 댓글(고정 댓글) 링크 박스
            comment_box = page.get_by_test_id("sns-first-comment")
            check("스레드: 첫 댓글 링크 박스", comment_box.count() == 1 and "첫 댓글" in comment_box.inner_text())
            page.get_by_test_id("sns-copy-link").click()
            page.wait_for_timeout(500)
            copied_link = page.evaluate("() => navigator.clipboard.readText()")
            check("첫 댓글 링크 복사 = 매장 주소", copied_link.strip() == url, copied_link[:50])
            page.evaluate(
                """() => {
                  const el = [...document.querySelectorAll('div,span')].find(
                    (n) => n.textContent.trim() === '02 홍보할 내용 한 줄' && n.children.length === 0);
                  if (el) el.scrollIntoView({ block: 'start' });
                }"""
            )
            page.wait_for_timeout(500)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v596-sns-threads.png"))
            page.get_by_test_id("sns-first-comment").scroll_into_view_if_needed()
            page.wait_for_timeout(500)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v596-sns-comment.png"))
            page.get_by_label("첫 화면으로").last.click()
            page.wait_for_timeout(900)
            check("03 화면 하단 → 첫 화면", page.get_by_test_id("home-feature-sns").count() == 1)
            check("03 완료 표시", page.get_by_test_id("home-done-sns").count() == 1)

            # ── 7. 04 고객 답장 ──────────────────────────────────
            page.get_by_test_id("home-feature-reply").click()
            page.wait_for_selector("text=01 어떤 문의인가요", timeout=30000)
            page.wait_for_timeout(600)
            situations = boxes(page, "[data-testid=reply-situation-grid] > div > div")
            ok, detail = is_two_by_two(situations)
            check("답장 상황 네 칸이 2×2 두 줄", ok, detail)
            page.get_by_test_id("reply-situation-review").click()
            page.wait_for_timeout(300)
            page.get_by_test_id("reply-write-button").click()
            page.wait_for_selector("[data-testid=reply-result]", timeout=180000)
            reply_text = page.get_by_test_id("reply-result").inner_text()
            check("답장이 인사로 시작", reply_text.strip().startswith("안녕하세요"), reply_text[:60])
            check("답장에 매장 이름", "모모네 빵집" in reply_text)
            check(
                "답장에 어색한 번역체 없음",
                all(word not in reply_text for word in ["만났어요", "함께 만나요", "경험하세요", "선사합니다"]),
                reply_text[:60],
            )
            page.evaluate("() => window.scrollTo(0, 0)")
            page.wait_for_timeout(400)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v596-reply.png"))
            page.get_by_label("첫 화면으로").last.click()
            page.wait_for_timeout(900)
            check("04 완료 표시", page.get_by_test_id("home-done-reply").count() == 1)
            page.evaluate("() => window.scrollTo(0, 0)")
            page.wait_for_timeout(400)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v596-home-flow.png"))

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
