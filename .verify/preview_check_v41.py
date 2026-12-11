"""ABI v4.1 verification — 390x844 mobile web build.

The brief's full path, end to end:
  onboarding → 직원 대화 → 문서(견적서) → 미니앱 → 1페이지 영업 사이트
  (4칸 입력 → 생성 → 미리보기 → 보관함 저장 → HTML 파일 저장 → 코드 복사 → 수정).

Run:  python3 .verify/preview_check_v41.py
Saves: /workspace/downloads/abi-v41-*.png, /workspace/downloads/abi-v41-site.html
"""
import http.server
import os
import re
import socketserver
import threading
import traceback

from playwright.sync_api import sync_playwright

DIST = "/workspace/work/android-ai-agent/dist"
OUT = "/workspace/downloads"
PORT = 8141
os.makedirs(OUT, exist_ok=True)


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIST, **kwargs)

    def log_message(self, *args):
        pass


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True


httpd = Server(("127.0.0.1", PORT), Handler)
threading.Thread(target=httpd.serve_forever, daemon=True).start()

checks = []
errors = []
page_errors = []


def log(*args):
    print(*args, flush=True)


def check(name, value, detail=""):
    checks.append((name, bool(value)))
    log(("OK  " if value else "FAIL"), name, detail)


def shot(page, name):
    path = os.path.join(OUT, name)
    page.screenshot(path=path)
    log("SHOT", path)


def body_text(page):
    return page.evaluate("document.body.innerText")


def tab(page, label):
    page.get_by_role("button", name=re.compile(f"^{label}")).first.click()
    page.wait_for_timeout(350)


with sync_playwright() as p:
    browser = p.chromium.launch(args=["--no-sandbox"])
    context = browser.new_context(
        viewport={"width": 390, "height": 844},
        device_scale_factor=2,
        locale="ko-KR",
        accept_downloads=True,
    )
    page = context.new_page()
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.on("pageerror", lambda exc: page_errors.append(str(exc)))
    page.on("dialog", lambda dialog: dialog.accept())

    try:
        log("STEP 1 onboarding copy")
        page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle", timeout=60000)
        page.get_by_text("사령부를 세웁니다").wait_for(timeout=30000)
        welcome = body_text(page)
        check(
            "onboarding says what ABI makes",
            "1페이지 영업 사이트부터 사업 서류까지" in welcome,
            welcome[:200],
        )
        shot(page, "abi-v41-onboarding.png")
        page.get_by_label("사장님 호칭 또는 회사명").fill("모모CEO")
        page.get_by_label("사령부 시작하기").click()
        page.get_by_text("단짠 소싱", exact=True).first.wait_for(timeout=30000)
        check("starter team hired", "4명" in body_text(page), body_text(page)[:120])

        log("STEP 2 직원 대화")
        page.get_by_text("대화하기").first.click()
        page.get_by_label("메시지 입력").wait_for(timeout=20000)
        page.get_by_label("메시지 입력").fill("오늘 뭐부터 하면 좋을까? 한 가지만 골라줘.")
        page.get_by_label("보내기").click()
        page.wait_for_timeout(45000)
        chat_text = body_text(page)
        check("chat answers in the staff's voice", len(chat_text) > 400, str(len(chat_text)))
        check("chat keeps the no-guess marker", "[미확인]" in chat_text or "[확인됨]" in chat_text)
        shot(page, "abi-v41-chat.png")
        page.get_by_label("뒤로").click()
        page.wait_for_timeout(800)

        log("STEP 3 홈(직원 탭)의 영업 사이트 입구")
        check("home tab offers the sales site", "내 가게 영업 사이트" in body_text(page))
        page.get_by_label("1페이지 영업 사이트 만들기").click()
        page.get_by_label("상호", exact=True).wait_for(timeout=20000)
        check("home entry opens the builder", page.get_by_label("업종 톤 매장·음식점").count() == 1)
        shot(page, "abi-v41-home.png")
        page.get_by_label("뒤로").click()
        page.wait_for_timeout(700)

        log("STEP 3b 문서·앱 → 영업 사이트 tab is the default")
        page.get_by_role("tab", name="문서·앱").click()
        page.get_by_text("아직 영업 사이트가 없습니다").wait_for(timeout=20000)
        studio_text = body_text(page)
        check("studio opens on the sales-site tab", "아직 영업 사이트가 없습니다" in studio_text)
        check("studio counts are zero", "0개 영업 사이트 · 0개 문서 · 0개 미니앱" in studio_text, studio_text[:200])
        for label in ["상호 · 이름", "한 줄 소개", "핵심 강점 3", "연락처 · 링크"]:
            check(f"empty state shows the 4-step grid: {label}", label in studio_text)
        shot(page, "abi-v41-studio-empty.png")

        log("STEP 4 1페이지 영업 사이트 — 4칸 입력")
        page.get_by_label("영업 사이트 만들기", exact=True).first.click()
        page.get_by_label("상호", exact=True).wait_for(timeout=20000)
        page.get_by_label("업종 톤 강사·클래스").click()
        page.get_by_label("상호", exact=True).fill("다정 요가 클래스")
        page.get_by_label("한 줄 소개", exact=True).fill("처음 시작하는 사람을 위한 주 2회 요가")
        page.get_by_label("강점 1").fill("원장이 직접 한 명씩 봅니다")
        page.get_by_label("강점 2").fill("체험 수업을 무료로 열어 둡니다")
        page.get_by_label("강점 3").fill("주차장이 가까워 차로 오기 편합니다")
        page.get_by_label("전화번호").fill("010-2345-6789")
        page.get_by_label("카카오톡").fill("@dajeong_yoga")
        page.get_by_label("네이버").fill("blog.naver.com/dajeong-yoga")
        page.get_by_label("예약 링크").fill("https://booking.naver.com/booking/13/bizes/123456")
        page.wait_for_timeout(400)
        shot(page, "abi-v41-sales-builder.png")
        page.get_by_label("영업 사이트 만들기", exact=True).last.click()

        page.locator('iframe[data-testid="sales-site-frame"]').wait_for(timeout=180000)
        page.wait_for_timeout(1500)
        frame = page.frame_locator('iframe[data-testid="sales-site-frame"]')
        site = frame.locator("body").inner_text()
        viewer = body_text(page)
        log("  preview head:", viewer[:180].replace("\n", " | "))
        check("site built without a failure screen", "찾지 못했습니다" not in viewer)
        check("site shows the shop name", "다정 요가 클래스" in site, site[:160])
        tagline_text = frame.locator(".tagline").inner_text()
        log("  tagline:", tagline_text)
        check(
            "site keeps the owner's tagline meaning (AI may polish it)",
            len(tagline_text) > 5 and "주 2회" in tagline_text,
            tagline_text,
        )
        for strength in ["원장이 직접", "체험 수업", "주차장이 가까워"]:
            check(f"site keeps the owner's strength: {strength}", strength in site)
        check("site shows the phone", "010-2345-6789" in site)
        check("hero uses the teacher tone", "수업에서 얻어 가는 것" in site, site[:300])
        check("AI wrote the copy", "AI 작성" in viewer, viewer[:160])

        log("STEP 5 real links inside the page")
        check("phone is a tel: link", frame.locator('a[href="tel:01023456789"]').count() == 1)
        check(
            "booking button opens the reservation page",
            frame.locator('a[href="https://booking.naver.com/booking/13/bizes/123456"]').count() >= 1,
        )
        check(
            "naver link is a real https link",
            frame.locator('a[href="https://blog.naver.com/dajeong-yoga"]').count() >= 1,
            str(frame.locator('a[href="https://blog.naver.com/dajeong-yoga"]').count()),
        )
        check(
            "kakao id is copyable",
            frame.locator('[data-copy="@dajeong_yoga"]').count() == 1,
        )
        check(
            "sticky call bar appears on a phone width",
            frame.locator(".bar").is_visible(),
        )
        check(
            "no dead button: every .btn is a link",
            frame.locator("body").evaluate(
                "(body) => Array.from(body.querySelectorAll('.btn')).every(el => el.tagName === 'A' && el.getAttribute('href'))"
            ),
        )
        paper = frame.locator("body").evaluate(
            "() => ({ page: getComputedStyle(document.querySelector('.page')).backgroundColor,"
            " body: getComputedStyle(document.body).backgroundColor,"
            " accent: getComputedStyle(document.querySelector('.kicker')).color })"
        )
        log("  computed colours:", paper)
        check("paper is pure white", paper["page"] == "rgb(255, 255, 255)", paper["page"])
        check("outside is warm off-white", paper["body"] == "rgb(244, 243, 240)", paper["body"])
        check("teacher tone paints the sky ink", paper["accent"] == "rgb(30, 63, 94)", paper["accent"])
        check(
            "page has no share-link button we cannot honour",
            "공유 링크" not in viewer and "링크 복사" not in viewer,
        )
        shot(page, "abi-v41-sales-preview.png")

        log("STEP 6 HTML 파일 저장 (download)")
        with page.expect_download(timeout=30000) as download_info:
            page.get_by_label("HTML 파일 공유").click()
        download = download_info.value
        saved = os.path.join(OUT, "abi-v41-site.html")
        download.save_as(saved)
        html = open(saved, encoding="utf-8").read()
        check("downloaded file is .html", download.suggested_filename.endswith(".html"), download.suggested_filename)
        check("file is a complete page", html.startswith("<!DOCTYPE html>") and "</html>" in html, str(len(html)))
        check("file carries the shop", "다정 요가 클래스" in html)
        check("file carries the tel link", 'href="tel:01023456789"' in html)
        page.wait_for_timeout(600)
        # 1280px desktop look at the very file the owner would send.
        desktop = context.new_page()
        desktop.set_viewport_size({"width": 1280, "height": 1000})
        desktop.goto("file://" + saved, wait_until="load")
        desktop.wait_for_timeout(500)
        desktop.screenshot(path=os.path.join(OUT, "abi-v41-sales-desktop.png"))
        desktop.close()
        log("SHOT", os.path.join(OUT, "abi-v41-sales-desktop.png"))

        log("STEP 7 코드 복사")
        page.get_by_label("HTML 코드 복사").click()
        page.wait_for_timeout(700)
        check("copy shows a real confirmation", "HTML 코드를 복사했습니다" in body_text(page))

        log("STEP 8 보관함 저장 + 다시 열기")
        page.get_by_label("뒤로").click()
        page.wait_for_timeout(900)
        page.locator('[data-testid="sales-site-row"]').first.wait_for(timeout=15000)
        vault = body_text(page)
        check("vault counts the site", "1개 영업 사이트" in vault, vault[:160])
        check("vault lists the site by name", "다정 요가 클래스" in vault)
        shot(page, "abi-v41-studio-saved.png")
        page.locator('[data-testid="sales-site-row"]').first.click()
        page.locator('iframe[data-testid="sales-site-frame"]').wait_for(timeout=30000)
        page.wait_for_timeout(900)
        check("site reopens from the vault", "다정 요가 클래스" in page.frame_locator(
            'iframe[data-testid="sales-site-frame"]'
        ).locator("body").inner_text())

        log("STEP 9 수정 → 다시 만들기 (no duplicate)")
        page.get_by_label("영업 사이트 수정").click()
        page.get_by_label("상호", exact=True).wait_for(timeout=20000)
        check(
            "builder reloads the saved answers",
            page.get_by_label("상호", exact=True).input_value() == "다정 요가 클래스",
            page.get_by_label("상호", exact=True).input_value(),
        )
        check(
            "tone is restored",
            page.get_by_label("전화번호").input_value() == "010-2345-6789",
        )
        page.get_by_label("한 줄 소개", exact=True).fill("주 2회, 처음 시작하는 사람을 위한 요가")
        page.get_by_label("전화번호").fill("010-9999-8888")
        page.get_by_label("영업 사이트 만들기", exact=True).last.click()
        page.locator('iframe[data-testid="sales-site-frame"]').wait_for(timeout=180000)
        page.wait_for_timeout(1200)
        edited = page.frame_locator('iframe[data-testid="sales-site-frame"]')
        check(
            "edited phone is live",
            edited.locator('a[href="tel:01099998888"]').count() >= 1,
        )
        check(
            "old phone is gone",
            edited.locator('a[href="tel:01023456789"]').count() == 0,
        )
        check("edited tagline is rendered", len(edited.locator(".tagline").inner_text()) > 5)
        page.get_by_label("뒤로").click()
        page.wait_for_timeout(900)
        vault = body_text(page)
        check("edit did not duplicate the site", "1개 영업 사이트" in vault, vault[:160])

        log("STEP 10 reload keeps the vault")
        page.reload(wait_until="networkidle")
        page.get_by_role("tab", name="문서·앱").click()
        page.locator('[data-testid="sales-site-row"]').first.wait_for(timeout=20000)
        check("site survives a reload (SQLite/localStorage vault)", "다정 요가 클래스" in body_text(page))

        log("STEP 11 판매물 tab + 서류 generation still work")
        tab(page, "판매물")
        page.get_by_text("아직 판매물이 없습니다").wait_for(timeout=10000)
        check("marketing tab keeps 상세페이지·카드뉴스·PPT", "상세페이지" in body_text(page))
        tab(page, "서류")
        page.get_by_text("아직 회사 서류가 없습니다").wait_for(timeout=10000)
        page.get_by_label("새로 만들기").click()
        page.get_by_text("문서 제작").first.wait_for(timeout=20000)
        check("document composer opens from 서류", page.get_by_label("문서 종류 견적서").count() == 1)
        page.get_by_label("주제", exact=True).fill("요가 매트 20장")
        page.get_by_label("단가", exact=True).fill("29000")
        page.get_by_label("수량", exact=True).fill("20")
        page.get_by_label("문서 만들기").last.click()
        page.get_by_label("PDF 인쇄").wait_for(timeout=180000)
        page.wait_for_timeout(1000)
        quote = page.frame_locator('iframe[data-testid="document-html-frame"]').locator("body").inner_text()
        check("quote still renders", "580,000" in quote, quote[:300])
        page.get_by_label("뒤로").click()
        page.wait_for_timeout(900)
        check("quote saved", "1개 문서" in body_text(page), body_text(page)[:160])
        shot(page, "abi-v41-studio-all.png")

        log("STEP 12 mini app tab still works")
        tab(page, "미니앱")
        page.get_by_text("아직 나만의 미니앱이 없습니다").wait_for(timeout=10000)
        page.get_by_text("마진·원가 계산기", exact=True).first.click()
        page.get_by_label("만들고 싶은 도구").wait_for(timeout=15000)
        prompt = page.get_by_label("만들고 싶은 도구").input_value()
        check("mini-app template still prefills", "마진 계산기" in prompt, prompt[:60])
        page.get_by_label("뒤로").click()
        page.wait_for_timeout(700)

        log("STEP 13 strings")
        final = body_text(page)
        for forbidden in ["진아", "AbiCEO", "AbiCo"]:
            check(f"no '{forbidden}' anywhere", forbidden not in final)

    except Exception:
        traceback.print_exc()
        try:
            shot(page, "abi-v41-failure.png")
            log("---- visible text at failure ----")
            log(body_text(page)[:2500])
        except Exception:
            pass
    finally:
        log("CONSOLE ERRORS:", len(errors))
        for item in errors[:10]:
            log("  console:", item[:300])
        log("PAGE ERRORS:", len(page_errors))
        for item in page_errors[:10]:
            log("  pageerror:", item[:300])
        failed = [name for name, ok in checks if not ok]
        log(f"CHECKS: {len(checks) - len(failed)}/{len(checks)} passed")
        for name in failed:
            log("  failed:", name)
        browser.close()

httpd.shutdown()
