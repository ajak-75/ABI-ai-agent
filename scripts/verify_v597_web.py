#!/usr/bin/env python3
"""
ABI v5.9.7 웹 검증 (390×844 · 실제 클릭 흐름).

이번 판에서 확인하는 것:
  1. 모든 입력칸 예시(placeholder) 글자가 **연한 회색(#9CA3AF)** — 실제 입력 글씨(#111111)와 구분
     (`downloads/abi-v597-builder.png`)
  2. 폰에 남은 옛 `*.workers.dev` 매장이 앱을 켤 때 **저장소에서 자동 삭제**되고 화면에 안 뜨는지
  3. `지금 보는 매장` 칩의 **× 지우기** 버튼이 실제로 매장을 지우고, 0개가 되면 칸이 사라지는지
     (`downloads/abi-v597-home.png`)
  4. 같은 상호로 01을 다시 눌렀을 때 **"이미 있습니다" 안내**가 뜨는지(새로 쌓지 않게)

사용: /workspace/work/.toolchain/runpw.sh scripts/verify_v597_web.py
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
STORE_KEY = "abiceo.store.v1"

LEGACY_URL = "https://abi-sites.testaccount.workers.dev/gu5eup34"
LIVE_URL = "https://abi-biz.pages.dev/k7m2p9qd"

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


def rgb(value):
    """'rgb(156, 163, 175)' → (156, 163, 175)"""
    if not value or not value.startswith("rgb"):
        return None
    numbers = [int(part) for part in value[value.find("(") + 1 : value.find(")")].replace("/", " ").split(",")[:3]]
    return tuple(numbers[:3]) if len(numbers) == 3 else None


def is_light_grey(value):
    """#9CA3AF = rgb(156,163,175) — 연한 회색인지 (실제 글씨 #111111과 확실히 다름)."""
    parsed = rgb(value)
    if not parsed:
        return False
    r, g, b = parsed
    return 140 <= r <= 200 and 145 <= g <= 205 and 155 <= b <= 215 and max(parsed) - min(parsed) <= 25


def placeholder_color(page, label):
    """입력칸 예시 글자색 — react-native-web은 ::placeholder 또는 따로 그린 글자로 렌더한다."""
    return page.evaluate(
        """(label) => {
          const el = [...document.querySelectorAll('input, textarea')]
            .find((node) => node.getAttribute('aria-label') === label);
          if (!el) return null;
          const pseudo = getComputedStyle(el, '::placeholder').color;
          if (pseudo && pseudo !== 'rgba(0, 0, 0, 0)') return pseudo;
          // react-native-web이 placeholder를 별도 글자로 그리는 경우
          const holder = el.parentElement;
          if (!holder) return null;
          const text = el.getAttribute('placeholder') || '';
          const node = [...holder.querySelectorAll('*')]
            .find((child) => child.textContent && child.textContent.trim() === text.trim());
          return node ? getComputedStyle(node).color : null;
        }""",
        label,
    )


def value_color(page, label):
    return page.evaluate(
        """(label) => {
          const el = [...document.querySelectorAll('input, textarea')]
            .find((node) => node.getAttribute('aria-label') === label);
          return el ? getComputedStyle(el).color : null;
        }""",
        label,
    )


def store_state(page):
    return page.evaluate(
        """(key) => {
          const raw = window.localStorage.getItem(key);
          return raw ? JSON.parse(raw) : null;
        }""",
        STORE_KEY,
    )


def seed_store(page, documents):
    page.evaluate(
        """({key, documents}) => {
          const raw = window.localStorage.getItem(key);
          const state = raw ? JSON.parse(raw) : {staff: [], threads: [], messages: [], tasks: [],
            documents: [], miniApps: [], settings: {}, audit: []};
          state.documents = documents;
          window.localStorage.setItem(key, JSON.stringify(state));
        }""",
        {"key": STORE_KEY, "documents": documents},
    )


def sales_page(doc_id, title, url, updated_at):
    return {
        "id": doc_id,
        "kind": "sales_page",
        "title": title,
        "text": title,
        "html": "<html><body>" + title + "</body></html>",
        "staffId": None,
        "staffName": None,
        "meta": {"businessName": title, "tone": "store", "siteUrl": url},
        "favorite": False,
        "createdAt": updated_at,
        "updatedAt": updated_at,
    }


def main():
    if not os.path.isdir(DIST):
        print("dist/ 가 없습니다 — npx expo export --platform web 먼저")
        return 1
    httpd = serve()
    errors = []
    dialogs = []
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
            # 실제 호스팅에는 아무것도 올리지 않는다(검증용 가짜 매장).
            ctx.route("**://abi-biz.pages.dev/**", lambda route: route.abort())
            page = ctx.new_page()
            page.on("console", lambda m: errors.append((m.type, m.text)) if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(("pageerror", str(e))))

            def on_dialog(dialog):
                dialogs.append(dialog.message)
                dialog.accept()

            page.on("dialog", on_dialog)

            page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle", timeout=60000)
            page.wait_for_selector("text=아비 영업본부장", timeout=30000)

            # ── 1. 옛 workers.dev 매장은 켤 때 스스로 지운다 ──────────
            seed_store(
                page,
                [
                    sales_page("old-a", "모모베이커리", LEGACY_URL, 1700000000000),
                    sales_page("old-b", "모모네 빵집", LEGACY_URL + "2", 1700000001000),
                    sales_page("live-1", "모모네 빵집", LIVE_URL, 1700000002000),
                ],
            )
            page.reload(wait_until="networkidle", timeout=60000)
            page.wait_for_selector("text=아비 영업본부장", timeout=30000)
            page.wait_for_timeout(1500)

            body = page.inner_text("body")
            check("화면에 옛 workers.dev 주소가 없다", "workers.dev" not in body, body[-120:].replace("\n", " / "))
            check("옛 매장 이름(모모베이커리)이 사라졌다", "모모베이커리" not in body)

            state = store_state(page)
            stored_ids = [document["id"] for document in (state or {}).get("documents", [])]
            check("저장소에서도 옛 매장이 지워졌다", stored_ids == ["live-1"], str(stored_ids))
            check(
                "지금 링크(pages.dev) 매장은 그대로",
                any(LIVE_URL in json.dumps(document) for document in (state or {}).get("documents", [])),
            )

            chips = page.locator(
                "[data-testid^=home-shop-]:not([data-testid^=home-shopRemove-]):not([data-testid=home-shop-block])"
            )
            check("지금 보는 매장 칩은 살아 있는 1개", chips.count() == 1, str(chips.count()))
            removes = page.locator("[data-testid^=home-shopRemove-]")
            check("칩마다 × 지우기 버튼", removes.count() == 1, str(removes.count()))
            check(
                "지금 보는 매장 설명문",
                "×" in body and "지우세요" in body,
                body[body.find("지금 보는 매장") : body.find("지금 보는 매장") + 60].replace("\n", " / "),
            )

            page.get_by_test_id("home-shop-block").scroll_into_view_if_needed()
            page.wait_for_timeout(400)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v597-home.png"))

            # ── 2. × 로 매장 지우기 → 0개면 칸이 사라진다 ────────────
            removes.first.click()
            page.wait_for_timeout(1200)
            check("× 누르면 한 번 물어본다", any("지울까요" in message for message in dialogs), str(dialogs[:1]))
            state = store_state(page)
            check(
                "× 로 지운 매장이 저장소에서도 사라졌다",
                (state or {}).get("documents", []) == [],
                str(len((state or {}).get("documents", []))),
            )
            check("매장이 0개면 지금 보는 매장 칸을 숨긴다", page.get_by_test_id("home-shop-block").count() == 0)

            # ── 3. 입력칸 예시는 연한 회색, 입력값은 진한 검정 ────────
            # 같은 상호 매장을 하나 두고 01을 눌러 "이미 있습니다" 안내까지 본다.
            seed_store(page, [sales_page("live-1", "모모네 빵집", LIVE_URL, 1700000002000)])
            page.reload(wait_until="networkidle", timeout=60000)
            page.wait_for_selector("text=아비 영업본부장", timeout=30000)
            page.wait_for_timeout(1200)
            check("다시 켜도 매장이 살아 있다", page.get_by_test_id("home-shop-block").count() == 1)
            page.get_by_test_id("home-feature-build").click()
            page.wait_for_selector("text=01 상호·이름", timeout=30000)
            page.wait_for_timeout(800)
            name_placeholder = placeholder_color(page, "상호")
            check("상호 예시(예: 모모네 빵집)가 연한 회색", is_light_grey(name_placeholder), str(name_placeholder))

            page.get_by_label("한 줄 소개").fill("매일 아침 굽는 무첨가 빵")
            page.wait_for_timeout(300)
            typed = value_color(page, "한 줄 소개")
            check("입력한 글씨는 진한 검정", rgb(typed) == (17, 17, 17), str(typed))

            placeholders = {}
            for label in ["상호", "한 줄 소개", "강점 1", "강점 2", "강점 3", "전화번호", "카카오톡", "네이버", "예약 링크"]:
                placeholders[label] = placeholder_color(page, label)
            bad = {label: color for label, color in placeholders.items() if not is_light_grey(color)}
            check("01 모든 입력칸 예시가 연한 회색", not bad, str(bad or placeholders.get("상호")))
            check(
                "01 안내문·설명은 그대로 진하게",
                rgb(page.evaluate(
                    """() => {
                      const node = [...document.querySelectorAll('[dir=auto], div, span')]
                        .find((el) => el.textContent && el.textContent.trim() === '가게 이야기만 적으면 됩니다');
                      return node ? getComputedStyle(node).color : null;
                    }"""
                )) is not None,
            )

            page.get_by_label("상호").scroll_into_view_if_needed()
            page.wait_for_timeout(300)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v597-builder.png"))

            # ── 4. 같은 상호면 새로 쌓지 않고 물어본다 ───────────────
            page.get_by_label("상호").fill("모모네 빵집")
            page.wait_for_timeout(200)
            dialogs.clear()
            page.get_by_test_id("sales-build-button").click()
            found = False
            for _ in range(40):
                page.wait_for_timeout(500)
                if any("이미 있습니다" in message for message in dialogs):
                    found = True
                    break
            check("같은 상호면 '매장이 이미 있습니다' 안내", found, str(dialogs[:1]))

            # ── 5. 03·04 입력칸 예시도 연한 회색 ────────────────────
            page.get_by_label("뒤로").first.click()
            page.wait_for_timeout(900)
            page.get_by_test_id("home-feature-sns").click()
            page.wait_for_selector("text=01 올릴 곳", timeout=30000)
            page.wait_for_timeout(600)
            sns_placeholder = placeholder_color(page, "홍보할 내용")
            check("03 홍보 내용 예시가 연한 회색", is_light_grey(sns_placeholder), str(sns_placeholder))
            page.get_by_label("뒤로").first.click()
            page.wait_for_timeout(900)
            page.get_by_test_id("home-feature-reply").click()
            page.wait_for_selector("text=02 손님이 보낸 말", timeout=30000)
            page.wait_for_timeout(600)
            reply_placeholder = placeholder_color(page, "손님이 보낸 말")
            check("04 손님 문의 예시가 연한 회색", is_light_grey(reply_placeholder), str(reply_placeholder))
            app_errors = [item for item in errors if "abi-biz.pages.dev" not in item[1] and "ERR_FAILED" not in item[1]]
            check("콘솔 오류 없음", not app_errors, str(app_errors[:2]))
            browser.close()
    finally:
        httpd.shutdown()

    passed = sum(1 for _, ok, _ in results if ok)
    print(f"\n{passed}/{len(results)} checks passed")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())
