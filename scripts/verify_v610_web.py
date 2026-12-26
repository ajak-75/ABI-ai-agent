#!/usr/bin/env python3
"""
ABI v6.1.0 웹 검증 (390×844 @2x · 실제 클릭 흐름 · 가짜 호스팅 응답).

확인하는 것:
  1. 02 / 03 — '대표 사진' 블록이 '더 적기'를 열지 않아도 바로 보인다
     · 선택지 3개(내 사진 / 기본 사진 / 글자만), 기본값 = 기본 사진
     · 기본 사진 미리보기가 업종 기본 사진(abi-biz.pages.dev/stock/*.webp)을 실제로 보여준다
     · 업종을 바꾸면 미리보기 사진도 바뀐다 (베이커리 → bakery.webp, 네일 → beauty.webp)
     · 글자만 → 사진 없이 안내 · 내 사진 → 갤러리/카메라 버튼
     · '더 적기' 안에는 사진이 없고 업종·주소·영업시간·대표 메뉴만
  2. 제출 → 로딩 → 03 / 03
     · 호스팅으로 나간 HTML 이 v6.1 4종 아키텍처(bakery) + 기본 사진 + JSON-LD
     · 로컬 저장소 meta.photoMode === 'stock'
  3. 콘솔/페이지 오류 0 · 가로 넘침 0 · 개인정보 0
  4. 캡처: downloads/abi-v610-step2-photo.png (대표 사진 블록이 보이는 02 화면)

사용: LD_LIBRARY_PATH=/workspace/.pwlibs/root/usr/lib/x86_64-linux-gnu python3 scripts/verify_v610_web.py
"""
import http.server
import json
import os
import socketserver
import threading

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")
DOWNLOADS = os.environ.get("ABI_SHOTS", "/workspace/downloads")
PORT = 8110
STORE_KEY = "abiceo.store.v1"

MOCK_ID = "k7m2p9qd"
MOCK_KEY = "mock-host-key-610"
MOCK_URL = f"https://abi-biz.pages.dev/{MOCK_ID}"
STOCK_BASE = "https://abi-biz.pages.dev/stock"

import re as _re

PHONE_RE = _re.compile(r"01[0-9][-. ]?\d{3,4}[-. ]?\d{4}")
EMAIL_RE = _re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


def pii_hits(text):
    """샘플 가상 번호(010-0000-0000) 말고 다른 전화번호·이메일이 보이면 잡는다."""
    phones = sorted({p for p in PHONE_RE.findall(text) if _re.sub(r"\D", "", p) != "01000000000"})
    emails = sorted(set(EMAIL_RE.findall(text)))
    return phones + emails

results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("OK   " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))


def serve():
    handler = lambda *a, **kw: http.server.SimpleHTTPRequestHandler(*a, directory=DIST, **kw)  # noqa: E731
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def body_text(page):
    return " ".join(page.inner_text("body").split())


def css(page, selector, prop):
    return page.evaluate(
        """([sel, prop]) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          return getComputedStyle(el)[prop];
        }""",
        [selector, prop],
    )


def stock_preview(page):
    return page.evaluate(
        """() => {
          const root = document.querySelector('[data-testid=v6-photo-stock-preview]');
          if (!root) return null;
          const img = root.querySelector('img');
          const bg = [...root.querySelectorAll('*')]
            .map((e) => getComputedStyle(e).backgroundImage || '')
            .find((b) => b.includes('abi-biz.pages.dev/stock'));
          return { img: img ? img.getAttribute('src') : null, bg: bg || null };
        }"""
    )


def preview_has(page, needle):
    data = stock_preview(page)
    if not data:
        return False, "no preview"
    blob = (data.get("img") or "") + " " + (data.get("bg") or "")
    return needle in blob, blob[:120]


def main():
    if not os.path.isdir(DIST):
        print("dist/ 가 없습니다 — npx expo export --platform web 먼저")
        return 1
    httpd = serve()
    errors = []
    failed_requests = []
    blocked_ai = [
        "api.jarvisclaw.ai",
        "oai.endpoints.kepler.ai.cloud.ovh.net",
        "flm.stonech.at",
        "text.pollinations.ai",
    ]
    hosted = {"html": "", "posts": 0, "puts": 0}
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

            def handle_host(route):
                request = route.request
                cors = {
                    "access-control-allow-origin": "*",
                    "access-control-allow-methods": "GET,POST,PUT,OPTIONS",
                    "access-control-allow-headers": "content-type",
                }
                if "/stock/" in request.url:
                    # 업종별 기본 사진은 실제 라이브(abi-biz.pages.dev/stock/*.webp)에서 받는다.
                    route.continue_()
                    return
                if request.method == "OPTIONS":
                    route.fulfill(status=204, headers=cors, body="")
                    return
                if "/api/site" in request.url:
                    try:
                        payload = json.loads(request.post_data or "{}")
                    except Exception:
                        payload = {}
                    if request.method == "POST":
                        hosted["posts"] += 1
                        hosted["html"] = payload.get("html", "")
                        route.fulfill(
                            status=200,
                            headers={**cors, "content-type": "application/json"},
                            body=json.dumps({
                                "ok": True, "id": MOCK_ID, "url": MOCK_URL, "key": MOCK_KEY,
                                "updatedAt": 1766000000000,
                            }),
                        )
                        return
                    if request.method == "PUT":
                        hosted["puts"] += 1
                        route.fulfill(
                            status=200,
                            headers={**cors, "content-type": "application/json"},
                            body=json.dumps({"ok": True, "id": MOCK_ID, "url": MOCK_URL, "updatedAt": 1766000001000}),
                        )
                        return
                route.fulfill(
                    status=200,
                    headers={**cors, "content-type": "text/html; charset=utf-8"},
                    body=hosted["html"] or "<html><body>no page</body></html>",
                )

            ctx.route("**://abi-biz.pages.dev/**", handle_host)
            for host in [
                "api.jarvisclaw.ai",
                "oai.endpoints.kepler.ai.cloud.ovh.net",
                "flm.stonech.at",
                "text.pollinations.ai",
            ]:
                ctx.route(f"**://{host}/**", lambda route: route.abort())

            page = ctx.new_page()
            page.on("console", lambda m: errors.append((m.type, m.text)) if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(("pageerror", str(e))))
            page.on("requestfailed", lambda r: failed_requests.append(r.url))
            page.on("dialog", lambda dialog: dialog.accept())

            page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle", timeout=60000)
            page.wait_for_selector("text=우리 가게 소개 만들기", timeout=30000)
            page.wait_for_timeout(800)

            page.get_by_test_id("v6-start").click()
            page.wait_for_selector("[data-testid=v6-name-input]", timeout=15000)
            page.wait_for_timeout(700)

            # ══ 02 대표 사진 블록 — 접힘 없이 바로 ═══════════════════
            check("02 머리글 '02 / 03'", page.get_by_test_id("v6-step").inner_text().strip() == "02 / 03")
            check("02 대표 사진 블록이 '더 적기' 없이 보인다", page.get_by_test_id("v6-photo-block").count() == 1 and page.get_by_test_id("v6-photo-block").is_visible())
            check("02 더 적기 패널은 닫힌 상태", page.get_by_test_id("v6-more-panel").count() == 0)
            b2 = body_text(page)
            check("02 '대표 사진' 라벨 + 선택지 3개", all(x in b2 for x in ["대표 사진", "내 사진", "기본 사진", "글자만"]), b2[:160])
            check("02 기본값은 '기본 사진'(선택 강조 #1D608B)", css(page, "[data-testid=v6-photo-mode-stock]", "backgroundColor") == "rgb(29, 96, 139)" and css(page, "[data-testid=v6-photo-mode-custom]", "backgroundColor") != "rgb(29, 96, 139)", str(css(page, "[data-testid=v6-photo-mode-stock]", "backgroundColor")))
            ok, blob = preview_has(page, "abi-biz.pages.dev/stock/bakery.webp")
            check("02 기본 사진 미리보기 = 베이커리 기본 사진", ok, blob)
            loaded = page.evaluate(
                """() => new Promise((res) => {
                  const img = document.querySelector('[data-testid=v6-photo-stock-preview] img');
                  if (img && img.complete && img.naturalWidth > 0) return res(img.naturalWidth);
                  const i = new Image(); i.onload = () => res(i.naturalWidth); i.onerror = () => res(0);
                  i.src = 'https://abi-biz.pages.dev/stock/bakery.webp';
                })"""
            )
            check("02 미리보기 사진이 실제로 로드됨 (라이브 webp)", loaded and loaded > 0, str(loaded))

            page.evaluate(
                """() => {
                  const el = document.querySelector('[data-testid=v6-photo-block]');
                  let n = el.parentElement;
                  while (n) {
                    if (n.scrollHeight > n.clientHeight + 4) { n.scrollTop += el.getBoundingClientRect().top - 420; break; }
                    n = n.parentElement;
                  }
                }"""
            )
            page.wait_for_timeout(300)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v610-step2-photo.png"))
            page.evaluate(
                """() => {
                  const el = document.querySelector('[data-testid=v6-photo-block]');
                  let n = el.parentElement;
                  while (n) { if (n.scrollHeight > n.clientHeight + 4) { n.scrollTop = 0; break; } n = n.parentElement; }
                }"""
            )
            page.wait_for_timeout(150)

            # 선택지 전환
            page.get_by_test_id("v6-photo-mode-none").click()
            page.wait_for_timeout(300)
            check("02 '글자만' → 사진 없이 안내", page.get_by_test_id("v6-photo-none-hint").count() == 1 and page.get_by_test_id("v6-photo-stock-preview").count() == 0)
            page.get_by_test_id("v6-photo-mode-custom").click()
            page.wait_for_timeout(300)
            check("02 '내 사진' → 갤러리에서 고르기 + 카메라로 찍기 버튼", page.get_by_test_id("v6-photo-gallery").count() == 1 and page.get_by_test_id("v6-photo-camera").count() == 1)
            page.get_by_test_id("v6-photo-mode-stock").click()
            page.wait_for_timeout(300)
            check("02 '기본 사진'으로 되돌아옴", page.get_by_test_id("v6-photo-stock-preview").count() == 1)

            # 더 적기 → 업종 바꾸면 기본 사진이 바뀐다
            page.get_by_test_id("v6-more-toggle").click()
            page.wait_for_timeout(400)
            more = body_text(page)
            check("02 더 적기 안: 업종·주소·영업시간·대표 메뉴 (사진 없음)", all(x in more for x in ["업종", "주소", "영업시간", "대표 메뉴"]) and page.get_by_test_id("v6-photo-gallery").count() == 0)
            page.get_by_test_id("v6-kind-input").fill("네일")
            page.wait_for_timeout(500)
            ok_b, blob_b = preview_has(page, "abi-biz.pages.dev/stock/beauty.webp")
            check("02 업종 '네일' → 기본 사진 미리보기가 beauty.webp 로 바뀜", ok_b, blob_b)
            page.get_by_test_id("v6-kind-input").fill("공방")
            page.wait_for_timeout(500)
            ok_c, blob_c = preview_has(page, "abi-biz.pages.dev/stock/boutique.webp")
            check("02 업종 '공방' → boutique.webp", ok_c, blob_c)
            page.get_by_test_id("v6-kind-input").fill("에어컨 청소")
            page.wait_for_timeout(500)
            ok_d, blob_d = preview_has(page, "abi-biz.pages.dev/stock/service.webp")
            check("02 업종 '에어컨 청소' → service.webp", ok_d, blob_d)
            page.get_by_test_id("v6-kind-input").fill("베이커리")
            page.wait_for_timeout(500)
            ok_e, blob_e = preview_has(page, "abi-biz.pages.dev/stock/bakery.webp")
            check("02 업종 '베이커리' → bakery.webp", ok_e, blob_e)

            page.get_by_test_id("v6-name-input").fill("모모네 빵집")
            page.get_by_test_id("v6-phone-input").fill("010-0000-0000")
            page.get_by_test_id("v6-intro-input").fill("매일 아침 빵을 구워요")
            page.get_by_test_id("v6-addr-input").fill("천안시 동네 골목길 12")
            page.get_by_test_id("v6-hours-input").fill("매일 09:00 – 19:00")
            page.get_by_test_id("v6-menu-input").fill("소금빵 3,500원 · 바게트 4,800원")
            page.wait_for_timeout(300)

            sw = page.evaluate("() => [document.documentElement.scrollWidth, window.innerWidth]")
            check("02 가로 넘침 0", sw[0] <= sw[1], str(sw))

            page.get_by_test_id("v6-submit").click()
            page.wait_for_selector("[data-testid=v6-loading-msg]", timeout=15000)
            page.wait_for_selector("[data-testid=v6-step3]", timeout=30000)
            page.wait_for_timeout(600)
            check("제출 → 03 / 03 완성", page.get_by_test_id("v6-step").inner_text().strip() == "03 / 03")

            docs = (page.evaluate("(k) => JSON.parse(localStorage.getItem(k) || 'null')", STORE_KEY) or {}).get("documents", [])
            meta = docs[0]["meta"] if docs else {}
            check("로컬 저장소 meta.photoMode === 'stock'", meta.get("photoMode") == "stock", str(meta.get("photoMode")))
            check("로컬 저장소 tone === 'store'", meta.get("tone") == "store", str(meta.get("tone")))

            html = hosted["html"]
            check("호스팅 POST · 생성 HTML 수신", hosted["posts"] >= 1 and "모모네 빵집" in html)
            check("생성 HTML: 01 bakery 아키텍처", 'class="page bakery" data-tone="store"' in html)
            check("생성 HTML: 기본 사진(베이커리 webp) 자동 삽입", f'src="{STOCK_BASE}/bakery.webp"' in html and 'class="nophoto"' not in html)
            check("생성 HTML: LocalBusiness JSON-LD + description", 'application/ld+json' in html and '"@type":"Bakery"' in html and '<meta name="description"' in html)
            check("생성 HTML: Powered by A·BI 유지", 'Powered by <span class="abi">A·BI</span>' in html and 'href="https://ajak-75.github.io/"' in html)

            with open(os.path.join(DOWNLOADS, "abi-v610-generated-page.html"), "w", encoding="utf-8") as fh:
                fh.write(html)

            sw3 = page.evaluate("() => [document.documentElement.scrollWidth, window.innerWidth]")
            check("03 가로 넘침 0", sw3[0] <= sw3[1], str(sw3))

            # 개인정보 0
            all_text = body_text(page) + html
            hits = pii_hits(all_text)
            check("개인정보 패턴 0건 (화면 + 생성 HTML)", len(hits) == 0, str(hits))

            # 키 없는 AI 게이트웨이 4곳은 오프라인으로 의도 차단 — 그 외 앱 오류만 센다.
            app_errors = [
                e for e in errors
                if not (e[0] == "error" and "ERR_FAILED" in e[1])
            ]
            unexpected_failures = [u for u in failed_requests if not any(h in u for h in blocked_ai)]
            check("앱 콘솔·페이지 오류 0 (의도 차단한 키 없는 AI 4곳 제외)", len(app_errors) == 0, str(app_errors[:3]))
            check("의도 차단 외 실패 요청 0", len(unexpected_failures) == 0, str(unexpected_failures[:3]))
            browser.close()
    finally:
        httpd.shutdown()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
    if failed:
        print("FAILED:", [r[0] for r in failed])
        return 1
    print("ALL OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
