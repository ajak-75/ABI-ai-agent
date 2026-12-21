#!/usr/bin/env python3
"""
ABI v5.9.8 웹 검증 (390×844 · 실제 클릭 흐름 · 가짜 호스팅 응답).

이번 판에서 확인하는 것:
  1. 첫 화면 — `무료 체험 D-14` 배지 → 이용 안내 시트(카드 등록 없음·14일 후 광고페이지 1장
     유지·정식 유료 플랜 월 9,900원·결제 버튼 없음) · 문구는 "광고페이지"로 통일
  2. 01 광고페이지 만들기 — 새 4종 템플릿(크림·로즈·아이보리·블랙)의 구조·폰트·푸터
     `Powered by A·BI`(https://ajak-75.github.io/)·영업시간 줄
  3. 1→2→3→4 바통터치 — 1번 완성 화면 아래 [2. 단골에게 문자·카톡 보내기 →],
     복사 후 [3. 오늘 SNS 홍보 글도 써 보기 →], 복사 후 [4. 고객·리뷰 답장 준비하기 →]
  4. 3번 원터치 상황 버튼 4종 × 채널 말투(스레드 반말·인스타 해시태그·당근 전화/링크·네이버 공지)
     4번 원터치 상황 버튼 4종 출력 품질 · 기존 자유 입력칸 유지
  5. 사장님이 적은 가게 정보(상호·업종·영업시간·연락처·링크)의 로컬 저장소 보존
  6. 콘솔/페이지 오류 0 · 화면에 "홈페이지" 0건

사용: sh /workspace/work/.toolchain/runpw.sh scripts/verify_v598_web.py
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
PORT = 8098
STORE_KEY = "abiceo.store.v1"

MOCK_ID = "k7m2p9qd"
MOCK_KEY = "mock-host-key-598"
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


def clean_label(text):
    """버튼 안 라인 아이콘 글리프(사설 영역 문자)를 떼고 글자만 남긴다."""
    return re.sub(r"[\ue000-\uf8ff\s]+", " ", text).strip()


def boxes(page, selector):
    return page.evaluate(
        """(sel) => [...document.querySelectorAll(sel)].map((el) => {
             const b = el.getBoundingClientRect();
             return {x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width),
                     h: Math.round(b.height), t: el.innerText.replace(/[\ue000-\uf8ff]/g, ' ').trim()};
           })""",
        selector,
    )


def is_two_by_two(items):
    if len(items) != 4:
        return False, f"칸 수 {len(items)}"
    top = [items[0], items[1]]
    bottom = [items[2], items[3]]
    ok = (
        abs(top[0]["y"] - top[1]["y"]) <= 2
        and abs(bottom[0]["y"] - bottom[1]["y"]) <= 2
        and bottom[0]["y"] > top[0]["y"] + 20
        and all(abs(item["w"] - top[0]["w"]) <= 2 for item in items)
    )
    return ok, f"y={[i['y'] for i in items]} w={[i['w'] for i in items]}"


def store_state(page):
    return page.evaluate(
        """(key) => {
          const raw = window.localStorage.getItem(key);
          return raw ? JSON.parse(raw) : null;
        }""",
        STORE_KEY,
    )


def main():
    if not os.path.isdir(DIST):
        print("dist/ 가 없습니다 — npx expo export --platform web 먼저")
        return 1
    httpd = serve()
    errors = []
    hosted = {"html": "", "puts": 0, "posts": 0}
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
                route.abort()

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

            page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle", timeout=60000)
            page.wait_for_selector("text=아비 영업본부장", timeout=30000)
            page.wait_for_timeout(900)

            # ── 1. 첫 화면: 네 버튼 + 무료 체험 배지 ─────────────────────
            body = page.inner_text("body")
            check("첫 화면에 '홈페이지' 0건 · '광고페이지' 표기", "홈페이지" not in body and "광고페이지" in body)
            for key, label in {
                "build": "매장 광고페이지 만들기",
                "send": "매장 링크 문자·카톡 보내기",
                "sns": "SNS 글 써 드릴게요",
                "reply": "고객 답장 써 드릴게요",
            }.items():
                card = page.get_by_test_id(f"home-feature-{key}")
                check(f"첫 화면 버튼 {label}", card.count() == 1 and label in card.inner_text())

            badge = page.get_by_test_id("trial-badge")
            check("상단에 '무료 체험 D-14' 배지", badge.count() == 1 and "무료 체험 D-14" in badge.inner_text(), badge.inner_text() if badge.count() else "")
            state = store_state(page)
            check(
                "첫 실행 시각 trial_start_at 이 로컬 저장소에만 기록",
                bool((state or {}).get("settings", {}).get("trial_start_at")),
                str((state or {}).get("settings", {}).get("trial_start_at")),
            )
            trial_start = (state or {}).get("settings", {}).get("trial_start_at")
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v598-home.png"))

            # ── 이용 안내 시트 ──────────────────────────────────────────
            badge.click()
            page.wait_for_selector("[data-testid=trial-sheet]", timeout=10000)
            page.wait_for_timeout(600)
            sheet = page.get_by_test_id("trial-sheet").inner_text()
            sheet_flat = " ".join(sheet.split())
            check("시트: 카드 등록 없이 14일 전체 무료 체험", "카드 등록 없이 14일 전체 무료 체험" in sheet_flat, sheet_flat[:60])
            check("시트: 14일 후 광고페이지 1장 유지", "14일 후에도" in sheet_flat and "광고페이지 1장은 그대로 유지" in sheet_flat)
            check("시트: Powered by A·BI 표기 안내", "Powered by A·BI" in sheet_flat)
            check("시트: 정식 유료 플랜 월 9,900원", "출시 예정" in sheet_flat and "월 9,900원" in sheet_flat)
            check("시트: 유료 혜택 3줄(무제한·표기 제거·확장)", all(w in sheet_flat for w in ["무제한", "표기 제거", "매장 확장"]))
            check("시트: 가짜 결제 버튼 없음", "결제하기" not in sheet_flat and "결제하기" not in page.inner_text("body"))
            check("시트: 정식 오픈 시 안내 문구", "정식 오픈" in sheet_flat)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v598-trial-sheet.png"))
            page.get_by_test_id("trial-close").click()
            page.wait_for_timeout(600)
            check("시트 닫기", page.get_by_test_id("trial-sheet").count() == 0)

            # ── 2. 01 광고페이지 만들기 ─────────────────────────────────
            page.get_by_test_id("home-feature-build").click()
            page.wait_for_selector("text=01 상호·이름", timeout=30000)
            page.wait_for_timeout(600)
            builder_text = page.inner_text("body")
            check("빌더 제목이 '매장 광고페이지 만들기'", "매장 광고페이지 만들기" in builder_text and "홈페이지" not in builder_text)
            tones = boxes(page, "[data-testid=tone-grid] > div > div")
            ok, detail = is_two_by_two(tones)
            check("업종 톤 2×2 · 순서", ok and [t["t"] for t in tones] == ["매장·음식점", "강사·클래스", "영업·B2B", "전문직·서비스"], detail)
            check("영업시간 입력칸", page.get_by_label("영업시간").count() == 1)

            page.get_by_label("상호").fill("모모네 빵집")
            page.get_by_label("한 줄 소개").fill("매일 아침 굽는 무첨가 빵")
            page.get_by_label("강점 1").fill("매일 아침 직접 굽습니다")
            page.get_by_label("강점 2").fill("주차와 포장이 편합니다")
            page.get_by_label("강점 3").fill("예약 손님은 기다리지 않습니다")
            page.get_by_label("전화번호").fill("010-0000-0000")
            page.get_by_label("영업시간").fill("매일 08:00–20:00 · 월요일 휴무")
            page.get_by_test_id("sales-build-button").click()
            page.wait_for_selector("[data-testid=sales-site-url]", timeout=120000)
            url = page.get_by_test_id("sales-site-url").get_attribute("aria-label")
            check("만들면 실제 https 링크 발급", url == MOCK_URL, str(url))

            html = hosted["html"]
            check("생성 페이지: 상호·강점·연락처", all(w in html for w in ["모모네 빵집", "매일 아침 직접 굽습니다", "010-0000-0000"]))
            check("생성 페이지: 영업시간 줄", "영업시간" in html and "매일 08:00–20:00 · 월요일 휴무" in html)
            check(
                "푸터: 절제된 Powered by A·BI → https://ajak-75.github.io/",
                'Powered by <span class="abi">A·BI</span>' in html
                and 'href="https://ajak-75.github.io/"' in html
                and 'class="powered"' in html,
            )
            check("생성 페이지: 새 에디토리얼 구조(프레임·번호 인덱스·영문 캡션)", all(w in html for w in ['class="hero-frame"', 'class="hero-card store"', '>01</span>', '>SIGNATURE<', 'class="label-en"']))
            check(
                "크림 톤 폰트 페어링: Gowun Batang + Noto Serif KR + Cormorant Garamond",
                "Gowun Batang" in html and "Noto Serif KR" in html and "Cormorant Garamond" in html,
            )
            check("테마별 색 분리 — 크림 페이지에 다른 톤 색 없음", "#C9A96B" not in html and "#F3E6E2" not in html and "#0F0F10" not in html)

            # 인사말 자동 생성(지금 매장 정보로)
            page.wait_for_timeout(2500)
            greeting_input = page.get_by_label("손님용 인사말")
            greeting = greeting_input.input_value() if greeting_input.count() else ""
            check("인사말 자동 생성: 상호로 시작", greeting.strip().startswith("안녕하세요, 모모네 빵집입니다."), greeting[:50].replace("\n", " / "))
            check("인사말에 A·BI 홍보 문구 없음", "Powered" not in greeting and "A·BI" not in greeting)

            # ── 3. 1번 완성 화면 아래 바통터치 [2] ──────────────────────
            baton2 = page.get_by_test_id("baton-step2")
            check("1번 완성 화면 아래 [2] 바통터치 버튼", baton2.count() == 1 and "단골에게 문자·카톡 보내기" in baton2.inner_text(), baton2.inner_text() if baton2.count() else "")
            check("2번 버튼 라벨 확인", "2" in baton2.inner_text())
            baton2.scroll_into_view_if_needed()
            page.wait_for_timeout(500)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v598-step1-baton.png"))

            baton2.click()
            page.wait_for_timeout(900)
            box = greeting_input.bounding_box()
            check(
                "2번 버튼 → 인사말 칸으로 이동(화면 안에 보임)",
                bool(box) and 40 <= box["y"] <= 700,
                str({k: round(v) for k, v in box.items()} if box else None),
            )
            # 저장소에 가게 기본 정보가 남아 있는지
            docs = (store_state(page) or {}).get("documents", [])
            meta = docs[0]["meta"] if docs else {}
            check(
                "로컬 저장소에 상호·업종·영업시간·연락처·링크 저장",
                meta.get("businessName") == "모모네 빵집"
                and meta.get("tone") == "store"
                and meta.get("hours") == "매일 08:00–20:00 · 월요일 휴무"
                and meta.get("phone") == "010-0000-0000"
                and meta.get("siteUrl") == MOCK_URL,
                json.dumps({k: meta.get(k) for k in ["businessName", "tone", "hours", "phone", "siteUrl"]}, ensure_ascii=False),
            )

            # 인사말 + 링크 복사 → 02 완료 → [3] 바통터치 등장
            page.get_by_test_id("sales-copy-greeting").click()
            page.wait_for_timeout(700)
            clip = page.evaluate("() => navigator.clipboard.readText()")
            current_greeting = greeting_input.input_value()
            check("인사말+링크 복사 내용 = 인사말 + 링크", current_greeting.strip() in clip and clip.strip().endswith(MOCK_URL), clip[-60:].replace("\n", " / "))
            baton3 = page.get_by_test_id("baton-step3")
            check("2번 복사 완료 후 [3. 오늘 SNS 홍보 글도 써 보기] 등장", baton3.count() == 1 and "오늘 SNS 홍보 글도 써 보기" in baton3.inner_text())
            check("하단에도 [3] 바통터치", page.get_by_test_id("baton-step3-bottom").count() == 1)
            meta = ((store_state(page) or {}).get("documents", [{}])[0]).get("meta", {})
            check("02 완료 기록(sharedAt)", bool(meta.get("sharedAt")))

            # ── 4. [3] → SNS 글 화면 ────────────────────────────────────
            baton3.click()
            page.wait_for_selector("text=02 원터치 상황 버튼", timeout=30000)
            page.wait_for_timeout(700)
            sns_text = page.inner_text("body")
            check("SNS 화면: 매장 정보 자동 전달(모모네 빵집 기준)", "모모네 빵집 기준" in sns_text)
            quicks = boxes(page, "[data-testid=sns-quick-grid] > div > div")
            ok, detail = is_two_by_two(quicks)
            quick_labels = [clean_label(t["t"]) for t in quicks]
            check(
                "3번 원터치 상황 버튼 4종 2×2 · 이름 그대로",
                ok and quick_labels == ["오늘 영업 안내", "오늘 휴무 안내", "신메뉴·할인", "단골 감사 인사"],
                str(quick_labels),
            )
            page.evaluate("() => window.scrollTo(0, 0)")
            page.wait_for_timeout(300)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v598-step3-chips.png"))

            # 스레드(반말) + 오늘 영업 안내
            page.get_by_test_id("sns-channel-thread").click()
            page.get_by_test_id("sns-quick-open").click()
            page.wait_for_selector("[data-testid=sns-result]", timeout=10000)
            page.wait_for_timeout(300)
            thread_open = page.get_by_test_id("sns-result").inner_text()
            check("3-1 스레드·오늘 영업 안내 — 반말·해시태그 0", "오늘도 문 열었어." in thread_open and "#" not in thread_open and not re.search(r"(해요|습니다|입니다|예요|어요|아요)", thread_open), thread_open.replace("\n", " / ")[:90])
            check("3-1 영업시간 자동 반영 + 전화/링크 없음", "매일 08:00–20:00 · 월요일 휴무야" in thread_open and "010-0000-0000" not in thread_open and "http" not in thread_open)

            # 인스타그램 + 신메뉴·할인
            page.get_by_test_id("sns-channel-instagram").click()
            page.wait_for_timeout(300)
            page.get_by_test_id("sns-quick-deal").click()
            page.wait_for_timeout(300)
            insta_deal = page.get_by_test_id("sns-result").inner_text()
            tags = re.findall(r"#[^\s#]+", insta_deal)
            check("3-2 인스타그램·신메뉴·할인 — 해시태그 2~3개", 2 <= len(tags) <= 3 and "#모모네빵집" in insta_deal, " ".join(tags))
            check("3-2 인스타그램 본문에 전화·링크 없음", "010-0000-0000" not in insta_deal and "http" not in insta_deal and "새 메뉴" in insta_deal)

            # 당근 + 오늘 휴무 안내
            page.get_by_test_id("sns-channel-danggeun").click()
            page.wait_for_timeout(300)
            page.get_by_test_id("sns-quick-closed").click()
            page.wait_for_timeout(300)
            danggeun_closed = page.get_by_test_id("sns-result").inner_text()
            check("3-3 당근·오늘 휴무 안내 — 동네 인사·전화·링크", "이웃님들" in danggeun_closed and "하루 쉬어요" in danggeun_closed and "010-0000-0000" in danggeun_closed and MOCK_URL in danggeun_closed)

            # 네이버 + 단골 감사 인사
            page.get_by_test_id("sns-channel-naver").click()
            page.wait_for_timeout(300)
            page.get_by_test_id("sns-quick-thanks").click()
            page.wait_for_timeout(300)
            naver_thanks = page.get_by_test_id("sns-result").inner_text()
            check("3-4 네이버·단골 감사 인사 — [상호] 공지 톤", naver_thanks.startswith("[모모네 빵집]") and "감사" in naver_thanks and "#" not in naver_thanks)

            # 기존 자유 입력칸 유지 + 글 복사 → [4] 바통터치
            page.get_by_label("홍보할 내용").fill("오늘 구운 소금빵 1+1 이벤트")
            check("기존 자유 입력칸 유지", page.get_by_label("홍보할 내용").input_value() == "오늘 구운 소금빵 1+1 이벤트")
            page.get_by_test_id("sns-quick-thanks").click()
            page.wait_for_timeout(300)
            page.get_by_test_id("sns-copy").click()
            page.wait_for_timeout(500)
            copied = page.evaluate("() => navigator.clipboard.readText()")
            check("SNS 글 복사 = 완성된 글", copied.strip() == page.get_by_test_id("sns-result").inner_text().strip())
            baton4 = page.get_by_test_id("baton-step4")
            check("3번 복사 완료 후 [4. 고객·리뷰 답장 준비하기] 등장", baton4.count() == 1 and "고객·리뷰 답장 준비하기" in baton4.inner_text())

            # ── 5. [4] → 고객 답장 화면 ──────────────────────────────────
            baton4.click()
            page.wait_for_selector("text=01 원터치 상황 버튼", timeout=30000)
            page.wait_for_timeout(700)
            reply_text_screen = page.inner_text("body")
            check("답장 화면: 매장명 자동 전달(모모네 빵집 기준)", "모모네 빵집 기준" in reply_text_screen)
            rquicks = boxes(page, "[data-testid=reply-quick-grid] > div > div")
            ok, detail = is_two_by_two(rquicks)
            reply_labels = [clean_label(t["t"]) for t in rquicks]
            check(
                "4번 원터치 상황 버튼 4종 2×2 · 이름 그대로",
                ok and reply_labels == ["가격·예약 문의", "위치·영업시간", "별점 5점 감사", "불만 정중 사과"],
                str(reply_labels),
            )
            page.evaluate("() => window.scrollTo(0, 0)")
            page.wait_for_timeout(300)
            page.screenshot(path=os.path.join(DOWNLOADS, "abi-v598-step4-chips.png"))

            reply_outputs = {}
            for key, label in [
                ("price_booking", "가격·예약 문의"),
                ("hours_location", "위치·영업시간"),
                ("review5", "별점 5점 감사"),
                ("apology", "불만 정중 사과"),
            ]:
                page.get_by_test_id(f"reply-quick-{key}").click()
                page.wait_for_timeout(350)
                text = page.get_by_test_id("reply-result").inner_text()
                reply_outputs[key] = text
                check(f"4번 {label} — 완성된 답장", text.startswith("안녕하세요, 모모네 빵집입니다.") and len(text) >= 60 and "http" not in text and "#" not in text, text.replace("\n", " / ")[:70])
            check("4종 답장이 서로 다르다", len(set(reply_outputs.values())) == 4)
            check("가격·예약 — 확인 후 안내(가격 단정 0)", "확인한 뒤 바로 알려" in reply_outputs["price_booking"] and not re.search(r"\d[\d,]*원", reply_outputs["price_booking"]))
            check("위치·영업시간 — 저장된 영업시간 그대로", "매일 08:00–20:00 · 월요일 휴무예요" in reply_outputs["hours_location"] and "'모모네 빵집'을 검색" in reply_outputs["hours_location"])
            check("별점 5점 감사 — 감사 인사", "별점 5점" in reply_outputs["review5"] and "감사" in reply_outputs["review5"])
            check("불만 정중 사과 — 사과·재발 방지", "죄송" in reply_outputs["apology"] and "다시 생기지 않도록" in reply_outputs["apology"])

            # 기존 자유 입력칸 유지 + 자동 상황 판별
            page.get_by_label("손님이 보낸 말").fill("영업시간 몇 시까지예요?")
            page.get_by_test_id("reply-write-button").click()
            page.wait_for_function(
                "() => { const el = document.querySelector('[data-testid=reply-result]'); return el && el.innerText.includes('영업시간은'); }",
                timeout=120000,
            )
            wait_until = page.get_by_test_id("reply-result").inner_text()
            check("기존 자유 입력칸 유지 · 자유 입력 답장", "영업시간 몇 시까지예요?" in page.get_by_label("손님이 보낸 말").input_value() and "영업시간은" in wait_until, wait_until.replace("\n", " / ")[:70])

            page.get_by_test_id("reply-copy").click()
            page.wait_for_timeout(400)
            copied_reply = page.evaluate("() => navigator.clipboard.readText()")
            check("답장 복사", copied_reply.strip() == page.get_by_test_id("reply-result").inner_text().strip())

            # 첫 화면으로 → 4/4 완료 · 새로고침 후에도 유지
            page.get_by_label("첫 화면으로").last.click()
            page.wait_for_timeout(900)
            home_after = page.inner_text("body")
            check("첫 화면 4/4 완료 표시", "네 단계 모두 완료했습니다" in home_after and "0/4" not in home_after)
            check("상단 배지 그대로(첫 실행 시각 유지)", "무료 체험 D-" in clean_label(page.get_by_test_id("trial-badge").inner_text()), clean_label(page.get_by_test_id("trial-badge").inner_text()))
            state2 = store_state(page)
            check("새로고침 전 trial_start_at 그대로", (state2 or {}).get("settings", {}).get("trial_start_at") == trial_start)

            page.reload(wait_until="networkidle", timeout=60000)
            page.wait_for_selector("text=아비 영업본부장", timeout=30000)
            page.wait_for_timeout(1200)
            reloaded = page.inner_text("body")
            check("다시 켜도 매장·완료 표시 유지", "모모네 빵집" in reloaded and "네 단계 모두 완료했습니다" in reloaded)
            check("다시 켜도 화면에 '홈페이지' 0건", "홈페이지" not in reloaded)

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
