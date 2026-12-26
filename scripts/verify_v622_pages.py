#!/usr/bin/env python3
"""
ABI v6.2.2 생성 페이지 QA — 본인 사진 + 텍스트만(업종 기본 사진 0).

실제 TypeScript renderSalesSite() 출력 그대로(.scratch/docs/salesTemplate.js)로 HTML을 만들어
Playwright 390×844@2x · 360×740 · 320×700 · 1280×800 로 확인한다.
샘플 6장:
  korean-soup  엄가네 시골집 뼈해장국 (일반음식점 · 뼈다귀 해장국 10,000원 · 24시간 · 직산 산동로)
  korean       한솥밥상 (한식당 · 김치찌개/삼겹살/비빔밥)
  cafe         동네 카페 (카페 · 아메리카노/카페라떼)
  bakery       모모네 빵집 (베이커리 · 소금빵/바게트/깜빠뉴)
  general      엄가네 세탁소 (세탁소 — 글자형)
  owner        엄가네 시골집 뼈해장국 + 사장님이 올린 사진 1장 (photoMode custom, 320×214 JPEG)

검사:
  - (사진 없는 5장) html.nophoto · <img> 0 · abi-biz.pages.dev/stock/ 0 · og:image 0 · 갤러리 0 · JSON-LD image 없음
  - (owner) 사진 1장만(히어로) · nophoto 아님 · 갤러리 0 · og:image 0(data URL은 넣지 않음)
  - 해장국·한식·카페·일반: 화면 어디에도 빵·오븐·소금빵·바게트·깜빠뉴·FRESH DAILY 0
  - 히어로 눈썹 100% 한국어 (매일 끓여내는 한 그릇 · 일반음식점 등)
  - FAQ 3문 · 첫 항목 열림 · 화면 문답 == FAQPage JSON-LD 글자까지 일치
  - JSON-LD: Restaurant / CafeOrCoffeeShop / Bakery / LocalBusiness + hasMenu(대표 메뉴·시그니처 메뉴·오늘의 빵)
  - 버튼형 미니 영업본부장: 스크롤 0 숨김(히어로 CTA 가림 0) → 스크롤 후 등장 → 답변 3종 == 화면 DOM → Escape 닫힘 · 조작 중 새 요청 0
  - 모든 tel: 링크 target="_top" · 대비 >= 4.5 · 가로 넘침 0 · 오류 0 · 개인정보 0
  - 캡처: downloads/abi-v622-live-{key}.png

사용: LD_LIBRARY_PATH=/workspace/.pwlibs/root/usr/lib/x86_64-linux-gnu python3 scripts/verify_v622_pages.py
"""
import json
import os
import re
import subprocess
import sys
from urllib.parse import quote

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRATCH = os.path.join(ROOT, ".scratch")
OUTDIR = os.path.join(SCRATCH, "v622_pages")
DL = os.environ.get("ABI_SHOTS", "/workspace/downloads")

OWNER_PHOTO = "data:image/jpeg;base64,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"

KEYS = ["korean-soup", "korean", "cafe", "bakery", "general", "owner"]
SHOP = {
    "korean-soup": "엄가네 시골집 뼈해장국",
    "korean": "한솥밥상",
    "cafe": "동네 카페",
    "bakery": "모모네 빵집",
    "general": "엄가네 세탁소",
    "owner": "엄가네 시골집 뼈해장국",
}
SUBTYPE = {"korean-soup": "korean-soup", "korean": "korean", "cafe": "cafe", "bakery": "bakery", "general": "general", "owner": "korean-soup"}
SCHEMA_TYPE = {
    "korean-soup": "Restaurant",
    "korean": "Restaurant",
    "cafe": "CafeOrCoffeeShop",
    "bakery": "Bakery",
    "general": "LocalBusiness",
    "owner": "Restaurant",
}
MENU_NAME = {
    "korean-soup": "대표 메뉴",
    "korean": "대표 메뉴",
    "cafe": "시그니처 메뉴",
    "bakery": "오늘의 빵",
    "general": None,
    "owner": "대표 메뉴",
}
ADDR = {
    "korean-soup": "직산 산동로",
    "korean": "천안시 서북구 동네길 5",
    "cafe": "천안시 카페 골목 3",
    "bakery": "천안시 동네 골목길 12",
    "general": "천안시 세탁 길 7",
    "owner": "직산 산동로",
}
HOURS = {
    "korean-soup": "24시간",
    "korean": "매일 11:00 – 21:00",
    "cafe": "매일 10:00 – 22:00",
    "bakery": "매일 09:00 – 19:00",
    "general": "평일 09:00 – 19:00",
    "owner": "24시간",
}
FIRST_MENU = {
    "korean-soup": "뼈다귀 해장국",
    "korean": "김치찌개",
    "cafe": "아메리카노",
    "bakery": "소금빵",
    "general": "와이셔츠",
    "owner": "뼈다귀 해장국",
}
FIRST_PRICE = {
    "korean-soup": "10,000원",
    "korean": "9,000원",
    "cafe": "4,000원",
    "bakery": "3,500원",
    "general": "3,000원",
    "owner": "10,000원",
}
EYEBROW = {
    "korean-soup": "매일 끓여내는 한 그릇 · 일반음식점",
    "korean": "정성 가득한 한 끼 · 한식당",
    "cafe": "매일 내리는 한 잔 · 카페",
    "bakery": "Fresh Daily · 베이커리",
    "general": "매장 안내 · 세탁소",
    "owner": "매일 끓여내는 한 그릇 · 일반음식점",
}
BAKERY_RE = re.compile(r"빵|오븐|소금빵|바게트|깜빠뉴|FRESH DAILY", re.I)
PHONE_RE = re.compile(r"01[0-9][-. ]?\d{3,4}[-. ]?\d{4}")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


def pii_hits(text):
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
  return {
    details: items,
    jsonLdTypes: graph.map((n) => n['@type']),
    biz: { type: biz['@type'], name: biz.name, telephone: biz.telephone, street: biz.address && biz.address.streetAddress, image: biz.image || null, menuName: (biz.hasMenu && biz.hasMenu.name) || null, menuItems: (biz.hasMenu && biz.hasMenu.hasMenuItem && biz.hasMenu.hasMenuItem.length) || (biz.hasOfferCatalog && biz.hasOfferCatalog.itemListElement && biz.hasOfferCatalog.itemListElement.length) || 0 },
    faqLd: faq.mainEntity.map((q) => ({ q: q.name, a: q.acceptedAnswer && q.acceptedAnswer.text })),
    og,
    maps,
    lang: html.lang, translate: html.getAttribute('translate'), cls: html.className,
    title: document.title,
    subtype: document.querySelector('main') ? document.querySelector('main').getAttribute('data-subtype') : null,
    eyebrow: document.querySelector('.hero .eyebrow') ? document.querySelector('.hero .eyebrow').textContent.trim() : '',
    heroSub: document.querySelector('.hero-sub') ? document.querySelector('.hero-sub').textContent.trim() : '',
    sectionH2: Array.from(document.querySelectorAll('h2')).map(h => h.textContent.trim()),
    telTargets: Array.from(document.querySelectorAll('a[href^="tel:"]')).map(a => a.getAttribute('target')),
    hasGallery: !!document.querySelector('.gallery'),
    hasStockRef: /abi-biz\.pages\.dev\/stock\//.test(document.documentElement.outerHTML),
  };
}
"""

WIDGET_JS = r"""
() => {
  const dock = document.getElementById('abiDock');
  if (!dock) return { exists: false };
  const trig = document.getElementById('abiTrigger');
  const panel = document.getElementById('abiPanel');
  const tr = trig.getBoundingClientRect();
  const cs = getComputedStyle(panel);
  const dockCs = getComputedStyle(dock);
  const quick = Array.from(panel.querySelectorAll('.abi-quick .abi-q')).map(b => {
    const r = b.getBoundingClientRect();
    return { label: b.textContent.trim(), tag: b.tagName.toLowerCase(), h: Math.round(r.height), clipped: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1, answer: b.getAttribute('data-answer'), href: b.getAttribute('href'), target: b.getAttribute('target') };
  });
  return {
    exists: true, title: document.getElementById('abiPanelTitle').textContent.trim(),
    foot: document.querySelector('.abi-foot').textContent.trim(),
    shown: dock.classList.contains('shown'),
    dock: { opacity: dockCs.opacity, visibility: dockCs.visibility, pointerEvents: dockCs.pointerEvents },
    trigger: { w: Math.round(tr.width), h: Math.round(tr.height), expanded: trig.getAttribute('aria-expanded') },
    closed: { opacity: cs.opacity, visibility: cs.visibility, inert: panel.hasAttribute('inert'), pointerEvents: cs.pointerEvents },
    quick,
  };
}
"""

WIDGET_OPEN_JS = r"""
() => {
  const trig = document.getElementById('abiTrigger');
  const panel = document.getElementById('abiPanel');
  const r = panel.getBoundingClientRect();
  const cs = getComputedStyle(panel);
  return {
    open: document.getElementById('abiDock').classList.contains('open'),
    expanded: trig.getAttribute('aria-expanded'),
    inert: panel.hasAttribute('inert'),
    opacity: cs.opacity, visibility: cs.visibility,
    rect: { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) },
    inViewport: r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight,
    quick: Array.from(panel.querySelectorAll('.abi-quick .abi-q')).map(b => { const rr = b.getBoundingClientRect(); return { label: b.textContent.trim(), h: Math.round(rr.height), clipped: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1 }; }),
  };
}
"""

SAMPLE_JS = r"""
const fs = require('fs');
const path = require('path');
const { renderSalesSite, localSalesCopy } = require(process.argv[2]);
const out = process.argv[3];
const OWNER_PHOTO = process.argv[4];
const base = { tone: 'store', phone: '010-0000-0000', strengths: [], kakao: '', naver: '', booking: '', tagline: '' };
const samples = {
  'korean-soup': { ...base, businessName: '엄가네 시골집 뼈해장국', kind: '일반음식점', hours: '24시간', address: '직산 산동로', menu: '뼈다귀 해장국 10,000원' },
  korean: { ...base, businessName: '한솥밥상', kind: '한식당', hours: '매일 11:00 – 21:00', address: '천안시 서북구 동네길 5', menu: '김치찌개 9,000원 · 삼겹살 15,000원 · 비빔밥 9,000원' },
  cafe: { ...base, businessName: '동네 카페', kind: '카페', hours: '매일 10:00 – 22:00', address: '천안시 카페 골목 3', menu: '아메리카노 4,000원 · 카페라떼 4,500원' },
  bakery: { ...base, businessName: '모모네 빵집', kind: '베이커리', hours: '매일 09:00 – 19:00', address: '천안시 동네 골목길 12', menu: '소금빵 3,500원 · 바게트 4,800원 · 무화과 깜빠뉴 6,500원' },
  general: { ...base, businessName: '엄가네 세탁소', kind: '세탁소', hours: '평일 09:00 – 19:00', address: '천안시 세탁 길 7', menu: '와이셔츠 3,000원 · 정장 한 벌 8,000원' },
};
for (const [key, input] of Object.entries(samples)) {
  const copy = localSalesCopy(input);
  fs.writeFileSync(path.join(out, key + '.html'), renderSalesSite(input, copy));
}
// 사장님 본인 사진 1장을 넣은 해장국집
const soup = samples['korean-soup'];
fs.writeFileSync(path.join(out, 'owner.html'), renderSalesSite({ ...soup, photoMode: 'custom' }, localSalesCopy(soup), OWNER_PHOTO));
// 나머지 3업종(뷰티·부티크·서비스) 글자형
const toneSamples = {
  beauty: { ...base, tone: 'pro', businessName: '살롱 드 리엔', kind: '네일 · 헤어 살롱', hours: '화–일 11:00 – 20:00', address: '서울시 성수동 연무장길 88', menu: '젤 원컬러 55,000원 · 시그니처 케어 70,000원 (2시간)' },
  boutique: { ...base, tone: 'teacher', businessName: '아틀리에 온', kind: '공방 · 플라워', hours: '수–일 12:00 – 19:00', address: '경기도 분당구 정자동 24', menu: '세라믹 컵 32,000원 · 계절 꽃다발 45,000원' },
  service: { ...base, tone: 'b2b', businessName: '바른 홈케어', kind: '홈케어 · 청소', hours: '평일·토 08:30 – 19:00', address: '충남 천안시 서북구 불당동 10', menu: '에어컨 완전분해 80,000원 (2시간) · 입주 청소 상담' },
};
for (const [key, input] of Object.entries(toneSamples)) fs.writeFileSync(path.join(out, 'tone-' + key + '.html'), renderSalesSite(input, localSalesCopy(input)));
"""


def render_pages():
    os.makedirs(OUTDIR, exist_ok=True)
    js_path = os.path.join(SCRATCH, "render_v622_pages.js")
    with open(js_path, "w", encoding="utf-8") as fh:
        fh.write(SAMPLE_JS)
    target = os.path.join(SCRATCH, "docs", "salesTemplate.js")
    if not os.path.exists(target):
        print("salesTemplate.js 없음 — 먼저 npx tsc … (run-tests.sh 5단계) 실행")
        sys.exit(1)
    subprocess.run(["node", js_path, target, OUTDIR, OWNER_PHOTO], check=True)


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
            label = key
            url = "file://" + os.path.join(OUTDIR, f"{label}.html")
            is_owner = key == "owner"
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
            page.evaluate("""async () => { const h = document.documentElement.scrollHeight; for (let y = 0; y <= h; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 100)); } window.scrollTo(0, 0); }""")
            page.wait_for_timeout(500)

            sw, sh, iw = page.evaluate("[document.documentElement.scrollWidth, document.documentElement.scrollHeight, window.innerWidth]")
            imgs = page.evaluate("Array.from(document.images).map(i => ({src: i.currentSrc.slice(0, 40), w: i.naturalWidth, h: i.naturalHeight, ok: i.complete && i.naturalWidth > 0}))")
            nophoto = page.evaluate("document.documentElement.classList.contains('nophoto')")
            faq = page.evaluate(FAQ_JS)
            contrast = page.evaluate(CONTRAST_JS)
            cmin = min((c["ratio"] for c in contrast), default=None)
            cfail = sorted([c for c in contrast if c["ratio"] < 4.5], key=lambda c: c["ratio"])[:5]
            body_text = page.evaluate("document.body.innerText")
            html_text = open(os.path.join(OUTDIR, f"{label}.html"), encoding="utf-8").read()
            pii_found = pii_hits(body_text) + pii_hits(html_text)
            report["pages"][label] = {"scroll": [sw, sh, iw], "nophoto": nophoto, "images": imgs, "contrast_min": cmin, "errors": errs, "failed": failed, "pii": pii_found}

            check(f"[{label}] data-subtype = {SUBTYPE[key]}", faq["subtype"] == SUBTYPE[key], str(faq["subtype"]))
            check(f"[{label}] 히어로 눈썹 = '{EYEBROW[key]}'", faq["eyebrow"] == EYEBROW[key], faq["eyebrow"])
            check(f"[{label}] 가로 넘침 0", sw <= iw, str([sw, iw]))
            check(f"[{label}] 텍스트 대비 >= 4.5 (min {cmin})", cmin is not None and cmin >= 4.5, str(cfail))
            check(f"[{label}] 콘솔·페이지 오류 0", len(errs) == 0, str(errs[:2]))
            check(f"[{label}] 실패 요청 0", len(failed) == 0, str(failed[:2]))
            check(f"[{label}] 개인정보 0", len(pii_found) == 0, str(pii_found))
            check(f"[{label}] 갤러리 없음 · stock URL 0 (화면·HTML)", (not faq["hasGallery"]) and (not faq["hasStockRef"]) and ("abi-biz.pages.dev/stock/" not in html_text))
            check(f"[{label}] 높이 1,900~3,400px", 1900 <= sh <= 3400, f"{sh}px")

            if is_owner:
                check(f"[{label}] 사장님 사진 1장만(히어로) · nophoto 아님", (not nophoto) and len(imgs) == 1 and imgs[0]["ok"] and imgs[0]["w"] == 320 and imgs[0]["h"] == 214 and imgs[0]["src"].startswith("data:image/jpeg;base64,"), str(imgs))
                check(f"[{label}] og:image 없음 (data URL은 카톡 미리보기로 안 보냄)", faq["og"] == [], str(faq["og"]))
                check(f"[{label}] JSON-LD 이미지 없음", faq["biz"]["image"] is None, str(faq["biz"].get("image")))
                check(f"[{label}] 이미지가 1장이어도 FAQ·메뉴판·미니 본부장 그대로", len(faq["details"]) == 3 and faq["biz"]["menuItems"] == 1 and "id=\"abiDock\"" in html_text)
            else:
                check(f"[{label}] html.nophoto · <img> 0", nophoto and len(imgs) == 0, f"nophoto={nophoto} imgs={imgs}")
                check(f"[{label}] og:image 없음", faq["og"] == [], str(faq["og"]))
                check(f"[{label}] JSON-LD 이미지 없음 · {SCHEMA_TYPE[key]} + FAQPage", faq["biz"]["image"] is None and SCHEMA_TYPE[key] in faq["jsonLdTypes"] and "FAQPage" in faq["jsonLdTypes"], str(faq["jsonLdTypes"]))
                if key == "general":
                    check(f"[{label}] JSON-LD 메뉴 = 대표 상품(OfferCatalog) · 메뉴 2개 이상", faq["biz"]["menuName"] is None and faq["biz"]["menuItems"] >= 2, str(faq["biz"]))
                else:
                    check(f"[{label}] JSON-LD hasMenu 이름 = '{MENU_NAME[key]}' · 메뉴 1개 이상", faq["biz"]["menuName"] == MENU_NAME[key] and faq["biz"]["menuItems"] >= 1, f"{faq['biz']['menuName']} / {faq['biz']['menuItems']}")

            # 빵 단서 0 (bakery 제외)
            if key not in ("bakery",):
                m = BAKERY_RE.findall(body_text) + BAKERY_RE.findall(html_text)
                check(f"[{label}] 빵·오븐·FRESH DAILY 0", len(m) == 0, str(m[:5]))

            # FAQ 3문 · 첫 항목 열림 · DOM == JSON-LD
            dom_pairs = [(d["q"], d["a"]) for d in faq["details"]]
            ld_pairs = [(q["q"], q["a"]) for q in faq["faqLd"]]
            check(f"[{label}] FAQ 3문 · 첫 항목 열림 · 화면 == JSON-LD", len(dom_pairs) == 3 and faq["details"][0]["open"] is True and dom_pairs == ld_pairs, f"{dom_pairs[:1]}")

            # 지도 버튼 2개
            enc = quote(ADDR[key], safe="")
            check(f"[{label}] 지도 버튼 2개 (네이버·카카오)", faq["maps"] == [f"https://map.naver.com/p/search/{enc}", f"https://map.kakao.com/link/search/{enc}"], str(faq["maps"]))
            check(f"[{label}] lang=ko translate=no notranslate", faq["lang"] == "ko" and faq["translate"] == "no" and "notranslate" in faq["cls"])
            check(f"[{label}] 모든 tel: 링크 target=_top ({len(faq['telTargets'])}개)", len(faq["telTargets"]) >= 5 and all(t == "_top" for t in faq["telTargets"]), str(faq["telTargets"]))

            if key == "korean-soup":
                check(f"[{label}] 메뉴 제목 '대표 메뉴' · FAQ '남은 음식은 어떻게 보관하나요?'", "대표 메뉴" in faq["sectionH2"] and any(d["q"] == "남은 음식은 어떻게 보관하나요?" for d in faq["details"]), str(faq["sectionH2"]))
                check(f"[{label}] FAQ '포장·식사 모두 가능한가요?' 포함", any(d["q"] == "포장·식사 모두 가능한가요?" for d in faq["details"]))
            elif key == "cafe":
                check(f"[{label}] 메뉴 제목 '시그니처 메뉴'", "시그니처 메뉴" in faq["sectionH2"], str(faq["sectionH2"]))
            elif key == "general":
                check(f"[{label}] 메뉴 제목 '대표 상품' · FAQ '재고나 가격은 어떻게 확인하나요?'", "대표 상품" in faq["sectionH2"] and any(d["q"] == "재고나 가격은 어떻게 확인하나요?" for d in faq["details"]), str(faq["sectionH2"]))
                check(f"[{label}] 히어로 소개 = '필요하신 상품과 가격을 안내해 드립니다.'", faq["heroSub"] == "필요하신 상품과 가격을 안내해 드립니다.", faq["heroSub"])

            # 미니 영업본부장 — 스크롤 0 숨김 → 스크롤 후 등장 → 답변 → Escape
            late_reqs.clear()
            page.wait_for_timeout(300)
            d0 = page.evaluate("""() => {
              const d = document.getElementById('abiDock'); const cs = getComputedStyle(d);
              const trig = document.getElementById('abiTrigger'); const r = trig.getBoundingClientRect();
              const atTrig = document.elementFromPoint(Math.round((r.left + r.right) / 2), Math.round((r.top + r.bottom) / 2));
              const btns = Array.from(document.querySelectorAll('.hero .btn'));
              const blocked = btns.filter(b => { const br = b.getBoundingClientRect(); const pts = [[br.left + br.width / 2, br.top + br.height / 2], [br.right - 10, br.top + br.height / 2], [br.right - 10, br.bottom - 4]]; return pts.some(([x, y]) => { const el = document.elementFromPoint(x, y); return el && d.contains(el); }); }).map(b => b.textContent.trim());
              return { shown: d.classList.contains('shown'), visibility: cs.visibility, opacity: Number(cs.opacity), trigHit: !!(atTrig && d.contains(atTrig)), blocked };
            }""")
            check(f"[{label}] 스크롤 0 — 도크 숨김 · 히어로 CTA 가림 0", d0["shown"] is False and d0["trigHit"] is False and len(d0["blocked"]) == 0 and d0["opacity"] < 0.05, str(d0))
            page.evaluate("window.scrollTo(0, 260)")
            page.wait_for_timeout(520)
            w = page.evaluate(WIDGET_JS)
            ans_btns = [q for q in w["quick"] if q["answer"]]
            call_btns = [q for q in w["quick"] if q["tag"] == "a"]
            check(f"[{label}] 스크롤 후 도크 보임 · 48px · 닫힘 패널 inert", w.get("exists") and w.get("shown") is True and w["dock"]["opacity"] == "1" and w["dock"]["visibility"] == "visible" and w["trigger"]["w"] == 48 and w["closed"]["inert"] is True, str({"shown": w.get("shown"), "dock": w["dock"]}))
            check(f"[{label}] 위젯 — 제목 · 버튼 3+전화1", w["title"] == f"{SHOP[key]} 영업본부장" and len(ans_btns) == 3 and len(call_btns) == 1, str(w.get("title")))
            check(f"[{label}] 전화 버튼 tel: + target=_top", call_btns[0]["href"] == "tel:01000000000" and call_btns[0]["target"] == "_top", str(call_btns))
            page.evaluate("document.getElementById('abiTrigger').click()")
            page.wait_for_timeout(260)
            op = page.evaluate(WIDGET_OPEN_JS)
            check(f"[{label}] 열림 — 화면 안 · 버튼 4개 44px+ · 잘림 0", op["open"] and op["inViewport"] and len(op["quick"]) == 4 and all(q["h"] >= 44 and not q["clipped"] for q in op["quick"]), str(op["rect"]))
            answers = {}
            for q in ans_btns:
                page.evaluate("(k) => document.querySelector('.abi-q[data-answer=\"' + k + '\"]').click()", q["answer"])
                page.wait_for_timeout(120)
                answers[q["answer"]] = page.evaluate("() => ({ label: document.getElementById('abiAnsLabel').textContent, body: document.getElementById('abiAnsBody').innerText.replace(/\\s+/g, ' ').trim(), hidden: document.getElementById('abiBubble').hidden })")
            check(f"[{label}] 영업시간 답 = 화면 값 그대로", answers["hours"]["body"] == HOURS[key], f"{answers['hours']['body']} vs {HOURS[key]}")
            check(f"[{label}] 대표 메뉴 답에 '{FIRST_MENU[key]}' · '{FIRST_PRICE[key]}'", FIRST_MENU[key] in answers["menu"]["body"] and FIRST_PRICE[key] in answers["menu"]["body"], answers["menu"]["body"][:80])
            check(f"[{label}] 위치 답 = 주소 그대로", answers["place"]["body"].startswith("주소 " + ADDR[key]), answers["place"]["body"][:80])
            page.keyboard.press("Escape")
            page.wait_for_timeout(220)
            esc = page.evaluate("() => ({ open: document.getElementById('abiDock').classList.contains('open'), focus: document.activeElement && document.activeElement.id })")
            check(f"[{label}] Escape → 닫힘 + 트리거 포커스", esc["open"] is False and esc["focus"] == "abiTrigger", str(esc))
            nonfont = [u for u in late_reqs if "fonts.g" not in u]
            check(f"[{label}] 위젯 조작 중 새 요청 0", len(nonfont) == 0, str(nonfont[:3]))
            page.evaluate("window.scrollTo(0, 0)")
            page.wait_for_timeout(380)
            back = page.evaluate("() => document.getElementById('abiDock').classList.contains('shown')")
            check(f"[{label}] 맨 위로 돌아오면 도크 다시 숨김", back is False, str(back))

            # 320×700 · 360×740 · 1280×800
            for wpx, hpx in [(320, 700), (360, 740), (1280, 800)]:
                ctx2 = browser.new_context(viewport={"width": wpx, "height": hpx}, device_scale_factor=2 if wpx < 500 else 1, is_mobile=wpx < 500, has_touch=wpx < 500)
                p2 = ctx2.new_page()
                p2.goto(url, wait_until="networkidle", timeout=90000)
                p2.evaluate("document.fonts.ready")
                p2.wait_for_timeout(250)
                ov = p2.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                check(f"[{label}] {wpx}×{hpx} 가로 넘침 0", ov)
                if wpx == 320:
                    p2.screenshot(path=os.path.join(DL, f"abi-v622-hero-{key}-320.png"))
                ctx2.close()

            page.evaluate("window.scrollTo(0, 0)")
            page.wait_for_timeout(320)
            shot = os.path.join(DL, f"abi-v622-live-{label}.png")
            page.screenshot(path=shot, full_page=True)
            ctx.close()

        # 나머지 3업종(뷰티·부티크·서비스) 글자형 히어로도 확인
        for tone in ["beauty", "boutique", "service"]:
            url = "file://" + os.path.join(OUTDIR, f"tone-{tone}.html")
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
            page = ctx.new_page()
            terrs = []
            page.on("pageerror", lambda e: terrs.append(str(e)))
            page.on("console", lambda m: terrs.append(m.text) if m.type == "error" else None)
            page.goto(url, wait_until="networkidle", timeout=90000)
            page.evaluate("document.fonts.ready")
            page.wait_for_timeout(300)
            sw = page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            nophoto = page.evaluate("document.documentElement.classList.contains('nophoto')")
            imgs = page.evaluate("document.images.length")
            html_text = open(os.path.join(OUTDIR, f"tone-{tone}.html"), encoding="utf-8").read()
            contrast = page.evaluate(CONTRAST_JS)
            cmin = min((c["ratio"] for c in contrast), default=None)
            check(f"[tone-{tone}] 글자형 · nophoto · <img> 0 · stock 0 · 넘침 0 · 대비 {cmin} · 오류 0", nophoto and imgs == 0 and ("abi-biz.pages.dev/stock/" not in html_text) and sw and cmin is not None and cmin >= 4.5 and len(terrs) == 0, str(terrs[:2]))
            page.screenshot(path=os.path.join(DL, f"abi-v622-live-tone-{tone}.png"), full_page=True)
            ctx.close()

        browser.close()

    with open(os.path.join(SCRATCH, "v622_pages_qa.json"), "w", encoding="utf-8") as fh:
        json.dump(report, fh, ensure_ascii=False, indent=2)

    print("ALL OK" if ok_all else "SOME CHECKS FAILED")
    return 0 if ok_all else 1


if __name__ == "__main__":
    raise SystemExit(main())
