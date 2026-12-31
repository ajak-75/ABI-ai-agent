/**
 * ABI 손님용 광고페이지 v7.0 — 업종별 디자인 시스템 4종 (글자형 · 사장님 사진형 공용).
 *
 * v7.0 (2026-12-31) — Phase 1 프리뷰(`work/abi-v7-preview/01~04`)를 동적 템플릿에 그대로 이식.
 * 상호·메뉴·가격·시간·전화·주소·강점·FAQ 는 모두 사장님 입력이 동적으로 들어가고,
 * 사진은 사장님이 올렸을 때(photoMode 'upload')만 히어로에 들어간다(업종 기본 사진 0).
 *
 *   soup    → 01 한지·먹빛·인주 낙관, 장부형 메뉴판 (한식·국밥·한식당·일반 가게·부티크·공방)
 *   bakery  → 02 버터 크림·에스프레소, 유럽 소형 베이커리 매거진 (베이커리·카페)
 *   beauty  → 03 화이트·딥 세이지, 1px 헤어라인 럭셔리 룩북 (뷰티·살롱)
 *   service → 04 클린 오프화이트·딥 슬레이트, 신뢰형 출장 서비스 (서비스·전문직)
 *
 * 공통: 5단락(히어로 · 이야기와 세 가지 약속 · 가격표 · FAQ 3문 · 오시는 길·마감 CTA) +
 *       슬림 하단 바 + 48px 버튼형 미니 영업본부장(0초 로컬 답, 네트워크 0).
 * 디자인 정본: `docs/DESIGN.md` §3 · 검증 기준: `docs/VERIFY.md`.
 */

/* ── 01 한식·국밥(한지·먹빛·인주) ──────────────────────────────────────────── */
const SOUP_CSS = `
  :root{
    --paper:#F5EFE3; --paper-2:#EFE7D7; --ink:#1B1611; --body:#3F3529; --muted:#5E5344;
    --seal:#9E2B20; --seal-deep:#85221A; --hair:#D3C5AC; --rule:#C2B293; --band:#EAE0CB;
    --serif:'Noto Serif KR','Noto Serif CJK KR',serif;
    --sans:'Noto Sans KR','Apple SD Gothic Neo',system-ui,sans-serif;
    --pad:22px; --ease:cubic-bezier(.23,1,.32,1);
  }
  *{box-sizing:border-box;-webkit-text-size-adjust:100%}
  html{background:var(--paper);scroll-behavior:smooth;-webkit-tap-highlight-color:transparent}
  body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--sans);font-size:1rem;line-height:1.75;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
  a{color:inherit}
  ::selection{background:var(--seal);color:#F7F0E2}
  a:focus-visible,summary:focus-visible,button:focus-visible{outline:2px solid var(--seal);outline-offset:3px;border-radius:2px}
  .wrap{position:relative;max-width:680px;margin:0 auto;background:var(--paper);overflow-x:clip;min-height:100svh}
  @media (min-width:681px){.wrap{box-shadow:0 0 60px rgba(27,22,17,.10)}}
  .pad{padding-left:var(--pad);padding-right:var(--pad)}
  @media (max-width:360px){:root{--pad:18px}}
  h1,h2,h3,p,dl,dd,dt,ul,ol,figure,blockquote{margin:0}
  h1,h2,h3{word-break:keep-all;overflow-wrap:anywhere}
  .skip{position:absolute;left:-999px;top:8px;padding:8px 12px;background:var(--ink);color:var(--paper);z-index:99}
  .skip:focus{left:12px}

  /* ── HERO ───────────────────────────────────────────── */
  .hero{display:flex;flex-direction:column;min-height:min(94svh,780px);padding:0 var(--pad) 0;background:linear-gradient(180deg,var(--paper-2) 0%,var(--paper) 62%)}
  @media (max-width:640px){.hero{min-height:calc(100svh - 66px)}}
  .hero-top{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:22px 0 16px;border-bottom:1px solid var(--ink)}
  .brand{min-width:0;font-family:var(--serif);font-weight:900;font-size:1.0625rem;letter-spacing:.04em;line-height:1.3;word-break:keep-all;overflow-wrap:anywhere}
  .brand small{display:block;margin-top:2px;font-family:var(--sans);font-weight:500;font-size:.75rem;letter-spacing:.16em;color:var(--muted)}
  .loc{flex:none;max-width:48%;font-size:.75rem;letter-spacing:.12em;color:var(--muted);text-align:right;line-height:1.5;word-break:keep-all;overflow-wrap:anywhere}
  .hero-photo{margin:14px calc(-1 * var(--pad)) 0;border-top:1px solid var(--hair);border-bottom:1px solid var(--hair);background:var(--paper-2)}
  .hero-photo img{display:block;width:100%;height:auto;aspect-ratio:16/9;max-height:26svh;object-fit:cover}
  .nophoto .hero-photo{display:none}
  .hero-mid{margin-top:auto;padding-top:42px}
  .hero-photo + .hero-mid{padding-top:22px}
  @media (max-height:640px){.hero-photo img{max-height:18svh}.hero-photo + .hero-mid{padding-top:14px}}
  .status{display:inline-flex;align-items:center;gap:8px;font-size:.8125rem;font-weight:500;letter-spacing:.03em;color:var(--ink)}
  .status i{display:block;width:8px;height:8px;border-radius:50%;background:var(--seal)}
  h1{margin-top:16px;font-family:var(--serif);font-weight:900;font-size:clamp(2.3rem,10.8vw,3.55rem);line-height:1.16;letter-spacing:-.025em;color:var(--ink);text-wrap:balance}
  h1.long{font-size:clamp(1.7rem,7.8vw,2.5rem);line-height:1.24}
  /* v7.1 — 빨간 네모 낙관([지]) 제거 → 히어로 상단 빈 한지 공간의 은은한 인주빛 대형 배경 타이포 */
  .hero-bgword{flex:none;align-self:center;margin:8px 0 0;max-width:100%;font-family:var(--serif);font-weight:900;line-height:.94;letter-spacing:-.035em;text-align:center;white-space:nowrap;color:rgba(158,43,32,0.11);pointer-events:none;-webkit-user-select:none;user-select:none;overflow:visible}
  .hero-promise{margin-top:20px;max-width:30em;font-size:1rem;line-height:1.85;color:var(--body);word-break:keep-all;text-wrap:pretty}
  .hero-cta{display:grid;grid-template-columns:1.25fr 1fr;gap:10px;margin-top:26px}
  .hero-cta.single{grid-template-columns:1fr}
  @media (max-width:330px){.hero-cta{grid-template-columns:1fr}}
  .btn{display:inline-flex;align-items:center;justify-content:center;min-height:54px;padding:0 14px;border-radius:2px;text-decoration:none;font-family:var(--sans);font-weight:700;font-size:1rem;letter-spacing:.02em;line-height:1.25;text-align:center;white-space:nowrap;touch-action:manipulation;-webkit-user-select:none;user-select:none;cursor:pointer;transition:transform .16s var(--ease),opacity .16s var(--ease)}
  .btn:active{transform:scale(.975);opacity:.9}
  .btn-solid{background:var(--ink);color:var(--paper);border:1px solid var(--ink)}
  .btn-line{background:transparent;color:var(--ink);border:1px solid var(--rule);font-weight:500}
  .hero-foot{margin-top:34px;padding:14px 0 20px;border-top:1px solid var(--hair);display:flex;flex-wrap:wrap;gap:6px 18px;font-size:.8125rem;color:var(--muted);line-height:1.6}
  .hero-foot span{word-break:keep-all;overflow-wrap:anywhere}
  .hero-foot b{font-weight:700;color:var(--ink);margin-right:5px}

  /* ── SECTION FRAME ──────────────────────────────────── */
  .sec{padding:0 var(--pad)}
  .sec-head{padding-top:56px}
  .sec-head::before{content:"";display:block;width:30px;height:3px;background:var(--seal);margin-bottom:16px}
  h2{font-family:var(--serif);font-weight:700;font-size:clamp(1.5rem,6.2vw,1.95rem);line-height:1.32;letter-spacing:-.02em;text-wrap:balance}
  .sec-sub{margin-top:10px;font-size:.9375rem;line-height:1.8;color:var(--muted);word-break:keep-all;text-wrap:pretty}

  /* ── STORY ──────────────────────────────────────────── */
  .pull{margin-top:26px;padding:26px 0 24px;border-top:1px solid var(--ink);border-bottom:1px solid var(--hair);text-align:center}
  .pull p{font-family:var(--serif);font-weight:500;font-size:clamp(1.1875rem,5.1vw,1.4rem);line-height:1.72;letter-spacing:-.01em;color:var(--ink);word-break:keep-all;text-wrap:balance}
  .pull cite{display:block;margin-top:10px;font-style:normal;font-family:var(--sans);font-size:.75rem;font-weight:500;letter-spacing:.14em;color:var(--seal)}
  .story-body{margin-top:22px;font-size:.9688rem;line-height:1.9;color:var(--body);word-break:keep-all;text-wrap:pretty}
  .promises{list-style:none;padding:0;margin-top:26px;border-top:1px solid var(--rule)}
  .promises li{display:grid;grid-template-columns:2.1rem minmax(0,1fr);gap:12px;padding:18px 0 17px;border-bottom:1px solid var(--rule)}
  .han{font-family:var(--serif);font-weight:700;font-size:1.25rem;line-height:1.35;color:var(--seal)}
  .promises h3{font-family:var(--serif);font-weight:700;font-size:1.125rem;line-height:1.45;letter-spacing:-.01em}
  .promises p{margin-top:4px;font-size:.9063rem;line-height:1.78;color:var(--muted);word-break:keep-all;text-wrap:pretty}

  /* ── MENU (장부형) ──────────────────────────────────── */
  .board{list-style:none;padding:0;margin-top:22px;border-top:2px solid var(--ink)}
  .board li{padding:16px 0 15px;border-bottom:1px solid var(--rule)}
  .board li:last-child{border-bottom:2px solid var(--ink)}
  .b-row{display:flex;align-items:baseline;gap:10px}
  .b-nm{flex:0 1 auto;min-width:0;font-family:var(--serif);font-weight:700;font-size:1.125rem;line-height:1.4;letter-spacing:-.01em}
  .badge{flex:none;align-self:center;padding:2px 6px 1px;border-radius:2px;background:var(--seal);color:#F7F0E2;font-family:var(--sans);font-size:.75rem;font-weight:700;letter-spacing:.08em;line-height:1.4}
  .b-dots{flex:1 1 16px;min-width:14px;border-bottom:1.5px dotted var(--rule);transform:translateY(-5px)}
  .b-pr{flex:none;font-family:var(--serif);font-weight:700;font-size:1.0938rem;line-height:1.4;color:var(--ink);white-space:nowrap;font-variant-numeric:tabular-nums}
  .b-pr small{font-family:var(--sans);font-weight:500;font-size:.8125rem;color:var(--muted);margin-left:2px}
  .b-pr.alt{font-family:var(--sans);font-size:.875rem;font-weight:600;color:var(--muted)}
  .b-desc{margin-top:3px;font-size:.875rem;line-height:1.65;color:var(--muted);word-break:keep-all;text-wrap:pretty}
  .menu-note{margin-top:16px;padding:13px 15px;background:var(--band);border-left:3px solid var(--seal);border-radius:0 2px 2px 0;font-size:.875rem;line-height:1.7;color:var(--body);word-break:keep-all}
  /* v7.1 — 가격표를 건너뛴 자리(가짜 상품·가격 0) */
  .menu-ask{margin-top:14px;padding:22px 18px;border:1px solid var(--rule);border-radius:2px;background:var(--paper-2);font-family:var(--serif);font-weight:700;font-size:1.0625rem;line-height:1.6;color:var(--body);text-align:center;word-break:keep-all;text-wrap:pretty}
  .menu-text{margin-top:22px;font-size:.9688rem;line-height:1.85;color:var(--body);word-break:keep-all}

  /* ── FAQ ────────────────────────────────────────────── */
  .faq-list{margin-top:22px}
  .faq-list details{border-bottom:1px solid var(--rule)}
  .faq-list details:first-child{border-top:1px solid var(--ink)}
  .faq-list details:last-child{border-bottom:1px solid var(--ink)}
  .faq-list summary{list-style:none;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:17px 0;cursor:pointer;min-height:48px}
  .faq-list summary::-webkit-details-marker{display:none}
  .q{flex:1;min-width:0;display:flex;gap:10px;font-family:var(--serif);font-weight:700;font-size:1.0625rem;line-height:1.5;letter-spacing:-.01em;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .q .qm{flex:none;color:var(--seal);font-weight:900}
  .faq-list summary::after{content:"";flex:none;width:12px;height:12px;margin:9px 2px 0 0;border-right:1.5px solid var(--seal);border-bottom:1.5px solid var(--seal);transform:rotate(45deg);transition:transform .22s var(--ease)}
  .faq-list details[open] summary::after{transform:rotate(-135deg);margin-top:14px}
  .faq-a{padding:0 0 18px 27px;animation:faqIn .26s var(--ease) both}
  .faq-a p{font-size:.9375rem;line-height:1.82;color:var(--body);word-break:keep-all;text-wrap:pretty}
  .faq-a .am{font-family:var(--serif);font-weight:700;color:var(--seal);margin-right:7px}
  @keyframes faqIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}

  /* ── VISIT ──────────────────────────────────────────── */
  .facts{margin-top:22px;border-top:2px solid var(--ink)}
  .facts > div{display:flex;gap:14px;padding:12px 0;border-bottom:1px solid var(--rule)}
  .facts > div:last-child{border-bottom:1px solid var(--ink)}
  .facts dt{flex:none;width:4.5rem;font-size:.75rem;font-weight:700;letter-spacing:.1em;line-height:2.3;color:var(--seal)}
  .facts dd{min-width:0;font-size:.9375rem;line-height:1.75;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .facts dd a{text-decoration:none;border-bottom:1px solid var(--rule);padding-bottom:1px}
  .chips{list-style:none;display:flex;flex-wrap:wrap;gap:8px;padding:0;margin-top:18px}
  .chips li{display:inline-flex;align-items:center;min-height:32px;max-width:100%;padding:5px 12px;border:1px solid var(--rule);border-radius:2px;background:var(--paper-2);font-size:.8125rem;font-weight:500;line-height:1.4;letter-spacing:.02em;color:var(--ink);overflow-wrap:anywhere}
  .map-row{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
  .map-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;border:1px solid var(--rule);border-radius:2px;background:var(--paper);color:var(--ink);font-size:.875rem;font-weight:500;letter-spacing:.02em;text-decoration:none;white-space:nowrap;transition:transform .16s var(--ease)}
  .map-btn:active{transform:scale(.975)}
  .invite{margin-top:30px;padding:30px 22px 24px;background:var(--ink);color:var(--paper);text-align:center;border-radius:2px}
  .inv-t{font-family:var(--serif);font-weight:700;font-size:clamp(1.25rem,5.4vw,1.5rem);line-height:1.5;letter-spacing:-.01em;word-break:keep-all;text-wrap:balance}
  .inv-s{margin-top:8px;font-size:.875rem;line-height:1.7;color:#D8CBB4;word-break:keep-all;text-wrap:balance}
  .inv-n{margin-top:20px;display:block;font-family:var(--serif);font-weight:700;font-size:1.5rem;letter-spacing:.02em;color:#F7F0E2;text-decoration:none;font-variant-numeric:tabular-nums}
  .btn-inv{margin-top:12px;width:100%;min-height:54px;background:var(--seal);color:#F7F0E2;border:0;border-radius:2px;text-decoration:none;font-weight:700;display:inline-flex;align-items:center;justify-content:center}
  .inv-foot{margin-top:10px;font-size:.75rem;letter-spacing:.06em;color:#B7A88E;word-break:keep-all}

  /* ── FOOTER ─────────────────────────────────────────── */
  .foot{margin-top:44px;padding:22px var(--pad) 40px;border-top:1px solid var(--rule)}
  .foot-row{display:flex;justify-content:space-between;align-items:baseline;gap:10px 16px;flex-wrap:wrap;font-size:.75rem;letter-spacing:.04em;color:var(--muted)}
  .foot-name{font-family:var(--serif);font-weight:700;font-size:.9375rem;letter-spacing:.03em;color:var(--ink)}
  .powered{display:block;margin-top:20px;padding:12px 0 2px;text-align:center;font-size:.8125rem;font-weight:500;letter-spacing:.01em;color:var(--muted);text-decoration:none;line-height:1.6}
  .powered .abi{font-weight:700;letter-spacing:.06em;color:var(--seal)}
  .powered .go{display:inline-block;color:var(--ink);border-bottom:1px solid var(--rule);padding-bottom:1px}
  @media (max-width:640px){.foot{padding-bottom:calc(112px + env(safe-area-inset-bottom,0px))}}

  /* ── STICKY BAR (mobile) ────────────────────────────── */
  .bar{display:none}
  @media (max-width:640px){
    .bar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:30;max-width:680px;margin:0 auto;align-items:center;justify-content:space-between;gap:12px;padding:9px 14px calc(9px + env(safe-area-inset-bottom,0px));background:rgba(245,239,227,.96);border-top:1px solid var(--rule);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
    .bar-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--serif);font-weight:700;font-size:.9375rem;color:var(--ink)}
    .bar-cta{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 20px;border-radius:2px;background:var(--ink);color:var(--paper);font-size:.9375rem;font-weight:700;text-decoration:none;white-space:nowrap}
  }

  /* ── FLOATING MINI DIRECTOR ─────────────────────────── */
  .dock{position:fixed;z-index:40;right:max(14px,calc((100vw - 680px)/2 + 14px));bottom:calc(76px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;align-items:flex-end;pointer-events:none;opacity:0;visibility:hidden;transform:translateY(10px);transition:opacity .2s var(--ease),transform .2s var(--ease),visibility 0s linear .2s}
  .dock.shown{opacity:1;visibility:visible;transform:none;transition:opacity .2s var(--ease),transform .2s var(--ease),visibility 0s}
  .dock.nobar{bottom:calc(16px + env(safe-area-inset-bottom,0px))}
  @media (min-width:641px){.dock{bottom:20px}.dock.nobar{bottom:20px}}
  .dock-row{display:flex;align-items:center;gap:7px;pointer-events:auto}
  .dock-tag{display:inline-flex;align-items:center;height:28px;padding:0 11px;border-radius:2px;background:var(--paper);border:1px solid var(--rule);color:var(--ink);font-size:.75rem;font-weight:700;letter-spacing:.04em;box-shadow:0 6px 16px -12px rgba(27,22,17,.5)}
  .dock.open .dock-tag{opacity:0;transform:translateX(4px);transition:opacity .15s var(--ease)}
  .dock-btn{width:48px;height:48px;flex:0 0 48px;padding:0;border-radius:50%;border:1px solid var(--ink);background:var(--paper);color:var(--ink);display:grid;place-items:center;cursor:pointer;box-shadow:0 10px 24px -14px rgba(27,22,17,.55);transition:transform .16s var(--ease)}
  .dock-btn:active{transform:scale(.96)}
  .dock-btn svg{display:block;width:24px;height:24px}
  .dock-panel{width:min(328px,calc(100vw - 28px));max-height:min(68svh,470px);overflow:auto;margin-bottom:10px;padding:14px 14px 12px;background:var(--paper);border:1px solid var(--ink);border-radius:3px;box-shadow:0 22px 48px -22px rgba(27,22,17,.55);opacity:0;visibility:hidden;pointer-events:none;transform:translateY(8px);transform-origin:calc(100% - 26px) 100%;transition:opacity .16s var(--ease),transform .16s var(--ease),visibility 0s linear .16s}
  .dock.open .dock-panel{opacity:1;visibility:visible;pointer-events:auto;transform:none;transition:opacity .16s var(--ease),transform .16s var(--ease),visibility 0s}
  .dock-h{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .dock-h p{font-family:var(--serif);font-weight:700;font-size:.9375rem;line-height:1.4;color:var(--ink)}
  .dock-close{flex:0 0 36px;width:36px;height:36px;margin-right:-6px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--muted);font-size:1.125rem;line-height:1;cursor:pointer}
  .dock-close:active{background:var(--band)}
  .dock-greet{margin-top:4px;font-size:.8125rem;line-height:1.55;color:var(--muted)}
  .dock-quick{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
  .dock-q{min-height:44px;padding:6px 8px;border-radius:2px;border:1px solid var(--rule);background:var(--paper-2);color:var(--ink);font-family:var(--sans);font-size:.8438rem;font-weight:700;line-height:1.35;letter-spacing:-.01em;display:inline-flex;align-items:center;justify-content:center;text-align:center;text-decoration:none;cursor:pointer;word-break:keep-all;touch-action:manipulation}
  .dock-q:active{transform:scale(.975)}
  .dock-q[aria-pressed="true"]{background:var(--band);border-color:var(--seal);color:var(--seal-deep)}
  .dock-q.call{background:var(--seal);border-color:var(--seal);color:#F7F0E2}
  .dock-bubble{margin-top:10px;padding:11px 12px 12px;border:1px solid var(--rule);border-left:3px solid var(--seal);border-radius:0 2px 2px 0;background:var(--paper-2);animation:pop .16s var(--ease) both}
  .dock-bubble[hidden]{display:none}
  .dock-bubble .lead{margin-bottom:5px;font-size:.75rem;font-weight:700;letter-spacing:.06em;color:var(--seal)}
  .dock-bubble .row{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:4px 0;font-size:.875rem;line-height:1.5;color:var(--ink);font-variant-numeric:tabular-nums}
  .dock-bubble .row + .row{border-top:1px dotted var(--rule)}
  .dock-bubble .row span{min-width:0;overflow-wrap:anywhere}
  .dock-bubble .row b{flex:none;white-space:nowrap;text-align:right}
  .dock-bubble .big{font-family:var(--serif);font-size:1.0625rem;font-weight:700;line-height:1.5;word-break:keep-all;overflow-wrap:anywhere}
  .dock-bubble .sub{margin-top:6px;padding-top:6px;border-top:1px dotted var(--rule);font-size:.8125rem;line-height:1.55;color:var(--muted)}
  .dock-foot{margin-top:9px;text-align:center;font-size:.75rem;letter-spacing:.04em;color:var(--muted)}
  @keyframes pop{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
  @media (hover:hover) and (pointer:fine){
    .btn:hover,.map-btn:hover,.btn-inv:hover,.bar-cta:hover{opacity:.92}
    .faq-list summary:hover .q{color:var(--seal-deep)}
    .dock-q[data-key]:hover{border-color:var(--seal)}
    .powered:hover .go{border-bottom-color:var(--ink)}
  }
  @media (prefers-reduced-motion:reduce){
    html{scroll-behavior:auto}
    .js .reveal{opacity:1!important;transform:none!important;transition:none!important}
    .btn,.map-btn,.btn-inv,.bar-cta,.dock,.dock-panel,.dock-btn,.dock-tag,.faq-list summary::after{transition:none!important}
    .faq-a,.dock-bubble{animation:none!important}
    .btn:active,.map-btn:active,.dock-btn:active{transform:none;opacity:.85}
  }
  .js .reveal{opacity:0;transform:translateY(14px);transition:opacity .7s var(--ease) var(--d,0s),transform .7s var(--ease) var(--d,0s)}
  .js .reveal.in{opacity:1;transform:none}
  @media print{.bar,.dock{display:none!important}.wrap{max-width:none;box-shadow:none}.js .reveal{opacity:1!important;transform:none!important}}
`;

/* ── 02 베이커리·카페(버터 크림·에스프레소) ───────────────────────────────── */
const BAKERY_DESIGN_CSS = `
  :root{
    --paper:#FBF2E0; --band:#F3E5C8; --band-2:#EFDDBA; --ink:#2B1E14; --body:#44332A; --muted:#6B5747;
    --accent:#8A4B1A; --accent-deep:#6E3A12; --hair:#D9C6A4; --rule:#CDB68F; --card:#FFFBF2;
    --latin:'Playfair Display',Georgia,serif;
    --serif:'Noto Serif KR','Noto Serif CJK KR',serif;
    --sans:'Noto Sans KR','Apple SD Gothic Neo',system-ui,sans-serif;
    --pad:22px; --ease:cubic-bezier(.23,1,.32,1);
  }
  *{box-sizing:border-box;-webkit-text-size-adjust:100%}
  html{background:var(--paper);scroll-behavior:smooth;-webkit-tap-highlight-color:transparent}
  body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--sans);font-size:1rem;line-height:1.75;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
  a{color:inherit}
  ::selection{background:var(--accent);color:#FFF8EA}
  a:focus-visible,summary:focus-visible,button:focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:4px}
  .wrap{position:relative;max-width:680px;margin:0 auto;background:var(--paper);overflow-x:clip;min-height:100svh}
  @media (min-width:681px){.wrap{box-shadow:0 0 60px rgba(43,30,20,.10)}}
  .pad{padding-left:var(--pad);padding-right:var(--pad)}
  @media (max-width:360px){:root{--pad:18px}}
  h1,h2,h3,p,dl,dd,dt,ul,ol,figure,blockquote{margin:0}
  h1,h2,h3{word-break:keep-all;overflow-wrap:anywhere}
  .skip{position:absolute;left:-999px;top:8px;padding:8px 12px;background:var(--ink);color:var(--paper);z-index:99}
  .skip:focus{left:12px}

  /* ── MASTHEAD + HERO ────────────────────────────────── */
  .hero{padding:0 var(--pad) 0;background:var(--paper)}
  @media (max-width:640px){.hero{min-height:calc(100svh - 66px);display:flex;flex-direction:column}.hero-body{padding-top:10px}.hero-band{margin-top:auto}}
  .mast{padding:14px 0 0;text-align:center}
  .mast-top{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding-bottom:7px;border-bottom:1px solid var(--ink);font-size:.75rem;letter-spacing:.18em;color:var(--muted);text-align:left}
  .mast-top span{min-width:0;word-break:keep-all;overflow-wrap:anywhere}
  .mast-top span:last-child{text-align:right}
  .mast-en{margin-top:10px;font-family:var(--serif);font-weight:700;font-size:clamp(1.9rem,9.6vw,2.9rem);line-height:1.2;letter-spacing:.04em;text-indent:.04em;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .mast-ko{display:flex;align-items:center;justify-content:center;gap:12px;margin-top:6px;font-family:var(--serif);font-weight:600;font-size:.9375rem;letter-spacing:.24em;text-indent:.24em;color:var(--ink);word-break:keep-all}
  .mast-ko::before,.mast-ko::after{content:"";flex:1;height:1px;background:var(--rule)}
  .mast-rule{margin-top:10px;height:3px;border-top:1px solid var(--ink);border-bottom:1px solid var(--ink)}
  .hero-photo{margin:16px 0 0;border:1px solid var(--rule);border-radius:4px;overflow:hidden;background:var(--band)}
  .hero-photo img{display:block;width:100%;height:auto;aspect-ratio:16/9;max-height:26svh;object-fit:cover}
  .nophoto .hero-photo{display:none}
  .hero-body{padding:40px 0 0}
  .hero-photo + .hero-body{padding-top:18px}
  @media (max-height:640px){.hero-photo img{max-height:18svh}.hero-photo + .hero-body{padding-top:12px}}
  .status{display:inline-flex;align-items:center;gap:8px;font-size:.8125rem;font-weight:500;letter-spacing:.02em;color:var(--ink)}
  .status i{display:block;width:8px;height:8px;border-radius:50%;background:var(--accent)}
  h1{margin-top:12px;font-family:var(--serif);font-weight:700;font-size:clamp(2.05rem,9.6vw,3.1rem);line-height:1.26;letter-spacing:-.03em;color:var(--ink);text-wrap:balance}
  h1.long{font-size:clamp(1.6rem,7.4vw,2.3rem);line-height:1.3}
  .hero-promise{margin-top:10px;max-width:29em;font-size:.9688rem;line-height:1.76;color:var(--body);word-break:keep-all;text-wrap:pretty}
  .hero-cta{display:grid;grid-template-columns:1.3fr 1fr;gap:10px;margin-top:16px}
  .hero-cta.single{grid-template-columns:1fr}
  @media (max-width:330px){.hero-cta{grid-template-columns:1fr}}
  .btn{display:inline-flex;align-items:center;justify-content:center;min-height:54px;padding:0 14px;border-radius:6px;text-decoration:none;font-family:var(--sans);font-weight:700;font-size:1rem;letter-spacing:.02em;line-height:1.25;text-align:center;white-space:nowrap;touch-action:manipulation;-webkit-user-select:none;user-select:none;cursor:pointer;transition:transform .16s var(--ease),opacity .16s var(--ease)}
  .btn:active{transform:scale(.975);opacity:.9}
  .btn-solid{background:var(--ink);color:var(--paper);border:1px solid var(--ink)}
  .btn-line{background:transparent;color:var(--ink);border:1px solid var(--rule);font-weight:500}
  .hero-band{display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:24px;padding:11px 0;border-top:1px solid var(--ink);border-bottom:1px solid var(--hair);font-size:.8125rem;color:var(--muted);line-height:1.6}
  .hero-band b{font-weight:700;color:var(--ink);margin-right:5px}
  .hero-band span{word-break:keep-all;overflow-wrap:anywhere}

  /* ── SECTION FRAME ──────────────────────────────────── */
  .sec{padding:0 var(--pad)}
  .sec-head{padding-top:54px}
  .sec-head .orn{display:flex;align-items:center;gap:10px;margin-top:12px}
  .sec-head .orn i{display:block;width:22px;height:1px;background:var(--accent)}
  .sec-head .orn span{font-family:var(--sans);font-weight:500;font-size:.8125rem;letter-spacing:.06em;color:var(--accent)}
  h2{font-family:var(--serif);font-weight:700;font-size:clamp(1.5rem,6.2vw,1.95rem);line-height:1.34;letter-spacing:-.02em;text-wrap:balance}
  .sec-sub{margin-top:10px;font-size:.9375rem;line-height:1.8;color:var(--muted);word-break:keep-all;text-wrap:pretty}

  /* ── STORY ──────────────────────────────────────────── */
  .story-sheet{margin-top:24px;padding:26px 20px 24px;background:var(--band);border-radius:6px}
  .pull{font-family:var(--serif);font-weight:600;font-size:clamp(1.1875rem,5.2vw,1.4375rem);line-height:1.68;letter-spacing:-.012em;color:var(--ink);word-break:keep-all;text-wrap:balance}
  .pull-cite{display:block;margin-top:12px;font-style:normal;font-weight:500;font-size:.875rem;letter-spacing:.04em;color:var(--accent)}
  .story-body{margin-top:22px;font-size:.9688rem;line-height:1.9;color:var(--body);word-break:keep-all;text-wrap:pretty}
  .promises{list-style:none;padding:0;margin-top:24px;border-top:1px solid var(--rule)}
  .promises li{display:grid;grid-template-columns:1fr;gap:2px;padding:16px 0 15px;border-bottom:1px solid var(--rule)}
  .promises h3{margin-top:2px;font-family:var(--serif);font-weight:700;font-size:1.0938rem;line-height:1.45;letter-spacing:-.01em}
  .promises p{margin-top:3px;font-size:.9063rem;line-height:1.78;color:var(--muted);word-break:keep-all;text-wrap:pretty}

  /* ── TIMETABLE + MENU ───────────────────────────────── */
  .timetable{list-style:none;padding:0;margin-top:22px;border-top:2px solid var(--ink);border-bottom:1px solid var(--ink)}
  .timetable li{display:grid;grid-template-columns:4.2rem minmax(0,1fr);gap:10px;align-items:baseline;padding:11px 0;border-bottom:1px solid var(--rule)}
  .timetable li:last-child{border-bottom:0}
  .tt-time{font-family:var(--latin);font-weight:700;font-size:1.125rem;line-height:1.3;color:var(--ink);font-variant-numeric:tabular-nums}
  .tt-what{font-size:.9375rem;line-height:1.55;color:var(--body);word-break:keep-all}
  .tt-what b{font-weight:700;color:var(--ink)}
  .cards{list-style:none;display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:0;margin-top:22px}
  .cards li{display:flex;flex-direction:column;min-width:0;padding:15px 13px 13px;background:var(--card);border:1px solid var(--hair);border-radius:6px}
  .cards .c-top{display:flex;justify-content:space-between;align-items:flex-start;gap:6px}
  .cards h3{font-family:var(--serif);font-weight:700;font-size:1.0625rem;line-height:1.4;letter-spacing:-.01em}
  .cards .c-badge{flex:none;padding:1px 6px;border-radius:3px;background:var(--accent);color:#FFF8EA;font-size:.75rem;font-weight:700;letter-spacing:.05em;line-height:1.6}
  .cards .c-desc{margin-top:3px;font-size:.8125rem;line-height:1.6;color:var(--muted);word-break:keep-all}
  .cards .c-pr{margin-top:auto;padding-top:12px;font-family:var(--latin);font-weight:700;font-size:1.125rem;line-height:1.3;color:var(--accent-deep);font-variant-numeric:tabular-nums}
  .cards .c-pr small{font-family:var(--sans);font-weight:500;font-size:.75rem;color:var(--muted);margin-left:1px}
  .cards .c-pr.alt{font-family:var(--sans);font-size:.875rem;font-weight:600;color:var(--accent-deep)}
  .menu-note{margin-top:16px;padding:12px 14px;background:var(--band-2);border-radius:6px;font-size:.875rem;line-height:1.7;color:var(--body);word-break:keep-all}
  .menu-ask{margin-top:16px;padding:22px 18px;background:var(--card);border:1px solid var(--rule);border-radius:6px;font-family:var(--serif);font-weight:700;font-size:1.0625rem;line-height:1.6;color:var(--body);text-align:center;word-break:keep-all;text-wrap:pretty}
  .menu-text{margin-top:22px;font-size:.9688rem;line-height:1.85;color:var(--body);word-break:keep-all}

  /* ── FAQ ────────────────────────────────────────────── */
  .faq-list{margin-top:22px}
  .faq-list details{border-bottom:1px solid var(--rule)}
  .faq-list details:first-child{border-top:1px solid var(--ink)}
  .faq-list details:last-child{border-bottom:1px solid var(--ink)}
  .faq-list summary{list-style:none;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:17px 0;cursor:pointer;min-height:48px}
  .faq-list summary::-webkit-details-marker{display:none}
  .q{flex:1;min-width:0;display:flex;gap:10px;font-family:var(--serif);font-weight:700;font-size:1.0625rem;line-height:1.5;letter-spacing:-.01em;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .q .qm{flex:none;font-style:italic;font-weight:500;color:var(--accent);font-size:1.0625rem;line-height:1.5}
  .faq-list summary::after{content:"+";flex:none;font-weight:600;font-size:1.5rem;line-height:1.05;color:var(--accent);transition:transform .22s var(--ease)}
  .faq-list details[open] summary::after{transform:rotate(45deg)}
  .faq-a{padding:0 0 18px 27px;animation:faqIn .26s var(--ease) both}
  .faq-a p{font-size:.9375rem;line-height:1.82;color:var(--body);word-break:keep-all;text-wrap:pretty}
  .faq-a .am{font-style:italic;font-weight:700;color:var(--accent);margin-right:7px}
  @keyframes faqIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}

  /* ── VISIT ──────────────────────────────────────────── */
  .facts{margin-top:22px;border-top:1px solid var(--ink);border-bottom:1px solid var(--ink)}
  .facts > div{display:flex;gap:14px;padding:12px 0;border-bottom:1px solid var(--hair)}
  .facts > div:last-child{border-bottom:0}
  .facts dt{flex:none;width:4.6rem;font-size:.75rem;font-weight:700;letter-spacing:.1em;line-height:2.3;color:var(--accent)}
  .facts dd{min-width:0;font-size:.9375rem;line-height:1.75;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .facts dd a{text-decoration:none;border-bottom:1px solid var(--rule);padding-bottom:1px}
  .chips{list-style:none;display:flex;flex-wrap:wrap;gap:8px;padding:0;margin-top:18px}
  .chips li{display:inline-flex;align-items:center;min-height:32px;max-width:100%;padding:5px 13px;border:1px solid var(--rule);border-radius:999px;background:var(--card);font-size:.8125rem;font-weight:500;line-height:1.4;letter-spacing:.02em;color:var(--ink);overflow-wrap:anywhere}
  .map-row{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
  .map-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;border:1px solid var(--rule);border-radius:6px;background:var(--card);color:var(--ink);font-size:.875rem;font-weight:500;letter-spacing:.02em;text-decoration:none;white-space:nowrap;transition:transform .16s var(--ease)}
  .map-btn:active{transform:scale(.975)}
  .invite{margin-top:30px;padding:30px 22px 24px;background:var(--ink);color:var(--paper);text-align:center;border-radius:6px}
  .inv-t{font-family:var(--serif);font-weight:700;font-size:clamp(1.25rem,5.4vw,1.5rem);line-height:1.5;letter-spacing:-.01em;word-break:keep-all;text-wrap:balance}
  .inv-s{margin-top:8px;font-size:.875rem;line-height:1.7;color:#E4D2B4;word-break:keep-all;text-wrap:balance}
  .inv-n{margin-top:20px;display:block;font-family:var(--latin);font-weight:700;font-size:1.5rem;letter-spacing:.03em;color:#FBF2E0;text-decoration:none;font-variant-numeric:tabular-nums}
  .btn-inv{margin-top:12px;width:100%;min-height:54px;background:var(--accent);color:#FFF8EA;border:0;border-radius:6px;text-decoration:none;font-weight:700;display:inline-flex;align-items:center;justify-content:center}
  .inv-foot{margin-top:10px;font-size:.75rem;letter-spacing:.06em;color:#C7B08C;word-break:keep-all}

  /* ── FOOTER ─────────────────────────────────────────── */
  .foot{margin-top:44px;padding:22px var(--pad) 40px;border-top:1px solid var(--rule)}
  .foot-row{display:flex;justify-content:space-between;align-items:baseline;gap:10px 16px;flex-wrap:wrap;font-size:.75rem;letter-spacing:.04em;color:var(--muted)}
  .foot-name{font-family:var(--serif);font-weight:700;font-size:.9375rem;letter-spacing:.03em;color:var(--ink)}
  .powered{display:block;margin-top:20px;padding:12px 0 2px;text-align:center;font-size:.8125rem;font-weight:500;letter-spacing:.01em;color:var(--muted);text-decoration:none;line-height:1.6}
  .powered .abi{font-weight:700;letter-spacing:.06em;color:var(--accent)}
  .powered .go{display:inline-block;color:var(--ink);border-bottom:1px solid var(--rule);padding-bottom:1px}
  @media (max-width:640px){.foot{padding-bottom:calc(112px + env(safe-area-inset-bottom,0px))}}

  /* ── STICKY BAR (mobile) ────────────────────────────── */
  .bar{display:none}
  @media (max-width:640px){
    .bar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:30;max-width:680px;margin:0 auto;align-items:center;justify-content:space-between;gap:12px;padding:9px 14px calc(9px + env(safe-area-inset-bottom,0px));background:rgba(251,242,224,.96);border-top:1px solid var(--rule);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
    .bar-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--serif);font-weight:700;font-size:.9375rem;color:var(--ink)}
    .bar-cta{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 20px;border-radius:6px;background:var(--ink);color:var(--paper);font-size:.9375rem;font-weight:700;text-decoration:none;white-space:nowrap}
  }

  /* ── FLOATING MINI DIRECTOR ─────────────────────────── */
  .dock{position:fixed;z-index:40;right:max(14px,calc((100vw - 680px)/2 + 14px));bottom:calc(76px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;align-items:flex-end;pointer-events:none;opacity:0;visibility:hidden;transform:translateY(10px);transition:opacity .2s var(--ease),transform .2s var(--ease),visibility 0s linear .2s}
  .dock.shown{opacity:1;visibility:visible;transform:none;transition:opacity .2s var(--ease),transform .2s var(--ease),visibility 0s}
  .dock.nobar{bottom:calc(16px + env(safe-area-inset-bottom,0px))}
  @media (min-width:641px){.dock{bottom:20px}.dock.nobar{bottom:20px}}
  .dock-row{display:flex;align-items:center;gap:7px;pointer-events:auto}
  .dock-tag{display:inline-flex;align-items:center;height:28px;padding:0 12px;border-radius:999px;background:var(--card);border:1px solid var(--rule);color:var(--accent-deep);font-size:.75rem;font-weight:700;letter-spacing:.04em;box-shadow:0 6px 16px -12px rgba(43,30,20,.5)}
  .dock.open .dock-tag{opacity:0;transform:translateX(4px);transition:opacity .15s var(--ease)}
  .dock-btn{width:48px;height:48px;flex:0 0 48px;padding:0;border-radius:50%;border:1px solid var(--ink);background:var(--card);color:var(--ink);display:grid;place-items:center;cursor:pointer;box-shadow:0 10px 24px -14px rgba(43,30,20,.55);transition:transform .16s var(--ease)}
  .dock-btn:active{transform:scale(.96)}
  .dock-btn svg{display:block;width:24px;height:24px}
  .dock-panel{width:min(328px,calc(100vw - 28px));max-height:min(68svh,470px);overflow:auto;margin-bottom:10px;padding:14px 14px 12px;background:var(--card);border:1px solid var(--rule);border-radius:12px;box-shadow:0 22px 48px -22px rgba(43,30,20,.55);opacity:0;visibility:hidden;pointer-events:none;transform:translateY(8px);transform-origin:calc(100% - 26px) 100%;transition:opacity .16s var(--ease),transform .16s var(--ease),visibility 0s linear .16s}
  .dock.open .dock-panel{opacity:1;visibility:visible;pointer-events:auto;transform:none;transition:opacity .16s var(--ease),transform .16s var(--ease),visibility 0s}
  .dock-h{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .dock-h p{font-family:var(--serif);font-weight:700;font-size:.9375rem;line-height:1.4;color:var(--ink)}
  .dock-close{flex:0 0 36px;width:36px;height:36px;margin-right:-6px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--muted);font-size:1.125rem;line-height:1;cursor:pointer}
  .dock-close:active{background:var(--band)}
  .dock-greet{margin-top:4px;font-size:.8125rem;line-height:1.55;color:var(--muted)}
  .dock-quick{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
  .dock-q{min-height:44px;padding:6px 8px;border-radius:8px;border:1px solid var(--rule);background:var(--paper);color:var(--ink);font-family:var(--sans);font-size:.8438rem;font-weight:700;line-height:1.35;letter-spacing:-.01em;display:inline-flex;align-items:center;justify-content:center;text-align:center;text-decoration:none;cursor:pointer;word-break:keep-all;touch-action:manipulation}
  .dock-q:active{transform:scale(.975)}
  .dock-q[aria-pressed="true"]{background:var(--band);border-color:var(--accent);color:var(--accent-deep)}
  .dock-q.call{background:var(--ink);border-color:var(--ink);color:var(--paper)}
  .dock-bubble{margin-top:10px;padding:11px 12px 12px;border:1px solid var(--hair);border-radius:10px 10px 10px 3px;background:var(--paper);animation:pop .16s var(--ease) both}
  .dock-bubble[hidden]{display:none}
  .dock-bubble .lead{margin-bottom:5px;font-size:.75rem;font-weight:700;letter-spacing:.06em;color:var(--accent)}
  .dock-bubble .row{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:4px 0;font-size:.875rem;line-height:1.5;color:var(--ink);font-variant-numeric:tabular-nums}
  .dock-bubble .row + .row{border-top:1px dotted var(--rule)}
  .dock-bubble .row span{min-width:0;overflow-wrap:anywhere}
  .dock-bubble .row b{flex:none;white-space:nowrap;text-align:right}
  .dock-bubble .big{font-family:var(--serif);font-size:1.0625rem;font-weight:700;line-height:1.5;word-break:keep-all;overflow-wrap:anywhere}
  .dock-bubble .sub{margin-top:6px;padding-top:6px;border-top:1px dotted var(--rule);font-size:.8125rem;line-height:1.55;color:var(--muted)}
  .dock-foot{margin-top:9px;text-align:center;font-size:.75rem;letter-spacing:.04em;color:var(--muted)}
  @keyframes pop{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
  @media (hover:hover) and (pointer:fine){
    .btn:hover,.map-btn:hover,.btn-inv:hover,.bar-cta:hover{opacity:.92}
    .faq-list summary:hover .q{color:var(--accent-deep)}
    .dock-q[data-key]:hover{border-color:var(--accent)}
    .powered:hover .go{border-bottom-color:var(--ink)}
  }
  @media (prefers-reduced-motion:reduce){
    html{scroll-behavior:auto}
    .js .reveal{opacity:1!important;transform:none!important;transition:none!important}
    .btn,.map-btn,.btn-inv,.bar-cta,.dock,.dock-panel,.dock-btn,.dock-tag,.faq-list summary::after{transition:none!important}
    .faq-a,.dock-bubble{animation:none!important}
    .btn:active,.map-btn:active,.dock-btn:active{transform:none;opacity:.85}
  }
  .js .reveal{opacity:0;transform:translateY(14px);transition:opacity .7s var(--ease) var(--d,0s),transform .7s var(--ease) var(--d,0s)}
  .js .reveal.in{opacity:1;transform:none}
  @media print{.bar,.dock{display:none!important}.wrap{max-width:none;box-shadow:none}.js .reveal{opacity:1!important;transform:none!important}}
`;

/* ── 03 뷰티·살롱(화이트·딥 세이지, 1px 헤어라인 럭셔리 룩북) ─────────────── */
const BEAUTY_DESIGN_CSS = `
  :root{
    --paper:#FDFCFA; --band:#EEF1EC; --band-2:#F4F5F1; --ink:#1D201E; --body:#3A3E3B; --muted:#5C625E;
    --accent:#2F5245; --accent-deep:#244136; --hair:#E3DFD6; --rule:#D6D2C7; --on-accent:#F6F5F0;
    --latin:'Cormorant Garamond',Georgia,serif;
    --serif:'Noto Serif KR','Noto Serif CJK KR',serif;
    --sans:'Noto Sans KR','Apple SD Gothic Neo',system-ui,sans-serif;
    --pad:24px; --ease:cubic-bezier(.23,1,.32,1);
  }
  *{box-sizing:border-box;-webkit-text-size-adjust:100%}
  html{background:var(--paper);scroll-behavior:smooth;-webkit-tap-highlight-color:transparent}
  body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--sans);font-size:1rem;line-height:1.75;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
  a{color:inherit}
  ::selection{background:var(--accent);color:#F6F5F0}
  a:focus-visible,summary:focus-visible,button:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
  .wrap{position:relative;max-width:640px;margin:0 auto;background:var(--paper);overflow-x:clip;min-height:100svh}
  @media (min-width:641px){.wrap{box-shadow:0 0 70px rgba(29,32,30,.07)}}
  @media (max-width:360px){:root{--pad:20px}}
  h1,h2,h3,p,dl,dd,dt,ul,ol,figure,blockquote{margin:0}
  h1,h2,h3{word-break:keep-all;overflow-wrap:anywhere}
  .skip{position:absolute;left:-999px;top:8px;padding:8px 12px;background:var(--ink);color:var(--paper);z-index:99}
  .skip:focus{left:12px}

  /* ── HERO ───────────────────────────────────────────── */
  .hero{padding:0 var(--pad)}
  .hero-top{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 0 12px;border-bottom:1px solid var(--hair)}
  .hero-top span{font-size:.8125rem;letter-spacing:.16em;color:var(--muted);line-height:1.5;word-break:keep-all;overflow-wrap:anywhere}
  .hero-top span:last-child{text-align:right}
  .hero-photo{margin:20px calc(-1 * var(--pad)) 0;border-top:1px solid var(--hair);border-bottom:1px solid var(--hair);background:var(--band)}
  .hero-photo img{display:block;width:100%;height:auto;aspect-ratio:16/9;max-height:26svh;object-fit:cover}
  .nophoto .hero-photo{display:none}
  .hero-body{padding:24px 0 0;text-align:center}
  .hero-photo + .hero-body{padding-top:14px}
  .hero-photo + .hero-body .wordmark-rule{margin-top:6px;height:16px}
  @media (max-height:640px){.hero-photo img{max-height:14svh}.hero-photo + .hero-body{padding-top:6px}.hero-photo + .hero-body .wordmark{gap:2px}.hero-photo + .hero-body .wordmark-rule{margin-top:2px;height:8px}.hero-photo + .hero-body .status{margin-top:6px}.hero-photo + .hero-body h1{margin-top:6px}}
  .wordmark{display:inline-flex;flex-direction:column;align-items:center;gap:8px;max-width:100%}
  .wm-ko{font-family:var(--serif);font-weight:300;font-size:clamp(3rem,14.4vw,4rem);line-height:1.05;letter-spacing:.04em;text-indent:.04em;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .wm-ko.long{font-size:clamp(1.7rem,7.4vw,2.5rem);line-height:1.3}
  .wm-en{font-weight:500;font-size:.8125rem;letter-spacing:.3em;text-indent:.3em;color:var(--accent)}
  .wordmark-rule{width:1px;height:24px;margin:12px auto 0;background:var(--rule)}
  .status{display:inline-flex;align-items:center;gap:8px;margin-top:12px;font-size:.8125rem;font-weight:500;letter-spacing:.04em;color:var(--ink)}
  .status i{display:block;width:6px;height:6px;border-radius:50%;background:var(--accent)}
  h1{margin-top:12px;font-family:var(--serif);font-weight:300;font-size:clamp(1.55rem,7vw,2.25rem);line-height:1.56;letter-spacing:-.01em;color:var(--ink);text-wrap:balance}
  h1.long{font-size:clamp(1.3rem,5.8vw,1.8rem);line-height:1.55}
  .hero-promise{margin:10px auto 0;max-width:27em;font-size:.9375rem;line-height:1.9;color:var(--body);word-break:keep-all;text-wrap:pretty}
  .hero-cta{display:grid;grid-template-columns:1.25fr 1fr;gap:10px;margin-top:18px}
  .hero-cta.single{grid-template-columns:1fr}
  @media (max-width:330px){.hero-cta{grid-template-columns:1fr}}
  .btn{display:inline-flex;align-items:center;justify-content:center;min-height:54px;padding:0 14px;border-radius:0;text-decoration:none;font-family:var(--sans);font-weight:500;font-size:.9375rem;letter-spacing:.08em;line-height:1.25;text-align:center;white-space:nowrap;touch-action:manipulation;-webkit-user-select:none;user-select:none;cursor:pointer;transition:transform .16s var(--ease),opacity .16s var(--ease)}
  .btn:active{transform:scale(.98);opacity:.9}
  .btn-solid{background:var(--ink);color:var(--paper);border:1px solid var(--ink)}
  .btn-line{background:transparent;color:var(--ink);border:1px solid var(--rule)}
  .hero-foot{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 16px;margin-top:16px;padding:10px 0 0;border-top:1px solid var(--hair);font-size:.8125rem;letter-spacing:.02em;color:var(--muted);line-height:1.6}
  .hero-foot span{word-break:keep-all;overflow-wrap:anywhere}
  .hero-foot b{font-weight:500;color:var(--ink);margin-right:5px}

  /* ── SECTION FRAME ──────────────────────────────────── */
  .sec{padding:0 var(--pad)}
  .sec-head{padding-top:60px;text-align:center}
  .sec-en{display:block;margin-top:10px;font-family:var(--latin);font-style:italic;font-weight:400;font-size:1rem;letter-spacing:.06em;color:var(--accent)}
  h2{margin-top:0;font-family:var(--serif);font-weight:300;font-size:clamp(1.45rem,6vw,1.9rem);line-height:1.5;letter-spacing:-.01em;text-wrap:balance}
  .sec-sub{margin:10px auto 0;max-width:28em;font-size:.9063rem;line-height:1.85;color:var(--muted);word-break:keep-all;text-wrap:pretty}

  /* ── STORY ──────────────────────────────────────────── */
  .pull{margin-top:32px;padding:30px 0 28px;border-top:1px solid var(--hair);border-bottom:1px solid var(--hair);text-align:center}
  .pull p{font-family:var(--serif);font-weight:300;font-size:clamp(1.25rem,5.4vw,1.5625rem);line-height:1.72;letter-spacing:-.005em;color:var(--ink);word-break:keep-all;text-wrap:balance}
  .pull cite{display:block;margin-top:12px;font-style:normal;font-size:.75rem;letter-spacing:.2em;color:var(--muted)}
  .story-body{margin-top:26px;font-size:.9375rem;line-height:2;color:var(--body);word-break:keep-all;text-wrap:pretty}
  .promises{list-style:none;padding:0;margin-top:30px}
  .promises li{display:grid;grid-template-columns:2.4rem minmax(0,1fr);gap:10px;padding:18px 0;border-top:1px solid var(--hair);text-align:left}
  .promises li:last-child{border-bottom:1px solid var(--hair)}
  .rn{font-family:var(--latin);font-weight:500;font-size:1.0625rem;line-height:1.6;letter-spacing:.1em;color:var(--accent)}
  .promises h3{font-family:var(--serif);font-weight:500;font-size:1.0938rem;line-height:1.5;letter-spacing:-.01em}
  .promises p{margin-top:4px;font-size:.9063rem;line-height:1.82;color:var(--muted);word-break:keep-all;text-wrap:pretty}

  /* ── PRICE LIST ─────────────────────────────────────── */
  .price-list{list-style:none;padding:0;margin-top:30px;border-top:1px solid var(--ink)}
  .price-list li{padding:17px 0 16px;border-bottom:1px solid var(--hair)}
  .price-list li:last-child{border-bottom:1px solid var(--ink)}
  .p-row{display:flex;align-items:baseline;justify-content:space-between;gap:14px}
  .p-name{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 8px;min-width:0;font-family:var(--serif);font-weight:500;font-size:1.0938rem;line-height:1.5;letter-spacing:-.01em;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .p-badge{flex:none;display:inline-block;padding:1px 6px;border:1px solid var(--accent);color:var(--accent);font-family:var(--sans);font-size:.75rem;font-weight:500;letter-spacing:.12em;line-height:1.6;vertical-align:2px}
  .p-cost{flex:none;font-family:var(--latin);font-weight:500;font-size:1.375rem;line-height:1.3;letter-spacing:.01em;color:var(--ink);white-space:nowrap;font-variant-numeric:lining-nums tabular-nums;font-feature-settings:'lnum' 1,'tnum' 1}
  .p-cost small{font-family:var(--sans);font-size:.75rem;color:var(--muted);margin-left:2px;letter-spacing:0}
  .p-cost.alt{font-family:var(--sans);font-size:.9375rem;font-weight:500;color:var(--muted)}
  .p-meta{margin-top:3px;font-size:.8125rem;letter-spacing:.03em;color:var(--muted);line-height:1.6}
  .menu-note{margin-top:22px;padding:16px 18px;background:var(--band);font-size:.875rem;line-height:1.8;color:var(--body);word-break:keep-all}
  .menu-ask{margin-top:22px;padding:26px 18px;background:var(--band-2);border-top:1px solid var(--rule);border-bottom:1px solid var(--rule);font-family:var(--serif);font-weight:500;font-size:1.0625rem;line-height:1.7;color:var(--body);text-align:center;word-break:keep-all;text-wrap:pretty}
  .menu-text{margin-top:26px;font-size:.9375rem;line-height:1.95;color:var(--body);word-break:keep-all}

  /* ── FAQ ────────────────────────────────────────────── */
  .faq-list{margin-top:28px}
  .faq-list details{border-bottom:1px solid var(--hair)}
  .faq-list details:first-child{border-top:1px solid var(--ink)}
  .faq-list details:last-child{border-bottom:1px solid var(--ink)}
  .faq-list summary{list-style:none;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:19px 0;cursor:pointer;min-height:48px}
  .faq-list summary::-webkit-details-marker{display:none}
  .q{flex:1;min-width:0;font-family:var(--serif);font-weight:500;font-size:1.0313rem;line-height:1.6;letter-spacing:-.01em;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .faq-list summary::after{content:"";flex:none;width:11px;height:11px;margin:9px 3px 0 0;border-right:1px solid var(--accent);border-bottom:1px solid var(--accent);transform:rotate(45deg);transition:transform .22s var(--ease)}
  .faq-list details[open] summary::after{transform:rotate(-135deg);margin-top:14px}
  .faq-a{padding:0 0 20px;animation:faqIn .26s var(--ease) both}
  .faq-a p{font-size:.9063rem;line-height:1.95;color:var(--body);word-break:keep-all;text-wrap:pretty}
  @keyframes faqIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}

  /* ── VISIT ──────────────────────────────────────────── */
  .facts{margin-top:28px;border-top:1px solid var(--ink)}
  .facts > div{display:flex;gap:14px;padding:13px 0;border-bottom:1px solid var(--hair)}
  .facts > div:last-child{border-bottom:1px solid var(--ink)}
  .facts dt{flex:none;width:4.8rem;font-size:.75rem;font-weight:500;letter-spacing:.14em;line-height:2;color:var(--accent);padding-top:3px}
  .facts dd{min-width:0;font-size:.9375rem;line-height:1.8;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .facts dd a{text-decoration:none;border-bottom:1px solid var(--rule);padding-bottom:1px}
  .chips{list-style:none;display:flex;flex-wrap:wrap;justify-content:center;gap:8px;padding:0;margin-top:22px}
  .chips li{display:inline-flex;align-items:center;min-height:32px;max-width:100%;padding:5px 14px;border:1px solid var(--rule);border-radius:0;background:var(--paper);font-size:.8125rem;font-weight:400;line-height:1.4;letter-spacing:.04em;color:var(--ink);overflow-wrap:anywhere}
  .map-row{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
  .map-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;border:1px solid var(--rule);border-radius:0;background:var(--paper);color:var(--ink);font-size:.875rem;font-weight:400;letter-spacing:.06em;text-decoration:none;white-space:nowrap;transition:transform .16s var(--ease)}
  .map-btn:active{transform:scale(.98)}
  .invite{margin-top:30px;padding:34px 22px 26px;background:var(--accent);color:var(--on-accent);text-align:center}
  .inv-t{font-family:var(--serif);font-weight:300;font-size:clamp(1.25rem,5.4vw,1.5rem);line-height:1.55;letter-spacing:-.005em;word-break:keep-all;text-wrap:balance}
  .inv-s{margin-top:8px;font-size:.875rem;line-height:1.8;color:#DCE4DE;word-break:keep-all;text-wrap:balance}
  .inv-n{margin-top:20px;display:block;font-family:var(--sans);font-weight:500;font-size:1.4375rem;letter-spacing:.06em;color:#F6F5F0;text-decoration:none;font-variant-numeric:tabular-nums lining-nums}
  .btn-inv{margin-top:12px;width:100%;min-height:54px;display:inline-flex;align-items:center;justify-content:center;background:var(--on-accent);color:var(--accent-deep);border:0;border-radius:0;text-decoration:none;font-weight:700;letter-spacing:.06em}
  .inv-foot{margin-top:10px;font-size:.75rem;letter-spacing:.08em;color:#C6D3CB;word-break:keep-all}

  /* ── FOOTER ─────────────────────────────────────────── */
  .foot{margin-top:46px;padding:22px var(--pad) 40px;border-top:1px solid var(--hair)}
  .foot-row{display:flex;justify-content:space-between;align-items:baseline;gap:10px 16px;flex-wrap:wrap;font-size:.75rem;letter-spacing:.04em;color:var(--muted)}
  .foot-name{font-family:var(--serif);font-weight:500;font-size:.9375rem;letter-spacing:.06em;color:var(--ink)}
  .powered{display:block;margin-top:20px;padding:12px 0 2px;text-align:center;font-size:.8125rem;font-weight:400;letter-spacing:.02em;color:var(--muted);text-decoration:none;line-height:1.6}
  .powered .abi{font-weight:700;letter-spacing:.08em;color:var(--accent)}
  .powered .go{display:inline-block;color:var(--ink);border-bottom:1px solid var(--rule);padding-bottom:1px}
  @media (max-width:640px){.foot{padding-bottom:calc(112px + env(safe-area-inset-bottom,0px))}}

  /* ── STICKY BAR (mobile) ────────────────────────────── */
  .bar{display:none}
  @media (max-width:640px){
    .bar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:30;max-width:640px;margin:0 auto;align-items:center;justify-content:space-between;gap:12px;padding:9px 14px calc(9px + env(safe-area-inset-bottom,0px));background:rgba(253,252,250,.96);border-top:1px solid var(--hair);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
    .bar-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--serif);font-weight:500;font-size:.9375rem;letter-spacing:.04em;color:var(--ink)}
    .bar-cta{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 20px;border-radius:0;background:var(--ink);color:var(--paper);font-size:.9375rem;font-weight:500;letter-spacing:.06em;text-decoration:none;white-space:nowrap}
  }

  /* ── FLOATING MINI DIRECTOR ─────────────────────────── */
  .dock{position:fixed;z-index:40;right:max(14px,calc((100vw - 640px)/2 + 14px));bottom:calc(76px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;align-items:flex-end;pointer-events:none;opacity:0;visibility:hidden;transform:translateY(10px);transition:opacity .2s var(--ease),transform .2s var(--ease),visibility 0s linear .2s}
  .dock.shown{opacity:1;visibility:visible;transform:none;transition:opacity .2s var(--ease),transform .2s var(--ease),visibility 0s}
  .dock.nobar{bottom:calc(16px + env(safe-area-inset-bottom,0px))}
  @media (min-width:641px){.dock{bottom:20px}.dock.nobar{bottom:20px}}
  .dock-row{display:flex;align-items:center;gap:7px;pointer-events:auto}
  .dock-tag{display:inline-flex;align-items:center;height:28px;padding:0 12px;border-radius:0;background:var(--paper);border:1px solid var(--rule);color:var(--accent);font-size:.75rem;font-weight:500;letter-spacing:.1em;box-shadow:0 6px 16px -12px rgba(29,32,30,.4)}
  .dock.open .dock-tag{opacity:0;transform:translateX(4px);transition:opacity .15s var(--ease)}
  .dock-btn{width:48px;height:48px;flex:0 0 48px;padding:0;border-radius:50%;border:1px solid var(--ink);background:var(--paper);color:var(--ink);display:grid;place-items:center;cursor:pointer;box-shadow:0 10px 24px -14px rgba(29,32,30,.45);transition:transform .16s var(--ease)}
  .dock-btn:active{transform:scale(.96)}
  .dock-btn svg{display:block;width:24px;height:24px}
  .dock-panel{width:min(328px,calc(100vw - 28px));max-height:min(68svh,470px);overflow:auto;margin-bottom:10px;padding:16px 16px 12px;background:var(--paper);border:1px solid var(--hair);border-radius:0;box-shadow:0 22px 48px -22px rgba(29,32,30,.4);opacity:0;visibility:hidden;pointer-events:none;transform:translateY(8px);transform-origin:calc(100% - 26px) 100%;transition:opacity .16s var(--ease),transform .16s var(--ease),visibility 0s linear .16s}
  .dock.open .dock-panel{opacity:1;visibility:visible;pointer-events:auto;transform:none;transition:opacity .16s var(--ease),transform .16s var(--ease),visibility 0s}
  .dock-h{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .dock-h p{font-family:var(--serif);font-weight:500;font-size:.9375rem;line-height:1.4;color:var(--ink)}
  .dock-close{flex:0 0 36px;width:36px;height:36px;margin-right:-6px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--muted);font-size:1.125rem;line-height:1;cursor:pointer}
  .dock-close:active{background:var(--band)}
  .dock-greet{margin-top:4px;font-size:.8125rem;line-height:1.55;color:var(--muted)}
  .dock-quick{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
  .dock-q{min-height:44px;padding:6px 8px;border-radius:0;border:1px solid var(--rule);background:var(--paper);color:var(--ink);font-family:var(--sans);font-size:.8438rem;font-weight:500;line-height:1.35;letter-spacing:.01em;display:inline-flex;align-items:center;justify-content:center;text-align:center;text-decoration:none;cursor:pointer;word-break:keep-all;touch-action:manipulation}
  .dock-q:active{transform:scale(.98)}
  .dock-q[aria-pressed="true"]{background:var(--band);border-color:var(--accent);color:var(--accent-deep);font-weight:700}
  .dock-q.call{background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:700}
  .dock-bubble{margin-top:10px;padding:12px 12px 12px;border:1px solid var(--hair);background:var(--band-2);animation:pop .16s var(--ease) both}
  .dock-bubble[hidden]{display:none}
  .dock-bubble .lead{margin-bottom:5px;font-size:.75rem;font-weight:500;letter-spacing:.1em;color:var(--accent)}
  .dock-bubble .row{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:4px 0;font-size:.875rem;line-height:1.5;color:var(--ink);font-variant-numeric:tabular-nums}
  .dock-bubble .row + .row{border-top:1px dotted var(--rule)}
  .dock-bubble .row span{min-width:0;overflow-wrap:anywhere}
  .dock-bubble .row b{flex:none;white-space:nowrap;text-align:right}
  .dock-bubble .big{font-family:var(--serif);font-size:1.0313rem;font-weight:500;line-height:1.5;word-break:keep-all;overflow-wrap:anywhere}
  .dock-bubble .sub{margin-top:6px;padding-top:6px;border-top:1px dotted var(--rule);font-size:.8125rem;line-height:1.6;color:var(--muted)}
  .dock-foot{margin-top:9px;text-align:center;font-size:.75rem;letter-spacing:.06em;color:var(--muted)}
  @keyframes pop{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
  @media (hover:hover) and (pointer:fine){
    .btn:hover,.map-btn:hover,.btn-inv:hover,.bar-cta:hover{opacity:.9}
    .faq-list summary:hover .q{color:var(--accent-deep)}
    .dock-q[data-key]:hover{border-color:var(--accent)}
    .powered:hover .go{border-bottom-color:var(--ink)}
  }
  @media (prefers-reduced-motion:reduce){
    html{scroll-behavior:auto}
    .js .reveal{opacity:1!important;transform:none!important;transition:none!important}
    .btn,.map-btn,.btn-inv,.bar-cta,.dock,.dock-panel,.dock-btn,.dock-tag,.faq-list summary::after{transition:none!important}
    .faq-a,.dock-bubble{animation:none!important}
    .btn:active,.map-btn:active,.dock-btn:active{transform:none;opacity:.85}
  }
  .js .reveal{opacity:0;transform:translateY(14px);transition:opacity .7s var(--ease) var(--d,0s),transform .7s var(--ease) var(--d,0s)}
  .js .reveal.in{opacity:1;transform:none}
  @media print{.bar,.dock{display:none!important}.wrap{max-width:none;box-shadow:none}.js .reveal{opacity:1!important;transform:none!important}}
`;

/* ── 04 로컬 서비스(클린 오프화이트·딥 슬레이트, 신뢰형) ───────────────────── */
const SERVICE_DESIGN_CSS = `
  :root{
    --paper:#F6F8F8; --band:#E6EEF3; --band-2:#EDF2F5; --ink:#12293A; --body:#33424E; --muted:#4F5F6C;
    --accent:#17456A; --accent-deep:#103451; --on-accent:#F5F8FA; --hair:#D3DDE3; --rule:#BFCED8; --card:#FFFFFF;
    --mono:'IBM Plex Mono',ui-monospace,monospace;
    --sans:'Noto Sans KR','Apple SD Gothic Neo',system-ui,sans-serif;
    --pad:22px; --ease:cubic-bezier(.23,1,.32,1);
  }
  *{box-sizing:border-box;-webkit-text-size-adjust:100%}
  html{background:var(--paper);scroll-behavior:smooth;-webkit-tap-highlight-color:transparent}
  body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--sans);font-size:1rem;line-height:1.75;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
  a{color:inherit}
  ::selection{background:var(--accent);color:var(--on-accent)}
  a:focus-visible,summary:focus-visible,button:focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:3px}
  .wrap{position:relative;max-width:680px;margin:0 auto;background:var(--paper);overflow-x:clip;min-height:100svh}
  @media (min-width:681px){.wrap{box-shadow:0 0 60px rgba(18,41,58,.10)}}
  @media (max-width:360px){:root{--pad:18px}}
  h1,h2,h3,p,dl,dd,dt,ul,ol,figure,blockquote{margin:0}
  h1,h2,h3{word-break:keep-all;overflow-wrap:anywhere}
  .skip{position:absolute;left:-999px;top:8px;padding:8px 12px;background:var(--ink);color:var(--paper);z-index:99}
  .skip:focus{left:12px}

  /* ── HERO ───────────────────────────────────────────── */
  .hero{padding:0 var(--pad);background:var(--paper)}
  .hero-top{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:18px 0 16px;border-bottom:2px solid var(--ink)}
  .brand{display:flex;align-items:center;gap:10px;min-width:0}
  .brand-mark{flex:none;display:grid;place-items:center;width:34px;height:34px;background:var(--accent);color:var(--on-accent);border-radius:3px;font-weight:600;font-size:.9375rem;letter-spacing:-.02em}
  .brand-name{min-width:0;font-weight:900;font-size:1.0625rem;letter-spacing:-.02em;line-height:1.3;word-break:keep-all;overflow-wrap:anywhere}
  .hero-top .loc{flex:none;max-width:48%;font-family:var(--mono);font-size:.75rem;font-weight:500;letter-spacing:.04em;color:var(--muted);text-align:right;line-height:1.5;word-break:keep-all;overflow-wrap:anywhere}
  .hero-photo{margin:22px calc(-1 * var(--pad)) 0;border-top:1px solid var(--rule);border-bottom:1px solid var(--rule);background:var(--band)}
  .hero-photo img{display:block;width:100%;height:auto;aspect-ratio:16/10;max-height:26svh;object-fit:cover}
  @media (max-height:640px){.hero-photo img{max-height:18svh}}
  .hero-photo + .hero-body{padding-top:44px}
  @media (max-height:640px){.hero-photo + .hero-body{padding-top:22px}}
  .nophoto .hero-photo{display:none}
  .hero-body{padding:44px 0 0}
  .status{display:inline-flex;align-items:center;gap:8px;padding:5px 10px;border:1px solid var(--rule);border-radius:3px;background:var(--card);font-size:.8125rem;font-weight:500;letter-spacing:.01em;color:var(--ink)}
  .status i{display:block;width:8px;height:8px;border-radius:50%;background:var(--accent)}
  h1{margin-top:18px;font-weight:900;font-size:clamp(2rem,9.4vw,3.05rem);line-height:1.24;letter-spacing:-.04em;color:var(--ink);text-wrap:balance}
  h1.long{font-size:clamp(1.55rem,7.2vw,2.3rem);line-height:1.3}
  .hero-promise{margin-top:18px;max-width:30em;font-size:1rem;line-height:1.85;color:var(--body);word-break:keep-all;text-wrap:pretty}
  .hero-cta{display:grid;grid-template-columns:1.3fr 1fr;gap:10px;margin-top:26px}
  .hero-cta.single{grid-template-columns:1fr}
  @media (max-width:330px){.hero-cta{grid-template-columns:1fr}}
  .btn{display:inline-flex;align-items:center;justify-content:center;min-height:54px;padding:0 14px;border-radius:4px;text-decoration:none;font-family:var(--sans);font-weight:700;font-size:1rem;letter-spacing:.01em;line-height:1.25;text-align:center;white-space:nowrap;touch-action:manipulation;-webkit-user-select:none;user-select:none;cursor:pointer;transition:transform .16s var(--ease),opacity .16s var(--ease)}
  .btn:active{transform:scale(.975);opacity:.9}
  .btn-solid{background:var(--accent);color:var(--on-accent);border:1px solid var(--accent)}
  .btn-line{background:var(--card);color:var(--ink);border:1px solid var(--rule);font-weight:500}
  .hero-band{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin-top:32px;border-top:2px solid var(--ink);border-bottom:1px solid var(--rule)}
  .hero-band div{padding:13px 10px 13px 0;min-width:0}
  .hero-band div + div{padding-left:12px;border-left:1px solid var(--hair)}
  .hero-band b{display:block;font-family:var(--mono);font-weight:600;font-size:.75rem;letter-spacing:.08em;color:var(--accent);line-height:1.6}
  .hero-band span{display:block;font-size:.8125rem;font-weight:500;line-height:1.55;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .hero-band.two{grid-template-columns:repeat(2,minmax(0,1fr))}
  .hero-band.one{grid-template-columns:1fr}

  /* ── SECTION FRAME ──────────────────────────────────── */
  .sec{padding:0 var(--pad)}
  .sec-head{padding-top:56px}
  .sec-idx{display:inline-flex;align-items:center;gap:8px;margin-top:10px;font-family:var(--mono);font-weight:600;font-size:.75rem;letter-spacing:.1em;color:var(--accent);text-transform:uppercase}
  .sec-idx::before{content:"";display:block;width:20px;height:2px;background:var(--accent)}
  h2{margin-top:0;font-weight:900;font-size:clamp(1.5rem,6.4vw,1.95rem);line-height:1.3;letter-spacing:-.035em;text-wrap:balance}
  .sec-sub{margin-top:10px;font-size:.9375rem;line-height:1.8;color:var(--muted);word-break:keep-all;text-wrap:pretty}

  /* ── STORY ──────────────────────────────────────────── */
  .pull{margin-top:24px;padding:22px 20px;background:var(--band);border-left:4px solid var(--accent);border-radius:0 4px 4px 0}
  .pull p{font-weight:700;font-size:clamp(1.125rem,5vw,1.375rem);line-height:1.6;letter-spacing:-.025em;color:var(--ink);word-break:keep-all;text-wrap:balance}
  .story-body{margin-top:22px;font-size:.9688rem;line-height:1.9;color:var(--body);word-break:keep-all;text-wrap:pretty}
  .promises{list-style:none;padding:0;margin-top:24px;border-top:1px solid var(--rule)}
  .promises li{display:grid;grid-template-columns:1.75rem minmax(0,1fr);gap:12px;padding:17px 0 16px;border-bottom:1px solid var(--rule)}
  .tick{flex:none;display:grid;place-items:center;width:1.5rem;height:1.5rem;margin-top:2px;border-radius:50%;background:var(--accent);color:var(--on-accent)}
  .tick svg{display:block;width:14px;height:14px}
  .promises h3{font-weight:700;font-size:1.0625rem;line-height:1.45;letter-spacing:-.02em}
  .promises p{margin-top:4px;font-size:.9063rem;line-height:1.78;color:var(--muted);word-break:keep-all;text-wrap:pretty}

  /* ── SERVICES ───────────────────────────────────────── */
  .svc{width:100%;border-collapse:collapse;margin-top:22px;font-variant-numeric:tabular-nums}
  .svc th{padding:0 0 9px;border-bottom:2px solid var(--ink);font-family:var(--mono);font-size:.75rem;font-weight:600;letter-spacing:.08em;color:var(--muted);text-align:left}
  .svc th:last-child,.svc td.pr{text-align:right}
  .svc td{padding:15px 0 14px;border-bottom:1px solid var(--hair);vertical-align:top}
  .svc .nm{font-weight:700;font-size:1rem;line-height:1.45;letter-spacing:-.02em;color:var(--ink);word-break:keep-all}
  .svc .dur{display:block;margin-top:2px;font-size:.8125rem;font-weight:400;color:var(--muted);line-height:1.5}
  .svc .pr{font-family:var(--mono);font-weight:600;font-size:.9375rem;line-height:1.6;color:var(--ink);white-space:nowrap}
  .svc .pr.alt{font-family:var(--sans);font-weight:500;font-size:.875rem;color:var(--muted)}
  .svc .badge{display:inline-block;margin-left:6px;padding:1px 5px;border-radius:3px;background:var(--accent);color:var(--on-accent);font-family:var(--sans);font-size:.75rem;font-weight:700;letter-spacing:.04em;vertical-align:2px}
  .menu-note{margin-top:14px;padding:13px 14px;background:var(--band-2);border:1px solid var(--hair);border-radius:4px;font-size:.875rem;line-height:1.7;color:var(--body);word-break:keep-all}
  .menu-ask{margin-top:14px;padding:22px 16px;background:var(--card);border:1px solid var(--rule);border-radius:4px;font-weight:900;font-size:1.0625rem;line-height:1.6;color:var(--body);text-align:center;word-break:keep-all;text-wrap:pretty}
  .menu-text{margin-top:22px;font-size:.9688rem;line-height:1.85;color:var(--body);word-break:keep-all}

  .subhead{margin-top:38px;display:flex;align-items:baseline;gap:10px}
  .subhead h3{font-weight:900;font-size:1.1875rem;letter-spacing:-.03em;line-height:1.4}
  .subhead span{font-family:var(--mono);font-size:.75rem;font-weight:500;color:var(--muted);letter-spacing:.04em}
  .steps{list-style:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:0;margin-top:14px}
  .steps li{min-width:0;padding:12px 8px 11px;background:var(--card);border:1px solid var(--hair);border-radius:4px}
  .steps .s-n{display:block;font-family:var(--mono);font-weight:600;font-size:.75rem;color:var(--accent);line-height:1.6}
  .steps .s-t{display:block;margin-top:2px;font-size:.8438rem;font-weight:700;line-height:1.4;letter-spacing:-.01em;color:var(--ink);word-break:keep-all}
  @media (max-width:330px){.steps{grid-template-columns:1fr}}

  /* ── FAQ ────────────────────────────────────────────── */
  .faq-list{margin-top:22px}
  .faq-list details{border-bottom:1px solid var(--rule)}
  .faq-list details:first-child{border-top:2px solid var(--ink)}
  .faq-list details:last-child{border-bottom:2px solid var(--ink)}
  .faq-list summary{list-style:none;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:17px 0;cursor:pointer;min-height:48px}
  .faq-list summary::-webkit-details-marker{display:none}
  .q{flex:1;min-width:0;display:flex;gap:10px;font-weight:700;font-size:1.0313rem;line-height:1.5;letter-spacing:-.02em;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .q .qm{flex:none;font-family:var(--mono);font-weight:600;font-size:.875rem;color:var(--accent);line-height:2}
  .faq-list summary::after{content:"";flex:none;position:relative;width:14px;height:14px;margin:7px 2px 0 0;transition:transform .22s var(--ease);background:linear-gradient(var(--accent),var(--accent)) center/14px 2px no-repeat,linear-gradient(var(--accent),var(--accent)) center/2px 14px no-repeat}
  .faq-list details[open] summary::after{background-size:14px 2px,0 0;transform:rotate(180deg)}
  .faq-a{padding:0 0 18px 28px;animation:faqIn .26s var(--ease) both}
  .faq-a p{font-size:.9375rem;line-height:1.85;color:var(--body);word-break:keep-all;text-wrap:pretty}
  @keyframes faqIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}

  /* ── VISIT ──────────────────────────────────────────── */
  .facts{margin-top:22px;border-top:2px solid var(--ink)}
  .facts > div{display:flex;gap:14px;padding:12px 0;border-bottom:1px solid var(--hair)}
  .facts > div:last-child{border-bottom:1px solid var(--rule)}
  .facts dt{flex:none;width:4.4rem;font-size:.75rem;font-weight:600;letter-spacing:.04em;line-height:2.2;color:var(--accent)}
  .facts dd{min-width:0;font-size:.9375rem;line-height:1.75;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .facts dd a{text-decoration:none;border-bottom:1px solid var(--rule);padding-bottom:1px}
  .chips{list-style:none;display:flex;flex-wrap:wrap;gap:8px;padding:0;margin-top:18px}
  .chips li{display:inline-flex;align-items:center;min-height:32px;max-width:100%;padding:5px 12px;border:1px solid var(--rule);border-radius:3px;background:var(--card);font-size:.8125rem;font-weight:500;line-height:1.4;letter-spacing:.01em;color:var(--ink);overflow-wrap:anywhere}
  .map-row{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
  .map-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;border:1px solid var(--rule);border-radius:4px;background:var(--card);color:var(--ink);font-size:.875rem;font-weight:500;letter-spacing:.01em;text-decoration:none;white-space:nowrap;transition:transform .16s var(--ease)}
  .map-btn:active{transform:scale(.975)}
  .invite{margin-top:30px;padding:30px 22px 24px;background:var(--ink);color:var(--paper);text-align:center;border-radius:4px}
  .inv-t{font-weight:900;font-size:clamp(1.25rem,5.4vw,1.5rem);line-height:1.45;letter-spacing:-.03em;word-break:keep-all;text-wrap:balance}
  .inv-s{margin-top:8px;font-size:.875rem;line-height:1.7;color:#C4D3DE;word-break:keep-all;text-wrap:balance}
  .inv-n{margin-top:20px;display:block;font-family:var(--mono);font-weight:600;font-size:1.5rem;letter-spacing:.01em;color:#F5F8FA;text-decoration:none;font-variant-numeric:tabular-nums}
  .btn-inv{margin-top:12px;width:100%;min-height:54px;background:var(--band);color:var(--ink);border:0;border-radius:4px;text-decoration:none;font-weight:900;letter-spacing:.01em;display:inline-flex;align-items:center;justify-content:center}
  .inv-foot{margin-top:10px;font-family:var(--mono);font-size:.75rem;letter-spacing:.04em;color:#9FB6C6;word-break:keep-all}

  /* ── FOOTER ─────────────────────────────────────────── */
  .foot{margin-top:44px;padding:22px var(--pad) 40px;border-top:1px solid var(--rule)}
  .foot-row{display:flex;justify-content:space-between;align-items:baseline;gap:10px 16px;flex-wrap:wrap;font-size:.75rem;letter-spacing:.03em;color:var(--muted)}
  .foot-name{font-weight:900;font-size:.9375rem;letter-spacing:-.01em;color:var(--ink)}
  .powered{display:block;margin-top:20px;padding:12px 0 2px;text-align:center;font-size:.8125rem;font-weight:500;letter-spacing:.01em;color:var(--muted);text-decoration:none;line-height:1.6}
  .powered .abi{font-weight:900;letter-spacing:.04em;color:var(--accent)}
  .powered .go{display:inline-block;color:var(--ink);border-bottom:1px solid var(--rule);padding-bottom:1px}
  @media (max-width:640px){.foot{padding-bottom:calc(112px + env(safe-area-inset-bottom,0px))}}

  /* ── STICKY BAR (mobile) ────────────────────────────── */
  .bar{display:none}
  @media (max-width:640px){
    .bar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:30;max-width:680px;margin:0 auto;align-items:center;justify-content:space-between;gap:12px;padding:9px 14px calc(9px + env(safe-area-inset-bottom,0px));background:rgba(18,41,58,.97);border-top:1px solid var(--ink)}
    .bar-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700;font-size:.9375rem;color:#F5F8FA}
    .bar-cta{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 20px;border-radius:4px;background:var(--band);color:var(--ink);font-size:.9375rem;font-weight:900;text-decoration:none;white-space:nowrap}
  }

  /* ── FLOATING MINI DIRECTOR ─────────────────────────── */
  .dock{position:fixed;z-index:40;right:max(14px,calc((100vw - 680px)/2 + 14px));bottom:calc(76px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;align-items:flex-end;pointer-events:none;opacity:0;visibility:hidden;transform:translateY(10px);transition:opacity .2s var(--ease),transform .2s var(--ease),visibility 0s linear .2s}
  .dock.shown{opacity:1;visibility:visible;transform:none;transition:opacity .2s var(--ease),transform .2s var(--ease),visibility 0s}
  .dock.nobar{bottom:calc(16px + env(safe-area-inset-bottom,0px))}
  @media (min-width:641px){.dock{bottom:20px}.dock.nobar{bottom:20px}}
  .dock-row{display:flex;align-items:center;gap:7px;pointer-events:auto}
  .dock-tag{display:inline-flex;align-items:center;height:28px;padding:0 11px;border-radius:3px;background:var(--card);border:1px solid var(--rule);color:var(--accent-deep);font-size:.75rem;font-weight:700;letter-spacing:.03em;box-shadow:0 6px 16px -12px rgba(18,41,58,.5)}
  .dock.open .dock-tag{opacity:0;transform:translateX(4px);transition:opacity .15s var(--ease)}
  .dock-btn{width:48px;height:48px;flex:0 0 48px;padding:0;border-radius:50%;border:1px solid var(--ink);background:var(--card);color:var(--ink);display:grid;place-items:center;cursor:pointer;box-shadow:0 10px 24px -14px rgba(18,41,58,.55);transition:transform .16s var(--ease)}
  .dock-btn:active{transform:scale(.96)}
  .dock-btn svg{display:block;width:24px;height:24px}
  .dock-panel{width:min(328px,calc(100vw - 28px));max-height:min(68svh,470px);overflow:auto;margin-bottom:10px;padding:14px 14px 12px;background:var(--card);border:1px solid var(--rule);border-radius:8px;box-shadow:0 22px 48px -22px rgba(18,41,58,.55);opacity:0;visibility:hidden;pointer-events:none;transform:translateY(8px);transform-origin:calc(100% - 26px) 100%;transition:opacity .16s var(--ease),transform .16s var(--ease),visibility 0s linear .16s}
  .dock.open .dock-panel{opacity:1;visibility:visible;pointer-events:auto;transform:none;transition:opacity .16s var(--ease),transform .16s var(--ease),visibility 0s}
  .dock-h{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .dock-h p{font-weight:900;font-size:.9375rem;line-height:1.4;letter-spacing:-.02em;color:var(--ink)}
  .dock-close{flex:0 0 36px;width:36px;height:36px;margin-right:-6px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--muted);font-size:1.125rem;line-height:1;cursor:pointer}
  .dock-close:active{background:var(--band)}
  .dock-greet{margin-top:4px;font-size:.8125rem;line-height:1.55;color:var(--muted)}
  .dock-quick{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
  .dock-q{min-height:44px;padding:6px 8px;border-radius:4px;border:1px solid var(--rule);background:var(--paper);color:var(--ink);font-family:var(--sans);font-size:.8438rem;font-weight:700;line-height:1.35;letter-spacing:-.01em;display:inline-flex;align-items:center;justify-content:center;text-align:center;text-decoration:none;cursor:pointer;word-break:keep-all;touch-action:manipulation}
  .dock-q:active{transform:scale(.975)}
  .dock-q[aria-pressed="true"]{background:var(--band);border-color:var(--accent);color:var(--accent-deep)}
  .dock-q.call{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}
  .dock-bubble{margin-top:10px;padding:11px 12px 12px;border:1px solid var(--hair);border-left:4px solid var(--accent);border-radius:0 4px 4px 0;background:var(--paper);animation:pop .16s var(--ease) both}
  .dock-bubble[hidden]{display:none}
  .dock-bubble .lead{margin-bottom:5px;font-family:var(--mono);font-size:.75rem;font-weight:600;letter-spacing:.06em;color:var(--accent)}
  .dock-bubble .row{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:4px 0;font-size:.875rem;line-height:1.5;color:var(--ink);font-variant-numeric:tabular-nums}
  .dock-bubble .row + .row{border-top:1px dotted var(--rule)}
  .dock-bubble .row span{min-width:0;overflow-wrap:anywhere}
  .dock-bubble .row b{flex:none;white-space:nowrap;text-align:right;font-family:var(--mono);font-weight:600}
  .dock-bubble .big{font-size:1.0313rem;font-weight:900;line-height:1.45;letter-spacing:-.02em;word-break:keep-all;overflow-wrap:anywhere}
  .dock-bubble .sub{margin-top:6px;padding-top:6px;border-top:1px dotted var(--rule);font-size:.8125rem;line-height:1.55;color:var(--muted)}
  .dock-foot{margin-top:9px;text-align:center;font-size:.75rem;letter-spacing:.04em;color:var(--muted)}
  @keyframes pop{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
  @media (hover:hover) and (pointer:fine){
    .btn:hover,.map-btn:hover,.btn-inv:hover,.bar-cta:hover{opacity:.92}
    .faq-list summary:hover .q{color:var(--accent-deep)}
    .dock-q[data-key]:hover{border-color:var(--accent)}
    .powered:hover .go{border-bottom-color:var(--ink)}
  }
  @media (prefers-reduced-motion:reduce){
    html{scroll-behavior:auto}
    .js .reveal{opacity:1!important;transform:none!important;transition:none!important}
    .btn,.map-btn,.btn-inv,.bar-cta,.dock,.dock-panel,.dock-btn,.dock-tag,.faq-list summary::after{transition:none!important}
    .faq-a,.dock-bubble{animation:none!important}
    .btn:active,.map-btn:active,.dock-btn:active{transform:none;opacity:.85}
  }
  .js .reveal{opacity:0;transform:translateY(14px);transition:opacity .7s var(--ease) var(--d,0s),transform .7s var(--ease) var(--d,0s)}
  .js .reveal.in{opacity:1;transform:none}
  @media print{.bar,.dock{display:none!important}.wrap{max-width:none;box-shadow:none}.js .reveal{opacity:1!important;transform:none!important}}
`;

/** 업종별 디자인 계열 — 01 soup / 02 bakery / 03 beauty / 04 service */
export type SalesDesign = 'soup' | 'bakery' | 'beauty' | 'service';

export const SALES_DESIGN_CSS: Record<SalesDesign, string> = {
  soup: SOUP_CSS,
  bakery: BAKERY_DESIGN_CSS,
  beauty: BEAUTY_DESIGN_CSS,
  service: SERVICE_DESIGN_CSS,
};

/* 예전 이름 — 다른 모듈이 직접 import 하는 경우를 위해 남긴다. */
export const BAKERY_CSS = SALES_DESIGN_CSS.bakery;
export const BEAUTY_CSS = SALES_DESIGN_CSS.beauty;
export const BOUTIQUE_CSS = SALES_DESIGN_CSS.soup;
export const SERVICE_CSS = SALES_DESIGN_CSS.service;
