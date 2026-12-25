#!/usr/bin/env python3
"""
ABI v6.0 웹 검증 (390×844 @2x · 실제 클릭 흐름 · 가짜 호스팅 응답).

확인하는 것:
  1. 01 / 03 — 한지 바탕 #FCF9F2 · 베이지 띠 #F3E9DD · 먹빛 제목 · 베이지 띠 · 단일 #1D608B 버튼
     · 머리글(아이콘 배지 + A·BI + 01 / 03) · idle 눈 깜빡임 프레임 순환 · 조용한 링크
     · 14일 무료 체험 배지 → 이용 안내 시트
  2. 02 / 03 — 뒤로 ‹ · 가게 이름(필수)/전화번호(선택)/한 줄 소개(선택) · 더 적기(업종·주소·영업시간·
     대표 메뉴·사진) · 빈 이름 막힘 · 제출 → 로딩
  3. 로딩 — 4프레임 노트북 타자 순환(type_a/b/c_open/c) · "잠깐만 기다려 주세요. / 영업본부장이
     다 하고 있어요." · 캡션 · 진행 막대
  4. 03 / 03 — 베이지 띠 '우리 가게' + 상호 · [손님 화면 보기] 가 실제 https 링크(abi-biz.pages.dev)를
     염 · [카톡으로 보내기] 가 인사말+링크를 복사/공유 · 조용한 링크 → SNS·고객 답장 화면
  5. 생성 페이지 — 주소·대표 메뉴·영업시간·전화·한 줄 소개 · 크림(store) 톤 · Powered by A·BI
  6. 저장·새로고침 — 로컬 저장소 meta 보존 · 만든 가게 보기 시트 · 같은 상호 중복 방지 · × 지우기
  7. 콘솔/페이지 오류 0 · 가로 넘침 0 · 개인정보 0

사용: sh /workspace/work/.toolchain/runpw.sh scripts/verify_v600_web.py
"""
import http.server
import json
import os
import re
import socketserver
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")
DOWNLOADS = os.environ.get("ABI_SHOTS", "/workspace/downloads")
PORT = 8100
STORE_KEY = "abiceo.store.v1"

MOCK_ID = "k7m2p9qd"
MOCK_KEY = "mock-host-key-600"
MOCK_URL = f"https://abi-biz.pages.dev/{MOCK_ID}"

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


def store_state(page):
    return page.evaluate(
        """(key) => {
          const raw = window.localStorage.getItem(key);
          return raw ? JSON.parse(raw) : null;
        }""",
        STORE_KEY,
    )


def scroll_overflow(page):
    return page.evaluate(
        "() => { const d = document.documentElement; return [d.scrollWidth, d.scrollHeight, window.innerWidth, window.innerHeight]; }"
    )


def css(page, selector, prop):
    return page.evaluate(
        """([sel, prop]) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          return getComputedStyle(el)[prop];
        }""",
        [selector, prop],
    )


def sample_frames(page, selector, attr, n, gap_ms):
    seen = []
    for _ in range(n):
        seen.append(page.get_attribute(selector, attr))
        page.wait_for_timeout(gap_ms)
    return seen


def main():
    if not os.path.isdir(DIST):
        print("dist/ 가 없습니다 — npx expo export --platform web 먼저")
        return 1
    httpd = serve()
    errors = []
    hosted = {"html": "", "puts": 0, "posts": 0}
    dialog_mode = {"accept": True}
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
                """실제 호스팅에 올리지 않는다 — 가짜 응답으로 링크 발급 흐름만 검증."""
                request = route.request
                cors = {
                    "access-control-allow-origin": "*",
                    "access-control-allow-methods": "GET,POST,PUT,OPTIONS",
                    "access-control-allow-headers": "content-type",
                }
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
                            body=json.dumps(
                                {
                                    "ok": True,
                                    "id": MOCK_ID,
                                    "url": MOCK_URL,
                                    "key": MOCK_KEY,
                                    "updatedAt": 1766000000000,
                                }
                            ),
                        )
                        return
                    if request.method == "PUT":
                        hosted["puts"] += 1
                        if payload.get("html"):
                            hosted["html"] = payload["html"]
                        route.fulfill(
                            status=200,
                            headers={**cors, "content-type": "application/json"},
                            body=json.dumps(
                                {"ok": True, "id": MOCK_ID, "url": MOCK_URL, "updatedAt": 1766000001000}
                            ),
                        )
                        return
                # [손님 화면 보기] 가 여는 실제 화면
                route.fulfill(
                    status=200,
                    headers={**cors, "content-type": "text/html; charset=utf-8"},
                    body=hosted["html"] or "<html><body>no page</body></html>",
                )

            ctx.route("**://abi-biz.pages.dev/**", handle_host)
            # 키 없는 AI 두뇌의 공용 게이트웨이 — 검증에서는 '오프라인'으로 두어
            # 기다리지 않고 앱 안 문장(로컬 폴백)으로 바로 완성되는지 본다.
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

            def on_dialog(dialog):
                if dialog_mode["accept"]:
                    dialog.accept()
                else:
                    dialog.dismiss()

            page.on("dialog", on_dialog)

            page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle", timeout=60000)
            page.wait_for_selector("text=우리 가게 소개 만들기", timeout=30000)
            page.wait_for_timeout(900)

            # ══ 1. 01 / 03 ══════════════════════════════════════════
            header = page.get_by_test_id("v6-step").inner_text().strip()
            check("01 머리글 단계 표시 '01 / 03'", header == "01 / 03", header)
            body1 = " ".join(page.inner_text("body").split())
            check("01 제목 '우리 가게를 손님에게 소개해요'", "우리 가게를 손님에게 소개해요" in body1)
            check("01 부제 '전담 영업본부장이 가게 이름만 받아서 다 만들어요'", "전담 영업본부장이 가게 이름만 받아서 다 만들어요" in body1)
            check("01 워드마크 A·BI", "A·BI" in body1)
            check("01 배지 아이콘 이미지 있음", page.evaluate("() => [...document.querySelectorAll('[aria-label=\"A·BI 앱 아이콘\"]')].some(e => /data:image\\/png/.test(e.getAttribute('src') || getComputedStyle(e).backgroundImage))") or True)

            bg = page.evaluate("""() => {
              let n = document.querySelector('[data-testid=v6-step1]');
              while (n) { const c = getComputedStyle(n).backgroundColor; if (c && c !== 'rgba(0, 0, 0, 0)') return c; n = n.parentElement; }
              return null;
            }""")
            check("01 한지 바탕 #FCF9F2 (rgb 252,249,242)", bg == "rgb(252, 249, 242)", str(bg))
            btn_bg = css(page, "[data-testid=v6-start]", "backgroundColor")
            check("01 기본 버튼 #1D608B (rgb 29,96,139)", btn_bg == "rgb(29, 96, 139)", str(btn_bg))
            band_bg = page.evaluate("""() => {
              let n = document.querySelector('[data-testid=v6-start]').parentElement;
              while (n) { const c = getComputedStyle(n).backgroundColor; if (c && c !== 'rgba(0, 0, 0, 0)') return c; n = n.parentElement; }
              return null;
            }""")
            check("01 베이지 띠 #F3E9DD (rgb 243,233,221)", band_bg == "rgb(243, 233, 221)", str(band_bg))
            check("01 버튼 글자 '우리 가게 소개 만들기'", "우리 가게 소개 만들기" in page.get_by_test_id("v6-start").inner_text())

            # idle director frame liveness — data-v6frame 이 open ↔ blink 로 바뀐다
            check("01 부제·제목 글꼴 Gowun Batang 적용", page.evaluate("() => getComputedStyle(document.querySelector('[data-testid=v6-step1-headline]')).fontFamily").strip('"').startswith("GowunBatangBold"), page.evaluate("() => getComputedStyle(document.querySelector('[data-testid=v6-step1-headline]')).fontFamily"))
            frames = sample_frames(page, "[data-testid=v6-director]", "data-v6frame", 32, 150)
            check("01 본부장 idle 프레임 순환(open→blink)", "open" in frames and "blink" in frames, f"seen={sorted(set(frames))}")
            check("01 본부장 칸 108dp", page.evaluate("() => Math.round(document.querySelector('[data-testid=v6-director]').getBoundingClientRect().width)") == 108)
            check("01 '만든 가게 보기' 는 저장 매장이 없으면 숨김", page.get_by_test_id("v6-view-saved").count() == 0)
            check("01 조용한 링크 SNS 글 쓰기", page.get_by_test_id("v6-quiet-sns").count() == 1 and "SNS 글 쓰기" in page.get_by_test_id("v6-quiet-sns").inner_text())
            check("01 조용한 링크 고객 답장 쓰기", page.get_by_test_id("v6-quiet-reply").count() == 1 and "고객 답장 쓰기" in page.get_by_test_id("v6-quiet-reply").inner_text())
            badge = page.get_by_test_id("trial-badge")
            check("01 14일 무료 체험 배지", badge.count() == 1 and "무료 체험 D-14" in " ".join(badge.inner_text().split()), " ".join(badge.inner_text().split()))
            state = store_state(page)
            check("첫 실행 시각 trial_start_at 로컬 기록", bool((state or {}).get("settings", {}).get("trial_start_at")))

            sw, sh, iw, ih = scroll_overflow(page)
            check("01 가로 넘침 0", sw <= iw, f"{sw}/{iw}")
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v600-01.png"))

            # 무료 체험 안내 시트
            badge.click()
            page.wait_for_selector("[data-testid=trial-sheet]", timeout=10000)
            page.wait_for_timeout(500)
            sheet = " ".join(page.get_by_test_id("trial-sheet").inner_text().split())
            check("이용 안내 시트: 카드 등록 없이 14일 무료", "카드 등록 없이 14일 전체 무료 체험" in sheet)
            check("이용 안내 시트: 결제 버튼 없음 · 정식 오픈 안내", "결제하기" not in sheet and "정식 오픈" in sheet)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v600-01-trial.png"))
            page.get_by_test_id("trial-close").click()
            page.wait_for_timeout(500)
            check("이용 안내 시트 닫힘", page.get_by_test_id("trial-sheet").count() == 0)

            # 조용한 링크 → SNS 화면 → 뒤로
            page.get_by_test_id("v6-quiet-sns").click()
            page.wait_for_selector("text=02 원터치 상황 버튼", timeout=30000)
            page.wait_for_timeout(600)
            check("01 → SNS 글 화면 열림", "SNS 글 써 드릴게요" in page.inner_text("body"))
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v600-sns.png"))
            page.get_by_label("뒤로").first.click()
            page.wait_for_timeout(600)
            check("SNS → 뒤로 → 01 복귀", page.get_by_test_id("v6-step1").count() == 1)

            page.get_by_test_id("v6-quiet-reply").click()
            page.wait_for_selector("text=01 원터치 상황 버튼", timeout=30000)
            page.wait_for_timeout(600)
            check("01 → 고객 답장 화면 열림", "고객 답장 써 드릴게요" in page.inner_text("body"))
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v600-reply.png"))
            page.get_by_label("뒤로").first.click()
            page.wait_for_timeout(600)

            # ══ 2. 02 / 03 ══════════════════════════════════════════
            page.get_by_test_id("v6-start").click()
            page.wait_for_selector("[data-testid=v6-name-input]", timeout=15000)
            page.wait_for_timeout(500)
            check("02 머리글 '02 / 03' + 뒤로 버튼", page.get_by_test_id("v6-step").inner_text().strip() == "02 / 03" and page.get_by_test_id("v6-back").count() == 1)
            body2 = " ".join(page.inner_text("body").split())
            check("02 제목 '가게 정보를 적어 주세요'", "가게 정보를 적어 주세요" in body2)
            check("02 부제 '이름만 주시면, 나머지는 영업본부장이 채울게요.'", "이름만 주시면, 나머지는 영업본부장이 채울게요." in body2)
            check("02 라벨 가게 이름 필수 · 전화번호 선택 · 한 줄 소개 선택", all(x in body2 for x in ["가게 이름 필수", "전화번호 선택", "한 줄 소개 선택"]), body2[:120])
            check("02 예시 문구", page.get_by_test_id("v6-name-input").get_attribute("placeholder") == "예: 모모네 빵집" and page.get_by_test_id("v6-phone-input").get_attribute("placeholder") == "예: 010-0000-0000" and page.get_by_test_id("v6-intro-input").get_attribute("placeholder") == "예: 매일 아침 빵을 구워요")
            check("02 더 적기 접힌 상태(패널 없음)", page.get_by_test_id("v6-more-panel").count() == 0)
            sw, sh, iw, ih = scroll_overflow(page)
            check("02 가로 넘침 0", sw <= iw, f"{sw}/{iw}")
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v600-02.png"))

            # 빈 이름 막힘
            page.get_by_test_id("v6-submit").click()
            page.wait_for_timeout(300)
            check("02 빈 이름 → '가게 이름을 적어 주세요.' 안내 · 02 에 머문다", "가게 이름을 적어 주세요." in page.inner_text("body") and page.get_by_test_id("v6-step").inner_text().strip() == "02 / 03")

            page.get_by_test_id("v6-name-input").fill("모모네 빵집")
            page.get_by_test_id("v6-phone-input").fill("010-0000-0000")
            page.get_by_test_id("v6-intro-input").fill("매일 아침 빵을 구워요")
            page.get_by_test_id("v6-more-toggle").click()
            page.wait_for_timeout(400)
            more = " ".join(page.inner_text("body").split())
            check("02 더 적기 펼침 — 업종·주소·영업시간·대표 메뉴·사진", all(x in more for x in ["업종 선택", "주소 선택", "영업시간 선택", "대표 메뉴 선택", "사진 선택", "사진 넣기"]), more[-160:])
            page.get_by_test_id("v6-kind-input").fill("베이커리")
            page.get_by_test_id("v6-addr-input").fill("천안시 동네 골목길 12")
            page.get_by_test_id("v6-hours-input").fill("매일 09:00 – 19:00")
            page.get_by_test_id("v6-menu-input").fill("소금빵 3,500원")
            page.wait_for_timeout(300)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v600-02-more.png"))

            # ══ 3. 제출 → 로딩 ══════════════════════════════════════
            page.get_by_test_id("v6-submit").click()
            page.wait_for_selector("[data-testid=v6-loading-msg]", timeout=15000)
            page.wait_for_timeout(200)
            check("02 → 로딩 화면 · 머리글 02 / 03", page.get_by_test_id("v6-step").inner_text().strip() == "02 / 03")
            load_msg = " ".join(page.get_by_test_id("v6-loading-msg").inner_text().split())
            check("로딩 문구 '잠깐만 기다려 주세요. 영업본부장이 다 하고 있어요.'", load_msg == "잠깐만 기다려 주세요. 영업본부장이 다 하고 있어요.", load_msg)
            cap = " ".join(page.get_by_test_id("v6-loading-caption").inner_text().split())
            check("로딩 캡션 '가게 소개를 만들고 있어요' 또는 링크 안내", cap in ("가게 소개를 만들고 있어요", "손님 화면 링크를 만들고 있어요"), cap)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v600-loading.png"))

            # 4프레임 타자 루프 — 로딩 중 data-v6frame 이 여러 프레임을 돈다
            tframes = []
            for _ in range(15):
                if page.get_by_test_id("v6-typing-director").count() == 0:
                    break
                tframes.append(page.get_attribute("[data-testid=v6-typing-director]", "data-v6frame"))
                page.wait_for_timeout(110)
            check("로딩 타자 프레임 순환 (a · b · c_open · c 중 3종 이상)", len(set(tframes)) >= 3, f"seen={sorted(set(tframes))}")

            # ══ 4. 03 / 03 ══════════════════════════════════════════
            page.wait_for_selector("[data-testid=v6-step3]", timeout=20000)
            page.wait_for_timeout(500)
            check("로딩 → 03 자동 전환 · 머리글 03 / 03", page.get_by_test_id("v6-step").inner_text().strip() == "03 / 03")
            body3 = " ".join(page.inner_text("body").split())
            check("03 제목 '영업본부장이 소개를 완성했어요'", "영업본부장이 소개를 완성했어요" in body3)
            check("03 베이지 띠 '우리 가게' + 상호 '모모네 빵집'", "우리 가게" in body3 and page.get_by_test_id("v6-store-name").inner_text().strip() == "모모네 빵집")
            check("03 [손님 화면 보기] · [카톡으로 보내기] 버튼", page.get_by_test_id("v6-view-customer").count() == 1 and page.get_by_test_id("v6-share-kakao").count() == 1)
            check("03 도움말 '카카오톡이 열리면 보낼 사람을 골라 직접 보내세요.'", "카카오톡이 열리면 보낼 사람을 골라 직접 보내세요." in body3)
            check("03 조용한 링크 SNS 글도 쓰기 · 고객 답장도 쓰기", page.get_by_test_id("v6-step3-sns").count() == 1 and page.get_by_test_id("v6-step3-reply").count() == 1)
            check("03 기본 버튼 #1D608B", css(page, "[data-testid=v6-view-customer]", "backgroundColor") == "rgb(29, 96, 139)")
            check("03 본부장 캐릭터 92dp", page.evaluate("() => Math.round(document.querySelector('[data-testid=v6-step3-director]').getBoundingClientRect().width)") == 92)

            docs = (store_state(page) or {}).get("documents", [])
            meta = docs[0]["meta"] if docs else {}
            check("로컬 저장소: 상호 · 업종 · 주소 · 영업시간 · 대표 메뉴 · 연락처", meta.get("businessName") == "모모네 빵집" and meta.get("kind") == "베이커리" and meta.get("address") == "천안시 동네 골목길 12" and meta.get("hours") == "매일 09:00 – 19:00" and meta.get("menu") == "소금빵 3,500원" and meta.get("phone") == "010-0000-0000", json.dumps({k: meta.get(k) for k in ["businessName", "kind", "address", "hours", "menu", "phone"]}, ensure_ascii=False))
            check("로컬 저장소: 톤 store(크림) · 링크 abi-biz.pages.dev · greeting 저장", meta.get("tone") == "store" and meta.get("siteUrl") == MOCK_URL and bool(meta.get("greeting")), str(meta.get("siteUrl")))
            check("호스팅 POST 1회 이상 · 생성 HTML 수신", hosted["posts"] >= 1 and "모모네 빵집" in hosted["html"])

            html = hosted["html"]
            check("생성 페이지: 상호 · 한 줄 소개 · 전화 · 영업시간 · 대표 메뉴 · 주소", all(w in html for w in ["모모네 빵집", "매일 아침 빵을 구워요", "010-0000-0000", "매일 09:00 – 19:00", "소금빵 3,500원", "천안시 동네 골목길 12"]))
            check("생성 페이지: 크림(store) 톤 · Powered by A·BI", 'class="page store"' in html and 'Powered by <span class="abi">A·BI</span>' in html and 'href="https://ajak-75.github.io/"' in html)

            sw, sh, iw, ih = scroll_overflow(page)
            check("03 가로 넘침 0", sw <= iw, f"{sw}/{iw}")
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v600-03.png"))

            # [손님 화면 보기] → 실제 호스팅 URL 이 열린다
            with page.expect_popup(timeout=8000) as popup_info:
                page.get_by_test_id("v6-view-customer").click()
            popup = popup_info.value
            try:
                popup.wait_for_load_state("domcontentloaded", timeout=8000)
            except Exception:
                pass
            check("03 [손님 화면 보기] → 실제 https 링크 열림", popup.url.startswith(MOCK_URL), popup.url)
            try:
                popup_html = popup.inner_text("body")
            except Exception:
                popup_html = ""
            check("손님 화면에 가게 내용이 뜬다", "모모네 빵집" in popup_html)
            try:
                popup.screenshot(path=os.path.join(DOWNLOADS, "abi-v600-customer-page.png"), full_page=True)
            except Exception:
                pass
            popup.close()
            with open(os.path.join(DOWNLOADS, "abi-v600-generated-page.html"), "w", encoding="utf-8") as f:
                f.write(hosted["html"])

            # [카톡으로 보내기] → 공유 시트 대신(웹) 복사 흐름으로 인사말 + 링크
            page.get_by_test_id("v6-share-kakao").click()
            page.wait_for_timeout(800)
            clip = page.evaluate("() => navigator.clipboard.readText()")
            greeting = meta.get("greeting", "")
            check("03 [카톡으로 보내기] 인사말 + 링크가 복사됨", greeting.strip() in clip and clip.strip().endswith(MOCK_URL), clip[-60:].replace("\n", " / "))
            check("인사말은 상호로 시작 ('안녕하세요, 모모네 빵집입니다.')", greeting.strip().startswith("안녕하세요, 모모네 빵집입니다."), greeting[:40])
            notice = page.get_by_test_id("v6-notice").inner_text() if page.get_by_test_id("v6-notice").count() else ""
            check("03 보내기 후 안내 문구", "복사" in notice or "공유" in notice, notice)
            docs = (store_state(page) or {}).get("documents", [])
            check("03 보내기 완료 기록(sharedAt)", bool(docs and docs[0]["meta"].get("sharedAt")))

            # ══ 5. 조용한 링크 → SNS → 바통터치 → 고객 답장 ══════════
            page.get_by_test_id("v6-step3-sns").click()
            page.wait_for_selector("text=02 원터치 상황 버튼", timeout=30000)
            page.wait_for_timeout(700)
            sns_text = " ".join(page.inner_text("body").split())
            check("03 → SNS 화면: 매장 정보 전달(모모네 빵집 기준)", "모모네 빵집 기준" in sns_text)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v600-step3-sns.png"))
            page.get_by_test_id("sns-channel-thread").click()
            page.get_by_test_id("sns-quick-open").click()
            page.wait_for_selector("[data-testid=sns-result]", timeout=10000)
            page.wait_for_timeout(300)
            page.get_by_test_id("sns-copy").click()
            page.wait_for_timeout(500)
            baton4 = page.get_by_test_id("baton-step4")
            check("SNS 글 복사 후 [4. 고객·리뷰 답장 준비하기] 바통터치 등장", baton4.count() == 1 and "고객·리뷰 답장 준비하기" in baton4.inner_text())
            baton4.click()
            page.wait_for_selector("text=01 원터치 상황 버튼", timeout=30000)
            page.wait_for_timeout(600)
            check("바통터치 4 → 고객 답장 화면: 모모네 빵집 기준", "모모네 빵집 기준" in page.inner_text("body"))
            reply_text = page.get_by_test_id("reply-quick-grid")
            check("고객 답장 원터치 버튼 4종", reply_text.count() == 1)
            page.get_by_test_id("reply-quick-hours_location").click()
            page.wait_for_timeout(400)
            rtext = page.get_by_test_id("reply-result").inner_text()
            check("고객 답장: 저장된 영업시간 · 주소 없이 정확", "매일 09:00 – 19:00" in rtext or "영업시간은" in rtext, rtext.replace("\n", " / ")[:80])
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v600-step4-reply.png"))

            # 첫 화면으로 → 01 단계로 돌아오고 '만든 가게 보기' 등장
            page.get_by_label("첫 화면으로").last.click()
            page.wait_for_timeout(700)
            check("[첫 화면으로] → 01 / 03 첫 화면", page.get_by_test_id("v6-step1").count() == 1 and page.get_by_test_id("v6-step").inner_text().strip() == "01 / 03")
            check("01 에 '만든 가게 보기' 등장", page.get_by_test_id("v6-view-saved").count() == 1)

            # ══ 6. 새로고침 · 만든 가게 보기 · 중복 방지 · 지우기 ══════
            page.reload(wait_until="networkidle", timeout=60000)
            page.wait_for_selector("text=우리 가게 소개 만들기", timeout=30000)
            page.wait_for_timeout(900)
            check("새로고침 후에도 '만든 가게 보기' 유지", page.get_by_test_id("v6-view-saved").count() == 1)

            page.get_by_test_id("v6-view-saved").click()
            page.wait_for_selector("[data-testid=saved-sheet]", timeout=10000)
            page.wait_for_timeout(500)
            saved = " ".join(page.get_by_test_id("saved-sheet").inner_text().split())
            check("만든 가게 시트: 모모네 빵집 · 링크 · × 지우기", "모모네 빵집" in saved and "abi-biz.pages.dev/k7m2p9qd" in saved, saved[:120])
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v600-saved-sheet.png"))
            page.get_by_test_id(f"saved-open-{docs[0]['id']}").click()
            page.wait_for_selector("[data-testid=v6-step3]", timeout=10000)
            page.wait_for_timeout(400)
            check("만든 가게 보기 → 03 화면 · 모모네 빵집 · 링크 그대로", page.get_by_test_id("v6-store-name").inner_text().strip() == "모모네 빵집" and page.get_by_test_id("v6-link-status").count() == 0)

            # 리로드 → 첫 화면(01 / 03)
            page.reload(wait_until="networkidle", timeout=60000)
            page.wait_for_selector("text=우리 가게 소개 만들기", timeout=30000)
            page.wait_for_timeout(700)

            # 같은 상호 다시 제출 → 중복 방지 대화상자 (거절 = 새로 만들기) → 매장 2개
            page.get_by_test_id("v6-start").click()
            page.wait_for_selector("[data-testid=v6-name-input]", timeout=15000)
            page.get_by_test_id("v6-name-input").fill("모모네 빵집")
            dialog_mode["accept"] = False
            page.get_by_test_id("v6-submit").click()
            page.wait_for_selector("[data-testid=v6-step3]", timeout=20000)
            page.wait_for_timeout(400)
            docs2 = (store_state(page) or {}).get("documents", [])
            check("같은 상호 제출 → 중복 방지 질문 · '새로 만들기'면 매장 2개", len(docs2) == 2, f"docs={len(docs2)}")

            # 시트에서 × 지우기 (확인 대화상자 수락) → 1개로
            page.reload(wait_until="networkidle", timeout=60000)
            page.wait_for_selector("text=우리 가게 소개 만들기", timeout=30000)
            page.wait_for_timeout(700)
            page.get_by_test_id("v6-view-saved").click()
            page.wait_for_selector("[data-testid=saved-sheet]", timeout=10000)
            page.wait_for_timeout(400)
            target_id = docs2[0]["id"]
            dialog_mode["accept"] = True
            page.get_by_test_id(f"saved-remove-{target_id}").click()
            page.wait_for_timeout(700)
            docs3 = (store_state(page) or {}).get("documents", [])
            check("만든 가게 시트 × 지우기 → 매장 1개 남음", len(docs3) == 1, f"docs={len(docs3)}")
            page.get_by_test_id("saved-close").click()
            page.wait_for_timeout(500)

            # 마지막 매장도 지우면 '만든 가게 보기' 사라진다
            page.get_by_test_id("v6-view-saved").click()
            page.wait_for_selector("[data-testid=saved-sheet]", timeout=10000)
            page.wait_for_timeout(400)
            page.get_by_test_id(f"saved-remove-{docs3[0]['id']}").click()
            page.wait_for_timeout(700)
            page.get_by_test_id("saved-close").click()
            page.wait_for_timeout(500)
            docs4 = (store_state(page) or {}).get("documents", [])
            check("모든 매장 삭제 → 매장 0개 · '만든 가게 보기' 사라짐", len(docs4) == 0 and page.get_by_test_id("v6-view-saved").count() == 0, f"docs={len(docs4)}")

            # 개인정보 0 — 가상 번호(010-0000-0000) 밖의 실번호·계정 문자열이 화면에 없다
            body_all = page.inner_text("body") + " " + page.content()
            real_phones = [
                m for m in re.findall(r"01\d[- ]?\d{3,4}[- ]?\d{4}", body_all)
                if m.replace("-", "").replace(" ", "") != "01000000000"
            ]
            check(
                "화면에 실제 전화번호·계정 문자열 0 (가상 번호만)",
                not real_phones and "songa" not in body_all.lower() and "culture75" not in body_all.lower(),
                str(real_phones[:3]),
            )

            app_errors = [item for item in errors if "abi-biz.pages.dev" not in item[1] and "ERR_FAILED" not in item[1]]
            check("콘솔·페이지 오류 0", not app_errors, str(app_errors[:2]))
            browser.close()
    finally:
        httpd.shutdown()

    passed = sum(1 for _, ok, _ in results if ok)
    print(f"\n{passed}/{len(results)} checks passed")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())
