#!/usr/bin/env python3
"""
ABI v6.2.1 — break-ui 최악의 경우(worst-case) 스트레스 QA.

실제 renderSalesSite() 로 4업종을 '최악의 데이터'로 렌더해 Playwright 로 부순다:
  · 아주 긴 가게 이름 (공백 포함) · 공백 없는 긴 업종 토큰 · 아주 긴 메뉴/강점 이름
  · 한 줄 소개 없음(빈 태그라인) · 주소 없음(지도 버튼 숨김) · 전화 없음(하단 바 숨김)
  · 긴 영업시간 · 아주 긴 네이버 링크 · 긴 예약/주차 FAQ(주차=인근 유료 주차) · 긴 한 줄 FAQ
  · 미니 영업본부장: 긴 상호·긴 메뉴 이름·긴 한 줄 FAQ가 패널 안에서 넘치지 않는가
검사 (390×844@2x · 320×700 · 1280×800 · 글자 125%):
  - 가로 넘침 0 · 화면 밖으로 나가는 요소 0
  - 주소 없음 → .map-row 없음 / 네이버·카카오 지도 링크 0
  - 전화 없음 → .bar 없음 / tel: 링크 0 / hero-cta single
  - 긴 메뉴 이름이 있어도 BEST·가격이 화면 안 (잘림 0)
  - 긴 글자 요소가 자기 상자 밖으로 넘치지 않음 (scrollWidth <= clientWidth + 1)
  - 콘솔·페이지 오류 0 · 실패 요청 0 · 개인정보 0
  - 390 화면 캡처: .scratch/v621_worst/{key}-worst.png

사용: LD_LIBRARY_PATH=/workspace/.pwlibs/root/usr/lib/x86_64-linux-gnu python3 scripts/verify_v621_worst.py
"""
import json
import os
import re
import subprocess
import sys

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRATCH = os.path.join(ROOT, ".scratch")
OUTDIR = os.path.join(SCRATCH, "v621_worst")
KEYS = ["bakery", "beauty", "boutique", "service"]
SCHEMA_TYPE = {"bakery": "Bakery", "beauty": "BeautySalon", "boutique": "Store", "service": "ProfessionalService"}

PHONE_RE = re.compile(r"01[0-9][-. ]?\d{3,4}[-. ]?\d{4}")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


def pii_hits(text):
    phones = sorted({p for p in PHONE_RE.findall(text) if re.sub(r"\D", "", p) != "01000000000"})
    emails = sorted(set(EMAIL_RE.findall(text)))
    return phones + emails


SAMPLE_JS = r"""
const fs = require('fs');
const path = require('path');
const { renderSalesSite, localSalesCopy } = require(process.argv[2]);
const out = process.argv[3];
const LONG_NAME = '모모네 천연발효 수제 베이커리 본점';
const LONG_MENU = '유기농 무화과 호두 통밀 깜빠뉴 스페셜 12,500원 · 바게트 4,800원 · 소금빵 3,500원 · 천연발효 크루아상 4,200원 · 호두 바게트 5,800원';
const LONG_STRENGTHS = [
  '매일 아침 직접 굽는 무첨가 천연발효 빵입니다',
  '주차와 포장이 편하고 예약 손님은 기다리지 않습니다',
  '당일 생산한 빵만 판매하고 남은 빵은 다음 날 팔지 않습니다',
];
const base = {
  businessName: LONG_NAME,
  tagline: '',
  strengths: LONG_STRENGTHS,
  phone: '',
  kakao: '',
  naver: 'https://blog.naver.com/averyveryveryverylongblogid1234567890abcdef/223456789012',
  booking: '',
  hours: '매일 07:30 – 21:00 · 둘째 주 월요일 정기 휴무 · 공휴일 정상 영업',
  address: '',
  menu: LONG_MENU,
  kind: '천연발효수제베이커리전문점',
  photoMode: 'stock',
  reserve: 'no',
  parking: 'paid',
  extraFaq: '남은 빵은 겉면에 물을 아주 살짝 묻혀 180도로 예열한 오븐에 3~4분 정도 데워 드시면 갓 구운 것처럼 바삭해요. 포장은 넉넉한 크기의 종이봉투에 담아 드립니다.',
};
const toneKind = {
  bakery: { tone: 'store', kind: '천연발효수제베이커리전문점' },
  beauty: { tone: 'pro', kind: '프리미엄헤어앤네일살롱전문점' },
  boutique: { tone: 'teacher', kind: '핸드메이드도자기공방앤플라워스튜디오' },
  service: { tone: 'b2b', kind: '홈케어에어컨청소전문업체' },
};
for (const [key, tk] of Object.entries(toneKind)) {
  const input = { ...base, ...tk };
  const copy = {
    headline: LONG_NAME,
    tagline: '',
    intro: '모모네 천연발효 수제 베이커리 본점은 동네 골목에서 매일 아침 문을 여는 작은 빵집입니다. 전날 저녁 반죽을 일으켜 다음 날 첫 오븐에 올리고, 가족이 매일 먹어도 부담 없는 빵만 굽습니다. 예약하시면 원하는 시간에 맞춰 미리 챙겨 드립니다.',
    strengths: LONG_STRENGTHS.map((t) => ({ title: t, body: '' })),
    closing: '오늘 구운 빵은 오늘 다 팔고, 내일 다시 첫 반죽을 시작합니다. 편하게 들러 주세요.',
  };
  fs.writeFileSync(path.join(out, key + '-worst.html'), renderSalesSite(input, copy));
  // 글자만 모드에서도 같은 최악 데이터를 확인
  fs.writeFileSync(path.join(out, key + '-worst-nophoto.html'), renderSalesSite({ ...input, photoMode: 'none' }, copy));
}
"""

OUT_OF_VIEW_JS = r"""
() => {
  const vw = window.innerWidth;
  const bad = [];
  for (const el of document.body.querySelectorAll('*')) {
    const tag = el.tagName.toLowerCase();
    if (['script','style','noscript','br'].includes(tag)) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect();
    if (r.width < 0.5 || r.height < 0.5) continue;
    // 화면 밖(오른쪽/왼쪽)으로 나간 요소 — 단, overflow-x:clip 안에서 잘린 장식은 제외
    if (r.right > vw + 1 || r.left < -1) {
      bad.push({ tag, cls: String(el.className || '').slice(0, 40), l: Math.round(r.left), r: Math.round(r.right), text: (el.textContent || '').trim().slice(0, 30) });
    }
  }
  return bad.slice(0, 12);
}
"""

CLIP_JS = r"""
() => {
  const bad = [];
  for (const el of document.body.querySelectorAll('*')) {
    const tag = el.tagName.toLowerCase();
    if (['script','style','noscript','br','img','picture','source','svg','path'].includes(tag)) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    if (cs.overflow === 'visible' && cs.overflowX === 'visible') continue; // 넘침 자체는 out-of-view 검사가 잡는다
    if (el.clientWidth < 2) continue;
    if (el.scrollWidth > el.clientWidth + 1) {
      bad.push({ tag, cls: String(el.className || '').slice(0, 40), sw: el.scrollWidth, cw: el.clientWidth, text: (el.textContent || '').trim().slice(0, 30) });
    }
  }
  return bad.slice(0, 12);
}
"""

PRICE_JS = r"""
() => {
  const vw = window.innerWidth;
  const out = [];
  for (const el of document.querySelectorAll('.m-pr, .svc td.pr, .badge')) {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    out.push({ cls: el.className, text: el.textContent.trim().slice(0, 20), inside: r.left >= -1 && r.right <= vw + 1 && cs.visibility !== 'hidden' });
  }
  return out;
}
"""


def render_pages():
    os.makedirs(OUTDIR, exist_ok=True)
    js_path = os.path.join(SCRATCH, "render_v621_worst.js")
    with open(js_path, "w", encoding="utf-8") as fh:
        fh.write(SAMPLE_JS)
    target = os.path.join(SCRATCH, "docs", "salesTemplate.js")
    if not os.path.exists(target):
        print("salesTemplate.js 없음 — 먼저 npx tsc … (run-tests.sh 5단계) 실행")
        sys.exit(1)
    subprocess.run(["node", js_path, target, OUTDIR], check=True)


def main():
    render_pages()
    report = {"pages": {}}
    ok_all = True

    def check(name, ok, detail=""):
        nonlocal ok_all
        if not ok:
            ok_all = False
        print(("OK   " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))

    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])
        for key in KEYS:
            for suffix in ["", "-nophoto"]:
                label = key + "-worst" + suffix
                url = "file://" + os.path.join(OUTDIR, label + ".html")
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
                page = ctx.new_page()
                errs, failed = [], []
                page.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
                page.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
                page.on("requestfailed", lambda r: failed.append(r.url))
                page.goto(url, wait_until="networkidle", timeout=90000)
                page.evaluate("document.fonts.ready")
                page.wait_for_timeout(400)
                page.evaluate("""async () => { const h = document.documentElement.scrollHeight; for (let y = 0; y <= h; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 100)); } window.scrollTo(0, 0); }""")
                page.wait_for_timeout(400)

                sw, sh, iw = page.evaluate("[document.documentElement.scrollWidth, document.documentElement.scrollHeight, window.innerWidth]")
                out_of_view = page.evaluate(OUT_OF_VIEW_JS)
                clips = page.evaluate(CLIP_JS)
                prices = page.evaluate(PRICE_JS)
                facts = page.evaluate("""() => ({
                  mapRow: document.querySelectorAll('.map-row').length,
                  mapLinks: document.querySelectorAll('a[href*="map.naver.com"], a[href*="map.kakao.com"]').length,
                  bar: document.querySelectorAll('.bar').length,
                  telLinks: document.querySelectorAll('a[href^="tel:"]').length,
                  singleCta: !!document.querySelector('.hero-cta.single'),
                  chips: document.querySelectorAll('.chips li').length,
                  board: document.querySelectorAll('.board li, table.svc tbody tr').length,
                  heroSub: (document.querySelector('.hero-sub') || {}).textContent || '',
                  hasDummyAddr: document.body.innerText.includes('동네 골목길') || document.body.innerText.includes('연무장길'),
                })""")
                body_text = page.evaluate("document.body.innerText")
                html_text = open(os.path.join(OUTDIR, label + ".html"), encoding="utf-8").read()
                pii_found = pii_hits(body_text) + pii_hits(html_text)

                report["pages"][label] = {
                    "scroll": [sw, sh, iw], "out_of_view": out_of_view, "clips": clips, "prices": prices,
                    "facts": facts, "errors": errs, "failed": failed, "pii": pii_found,
                }

                check(f"[{label}] 390 가로 넘침 0", sw <= iw, str([sw, iw]))
                check(f"[{label}] 화면 밖으로 나간 요소 0", len(out_of_view) == 0, str(out_of_view))
                check(f"[{label}] 넘친 상자 0 (긴 글자 잘림)", len(clips) == 0, str(clips))
                check(f"[{label}] 가격·BEST 마크 모두 화면 안", len(prices) > 0 and all(x["inside"] for x in prices), str(prices[:3]))
                check(f"[{label}] 주소 없음 → 지도 버튼 숨김", facts["mapRow"] == 0 and facts["mapLinks"] == 0, str(facts))
                check(f"[{label}] 전화 없음 → 하단 바 숨김 · 단일 CTA", facts["bar"] == 0 and facts["telLinks"] == 0 and facts["singleCta"], str(facts))
                check(f"[{label}] 빈 태그라인 → 업종 기본 소개로 채움", len(facts["heroSub"]) > 0, facts["heroSub"][:30])
                check(f"[{label}] 강점 칩 3개 · 메뉴 5행", facts["chips"] == 3 and facts["board"] == 5, f"{facts['chips']} / {facts['board']}")
                check(f"[{label}] 가짜 주소 없음", not facts["hasDummyAddr"])
                # v6.2.1 · 미니 영업본부장 — 최악 데이터에서도 패널 안에서만 줄바꿈
                page.evaluate("document.getElementById('abiTrigger').click()")
                page.wait_for_timeout(280)
                w = page.evaluate(
                    """() => {
                      const dock = document.getElementById('abiDock');
                      if (!dock) return { exists: false };
                      const p = document.getElementById('abiPanel');
                      const r = p.getBoundingClientRect();
                      const title = document.getElementById('abiPanelTitle');
                      const btns = Array.from(p.querySelectorAll('.abi-q'));
                      return {
                        exists: true, cls: dock.className,
                        open: dock.classList.contains('open'), inert: p.hasAttribute('inert'),
                        panelOverflow: p.scrollWidth > p.clientWidth + 1,
                        panel: { t: Math.round(r.top), l: Math.round(r.left), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width) },
                        inVp: r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight,
                        titleH: Math.round(title.getBoundingClientRect().height),
                        titleOver: title.scrollWidth > title.clientWidth + 1,
                        btnClip: btns.filter(b => b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1 || b.getBoundingClientRect().height < 44).map(b => b.textContent.trim()),
                        answers: Array.from(p.querySelectorAll('.abi-q[data-answer]')).map(b => b.getAttribute('data-answer')),
                        callBtn: !!p.querySelector('.abi-q.abi-call'),
                        bottom: getComputedStyle(dock).bottom,
                      };
                    }"""
                )
                check(f"[{label}] 미니 본부장 — 전화 없으면 모서리 16px · 전화 버튼 없음 · 닫힘/열림 정상", w.get("exists") and "abi-nobar" in w["cls"] and w["bottom"] == "16px" and not w["callBtn"] and w["open"] and not w["inert"], str({k: w.get(k) for k in ("cls", "bottom", "callBtn", "open")}))
                check(f"[{label}] 미니 본부장 — 패널 화면 안 · 가로 넘침 0 · 긴 제목 줄바꿈", w["inVp"] and not w["panelOverflow"] and not w["titleOver"] and w["titleH"] > 20, str({k: w.get(k) for k in ("panel", "inVp", "panelOverflow", "titleH")})[:200])
                check(f"[{label}] 미니 본부장 — 빠른 버튼 3개(영업시간·대표 메뉴·가격·위치·예약) 44px 이상 · 글자 잘림 0", w["answers"] == ["hours", "menu", "place"] and len(w["btnClip"]) == 0, str(w.get("btnClip")))
                # 긴 메뉴 이름·긴 한 줄 FAQ 답변도 패널 안에서만 줄바꿈
                for ak in ("menu", "place"):
                    page.evaluate("(k) => document.querySelector('.abi-q[data-answer=' + k + ']').click()", ak)
                    page.wait_for_timeout(150)
                ans = page.evaluate(
                    """() => {
                      const b = document.getElementById('abiAnsBody');
                      const rows = Array.from(b.querySelectorAll('.row')).map(r => ({ sw: r.scrollWidth, cw: r.clientWidth, t: r.innerText.replace(/\\s+/g, ' ').slice(0, 40) }));
                      const r = b.getBoundingClientRect();
                      return { hidden: document.getElementById('abiBubble').hidden, over: b.scrollWidth > b.clientWidth + 1, rowsOver: rows.filter(x => x.sw > x.cw + 1), inPanel: r.left >= 0 && r.right <= window.innerWidth, text: b.innerText.slice(0, 60), h: Math.round(r.height) };
                    }"""
                )
                check(f"[{label}] 미니 본부장 — 긴 메뉴·긴 주소·긴 FAQ 답이 패널 안에서 줄바꿈(넘침 0)", ans["hidden"] is False and not ans["over"] and len(ans["rowsOver"]) == 0 and ans["inPanel"], str({k: ans.get(k) for k in ("over", "rowsOver", "inPanel", "text")})[:220])
                page.keyboard.press("Escape")
                page.wait_for_timeout(200)
                check(f"[{label}] 미니 본부장 — Escape 닫힘", page.evaluate("!document.getElementById('abiDock').classList.contains('open')"))
                check(f"[{label}] 콘솔·페이지 오류 0", len(errs) == 0, str(errs[:2]))
                check(f"[{label}] 실패 요청 0", len(failed) == 0, str(failed[:2]))
                check(f"[{label}] 개인정보 0", len(pii_found) == 0, str(pii_found))

                # 320 · 1280 · 글자 125%
                for w, h, scale in [(320, 700, 1.0), (1280, 800, 1.0), (390, 844, 1.25)]:
                    ctx2 = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1)
                    p2 = ctx2.new_page()
                    p2.goto(url, wait_until="networkidle", timeout=90000)
                    p2.evaluate("document.fonts.ready")
                    if scale != 1.0:
                        p2.evaluate("(s) => { document.documentElement.style.fontSize = (16*s) + 'px'; }", scale)
                    p2.wait_for_timeout(300)
                    sw2, iw2 = p2.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
                    oov = p2.evaluate(OUT_OF_VIEW_JS)
                    tag = f"{w}px" + (f" ×{scale}" if scale != 1.0 else "")
                    check(f"[{label}] {tag} 가로 넘침 0", sw2 <= iw2, str([sw2, iw2]))
                    check(f"[{label}] {tag} 화면 밖 요소 0", len(oov) == 0, str(oov[:3]))
                    ctx2.close()

                if suffix == "":
                    page.evaluate("""() => { const s = document.createElement('style'); s.textContent = '.page{position:relative} .bar{position:absolute!important;left:0;right:0;bottom:0}'; document.head.appendChild(s); }""")
                    page.wait_for_timeout(150)
                    shot = os.path.join(OUTDIR, f"{label}.png")
                    page.screenshot(path=shot, full_page=True)
                ctx.close()
        browser.close()

    with open(os.path.join(SCRATCH, "v621_worst_qa.json"), "w", encoding="utf-8") as fh:
        json.dump(report, fh, ensure_ascii=False, indent=2)
    print("ALL OK" if ok_all else "SOME CHECKS FAILED")
    return 0 if ok_all else 1


if __name__ == "__main__":
    raise SystemExit(main())
