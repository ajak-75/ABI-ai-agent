#!/usr/bin/env python3
"""
ABI v6.2.1 생성 페이지 QA — 실제 TypeScript renderSalesSite() 출력 그대로 (5단락 랜딩 4종 + 글자만 4종 = 8페이지).

  1) .scratch/docs/salesTemplate.js (테스트가 컴파일한 진짜 출력)로 4종 + nophoto HTML 생성
  2) Playwright 390×844 @2x 로 열어 확인 (스톡 사진은 라이브 https://abi-biz.pages.dev/stock/ 에서 그대로 로드):
     - 콘솔/페이지 오류 0 · 실패 요청 0 · 이미지 3장(히어로 + 갤러리 2) 전부 디코드 정상
     - 높이: 스톡 2,900~3,600px / 글자만 ≥2,000px · 가로 넘침 0 (390 / 360 / 1280)
     - 텍스트 대비 최소값 >= 4.5
     - Powered by A·BI 가 하단 고정 바에 가리지 않음 (간격 >= 30px)
     - JSON-LD 파싱 성공: 업종별 LocalBusiness 하위 타입 + FAQPage (화면 FAQ 문답과 글자까지 일치)
     - FAQ 아코디언 열림/닫힘 동작 (첫 항목 open)
     - 지도 버튼 2개 · 주소 인코딩 일치
     - 글자만(nophoto) 4종: html.nophoto · 이미지 0 · 넘침 0
     - 개인정보 패턴 0
  3) 캡처: downloads/abi-v621-live-{key}.png (전체), -nophoto.png, 4-up 시트 downloads/abi-v621-4up-landing.jpg

사용: LD_LIBRARY_PATH=/workspace/.pwlibs/root/usr/lib/x86_64-linux-gnu python3 scripts/verify_v621_pages.py
"""
import json
import os
import re
import subprocess
import sys
from urllib.parse import quote

from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRATCH = os.path.join(ROOT, ".scratch")
OUTDIR = os.path.join(SCRATCH, "v621_pages")
DL = os.environ.get("ABI_SHOTS", "/workspace/downloads")
STOCK = "https://abi-biz.pages.dev/stock"

KEYS = ["bakery", "beauty", "boutique", "service"]
TONE = {"bakery": "store", "beauty": "pro", "boutique": "teacher", "service": "b2b"}
SHOP = {"bakery": "모모네 빵집", "beauty": "살롱 드 리엔", "boutique": "아틀리에 온", "service": "바른 홈케어"}
SCHEMA_TYPE = {"bakery": "Bakery", "beauty": "BeautySalon", "boutique": "Store", "service": "ProfessionalService"}
HERO_W = {"bakery": 780, "beauty": 720, "boutique": 780, "service": 960}

PHONE_RE = re.compile(r"01[0-9][-. ]?\d{3,4}[-. ]?\d{4}")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


def pii_hits(text):
    """샘플 가상 번호(010-0000-0000) 말고 다른 전화번호·이메일이 보이면 잡는다."""
    phones = sorted({p for p in PHONE_RE.findall(text) if re.sub(r"\D", "", p) != "01000000000"})
    emails = sorted(set(EMAIL_RE.findall(text)))
    return phones + emails


CONTRAST_JS = r"""
() => {
  function parse(c){
    if(!c) return null;
    const m = c.match(/rgba?\(([^)]+)\)/);
    if(!m) return null;
    const p = m[1].split(',').map(s => parseFloat(s));
    if(p.length < 3 || p.slice(0,3).some(x => isNaN(x))) return null;
    return {r:p[0], g:p[1], b:p[2], a: p.length>3 ? p[3] : 1};
  }
  function lum(c){
    const f = v => { v/=255; return v<=0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4); };
    return 0.2126*f(c.r) + 0.7152*f(c.g) + 0.0722*f(c.b);
  }
  function blend(top, bottom){
    const a = top.a;
    return {r: top.r*a + bottom.r*(1-a), g: top.g*a + bottom.g*(1-a), b: top.b*a + bottom.b*(1-a), a:1};
  }
  function bgOf(el){
    let cur = el, acc = null;
    while(cur && cur.nodeType === 1){
      const cs = getComputedStyle(cur);
      if(cs.backgroundImage && cs.backgroundImage !== 'none') return null;
      const c = parse(cs.backgroundColor);
      if(c && c.a > 0){
        if(!acc) acc = c;
        else acc = blend(acc, c);
        if(c.a >= 0.999) return acc;
      }
      cur = cur.parentElement;
    }
    return acc || {r:255, g:255, b:255, a:1};
  }
  const out = [];
  const all = document.body.querySelectorAll('*');
  for(const el of all){
    const tag = el.tagName.toLowerCase();
    if(['script','style','noscript','br'].includes(tag)) continue;
    let txt = '';
    for(const n of el.childNodes){ if(n.nodeType === 3) txt += n.nodeValue; }
    txt = txt.replace(/\s+/g, ' ').trim();
    if(!txt) continue;
    const cs = getComputedStyle(el);
    if(cs.visibility === 'hidden' || cs.display === 'none') continue;
    const r = el.getBoundingClientRect();
    if(r.width < 1 || r.height < 1) continue;
    const fg = parse(cs.color);
    if(!fg) continue;
    const bg = bgOf(el);
    if(!bg) continue;
    let f = {...fg};
    const op = parseFloat(cs.opacity);
    if(!isNaN(op) && op < 1) f = {...fg, a: fg.a * op};
    const fgC = f.a < 1 ? blend(f, bg) : f;
    const l1 = lum(fgC), l2 = lum(bg);
    const ratio = (Math.max(l1,l2) + 0.05) / (Math.min(l1,l2) + 0.05);
    out.push({tag, cls: (el.className && String(el.className).slice(0, 40)) || '', text: txt.slice(0, 36), ratio: Math.round(ratio * 100) / 100});
  }
  return out;
}
"""

OVERLAP_JS = r"""
() => {
  const bar = document.querySelector('.bar');
  const pow = document.querySelector('.powered');
  const barCs = bar ? getComputedStyle(bar) : null;
  const barVisible = !!(bar && barCs.display !== 'none' && bar.getBoundingClientRect().height > 0);
  const pr = pow.getBoundingClientRect();
  const br = barVisible ? bar.getBoundingClientRect() : null;
  return {
    barVisible,
    poweredText: pow.innerText.replace(/\s+/g, ' ').trim(),
    poweredBottom: Math.round(pr.bottom),
    barTop: br ? Math.round(br.top) : null,
    gap: br ? Math.round(br.top - pr.bottom) : null,
  };
}
"""

PIN_BAR_CSS = ".page{position:relative} .bar{position:absolute!important;left:0;right:0;bottom:0}"

SAMPLE_JS = r"""
const fs = require('fs');
const path = require('path');
const { renderSalesSite } = require(process.argv[2]);
const out = process.argv[3];
const samples = {
  bakery: {
    input: { tone: 'store', businessName: '모모네 빵집', tagline: '매일 아침 굽는 무첨가 빵', kind: '베이커리', phone: '010-0000-0000', hours: '매일 09:00 – 19:00', address: '천안시 동네 골목길 12', menu: '소금빵 3,500원 · 바게트 4,800원 · 무화과 깜빠뉴 6,500원', strengths: [], kakao: '', naver: '', booking: '', reserve: 'no', parking: 'no' },
    copy: { headline: '모모네 빵집', tagline: '매일 아침 굽는 무첨가 빵', intro: '', strengths: [], closing: '' },
  },
  beauty: {
    input: { tone: 'pro', businessName: '살롱 드 리엔', tagline: '1:1 예약제 프라이빗 살롱', kind: '네일 · 헤어 살롱', phone: '010-0000-0000', hours: '화–일 11:00 – 20:00 (월 휴무)', address: '서울시 성수동 연무장길 88', menu: '젤 원컬러 55,000원 · 시그니처 케어 70,000원 (2시간) · 퍼스널 디자인 85,000원', strengths: [], kakao: '', naver: '', booking: '', reserve: 'yes', parking: 'paid', extraFaq: '첫 방문이시면 상담 포함 1시간 30분 정도 걸려요.' },
    copy: { headline: '살롱 드 리엔', tagline: '1:1 예약제 프라이빗 살롱', intro: '', strengths: [], closing: '100% 1:1 예약제 · 당일 변경은 전화로' },
  },
  boutique: {
    input: { tone: 'teacher', businessName: '아틀리에 온', tagline: '손으로 만든 그릇과 계절의 꽃', kind: '공방 · 플라워', phone: '010-0000-0000', hours: '수–일 12:00 – 19:00', address: '경기도 분당구 정자동 24', menu: '세라믹 컵 32,000원 · 계절 꽃다발 45,000원 · 원데이 클래스 65,000원', strengths: [], kakao: '', naver: '', booking: '' },
    copy: { headline: '아틀리에 온', tagline: '손으로 만든 그릇과 계절의 꽃', intro: '', strengths: [], closing: '' },
  },
  service: {
    input: { tone: 'b2b', businessName: '바른 홈케어', tagline: '집에서 필요한 것만 정확하게', kind: '홈케어 · 청소', phone: '010-0000-0000', hours: '평일·토 08:30 – 19:00', address: '충남 천안시 서북구 불당동 10', menu: '에어컨 완전분해 80,000원 (2시간) · 입주 청소 상담 · 정기 케어 문의', strengths: ['당일 방문', '정찰제', 'AS 보증'], kakao: '', naver: '', booking: '', reserve: 'no', parking: 'no' },
    copy: { headline: '바른 홈케어', tagline: '집에서 필요한 것만 정확하게', intro: '', strengths: [{title:'당일 방문',body:''},{title:'정찰제',body:''},{title:'AS 보증',body:''}], closing: '' },
  },
};
for (const [key, s] of Object.entries(samples)) {
  fs.writeFileSync(path.join(out, key + '.html'), renderSalesSite(s.input, s.copy));
  fs.writeFileSync(path.join(out, key + '-nophoto.html'), renderSalesSite({ ...s.input, photoMode: 'none' }, s.copy));
}
"""

WIDGET_JS = r"""
() => {
  const dock = document.getElementById('abiDock');
  if (!dock) return { exists: false };
  const trig = document.getElementById('abiTrigger');
  const panel = document.getElementById('abiPanel');
  const chip = document.getElementById('abiChip');
  const tr = trig.getBoundingClientRect();
  const cs = getComputedStyle(panel);
  const telLinks = Array.from(document.querySelectorAll('a[href^="tel:"]')).map(a => ({ href: a.getAttribute('href'), target: a.getAttribute('target'), cls: a.className }));
  const quick = Array.from(panel.querySelectorAll('.abi-quick .abi-q')).map(b => {
    const r = b.getBoundingClientRect();
    return { label: b.textContent.trim(), tag: b.tagName.toLowerCase(), h: Math.round(r.height), clipped: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1, answer: b.getAttribute('data-answer'), href: b.getAttribute('href'), target: b.getAttribute('target') };
  });
  const title = document.getElementById('abiPanelTitle').textContent.trim();
  const foot = document.querySelector('.abi-foot').textContent.trim();
  const chipBox = chip.getBoundingClientRect();
  const face = getComputedStyle(trig.querySelector('.abi-face')).backgroundImage;
  return {
    exists: true, title, foot,
    trigger: { w: Math.round(tr.width), h: Math.round(tr.height), right: Math.round(tr.right), bottom: Math.round(tr.bottom), expanded: trig.getAttribute('aria-expanded') },
    chip: { text: chip.textContent.trim(), w: Math.round(chipBox.width), h: Math.round(chipBox.height), opacity: getComputedStyle(chip).opacity },
    closed: { opacity: cs.opacity, visibility: cs.visibility, inert: panel.hasAttribute('inert'), pointerEvents: cs.pointerEvents },
    quick, telLinks, faceIsData: face.startsWith('url("data:image/webp;base64,'),
    dockBottom: getComputedStyle(dock).bottom,
    transition: cs.transitionDuration,
  };
}
"""

WIDGET_OPEN_JS = r"""
() => {
  const trig = document.getElementById('abiTrigger');
  const panel = document.getElementById('abiPanel');
  const r = panel.getBoundingClientRect();
  const cs = getComputedStyle(panel);
  const bubble = document.getElementById('abiBubble');
  return {
    open: document.getElementById('abiDock').classList.contains('open'),
    expanded: trig.getAttribute('aria-expanded'),
    inert: panel.hasAttribute('inert'),
    opacity: cs.opacity, visibility: cs.visibility, pointerEvents: cs.pointerEvents,
    rect: { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) },
    inViewport: r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight,
    bubbleHidden: bubble.hidden,
    quick: Array.from(panel.querySelectorAll('.abi-quick .abi-q')).map(b => { const rr = b.getBoundingClientRect(); return { label: b.textContent.trim(), h: Math.round(rr.height), clipped: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1 }; }),
  };
}
"""

FAQ_JS = r"""
() => {
  const details = Array.from(document.querySelectorAll('.faq-list details'));
  const items = details.map((d) => ({
    open: d.open,
    q: d.querySelector('summary .qt').textContent.trim(),
    a: d.querySelector('.faq-a p').textContent.replace(/^A\.\s*/, '').trim(),
  }));
  const ld = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent);
  const graph = ld['@graph'] || [];
  const biz = graph.find((n) => n['@type'] !== 'FAQPage') || {};
  const faq = graph.find((n) => n['@type'] === 'FAQPage') || { mainEntity: [] };
  const og = Array.from(document.querySelectorAll('meta[property="og:image"]')).map((m) => m.getAttribute('content'));
  const maps = Array.from(document.querySelectorAll('.map-btn')).map((a) => a.getAttribute('href'));
  const html = document.documentElement;
  const hasGoogleNoTranslate = !!document.querySelector('meta[name="google"][content="notranslate"]');
  return {
    details: items,
    jsonLdTypes: graph.map((n) => n['@type']),
    biz: { type: biz['@type'], name: biz.name, telephone: biz.telephone, street: biz.address && biz.address.streetAddress, image: biz.image || null, menuItems: (biz.hasMenu && biz.hasMenu.hasMenuItem && biz.hasMenu.hasMenuItem.length) || (biz.hasOfferCatalog && biz.hasOfferCatalog.itemListElement && biz.hasOfferCatalog.itemListElement.length) || 0 },
    faqLd: faq.mainEntity.map((q) => ({ q: q.name, a: q.acceptedAnswer && q.acceptedAnswer.text })),
    og,
    maps,
    lang: html.lang, translate: html.getAttribute('translate'), cls: html.className,
    hasGoogleNoTranslate,
    title: document.title,
  };
}
"""


def render_pages():
    """실제 TS renderSalesSite() 출력으로 4종 + 글자만 HTML 생성."""
    os.makedirs(OUTDIR, exist_ok=True)
    js_path = os.path.join(SCRATCH, "render_v621_pages.js")
    with open(js_path, "w", encoding="utf-8") as fh:
        fh.write(SAMPLE_JS)
    target = os.path.join(SCRATCH, "docs", "salesTemplate.js")
    if not os.path.exists(target):
        print("salesTemplate.js 없음 — 먼저 npx tsc … (run-tests.sh 5단계) 실행")
        sys.exit(1)
    subprocess.run(["node", js_path, target, OUTDIR], check=True)


def main():
    render_pages()
    os.makedirs(DL, exist_ok=True)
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
                label = key + suffix
                url = "file://" + os.path.join(OUTDIR, f"{label}.html")
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
                page = ctx.new_page()
                errs, failed, late_reqs = [], [], []
                page.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
                page.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
                page.on("requestfailed", lambda r: failed.append(r.url))
                page.on("request", lambda r: late_reqs.append(r.url) if r.url.startswith("http") or r.url.startswith("file://") else None)
                page.goto(url, wait_until="networkidle", timeout=90000)
                page.evaluate("document.fonts.ready")
                page.wait_for_timeout(400)
                # lazy-load gallery images: scroll through the page, then back to top
                page.evaluate("""async () => { const h = document.documentElement.scrollHeight; for (let y = 0; y <= h; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } window.scrollTo(0, 0); }""")
                page.wait_for_timeout(500)

                sw, sh, iw = page.evaluate("[document.documentElement.scrollWidth, document.documentElement.scrollHeight, window.innerWidth]")
                imgs = page.evaluate(
                    "Array.from(document.images).map(i => ({src: i.currentSrc.split('/').pop(), w: i.naturalWidth, h: i.naturalHeight, ok: i.complete && i.naturalWidth > 0}))"
                )
                nophoto = page.evaluate("document.documentElement.classList.contains('nophoto')")
                faq = page.evaluate(FAQ_JS)
                desc = page.evaluate("(() => { const m = document.querySelector('meta[name=description]'); return m ? m.getAttribute('content') : null; })()")
                contrast = page.evaluate(CONTRAST_JS)
                cmin = min((c["ratio"] for c in contrast), default=None)
                cfail = sorted([c for c in contrast if c["ratio"] < 4.5], key=lambda c: c["ratio"])[:5]

                page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
                page.wait_for_timeout(250)
                bottom = page.evaluate(OVERLAP_JS)
                page.evaluate("window.scrollTo(0, 0)")
                page.wait_for_timeout(150)

                # FAQ toggle: first open; open the 2nd, close the 1st, restore
                toggle = None
                if suffix == "":
                    page.evaluate("document.querySelectorAll('.faq-list summary')[1].click()")
                    page.wait_for_timeout(150)
                    after = page.evaluate("Array.from(document.querySelectorAll('.faq-list details')).map(d => d.open)")
                    page.evaluate("document.querySelectorAll('.faq-list summary')[1].click()")
                    page.wait_for_timeout(150)
                    restored = page.evaluate("Array.from(document.querySelectorAll('.faq-list details')).map(d => d.open)")
                    toggle = [after, restored]

                body_text = page.evaluate("document.body.innerText")
                html_text = open(os.path.join(OUTDIR, f"{label}.html"), encoding="utf-8").read()
                pii_found = pii_hits(body_text) + pii_hits(html_text)

                info = {
                    "overflow": sw <= iw, "scroll": [sw, sh, iw], "images": imgs, "nophoto": nophoto,
                    "faq": faq, "description": desc, "contrast_min": cmin, "contrast_fail": cfail,
                    "bottom": bottom, "errors": errs, "failed": failed, "pii": pii_found, "toggle": toggle,
                }
                report["pages"][label] = info

                check(f"[{label}] 가로 넘침 0", sw <= iw, str([sw, iw]))
                if suffix == "":
                    check(f"[{label}] 높이 2,900~3,600px", 2900 <= sh <= 3600, f"{sh}px")
                    check(
                        f"[{label}] 이미지 3장 (히어로 {HERO_W[key]} + 갤러리 560×2) 로드",
                        len(imgs) == 3 and all(i["ok"] for i in imgs) and imgs[0]["w"] == HERO_W[key] and imgs[1]["w"] == 560 and imgs[2]["w"] == 560,
                        str(imgs),
                    )
                    check(f"[{label}] nophoto 아님", not nophoto)
                    check(
                        f"[{label}] JSON-LD 그래프에 {SCHEMA_TYPE[key]} + FAQPage",
                        SCHEMA_TYPE[key] in faq["jsonLdTypes"] and "FAQPage" in faq["jsonLdTypes"],
                        str(faq["jsonLdTypes"]),
                    )
                    check(
                        f"[{label}] JSON-LD 이미지 = 히어로+갤러리 2장",
                        faq["biz"]["image"] == [f"{STOCK}/{key}.webp", f"{STOCK}/{key}-gallery-1.webp", f"{STOCK}/{key}-gallery-2.webp"],
                        str(faq["biz"]["image"]),
                    )
                    check(f"[{label}] og:image 한 장 = {key}.jpg", faq["og"] == [f"{STOCK}/{key}.jpg"], str(faq["og"]))
                else:
                    check(f"[{label}] 높이 ≥ 2,000px", sh >= 2000, f"{sh}px")
                    check(f"[{label}] html.nophoto · 이미지 0", nophoto and len(imgs) == 0, str(imgs))
                    check(f"[{label}] og:image 없음", faq["og"] == [], str(faq["og"]))
                    check(
                        f"[{label}] JSON-LD 이미지 없음",
                        faq["biz"]["image"] is None and SCHEMA_TYPE[key] in faq["jsonLdTypes"] and "FAQPage" in faq["jsonLdTypes"],
                        str(faq["jsonLdTypes"]),
                    )
                # FAQ: 3문 · 첫 항목 열림 · 화면 문답 == FAQPage JSON-LD 그대로
                dom_pairs = [(d["q"], d["a"]) for d in faq["details"]]
                ld_pairs = [(q["q"], q["a"]) for q in faq["faqLd"]]
                check(
                    f"[{label}] FAQ 3문 · 첫 항목 열림 · 화면 == JSON-LD",
                    len(dom_pairs) == 3 and faq["details"][0]["open"] is True and dom_pairs == ld_pairs,
                    f"{faq['details'][0]['open']} | {dom_pairs[:1]} | {ld_pairs[:1]}",
                )
                # 지도 버튼 2개 — 주소 인코딩 일치
                addr = {"bakery": "천안시 동네 골목길 12", "beauty": "서울시 성수동 연무장길 88", "boutique": "경기도 분당구 정자동 24", "service": "충남 천안시 서북구 불당동 10"}[key]
                enc = quote(addr, safe="")
                check(
                    f"[{label}] 지도 버튼 2개 (네이버·카카오, 인코딩된 주소)",
                    faq["maps"] == [f"https://map.naver.com/p/search/{enc}", f"https://map.kakao.com/link/search/{enc}"],
                    str(faq["maps"]),
                )
                check(
                    f"[{label}] lang=ko translate=no notranslate + google notranslate",
                    faq["lang"] == "ko" and faq["translate"] == "no" and "notranslate" in faq["cls"] and faq["hasGoogleNoTranslate"],
                    str([faq["lang"], faq["translate"], faq["cls"], faq["hasGoogleNoTranslate"]]),
                )
                check(f"[{label}] 텍스트 대비 >= 4.5 (min {cmin})", cmin is not None and cmin >= 4.5, str(cfail))
                check(
                    f"[{label}] Powered by A·BI 고정 바와 간격 ≥30",
                    (not bottom["barVisible"]) or (bottom["gap"] is not None and bottom["gap"] >= 30),
                    str(bottom),
                )
                check(f"[{label}] Powered by A·BI 문구", bottom["poweredText"] == "Powered by A·BI", bottom["poweredText"])
                check(f"[{label}] 콘솔·페이지 오류 0", len(errs) == 0, str(errs[:2]))
                check(f"[{label}] 실패 요청 0", len(failed) == 0, str(failed[:2]))
                check(f"[{label}] 개인정보 0", len(pii_found) == 0, str(pii_found))
                if toggle is not None:
                    check(f"[{label}] FAQ 아코디언 토글 동작", toggle[0] == [True, True, False] and toggle[1] == [True, False, False], str(toggle))

                # ── v6.2.1 · 버튼형 미니 영업본부장 ────────────────────────────────
                late_reqs.clear()
                w = page.evaluate(WIDGET_JS)
                check(f"[{label}] 위젯 존재 · 제목 · 안내 문구", w.get("exists") and w["title"] == f"{SHOP[key]} 영업본부장" and w["foot"] == "가게에 등록된 정보로만 안내해요", str(w.get("title")))
                check(
                    f"[{label}] 닫힘 기본값 — 패널 숨김+inert · aria-expanded=false · 칩 보임 · 48px 아바타",
                    w["closed"] == {"opacity": "0", "visibility": "hidden", "inert": True, "pointerEvents": "none"}
                    and w["trigger"]["expanded"] == "false"
                    and w["chip"]["text"] == "문의" and w["chip"]["opacity"] == "1"
                    and w["trigger"]["w"] == 48 and w["trigger"]["h"] == 48,
                    str({"closed": w["closed"], "trigger": w["trigger"], "chip": w["chip"]}),
                )
                check(f"[{label}] 아바타는 CSS data URI (외부 요청 0)", w["faceIsData"], str(w["faceIsData"]))
                quick = w["quick"]
                ans_btns = [q for q in quick if q["answer"]]
                call_btns = [q for q in quick if q["tag"] == "a"]
                check(
                    f"[{label}] 빠른 버튼 — 영업시간/메뉴/위치·예약 3 + 전화 1",
                    len(ans_btns) == 3 and len(call_btns) == 1,
                    str([q["label"] for q in quick]),
                )
                check(
                    f"[{label}] 전화 버튼 = tel: + target=_top · 문서의 모든 tel: 링크에 target=_top",
                    call_btns[0]["href"] == "tel:01000000000" and call_btns[0]["target"] == "_top"
                    and len(w["telLinks"]) >= 5 and all(t["target"] == "_top" for t in w["telLinks"]),
                    str(w["telLinks"]),
                )
                # 열기 → 답변 → Escape/바깥 탭/× 닫힘 + 포커스 복귀
                page.evaluate("document.getElementById('abiTrigger').click()")
                page.wait_for_timeout(260)
                op = page.evaluate(WIDGET_OPEN_JS)
                check(
                    f"[{label}] 열림 — 패널 보임 · docs 안 · aria-expanded=true · inert 해제",
                    op["open"] and op["expanded"] == "true" and op["inert"] is False and op["opacity"] == "1" and op["visibility"] == "visible" and op["inViewport"] and op["bubbleHidden"] is True,
                    str(op),
                )
                check(f"[{label}] 열림 패널 폭 ≤ 342", op["rect"]["w"] <= 342, str(op["rect"]))
                check(
                    f"[{label}] 빠른 버튼 4개 최소 44px · 글자 잘림 0",
                    len(op["quick"]) == 4 and all(q["h"] >= 44 and not q["clipped"] for q in op["quick"]),
                    str([(q["label"], q["h"], q["clipped"]) for q in op["quick"]]),
                )
                # 답변 3종 클릭 → DOM 원문과 비교
                expected = page.evaluate(
                    """() => {
                      const hours = document.querySelector('.hero-meta span') ? document.querySelector('.hero-meta span').textContent.trim() : '';
                      const menuRows = Array.from(document.querySelectorAll('.board .m-row, .svc tbody tr')).map(r => r.innerText.replace(/\\s+/g, ' ').trim());
                      const addr = Array.from(document.querySelectorAll('.facts dt')).find(d => d.textContent.trim() === '주소');
                      const address = addr ? addr.nextElementSibling.textContent.trim() : '';
                      const firstFaqA = document.querySelector('.faq-a p').textContent.replace(/^A\\.\\s*/, '').trim();
                      return { hours, menuRows, address, firstFaqA };
                    }"""
                )
                answers = {}
                for q in ans_btns:
                    page.evaluate("(k) => document.querySelector('.abi-q[data-answer=\"' + k + '\"]').click()", q["answer"])
                    page.wait_for_timeout(120)
                    answers[q["answer"]] = page.evaluate(
                        "() => ({ label: document.getElementById('abiAnsLabel').textContent, body: document.getElementById('abiAnsBody').innerText.replace(/\\s+/g, ' ').trim(), hidden: document.getElementById('abiBubble').hidden, pressed: Array.from(document.querySelectorAll('.abi-q[data-answer]')).map(b => b.getAttribute('aria-pressed')) })"
                    )
                check(
                    f"[{label}] 영업시간 답 = 화면 값 그대로",
                    answers["hours"]["label"] == "영업시간" and answers["hours"]["body"] == expected["hours"] and answers["hours"]["hidden"] is False,
                    f"{answers['hours']['body']} vs {expected['hours']}",
                )
                check(
                    f"[{label}] 대표 메뉴·가격 답 = 메뉴판 값 그대로",
                    answers["menu"]["label"] == "대표 메뉴·가격" and ("3,500원" in answers["menu"]["body"] or "55,000원" in answers["menu"]["body"] or "32,000원" in answers["menu"]["body"] or "80,000원" in answers["menu"]["body"]),
                    answers["menu"]["body"][:80],
                )
                place_ok = answers["place"]["body"].startswith("주소 " + expected["address"])
                if key in ("bakery", "beauty", "service"):
                    place_ok = place_ok and expected["firstFaqA"][:24] in answers["place"]["body"]
                else:
                    place_ok = place_ok and answers["place"]["body"] == "주소 " + expected["address"]
                check(
                    f"[{label}] 위치·예약 답 = 주소 + 실제 FAQ 예약 답변 그대로(예약 미선택이면 주소만)",
                    place_ok,
                    answers["place"]["body"][:90],
                )
                # 바깥 탭 → 닫힘
                page.mouse.click(12, 300)
                page.wait_for_timeout(240)
                closed1 = page.evaluate("() => ({ open: document.getElementById('abiDock').classList.contains('open'), inert: document.getElementById('abiPanel').hasAttribute('inert') })")
                check(f"[{label}] 바깥 탭 → 닫힘", closed1["open"] is False and closed1["inert"] is True, str(closed1))
                # 다시 열고 Escape → 닫힘 + 포커스 복귀
                page.evaluate("document.getElementById('abiTrigger').click()")
                page.wait_for_timeout(220)
                page.keyboard.press("Escape")
                page.wait_for_timeout(220)
                esc = page.evaluate("() => ({ open: document.getElementById('abiDock').classList.contains('open'), focus: document.activeElement && document.activeElement.id })")
                check(f"[{label}] Escape → 닫힘 + 트리거로 포커스 복귀", esc["open"] is False and esc["focus"] == "abiTrigger", str(esc))
                # 다시 열고 × → 닫힘 + 포커스 복귀
                page.evaluate("document.getElementById('abiTrigger').click()")
                page.wait_for_timeout(200)
                page.evaluate("document.getElementById('abiClose').click()")
                page.wait_for_timeout(200)
                xclose = page.evaluate("() => ({ open: document.getElementById('abiDock').classList.contains('open'), focus: document.activeElement && document.activeElement.id })")
                check(f"[{label}] × → 닫힘 + 트리거로 포커스 복귀", xclose["open"] is False and xclose["focus"] == "abiTrigger", str(xclose))
                # 위젯을 열고 답변을 누르는 동안 새 네트워크 요청 0
                nonfont = [u for u in late_reqs if "fonts.g" not in u]
                check(f"[{label}] 위젯 조작 중 새 요청 0 (폰트 로드 제외 · 네트워크·AI 호출 없음)", len(nonfont) == 0, str(nonfont[:3]))
                # 하단 바·Powered 여백
                page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
                page.wait_for_timeout(250)
                gapinfo = page.evaluate(
                    """() => {
                      const trig = document.getElementById('abiTrigger').getBoundingClientRect();
                      const bar = document.querySelector('.bar');
                      const barVisible = !!(bar && getComputedStyle(bar).display !== 'none' && bar.getBoundingClientRect().height > 0);
                      const powEl = document.querySelector('.powered');
                      const rg = document.createRange(); rg.selectNodeContents(powEl);
                      const rects = Array.from(rg.getClientRects());
                      const overlap = rects.some(p => !(trig.right < p.left || trig.left > p.right || trig.bottom < p.top || trig.top > p.bottom));
                      return { barVisible, barTop: barVisible ? Math.round(bar.getBoundingClientRect().top) : null, trigBottom: Math.round(trig.bottom), gap: barVisible ? Math.round(bar.getBoundingClientRect().top - trig.bottom) : null, overlapPowered: overlap };
                    }"""
                )
                check(
                    f"[{label}] 닫힘 도크 — 하단 바 위 여유 ≥ 8 · Powered by A·BI 겹침 0",
                    (not gapinfo["barVisible"] or (gapinfo["gap"] is not None and gapinfo["gap"] >= 8)) and gapinfo["overlapPowered"] is False,
                    str(gapinfo),
                )
                page.evaluate("window.scrollTo(0, 0)")
                page.wait_for_timeout(150)
                # 320×700 에서도 패널이 화면 안
                ctx3 = browser.new_context(viewport={"width": 320, "height": 700}, device_scale_factor=2, is_mobile=True, has_touch=True)
                p3 = ctx3.new_page()
                p3.goto(url, wait_until="networkidle", timeout=90000)
                p3.evaluate("document.fonts.ready")
                p3.wait_for_timeout(250)
                p3.evaluate("document.getElementById('abiTrigger').click()")
                p3.wait_for_timeout(260)
                small = p3.evaluate(WIDGET_OPEN_JS)
                sw3 = p3.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                check(f"[{label}] 320×700 — 패널 화면 안 · 넘침 0", small["inViewport"] and sw3, str(small["rect"]))
                if suffix == "":
                    p3.screenshot(path=os.path.join(DL, f"abi-v621-director-open-{key}-320.png"))
                ctx3.close()

                # 360×740 / 1280×800
                for w, h in [(360, 740), (1280, 800)]:
                    ctx2 = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1)
                    p2 = ctx2.new_page()
                    p2.goto(url, wait_until="networkidle", timeout=90000)
                    p2.evaluate("document.fonts.ready")
                    p2.wait_for_timeout(250)
                    ov = p2.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                    check(f"[{label}] {w}px 넘침 0", ov)
                    ctx2.close()

                # 전체 페이지 스크린샷 (고정 바를 맨 아래로 고정해 캡처)
                page.evaluate("""() => { const s = document.createElement('style'); s.id='__pin'; s.textContent = '%s'; document.head.appendChild(s); }""" % PIN_BAR_CSS)
                page.wait_for_timeout(150)
                shot = os.path.join(DL, f"abi-v621-live-{label}.png")
                page.screenshot(path=shot, full_page=True)
                info["shot"] = shot
                ctx.close()

        browser.close()

    with open(os.path.join(SCRATCH, "v621_pages_qa.json"), "w", encoding="utf-8") as fh:
        json.dump(report, fh, ensure_ascii=False, indent=2)

    compose_sheet()
    print("ALL OK" if ok_all else "SOME CHECKS FAILED")
    return 0 if ok_all else 1


def compose_sheet():
    panels = [
        ("abi-v621-live-bakery.png", "01", "베이커리 · 음식", "store", (110, 68, 39)),
        ("abi-v621-live-beauty.png", "02", "뷰티 · 살롱", "pro", (122, 86, 81)),
        ("abi-v621-live-boutique.png", "03", "부티크 · 공방", "teacher", (94, 90, 76)),
        ("abi-v621-live-service.png", "04", "서비스 · 전문직", "b2b", (29, 96, 139)),
    ]
    PANEL_W, GAP, PAD, TOP = 390, 24, 64, 120
    shots = []
    for fn, num, name, tone, accent in panels:
        im = Image.open(os.path.join(DL, fn)).convert("RGB")
        h = round(im.height * PANEL_W / im.width)
        shots.append((im.resize((PANEL_W, h), Image.LANCZOS), num, name, tone, accent))
    W = PAD * 2 + PANEL_W * 4 + GAP * 3
    max_h = max(s[0].height for s in shots)
    H = TOP + max_h + 40 + 64
    sheet = Image.new("RGB", (W, H), (243, 241, 236))
    draw = ImageDraw.Draw(sheet)
    try:
        f_num = ImageFont.truetype("/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf", 15)
        f_name = ImageFont.truetype("/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Regular.ttf", 26)
    except Exception:
        f_num = f_name = ImageFont.load_default()
    draw.text((PAD, 44), "ABI v6.2.1 · 4종 5단락 랜딩 + 버튼형 미니 영업본부장 — 실제 renderSalesSite() 출력", fill=(28, 26, 24), font=f_name)
    x = PAD
    for im, num, name, tone, accent in shots:
        mask = Image.new("L", im.size, 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, im.width - 1, im.height - 1], radius=16, fill=255)
        sh = Image.new("RGBA", (im.width + 40, im.height + 40), (0, 0, 0, 0))
        ImageDraw.Draw(sh).rounded_rectangle([20, 24, 20 + im.width - 1, 24 + im.height - 1], radius=16, fill=(30, 26, 20, 46))
        sh = sh.filter(ImageFilter.GaussianBlur(14))
        sheet.paste(sh, (x - 20, TOP - 20), sh)
        sheet.paste(im, (x, TOP), mask)
        draw.text((x + 4, TOP + max_h + 16), f"{num} {name}", fill=accent, font=f_num)
        x += PANEL_W + GAP
    out = os.path.join(DL, "abi-v621-4up-landing.jpg")
    sheet.save(out, quality=90, optimize=True)
    print("sheet:", out, sheet.size)


if __name__ == "__main__":
    raise SystemExit(main())
