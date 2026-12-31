#!/usr/bin/env python3
"""
ABI v7.1 생성 페이지 QA — v7.0 179검사 그대로 + v7.1 은은한 인주빛 대형 배경 타이포 · 5문답 실입력 · 건너뜀(비환각).

실제 TypeScript renderSalesSite() 출력 그대로(.scratch/docs/salesTemplate.js)로 HTML을 만들어
Playwright 로 확인한다: 390×844@2x · 360×680 · 320×568 + 390에서 글자 1.25×.

  글자형 8장  soup(한식·국밥) · korean(한식당) · general(일반 가게) · boutique(공방→soup)
             bakery(베이커리·굽는 시간표) · cafe(카페→bakery) · beauty(뷰티) · service(서비스)
  사진형 4장  upload-soup · upload-bakery · upload-beauty · upload-service (사장님 사진 1장, photoMode 'upload')
  호환 2장    legacy-custom('custom'→upload) · legacy-stock('stock'→글자형)

검사:
  - 콘솔·페이지 오류 0 · 실패 요청 0 · 가로 넘침 0(320/360/390 + 1.25×) · 화면 밖 요소 0
  - 「홈페이지」 0 · 개인정보 0(가상 번호 010-0000-0000만) · 가짜 별점·후기·수상 0 · stock URL 0 · og:image 0(글자형)
  - lang=ko translate=no notranslate · 모든 tel: target="_top" · FAQ 3문 첫 항목 열림 · 화면 문답 == FAQPage JSON-LD 글자까지
  - JSON-LD: 업종 타입(Restaurant/Bakery/CafeOrCoffeeShop/HealthAndBeautyBusiness/HomeAndConstructionBusiness/LocalBusiness) + FAQPage
  - 첫 화면(스크롤 0): 가게명 · 한 줄 제목 · 영업 상태 · 전화하기 CTA 가 하단 바에 가리지 않고 보임
  - 대비 >= 4.5 · 최소 글자 >= 12px · 고아 줄바꿈 0
  - 사진형: <img> 1장(히어로) · nophoto 아님 · 이미지 로드됨 · 넘침 0 · 첫 화면 CTA 보임
  - 미니 영업본부장: 스크롤 0 숨김 → 스크롤 후 48px 버튼 → 열림 → 답변 == 화면 값 → Escape 닫힘 + 포커스 · 조작 중 새 요청 0
  - 영업 상태 JS: 24시간은 '영업 중 · 24시간', 읽을 수 없는 글은 적힌 글자 그대로

캡처(downloads/): abi-v700-live-01-soup-360.png · -02-bakery-360 · -03-beauty-360 · -04-service-360 ·
  -01-soup-320 · -upload-360 · -upload-{bakery,beauty,service}-360 · -390-zoom125.png · -{key}-full-390.png

사용: LD_LIBRARY_PATH=/workspace/.pwlibs/root/usr/lib/x86_64-linux-gnu python3 scripts/verify_v700_pages.py
"""
import base64
import json
import os
import re
import subprocess
import sys
from urllib.parse import quote

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRATCH = os.path.join(ROOT, ".scratch")
OUTDIR = os.path.join(SCRATCH, "v710_pages")
DL = os.environ.get("ABI_SHOTS", "/workspace/downloads")
PHOTO_FILE = os.environ.get("ABI_TEST_PHOTO", "/workspace/scratch/test_photo_v700.jpg")

CORE = ["soup", "bakery", "beauty", "service"]
SLUG = {"soup": "01-soup", "bakery": "02-bakery", "beauty": "03-beauty", "service": "04-service",
        "upload-soup": "upload", "upload-bakery": "upload-bakery", "upload-beauty": "upload-beauty", "upload-service": "upload-service"}
UPLOADS = {"upload-soup": "soup", "upload-bakery": "bakery", "upload-beauty": "beauty", "upload-service": "service"}
DESIGN = {
    "soup": "soup", "korean": "soup", "general": "soup", "boutique": "soup", "legacy-custom": "soup", "legacy-stock": "soup",
    "bakery": "bakery", "cafe": "bakery",
    "beauty": "beauty",
    "service": "service",
    "upload-soup": "soup", "upload-bakery": "bakery", "upload-beauty": "beauty", "upload-service": "service",
}
SCHEMA_TYPE = {
    "soup": "Restaurant", "korean": "Restaurant", "general": "LocalBusiness", "boutique": "Store",
    "bakery": "Bakery", "cafe": "CafeOrCoffeeShop", "beauty": "HealthAndBeautyBusiness", "service": "HomeAndConstructionBusiness",
    "upload-soup": "Restaurant", "upload-bakery": "Bakery", "upload-beauty": "HealthAndBeautyBusiness", "upload-service": "HomeAndConstructionBusiness",
    "legacy-custom": "Restaurant", "legacy-stock": "Restaurant",
}
SHOP = {
    "soup": "종로 뼈해장국", "korean": "한솥밥상", "general": "엄가네 세탁소", "boutique": "아틀리에 온",
    "bakery": "온기 제과점", "cafe": "동네 카페", "beauty": "결 스킨랩", "service": "바른 설비케어",
    "upload-soup": "종로 뼈해장국", "upload-bakery": "온기 제과점", "upload-beauty": "결 스킨랩", "upload-service": "바른 설비케어",
    "legacy-custom": "종로 뼈해장국", "legacy-stock": "종로 뼈해장국",
}
HOURS_TEXT = {
    "soup": "24시간 · 연중무휴", "korean": "매일 11:00 – 21:00", "general": "평일 09:00 – 19:00",
    "boutique": "수–일 12:00 – 19:00", "bakery": "수–일 08:30 – 19:00", "cafe": "매일 10:00 – 22:00",
    "beauty": "화–토 10:00 – 20:00", "service": "평일·토 08:00 – 19:00",
    "upload-soup": "24시간 · 연중무휴", "upload-bakery": "수–일 08:30 – 19:00", "upload-beauty": "화–토 10:00 – 20:00", "upload-service": "평일·토 08:00 – 19:00",
    "legacy-custom": "24시간 · 연중무휴", "legacy-stock": "24시간 · 연중무휴",
}
FIRST_MENU = {"soup": ("뼈다귀 해장국", "10,000원"), "bakery": ("소금빵", "3,500원"), "beauty": ("피부 측정 상담", "0원"), "service": ("벽걸이 에어컨 완전분해 청소", "90,000원")}
ADDR = {
    "soup": "서울 종로구 종로12길 14", "korean": "천안시 서북구 동네길 5", "general": "천안시 세탁 길 7", "boutique": "경기도 분당구 정자동 24",
    "bakery": "서울 마포구 성미산로 27", "cafe": "천안시 카페 골목 3", "beauty": "서울 강남구 도산대로51길 8, 3층", "service": "경기도 성남시 분당구 정자일로 12",
    "upload-soup": "서울 종로구 종로12길 14", "upload-bakery": "서울 마포구 성미산로 27", "upload-beauty": "서울 강남구 도산대로51길 8, 3층", "upload-service": "경기도 성남시 분당구 정자일로 12",
    "legacy-custom": "서울 종로구 종로12길 14", "legacy-stock": "서울 종로구 종로12길 14",
}
TONE_TEXT_BANNED = re.compile(r"빵|오븐|소금빵|바게트|깜빠뉴|FRESH DAILY", re.I)
PHONE_RE = re.compile(r"01[0-9][-. ]?\d{3,4}[-. ]?\d{4}")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
FAKE_RE = re.compile(r"별점|리뷰\s?\d|후기\s?\d|수상|1위|베스트셀러|★|⭐")
PII_HARD = ["4024", "5785", "songa", "송진아", "서정일", "서태웅", "songja75", "k.culture75"]


def pii_hits(text):
    phones = sorted({p for p in PHONE_RE.findall(text) if re.sub(r"\D", "", p) != "01000000000"})
    emails = sorted(set(EMAIL_RE.findall(text)))
    hard = [w for w in PII_HARD if w in text]
    return phones + emails + hard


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
      if(cs.backgroundImage && cs.backgroundImage !== 'none' && cur.tagName !== 'BODY' && cur.tagName !== 'HTML') return null;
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
    // v7.1 — 장식용 대형 배경 타이포(aria-hidden)는 정보 전달 글자가 아니라 대비 기준에서 뺀다.
    if(el.closest('[aria-hidden="true"]') && el.closest('.hero-bgword')) continue;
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
    out.push({tag, cls: (el.className && String(el.className).slice(0, 40)) || '', text: txt.slice(0, 36), ratio: Math.round(ratio * 100) / 100, fs: parseFloat(cs.fontSize)});
  }
  return out;
}
"""

FAQ_JS = r"""
() => {
  function clean(el){ const c = el.cloneNode(true); c.querySelectorAll('[aria-hidden="true"]').forEach(n => n.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); }
  const details = Array.from(document.querySelectorAll('.faq-list details'));
  const items = details.map((d) => ({
    open: d.open,
    q: clean(d.querySelector('summary .q')),
    a: clean(d.querySelector('.faq-a p')),
  }));
  const ld = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent);
  const graph = ld['@graph'] || [];
  const biz = graph.find((n) => n['@type'] !== 'FAQPage') || {};
  const faq = graph.find((n) => n['@type'] === 'FAQPage') || { mainEntity: [] };
  const og = Array.from(document.querySelectorAll('meta[property="og:image"]')).map((m) => m.getAttribute('content'));
  const maps = Array.from(document.querySelectorAll('.map-btn')).map((a) => a.getAttribute('href'));
  const html = document.documentElement;
  const wrap = document.querySelector('.wrap');
  const telTargets = Array.from(document.querySelectorAll('a[href^="tel:"]')).map(a => a.getAttribute('target'));
  return {
    details: items,
    jsonLdTypes: graph.map((n) => n['@type']),
    biz: { type: biz['@type'], name: biz.name, telephone: biz.telephone, image: biz.image || null, menuName: (biz.hasMenu && biz.hasMenu.name) || null,
      menuItems: (biz.hasMenu && biz.hasMenu.hasMenuItem && biz.hasMenu.hasMenuItem.length) || (biz.hasOfferCatalog && biz.hasOfferCatalog.itemListElement && biz.hasOfferCatalog.itemListElement.length) || 0 },
    faqLd: faq.mainEntity.map((q) => ({ q: q.name, a: q.acceptedAnswer && q.acceptedAnswer.text })),
    og, maps,
    lang: html.lang, translate: html.getAttribute('translate'), cls: html.className,
    design: wrap ? wrap.getAttribute('data-design') : null,
    tone: wrap ? wrap.getAttribute('data-tone') : null,
    subtype: wrap ? wrap.getAttribute('data-subtype') : null,
    titles: Array.from(document.querySelectorAll('h2')).map(h => h.textContent.trim()),
    telTargets,
    hasGallery: !!document.querySelector('.gallery'),
    hasStockRef: /abi-biz\.pages\.dev\/stock\//.test(document.documentElement.outerHTML),
    statusText: (document.getElementById('openStatus') || {}).textContent || '',
  };
}
"""

FIRST_SCREEN_JS = r"""
() => {
  const bar = document.querySelector('.bar');
  const barTop = bar ? bar.getBoundingClientRect().top : window.innerHeight;
  const limit = Math.min(window.innerHeight, barTop);
  function vis(el){
    if(!el) return null;
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width),
      ok: r.top >= -1 && r.bottom <= limit + 1 && r.left >= -1 && r.right <= window.innerWidth + 1 && r.width > 0 && r.height > 0 };
  }
  const name = document.querySelector('.brand, .mast-en, .wm-ko, .brand-name');
  const h1 = document.querySelector('h1');
  const status = document.querySelector('.status');
  const cta = document.querySelector('.hero-cta .btn-solid');
  const barTopV = Math.round(limit);
  return {
    barTop: barTopV, vh: window.innerHeight,
    name: name ? {text: name.textContent.replace(/\s+/g,' ').trim().slice(0,30), ...vis(name)} : null,
    h1: h1 ? {text: h1.textContent.replace(/\s+/g,' ').trim().slice(0,40), ...vis(h1)} : null,
    status: status ? {text: status.textContent.trim(), ...vis(status)} : null,
    cta: cta ? {text: cta.textContent.trim(), href: cta.getAttribute('href'), ...vis(cta)} : null,
  };
}
"""

BGWORD_JS = r"""
() => {
  const el = document.querySelector('.hero-bgword');
  if (!el) return { exists: false, seal: document.querySelectorAll('.seal').length };
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  const status = document.querySelector('.status');
  const h1 = document.querySelector('h1');
  const sr = status ? status.getBoundingClientRect() : null;
  const hr = h1 ? h1.getBoundingClientRect() : null;
  return {
    exists: true, text: el.textContent.trim(), ariaHidden: el.getAttribute('aria-hidden'),
    color: cs.color, pointerEvents: cs.pointerEvents, fontFamily: cs.fontFamily, fontWeight: cs.fontWeight,
    fontSize: parseFloat(cs.fontSize),
    left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom),
    vw: window.innerWidth, fits: r.left >= -0.5 && r.right <= window.innerWidth + 0.5,
    aboveStatus: sr ? r.bottom <= sr.top + 1 : null,
    aboveH1: hr ? r.bottom <= hr.top + 1 : null,
    seal: document.querySelectorAll('.seal').length,
  };
}
"""

ORPHAN_JS = r"""
() => {
  const sel = 'h1, h2, h3, .hero-promise, .pull p, .inv-t, .story-body, .sec-sub, .promises p, .b-desc, .p-meta, .faq-a p, .c-desc, .b-nm, .p-name, .hero-band span, .hero-foot span, .facts dd, .inv-s';
  const out = [];
  for(const el of document.querySelectorAll(sel)){
    if(el.offsetParent === null) continue;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode(node){
        const pe = node.parentElement;
        if (!pe) return NodeFilter.FILTER_REJECT;
        if (pe.closest('[aria-hidden="true"]') || pe.closest('.skip')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const rects = [];
    let node;
    while((node = walker.nextNode())){
      const t = node.nodeValue;
      for(let i=0;i<t.length;i++){
        if(/\s/.test(t[i])) continue;
        const r = document.createRange();
        r.setStart(node, i); r.setEnd(node, i+1);
        const b = r.getBoundingClientRect();
        if(b.width === 0 && b.height === 0) continue;
        rects.push({ch: t[i], top: Math.round(b.top), h: b.height});
      }
    }
    if(rects.length < 3) continue;
    const lines = [];
    for(const rc of rects){
      const last = lines[lines.length-1];
      if(last && Math.abs(rc.top - last.top) < Math.max(4, rc.h*0.5)){ last.chars.push(rc.ch); }
      else lines.push({top: rc.top, chars:[rc.ch]});
    }
    if(lines.length < 2) continue;
    const lastLen = lines[lines.length-1].chars.length;
    if(lastLen <= 1){
      out.push({cls: (el.className||el.tagName).toString().slice(0,30), text: el.innerText.replace(/\s+/g,' ').slice(0,40), lastLine: lines[lines.length-1].chars.join('')});
    }
  }
  return out;
}
"""

DOCK_JS = r"""
() => {
  const dock = document.getElementById('abiDock'), trig = document.getElementById('abiTrigger'), panel = document.getElementById('abiPanel');
  if (!dock) return { exists: false };
  const cs = getComputedStyle(dock), pcs = getComputedStyle(panel);
  const tr = trig.getBoundingClientRect();
  return {
    exists: true, shown: dock.classList.contains('shown'), open: dock.classList.contains('open'),
    dockOpacity: cs.opacity, dockVis: cs.visibility,
    trigger: { w: Math.round(tr.width), h: Math.round(tr.height), expanded: trig.getAttribute('aria-expanded') },
    panelOpacity: pcs.opacity, panelVis: pcs.visibility,
    quick: Array.from(panel.querySelectorAll('.dock-quick .dock-q')).map(b => {
      const r = b.getBoundingClientRect();
      return { label: b.textContent.trim(), tag: b.tagName.toLowerCase(), key: b.getAttribute('data-key'), href: b.getAttribute('href'), target: b.getAttribute('target'), h: Math.round(r.height), clipped: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1 };
    }),
  };
}
"""

DOCK_OPEN_JS = r"""
() => {
  const panel = document.getElementById('abiPanel'), trig = document.getElementById('abiTrigger');
  const r = panel.getBoundingClientRect();
  const cs = getComputedStyle(panel);
  return {
    open: document.getElementById('abiDock').classList.contains('open'), expanded: trig.getAttribute('aria-expanded'),
    opacity: cs.opacity, visibility: cs.visibility,
    inViewport: r.left >= -1 && r.right <= window.innerWidth + 1 && r.top >= -1 && r.bottom <= window.innerHeight + 1,
    quick: Array.from(panel.querySelectorAll('.dock-quick .dock-q')).map(b => { const rr = b.getBoundingClientRect(); return { label: b.textContent.trim(), h: Math.round(rr.height), clipped: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1 }; }),
  };
}
"""

SAMPLE_JS = r"""
const fs = require('fs');
const path = require('path');
const { renderSalesSite, localSalesCopy } = require(process.argv[2]);
const out = process.argv[3];
const PHOTO = process.argv[4];
const base = { phone: '010-0000-0000', strengths: [], kakao: '', naver: '', booking: '', tagline: '', tone: 'store' };
const samples = {
  soup: { ...base, businessName: '종로 뼈해장국', kind: '일반음식점', tagline: '해장은 국물이 아니라, 시간이다', hours: '24시간 · 연중무휴', address: '서울 종로구 종로12길 14',
    menu: '뼈다귀 해장국 10,000원 · 우거지 해장국 10,000원 · 뼈 추가 (두 대) 4,000원 · 수육 보통 22,000원 · 수육 특 30,000원 · 계란찜 5,000원 · 공기밥 1,000원', reserve: 'no', parking: 'yes' },
  korean: { ...base, businessName: '한솥밥상', kind: '한식당', tagline: '정갈한 집밥 한 상을 매일 차립니다', hours: '매일 11:00 – 21:00', address: '천안시 서북구 동네길 5', menu: '김치찌개 9,000원 · 삼겹살 15,000원 · 비빔밥 9,000원', reserve: 'yes' },
  general: { ...base, businessName: '엄가네 세탁소', kind: '세탁소', hours: '평일 09:00 – 19:00', address: '천안시 세탁 길 7', menu: '와이셔츠 3,000원 · 정장 한 벌 8,000원' },
  boutique: { ...base, tone: 'teacher', businessName: '아틀리에 온', kind: '공방 · 플라워', tagline: '손으로 빚어 소량만 나누는 그릇', hours: '수–일 12:00 – 19:00', address: '경기도 분당구 정자동 24', menu: '세라믹 컵 32,000원 · 계절 꽃다발 45,000원' },
  bakery: { ...base, businessName: '온기 제과점', kind: '베이커리', tagline: '천천히 구운 빵은, 식어도 맛있다', hours: '수–일 08:30 – 19:00', address: '서울 마포구 성미산로 27',
    menu: '08:30 소금빵 3,500원 · 10:00 바게트 4,800원 · 11:30 크루아상 4,200원 · 무화과 깜빠뉴 6,800원 · 레몬 마들렌 3,800원 · 통밀 식빵 7,500원', reserve: 'yes', parking: 'yes',
    extraFaq: '빵은 하루 전까지 전화로 예약하시면 따로 담아 두었다가 픽업 시간에 맞춰 드립니다.' },
  cafe: { ...base, businessName: '동네 카페', kind: '카페', hours: '매일 10:00 – 22:00', address: '천안시 카페 골목 3', menu: '아메리카노 4,000원 · 카페라떼 4,500원' },
  beauty: { ...base, tone: 'pro', businessName: '결 스킨랩', kind: '뷰티 · 살롱', tagline: '피부는 덮는 것이 아니라, 결을 정리하는 것', hours: '화–토 10:00 – 20:00', address: '서울 강남구 도산대로51길 8, 3층',
    menu: '피부 측정 상담 0원 (40분) · 딥 클렌징 60,000원 (50분) · 수분 레이어링 케어 90,000원 (70분) · 톤 정돈 스킨케어 120,000원 (80분) · 결 리프팅 케어 180,000원 (90분)', reserve: 'yes', parking: 'paid' },
  service: { ...base, tone: 'b2b', businessName: '바른 설비케어', kind: '설비 · 홈케어', tagline: '출장 진단 무료, 작업 전에 가격을 확정합니다', hours: '평일·토 08:00 – 19:00', address: '경기도 성남시 분당구 정자일로 12',
    menu: '벽걸이 에어컨 완전분해 청소 90,000원 (60분) · 스탠드 에어컨 완전분해 청소 150,000원 (90분) · 시스템 에어컨 청소 120,000원 (60분) · 보일러 점검 60,000원 (40분) · 누수 · 배관 점검 상담', reserve: 'yes', parking: 'no' },
};
for (const [key, input] of Object.entries(samples)) {
  fs.writeFileSync(path.join(out, key + '.html'), renderSalesSite(input, localSalesCopy(input), null));
}
for (const [key, src] of Object.entries({ 'upload-soup': 'soup', 'upload-bakery': 'bakery', 'upload-beauty': 'beauty', 'upload-service': 'service' })) {
  const input = { ...samples[src], photoMode: 'upload' };
  fs.writeFileSync(path.join(out, key + '.html'), renderSalesSite(input, localSalesCopy(input), PHOTO));
}
const lc = { ...samples.soup, photoMode: 'custom' };
fs.writeFileSync(path.join(out, 'legacy-custom.html'), renderSalesSite(lc, localSalesCopy(lc), PHOTO));
const ls = { ...samples.soup, photoMode: 'stock' };
fs.writeFileSync(path.join(out, 'legacy-stock.html'), renderSalesSite(ls, localSalesCopy(ls), PHOTO));

// ── v7.1: 1페이지 5문답 실입력(salesFlowShared.salesInputFromForm) → 광고페이지 ──
const flow = require(path.join(path.dirname(process.argv[2]), '..', 'ui', 'screens', 'salesFlowShared.js'));
function fromForm(form, photoArg, mode) {
  const input = flow.salesInputFromForm(form);
  if (mode) input.photoMode = mode;
  return renderSalesSite(input, localSalesCopy(input), photoArg || null);
}
const jiniForm = {
  ...flow.EMPTY_FORM,
  name: '지니네 뼈해장국', kind: '해장국·국밥', addr: '서울 종로구 종로12길 14', phone: '010-0000-0000',
  products: [
    { name: '뼈다귀 해장국', price: '10,000원', note: '매일 아침 우려낸 국물' },
    { name: '우거지 해장국', price: '10,000원', note: '얼큰한 우거지 국물' },
    { name: '수육 (소)', price: '22,000원', note: '' },
  ],
  strengths: ['매일 아침 직접 우려낸 국물', '국내산 뼈다귀만', '포장 가능'],
  hours: '매일 09:00 – 21:00', closed: '연중무휴', reserve: 'yes', parking: 'yes',
  faqItems: [
    { q: '예약 되나요?', a: '네, 전화로 미리 말씀해 주시면 준비해 드려요.' },
    { q: '주차는요?', a: '가게 앞에 잠시 댈 수 있어요.' },
    { q: '포장 되나요?', a: '네, 국물 따로 담아 포장해 드려요.' },
  ],
};
fs.writeFileSync(path.join(out, 'jini.html'), fromForm(jiniForm, null));
fs.writeFileSync(path.join(out, 'jini-upload.html'), fromForm(jiniForm, PHOTO, 'upload'));
fs.writeFileSync(path.join(out, 'jini-skip.html'), fromForm({
  ...flow.EMPTY_FORM, name: '지니네 뼈해장국', kind: '해장국·국밥', addr: '서울 종로구 종로12길 14', phone: '010-0000-0000',
  skip: { products: true, strengths: true, faq: true },
}, null));
fs.writeFileSync(path.join(out, 'eomgane.html'), fromForm({
  ...flow.EMPTY_FORM, name: '엄가네', kind: '한식당', addr: '천안시 서북구 동네길 5', phone: '010-0000-0000',
  products: [{ name: '김치찌개', price: '9,000원', note: '' }, { name: '비빔밥', price: '9,000원', note: '' }, { name: '', price: '', note: '' }],
  strengths: ['매일 정갈한 한 상', '', ''], hours: '매일 11:00 – 21:00', closed: '일요일 휴무', reserve: 'yes',
  faqItems: [{ q: '예약 되나요?', a: '네, 전화로 예약하실 수 있어요.' }, { q: '', a: '' }, { q: '', a: '' }],
}, null));
fs.writeFileSync(path.join(out, 'jini-long.html'), fromForm({
  ...flow.EMPTY_FORM, name: '정성한상 시골밥상 뼈해장국 본점', kind: '한식당', addr: '서울 종로구 종로12길 14', phone: '010-0000-0000',
  products: [{ name: '뼈다귀 해장국', price: '10,000원', note: '' }, { name: '', price: '', note: '' }, { name: '', price: '', note: '' }],
  strengths: ['매일 아침 우려낸 국물', '', ''], hours: '24시간 · 연중무휴',
  faqItems: [{ q: '주차 되나요?', a: '가게 앞에 잠시 댈 수 있어요.' }, { q: '', a: '' }, { q: '', a: '' }],
}, null));
"""


def render_pages():
    os.makedirs(OUTDIR, exist_ok=True)
    js_path = os.path.join(SCRATCH, "render_v710_pages.js")
    with open(js_path, "w", encoding="utf-8") as fh:
        fh.write(SAMPLE_JS)
    target = os.path.join(SCRATCH, "docs", "salesTemplate.js")
    if not os.path.exists(target):
        print("salesTemplate.js 없음 — 먼저 npx tsc … (run-tests.sh 5단계) 실행")
        sys.exit(1)
    if not os.path.exists(PHOTO_FILE):
        print("테스트 사진 없음:", PHOTO_FILE)
        sys.exit(1)
    with open(PHOTO_FILE, "rb") as fh:
        photo = "data:image/jpeg;base64," + base64.b64encode(fh.read()).decode()
    subprocess.run(["node", js_path, target, OUTDIR, photo], check=True)


def main():
    render_pages()
    os.makedirs(DL, exist_ok=True)
    results = []

    def check(name, ok, detail=""):
        results.append((name, bool(ok), detail))
        print(("OK   " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))

    def open_page(browser, key, w, h, zoom=None):
        ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, is_mobile=True, has_touch=True)
        page = ctx.new_page()
        errs, failed, reqs = [], [], []
        page.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        page.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
        page.on("requestfailed", lambda r: failed.append(r.url))
        page.on("request", lambda r: reqs.append(r.url) if (r.url.startswith("http") or r.url.startswith("file://")) else None)
        page.goto("file://" + os.path.join(OUTDIR, key + ".html"), wait_until="networkidle", timeout=90000)
        page.evaluate("document.fonts.ready")
        if zoom:
            page.evaluate(f"document.documentElement.style.fontSize = '{zoom}px'")
        page.wait_for_timeout(3200)
        page.evaluate("window.scrollTo(0, 0)")
        page.wait_for_timeout(250)
        return ctx, page, errs, failed, reqs

    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])

        # ── 1) 핵심 4종 · 390×844 ─────────────────────────────────────────
        for key in CORE:
            ctx, page, errs, failed, reqs = open_page(browser, key, 390, 844)
            html_text = open(os.path.join(OUTDIR, key + ".html"), encoding="utf-8").read()
            body_text = page.evaluate("document.body.innerText")
            faq = page.evaluate(FAQ_JS)
            contrast = page.evaluate(CONTRAST_JS)
            cmin = min((c["ratio"] for c in contrast), default=None)
            cfail = sorted([c for c in contrast if c["ratio"] < 4.5], key=lambda c: c["ratio"])[:4]
            fmin = min((c["fs"] for c in contrast), default=None)
            orphans = page.evaluate(ORPHAN_JS)
            first = page.evaluate(FIRST_SCREEN_JS)
            imgs = page.evaluate("Array.from(document.images).map(i => ({ok: i.complete && i.naturalWidth > 0, w: i.naturalWidth, h: i.naturalHeight}))")
            nophoto = page.evaluate("document.documentElement.classList.contains('nophoto')")
            sw, sh, iw = page.evaluate("[document.documentElement.scrollWidth, document.documentElement.scrollHeight, window.innerWidth]")
            pii = pii_hits(body_text) + pii_hits(html_text)
            fake = FAKE_RE.findall(body_text) + FAKE_RE.findall(html_text)
            home_hits = [m for m in ("홈페이지",) if m in html_text or m in body_text]

            check(f"[{key}] data-design={DESIGN[key]} · data-tone", faq["design"] == DESIGN[key] and bool(faq["tone"]), f"{faq['design']} / {faq['tone']}")
            check(f"[{key}] 콘솔·페이지 오류 0 · 실패 요청 0", len(errs) == 0 and len(failed) == 0, str((errs[:2], failed[:2])))
            check(f"[{key}] 가로 넘침 0 (390)", sw <= iw, str((sw, iw)))
            check(f"[{key}] 「홈페이지」 0건", len(home_hits) == 0, str(home_hits))
            check(f"[{key}] 개인정보 0건 (010-0000-0000만)", len(pii) == 0, str(pii))
            check(f"[{key}] 가짜 별점·후기·수상 0건", len(fake) == 0, str(fake[:4]))
            check(f"[{key}] 글자형: html.nophoto · <img> 0 · stock URL 0 · og:image 0", nophoto and len(imgs) == 0 and (not faq["hasStockRef"]) and ("abi-biz.pages.dev/stock/" not in html_text) and faq["og"] == [])
            check(f"[{key}] lang=ko · translate=no · notranslate", faq["lang"] == "ko" and faq["translate"] == "no" and "notranslate" in faq["cls"])
            check(f"[{key}] 모든 tel: 링크 target=_top ({len(faq['telTargets'])}개)", len(faq["telTargets"]) >= 4 and all(t == "_top" for t in faq["telTargets"]), str(faq["telTargets"]))
            dom_pairs = [(d["q"], d["a"]) for d in faq["details"]]
            ld_pairs = [(q["q"], q["a"]) for q in faq["faqLd"]]
            check(f"[{key}] FAQ 3문 · 첫 항목 열림 · 화면 == JSON-LD", len(dom_pairs) == 3 and faq["details"][0]["open"] is True and dom_pairs == ld_pairs, str(dom_pairs[:1])[:120])
            check(f"[{key}] JSON-LD {SCHEMA_TYPE[key]} + FAQPage · 메뉴 1개 이상", SCHEMA_TYPE[key] in faq["jsonLdTypes"] and "FAQPage" in faq["jsonLdTypes"] and faq["biz"]["menuItems"] >= 1, str(faq["jsonLdTypes"]))
            check(f"[{key}] 텍스트 대비 >= 4.5 (min {cmin})", cmin is not None and cmin >= 4.5, str(cfail[:2]))
            check(f"[{key}] 최소 글자 >= 12px (min {fmin})", fmin is not None and fmin >= 11.99, str(fmin))
            check(f"[{key}] 고아 줄바꿈 0 (390)", len(orphans) == 0, str(orphans[:2]))
            check(f"[{key}] 전체 높이 2,200~5,200px", 2200 <= sh <= 5200, f"{sh}px")
            if key in ("soup", "korean", "general", "boutique", "cafe"):
                leaked = TONE_TEXT_BANNED.findall(body_text) + TONE_TEXT_BANNED.findall(html_text)
                check(f"[{key}] 베이커리 말(빵·오븐) 0건", len(leaked) == 0, str(leaked[:4]))

            # 첫 화면(스크롤 0) — 이름 · 제목 · 영업 상태 · 전화하기 CTA
            check(f"[{key}] 첫 화면: 가게명 보임 ({first['name']['text'] if first['name'] else None})", bool(first["name"]) and first["name"]["ok"], str(first["name"]))
            check(f"[{key}] 첫 화면: 한 줄 제목(h1) 보임", bool(first["h1"]) and first["h1"]["ok"], str(first["h1"]))
            check(f"[{key}] 첫 화면: 영업 상태 보임 ({first['status']['text'] if first['status'] else None})", bool(first["status"]) and first["status"]["ok"], str(first["status"]))
            check(f"[{key}] 첫 화면: 전화하기 CTA 보임 ({first['cta']['text'] if first['cta'] else None})", bool(first["cta"]) and first["cta"]["ok"] and str(first["cta"]["href"]).startswith("tel:"), str(first["cta"]))

            # 영업 상태 JS
            if key == "soup":
                check(f"[{key}] 영업 상태 JS: 24시간 → '영업 중 · 24시간'", faq["statusText"] == "영업 중 · 24시간", faq["statusText"])
            else:
                check(f"[{key}] 영업 상태 JS: 읽은 시각으로 '영업 중/준비/종료' 계산", faq["statusText"] != HOURS_TEXT[key] and ("영업" in faq["statusText"]), faq["statusText"])

            # 지도 버튼 2개
            enc = quote(ADDR[key], safe="")
            check(f"[{key}] 지도 버튼 2개 (주소 검색 · 새 창)", faq["maps"] == [f"https://map.naver.com/p/search/{enc}", f"https://map.kakao.com/link/search/{enc}"], str(faq["maps"]))

            # 미니 영업본부장
            d0 = page.evaluate(DOCK_JS)
            check(f"[{key}] 스크롤 0 — 도크 숨김 · 48px 버튼", d0.get("exists") and d0["shown"] is False and d0["dockOpacity"] == "0" and d0["trigger"]["w"] == 48 and d0["trigger"]["h"] == 48, str({k: d0.get(k) for k in ("shown", "dockOpacity", "trigger")}))
            page.evaluate("window.scrollTo(0, 300)")
            page.wait_for_timeout(400)
            d1 = page.evaluate(DOCK_JS)
            qs = d1.get("quick", [])
            ans_btns = [q for q in qs if q["key"]]
            call_btns = [q for q in qs if q["tag"] == "a"]
            check(f"[{key}] 스크롤 후 도크 보임 · 버튼 3+전화 1 · 48px", d1.get("shown") is True and d1["dockOpacity"] == "1" and d1["dockVis"] == "visible" and len(ans_btns) == 3 and len(call_btns) == 1, str([q["label"] for q in qs]))
            check(f"[{key}] 전화 버튼 tel: + target=_top", call_btns and call_btns[0]["href"] == "tel:01000000000" and call_btns[0]["target"] == "_top", str(call_btns))
            reqs.clear()
            page.evaluate("document.getElementById('abiTrigger').click()")
            page.wait_for_timeout(300)
            op = page.evaluate(DOCK_OPEN_JS)
            check(f"[{key}] 도크 열림 — 화면 안 · 버튼 4개 44px+ · 잘림 0", op["open"] and op["inViewport"] and len(op["quick"]) == 4 and all(q["h"] >= 44 and not q["clipped"] for q in op["quick"]), str(op["quick"])[:140])
            answers = {}
            for q in ans_btns:
                page.evaluate("(k) => document.querySelector('.dock-q[data-key=\"' + k + '\"]').click()", q["key"])
                page.wait_for_timeout(140)
                answers[q["key"]] = page.evaluate("() => ({ body: document.getElementById('abiAns').innerText.replace(/\\s+/g, ' ').trim(), hidden: document.getElementById('abiBubble').hidden })")
            if key in ("soup", "bakery", "beauty", "service"):
                fm, fp = FIRST_MENU[key]
                check(f"[{key}] 답변(메뉴) = 화면 값 그대로 '{fm}' · '{fp}'", (not answers["menu"]["hidden"]) and fm in answers["menu"]["body"] and fp in answers["menu"]["body"], answers["menu"]["body"][:90])
            check(f"[{key}] 답변(영업시간)에 적힌 시간 그대로", HOURS_TEXT[key] in answers["hours"]["body"], answers["hours"]["body"][:80])
            check(f"[{key}] 답변(위치)에 주소 그대로", ADDR[key] in answers["place"]["body"], answers["place"]["body"][:80])
            page.keyboard.press("Escape")
            page.wait_for_timeout(240)
            esc = page.evaluate("() => ({ open: document.getElementById('abiDock').classList.contains('open'), focus: document.activeElement && document.activeElement.id })")
            check(f"[{key}] Escape → 닫힘 + 트리거 포커스", esc["open"] is False and esc["focus"] == "abiTrigger", str(esc))
            nonfont = [u for u in reqs if "fonts.g" not in u]
            check(f"[{key}] 위젯 조작 중 새 요청 0", len(nonfont) == 0, str(nonfont[:3]))
            page.evaluate("window.scrollTo(0, 0)")
            page.wait_for_timeout(350)
            back = page.evaluate("document.getElementById('abiDock').classList.contains('shown')")
            check(f"[{key}] 맨 위로 돌아오면 도크 다시 숨김", back is False, str(back))

            page.screenshot(path=os.path.join(DL, f"abi-v71-live-{key}-full-390.png"), full_page=True)
            ctx.close()

        # ── 1b) v7.1 — 은은한 인주빛 대형 배경 타이포(지니 · 엄가네 · 긴 상호) ──
        for key, want in (("jini", "지니"), ("eomgane", "엄가네"), ("jini-long", "정성")):
            ctx, page, errs, failed, reqs = open_page(browser, key, 360, 680)
            bg = page.evaluate(BGWORD_JS)
            html_text = open(os.path.join(OUTDIR, key + ".html"), encoding="utf-8").read()
            sw, iw = page.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
            first = page.evaluate(FIRST_SCREEN_JS)
            check(f"[{key}] 배경 타이포 '{want}' · aria-hidden · 인주빛 0.11 · Noto Serif KR 900 · pointer-events none",
                  bg.get("exists") and bg["text"] == want and bg["ariaHidden"] == "true" and bg["color"] == "rgba(158, 43, 32, 0.11)"
                  and "Noto Serif KR" in bg["fontFamily"] and bg["fontWeight"] == "900" and bg["pointerEvents"] == "none",
                  str(bg)[:260])
            check(f"[{key}] 빨간 네모 낙관(.seal) 0개", bg.get("seal") == 0 and 'class="seal"' not in html_text and ".seal{" not in html_text)
            check(f"[{key}] 배경 타이포 가로 안 넘침 · 상태·제목과 겹침 0 · 페이지 넘침 0", bg["fits"] and bg["aboveStatus"] is True and bg["aboveH1"] is True and sw <= iw, str((bg["left"], bg["right"], bg["vw"], bg["bottom"], bg["top"], sw, iw)))
            check(f"[{key}] 첫 화면(360×680): 가게명 · 제목 · 전화 CTA 보임", bool(first["name"]) and first["name"]["ok"] and bool(first["h1"]) and first["h1"]["ok"] and bool(first["cta"]) and first["cta"]["ok"] and len(errs) == 0, str((first["cta"], errs[:1])))
            page.screenshot(path=os.path.join(DL, f"abi-v71-{key}-top-360.png"), full_page=False)
            ctx.close()

        # ── 1c) v7.1 — 5문답 실입력(지니네 뼈해장국) 360 실렌더 ──
        ctx, page, errs, failed, reqs = open_page(browser, "jini", 360, 680)
        faq = page.evaluate(FAQ_JS)
        body_text = page.evaluate("document.body.innerText")
        contrast = page.evaluate(CONTRAST_JS)
        cmin = min((c["ratio"] for c in contrast), default=None)
        orphans = page.evaluate(ORPHAN_JS)
        bg = page.evaluate(BGWORD_JS)
        html_text = open(os.path.join(OUTDIR, "jini.html"), encoding="utf-8").read()
        check("[jini] 01 한식·일반형(soup) · 5문답 상품 3개 + 한 줄 특징",
              faq["design"] == "soup" and "뼈다귀 해장국" in body_text and "매일 아침 우려낸 국물" in body_text and "수육 (소)" in body_text)
        check("[jini] FAQ 3문 == 사장님 답 == FAQPage JSON-LD · 첫 항목 열림",
              len(faq["details"]) == 3 and faq["details"][0]["open"] is True
              and [(d["q"], d["a"]) for d in faq["details"]] == [(q["q"], q["a"]) for q in faq["faqLd"]]
              and faq["details"][0]["q"] == "예약 되나요?" and faq["details"][2]["q"] == "포장 되나요?",
              str([(d["q"]) for d in faq["details"]]))
        check("[jini] 영업시간 + 휴무 · 예약 · 주차 답이 사실 표에 그대로",
              "매일 09:00 – 21:00 · 연중무휴" in body_text and "전화 예약 가능" in body_text and "주차 가능" in body_text)
        check("[jini] 대비 >= 4.5 · 고아 줄바꿈 0 · 오류 0 · PII 0 · 「홈페이지」 0",
              cmin is not None and cmin >= 4.5 and len(orphans) == 0 and len(errs) == 0 and len(pii_hits(body_text + html_text)) == 0 and "홈페이지" not in html_text,
              str((cmin, orphans[:1], errs[:1])))
        check("[jini] 배경 타이포 '지니' 실렌더", bg.get("exists") and bg["text"] == "지니" and bg["seal"] == 0)
        page.screenshot(path=os.path.join(DL, "abi-v71-jini-360.png"), full_page=True)
        ctx.close()

        # 320 좁은 폰 + 390 1.25× — 지니 페이지
        for (w, h, zoom, tag, shot) in [(320, 568, None, "320", "abi-v71-jini-320.png"), (360, 680, None, "360", None), (390, 844, 20, "390-1.25x", "abi-v71-jini-390-zoom125.png")]:
            ctx, page, errs, failed, reqs = open_page(browser, "jini", w, h, zoom)
            bg = page.evaluate(BGWORD_JS)
            sw, iw = page.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
            orphans = page.evaluate(ORPHAN_JS)
            ok = bg.get("exists") and bg["fits"] and bg["text"] == "지니" and sw <= iw and len(orphans) == 0 and len(errs) == 0
            check(f"[jini] {tag} — 배경 타이포 넘침 0 · 페이지 넘침 0 · 고아 0 · 오류 0", ok, str((bg["left"], bg["right"], bg["vw"], sw, iw, orphans[:1], errs[:1])))
            if shot:
                page.screenshot(path=os.path.join(DL, shot), full_page=True)
            ctx.close()

        # ── 1d) 사진 올리기형(글자형 배경 타이포 숨김 · 사진과 겹침 0) ──
        ctx, page, errs, failed, reqs = open_page(browser, "jini-upload", 360, 680)
        bg = page.evaluate(BGWORD_JS)
        images = page.evaluate("Array.from(document.images).map(i => ({ok: i.complete && i.naturalWidth > 0, w: i.naturalWidth, h: i.naturalHeight, cls: i.className}))")
        first = page.evaluate(FIRST_SCREEN_JS)
        sw, iw = page.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
        check("[jini-upload] 사진 1장(800×600) · 배경 타이포 0(사진과 겹침 0) · 넘침 0 · 첫 화면 CTA 보임",
              bg.get("exists") is False and len(images) == 1 and images[0]["ok"] and images[0]["w"] == 800 and images[0]["h"] == 600 and "hero-img" in images[0]["cls"]
              and sw <= iw and bool(first["cta"]) and first["cta"]["ok"] and len(errs) == 0,
              str((bg, images, first["cta"])))
        page.screenshot(path=os.path.join(DL, "abi-v71-jini-upload-360.png"), full_page=True)
        ctx.close()

        # ── 1e) 건너뛴 5문답 — 지어낸 가격·후기·FAQ 0, '문의 주세요'만 ──
        ctx, page, errs, failed, reqs = open_page(browser, "jini-skip", 360, 680)
        faq = page.evaluate(FAQ_JS)
        body_text = page.evaluate("document.body.innerText")
        html_text = open(os.path.join(OUTDIR, "jini-skip.html"), encoding="utf-8").read()
        ask = page.evaluate("(() => { const el = document.querySelector('.menu-ask'); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: el.textContent.trim(), vis: cs.display !== 'none' && r.height > 0 }; })()")
        check("[jini-skip] 가격표 → '문의해 주세요' 한 줄 (가짜 상품·가격 0)",
              bool(ask) and ask["vis"] and "대표 상품과 가격은 전화나 매장에서 문의해 주세요." in ask["text"] and 'class="board' not in html_text
              and not any(x in body_text for x in ("10,000원", "뼈다귀 해장국", "우거지 해장국")), str(ask))
        check("[jini-skip] 약속 3행 숨김 · FAQ 섹션 숨김 · FAQPage JSON-LD 0",
              "promises reveal" not in html_text and 'id="faq"' not in html_text and "FAQPage" not in html_text and faq["jsonLdTypes"] == ["Restaurant"], str(faq["jsonLdTypes"]))
        check("[jini-skip] 가짜 별점·후기·수상 0 · 「홈페이지」 0 · 오류 0 · 넘침 0",
              len(FAKE_RE.findall(body_text + html_text)) == 0 and "홈페이지" not in html_text and len(errs) == 0
              and page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
        page.screenshot(path=os.path.join(DL, "abi-v71-jini-skip-360.png"), full_page=True)
        ctx.close()

        # ── 2) 뷰포트 320×568 · 360×680 · 390(1.25×) — 넘침·고아·오류 ──
        for key in CORE + list(UPLOADS.keys()) + ["jini", "jini-upload", "jini-skip", "eomgane", "jini-long"]:
            for (w, h, zoom, tag) in [(320, 568, None, "320"), (360, 680, None, "360"), (390, 844, 20, "390zoom125")]:
                ctx, page, errs, failed, reqs = open_page(browser, key, w, h, zoom)
                sw, iw = page.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
                orphans = page.evaluate(ORPHAN_JS)
                body_text = page.evaluate("document.body.innerText")
                html_text = open(os.path.join(OUTDIR, key + ".html"), encoding="utf-8").read()
                pii = pii_hits(body_text) + pii_hits(html_text)
                ok = sw <= iw and len(orphans) == 0 and len(errs) == 0 and len(failed) == 0 and len(pii) == 0
                check(f"[{key}] {tag} — 넘침 0 · 고아 0 · 오류 0 · PII 0", ok, str({"sw": sw, "iw": iw, "orphans": orphans[:1], "errs": errs[:1], "pii": pii[:2]}))
                if tag == "360" and key in CORE + list(UPLOADS.keys()):
                    page.screenshot(path=os.path.join(DL, f"abi-v71-live-{SLUG.get(key, key)}-360.png"), full_page=True)
                if tag == "320" and key in ("soup", "bakery", "beauty", "service"):
                    page.screenshot(path=os.path.join(DL, f"abi-v71-live-{SLUG[key]}-320.png"), full_page=True)
                if tag == "390zoom125" and key == "soup":
                    page.screenshot(path=os.path.join(DL, "abi-v71-live-390-zoom125.png"), full_page=True)
                ctx.close()

        # ── 3) 사진형(upload) 4종 — 360×680 ─────────────────────────────
        for key in UPLOADS:
            ctx, page, errs, failed, reqs = open_page(browser, key, 360, 680)
            html_text = open(os.path.join(OUTDIR, key + ".html"), encoding="utf-8").read()
            faq = page.evaluate(FAQ_JS)
            images = page.evaluate("Array.from(document.images).map(i => ({ok: i.complete && i.naturalWidth > 0, w: i.naturalWidth, h: i.naturalHeight, cls: i.className, top: Math.round(i.getBoundingClientRect().top)}))")
            nophoto = page.evaluate("document.documentElement.classList.contains('nophoto')")
            first = page.evaluate(FIRST_SCREEN_JS)
            contrast = page.evaluate(CONTRAST_JS)
            cmin = min((c["ratio"] for c in contrast), default=None)
            sw, iw = page.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
            pii = pii_hits(page.evaluate("document.body.innerText")) + pii_hits(html_text)
            check(f"[{key}] 사진 1장(히어로 .hero-img) · 로드됨 · nophoto 아님", (not nophoto) and len(images) == 1 and images[0]["ok"] and "hero-img" in images[0]["cls"] and images[0]["w"] == 800 and images[0]["h"] == 600, str(images))
            check(f"[{key}] og:image 없음 · stock URL 0 · JSON-LD image 없음", faq["og"] == [] and (not faq["hasStockRef"]) and faq["biz"]["image"] is None)
            check(f"[{key}] 360 넘침 0 · PII 0 · 오류 0 · 대비 {cmin}", sw <= iw and len(pii) == 0 and len(errs) == 0 and cmin is not None and cmin >= 4.5, str((sw, iw, pii[:2], errs[:1])))
            check(f"[{key}] 첫 화면: 사진 아래에서도 전화하기 CTA 보임", bool(first["cta"]) and first["cta"]["ok"] and bool(first["h1"]) and first["h1"]["ok"], str(first["cta"]))
            check(f"[{key}] FAQ 3문 · 화면 == JSON-LD", len(faq["details"]) == 3 and [(d["q"], d["a"]) for d in faq["details"]] == [(q["q"], q["a"]) for q in faq["faqLd"]])
            check(f"[{key}] 모든 tel: target=_top", len(faq["telTargets"]) >= 4 and all(t == "_top" for t in faq["telTargets"]))
            ctx.close()

        # ── 3b) 사진형(upload) 320×568 — 작은 폰에서도 첫 화면 CTA 보임 ──
        for key in UPLOADS:
            ctx, page, errs, failed, reqs = open_page(browser, key, 320, 568)
            first = page.evaluate(FIRST_SCREEN_JS)
            sw, iw = page.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
            check(f"[{key}] 320×568 첫 화면: 사진 아래 전화하기 CTA 보임 · 넘침 0", sw <= iw and bool(first["cta"]) and first["cta"]["ok"] and bool(first["h1"]) and first["h1"]["ok"], str(first["cta"]))
            ctx.close()

        # ── 4) 예전 값 호환: 'custom' → upload · 'stock' → 글자형 ──────────
        for key, want_photo in (("legacy-custom", True), ("legacy-stock", False)):
            ctx, page, errs, failed, reqs = open_page(browser, key, 360, 680)
            nophoto = page.evaluate("document.documentElement.classList.contains('nophoto')")
            n_imgs = page.evaluate("document.images.length")
            ok = (n_imgs == 1 and not nophoto) if want_photo else (n_imgs == 0 and nophoto)
            check(f"[{key}] {'사진형으로 읽힘' if want_photo else '글자형으로 안전 처리'}", ok and len(errs) == 0, f"imgs={n_imgs} nophoto={nophoto}")
            ctx.close()

        browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
    with open(os.path.join(SCRATCH, "v710_pages_qa.json"), "w", encoding="utf-8") as fh:
        json.dump([{"name": n, "ok": o, "detail": d} for n, o, d in results], fh, ensure_ascii=False, indent=1)
    print("ALL OK" if not failed else "SOME CHECKS FAILED")
    return 0 if not failed else 1


if __name__ == "__main__":
    raise SystemExit(main())
