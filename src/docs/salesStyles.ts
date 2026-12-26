/**
 * ABI 손님용 광고페이지 v6.2 — 4종 에디토리얼 5단락 랜딩페이지 스타일시트.
 *
 * v6.2: 승인된 `work/abi-landing-v3/bakery.html` 의 5단락 랜딩 뼈대를 4업종이
 * 그대로 나눠 쓰고, 업종 고유의 아이덴티티(히어로)만 따로 얹는다.
 *
 *   store   → 01 bakery    종이·에스프레소, 풀블리드 아침 사진 + 세리프 타이틀 밴드
 *   pro     → 02 beauty    로즈·모브, 비대칭 매거진 커버 + 세로 MENU 레일 + 아치 사진
 *   teacher → 03 boutique  화이트 갤러리, 센터 마스트헤드 + 매트 플레이트
 *   b2b     → 04 service   슬레이트·스틸, 다크 헤더 + 신뢰 배지 + 16:10 사진 밴드
 *
 * 공통 뼈대(BASE_LANDING_CSS)는 v3 bakery.html 의 승인된 값을 그대로 옮겼다.
 */

/** v3 bakery.html 에서 승인된 5단락 공통 CSS — 색·서체·버튼 모양은 업종 변수로 받는다. */
const BASE_LANDING_CSS = `
  /* v6.2 — Emil/mobile-native: 탭 하이라이트 제거 · UI 전용 강한 ease-out 토큰 */
  :root{--ease-out:cubic-bezier(0.23,1,0.32,1)}
  *{box-sizing:border-box;-webkit-text-size-adjust:100%}
  html,body{margin:0;padding:0}
  html{background:var(--paper);scroll-behavior:smooth;-webkit-tap-highlight-color:transparent;scrollbar-color:var(--hair) var(--paper)}
  body{background:var(--paper);color:var(--ink);font-family:'Noto Sans KR','Apple SD Gothic Neo',system-ui,sans-serif;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
  a{color:inherit}
  img{max-width:100%}
  ::selection{background:var(--accent);color:var(--paper)}
  a:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:2px}
  .page{position:relative;max-width:640px;margin:0 auto;min-height:100vh;min-height:100svh;background:var(--paper);overflow-x:clip}
  @media (min-width:641px){.page{box-shadow:0 0 48px rgba(42,33,24,.09)}}
  .wrap{padding-left:24px;padding-right:24px}

  /* shared editorial type */
  .eyebrow{margin:0;font-size:10px;font-weight:600;letter-spacing:.3em;text-indent:.02em;color:var(--accent);text-transform:uppercase}
  h1,h2,h3{overflow-wrap:anywhere;text-wrap:balance}
  h2{margin:10px 0 0;font-family:var(--serif);font-weight:700;font-size:26px;line-height:1.3;letter-spacing:-.018em;color:var(--ink);word-break:keep-all}
  .sec-sub{margin:8px 0 0;font-size:14px;line-height:1.75;color:var(--muted);word-break:keep-all;overflow-wrap:anywhere}

  /* promise chips + CTA */
  .chips{list-style:none;display:flex;flex-wrap:wrap;gap:8px;margin:20px 0 0;padding:0}
  .chips li{display:inline-flex;align-items:center;min-height:30px;max-width:100%;padding:5px 13px;border:1px solid var(--hair);border-radius:999px;background:var(--chip-bg);font-size:11.5px;font-weight:500;line-height:1.35;letter-spacing:.08em;color:var(--ink);overflow-wrap:anywhere}
  .hero-cta{display:grid;grid-template-columns:1.18fr 1fr;gap:10px;margin-top:22px}
  .hero-cta.single{grid-template-columns:1fr}
  .btn{display:inline-flex;align-items:center;justify-content:center;min-height:52px;border-radius:var(--btn-radius);text-decoration:none;font-size:15px;font-weight:600;letter-spacing:.03em;white-space:nowrap;touch-action:manipulation;-webkit-user-select:none;user-select:none;transition:transform 160ms var(--ease-out),opacity 160ms var(--ease-out)}
  .btn:active{transform:scale(.97);opacity:.92}
  .btn-solid{background:var(--btn-solid-bg);color:var(--btn-solid-ink)}
  .btn-line{border:1px solid var(--btn-line);color:var(--ink);font-weight:500;background:transparent}
  .hero-meta{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin:16px 0 0;font-size:11.5px;letter-spacing:.06em;color:var(--muted);font-variant-numeric:tabular-nums}
  .hero-meta .dot{width:3px;height:3px;border-radius:50%;background:var(--hair)}

  /* 2 · quote strip, story & 3 hairlined promises */
  .pull{margin:0;padding:30px 24px 28px;background:var(--tint);text-align:center}
  .pull-text{margin:0;font-family:var(--serif);font-weight:400;font-size:clamp(19px,5.1vw,22px);line-height:1.7;letter-spacing:-.012em;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .pull-cite{display:block;margin-top:10px;font-style:normal;font-size:11px;font-weight:500;letter-spacing:.2em;color:var(--accent)}
  .story-body{padding-top:34px;padding-bottom:40px}
  .story-p{margin:15px 0 0;font-size:15px;line-height:1.82;color:var(--body);word-break:keep-all;overflow-wrap:anywhere}
  .promises{list-style:none;margin:22px 0 0;padding:0;border-left:1px solid var(--hair)}
  .promises li{padding:14px 0 14px 18px}
  .promises li + li{border-top:1px solid var(--rule)}
  .p-head{display:flex;align-items:baseline;gap:11px}
  .p-no{flex:none;font-family:var(--serif);font-weight:700;font-size:12.5px;letter-spacing:.06em;color:var(--accent);font-variant-numeric:tabular-nums}
  .p-head h3{margin:0;min-width:0;font-family:var(--serif);font-weight:700;font-size:17.5px;line-height:1.45;letter-spacing:-.012em;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .promises li > p{margin:4px 0 0 33px;font-size:13.5px;line-height:1.75;color:var(--muted);word-break:keep-all;overflow-wrap:anywhere}

  /* 3 · 2-col gallery + BEST menu board */
  .menu-sec{border-top:1px solid var(--rule);padding-top:36px;padding-bottom:38px}
  .gallery{display:grid;grid-template-columns:1fr 1fr;gap:11px;margin-top:20px}
  .gallery figure{margin:0;min-width:0}
  .gallery picture{display:block;border-radius:2px;overflow:hidden;background:var(--soft)}
  .gallery img{display:block;width:100%;height:auto;aspect-ratio:4/5;object-fit:cover}
  .gallery figcaption{margin-top:8px;font-family:var(--serif);font-weight:500;font-size:13.5px;line-height:1.4;letter-spacing:-.005em;color:var(--ink);word-break:keep-all}
  .gallery figcaption span{display:block;margin-bottom:3px;font-family:'Noto Sans KR',sans-serif;font-size:9.5px;font-weight:600;letter-spacing:.22em;color:var(--accent)}
  .nophoto .gallery{display:none}
  .board{list-style:none;margin:24px 0 0;padding:0;border-top:1.5px solid var(--ink)}
  .board li{padding:12px 2px 11px;border-bottom:1px solid var(--rule)}
  .board li:last-child{border-bottom:1.5px solid var(--ink)}
  .m-row{display:flex;align-items:baseline}
  .m-nm{flex:0 1 auto;min-width:0;font-family:var(--serif);font-weight:700;font-size:18.5px;line-height:1.4;letter-spacing:-.012em;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .badge{flex:none;align-self:center;margin-left:8px;padding:3px 6px 2px;border-radius:2px;background:var(--accent);color:var(--badge-ink);font-size:9.5px;font-weight:700;letter-spacing:.12em;line-height:1.25}
  .m-dur{flex:none;margin-left:6px;font-size:11px;font-weight:400;letter-spacing:.02em;color:var(--accent);white-space:nowrap}
  .m-dots{flex:1;min-width:14px;height:0;margin:0 10px 5px;border-bottom:1.5px dotted var(--dot-line)}
  .m-pr{flex:none;font-size:17px;font-weight:600;line-height:1.4;letter-spacing:.01em;font-variant-numeric:tabular-nums;color:var(--accent);white-space:nowrap}
  .m-dots{flex:1 1 14px}
  .m-pr.alt{font-weight:600;font-size:13px;letter-spacing:.04em}
  .menu-note{margin:12px 0 0;padding:11px 14px;background:var(--soft);border-left:2px solid var(--accent);border-radius:0 3px 3px 0;font-size:12.5px;line-height:1.7;color:var(--body);word-break:keep-all;overflow-wrap:anywhere}
  .menu-text{margin:18px 0 0;font-size:15px;line-height:1.82;color:var(--body);word-break:keep-all;overflow-wrap:anywhere}

  /* 4 · FAQ accordion (native details, zero JS) */
  .faq{background:var(--faq-bg);border-top:1px solid var(--rule);padding-top:36px;padding-bottom:34px}
  .faq-list{margin-top:18px}
  .faq-list details{border-bottom:1px solid var(--rule)}
  .faq-list details:first-child{border-top:1.5px solid var(--ink)}
  .faq-list details:last-child{border-bottom:1.5px solid var(--ink)}
  .faq-list summary{list-style:none;display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:15px 0;cursor:pointer;font-family:var(--serif);font-weight:700;font-size:16.5px;line-height:1.5;letter-spacing:-.01em;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .faq-list summary::-webkit-details-marker{display:none}
  .faq-list summary .q{flex:none;color:var(--accent);font-weight:700}
  .faq-list summary .qt{flex:1;min-width:0}
  .faq-list summary::after{content:"+";flex:none;font-family:'Noto Sans KR',sans-serif;font-weight:300;font-size:21px;line-height:1.15;color:var(--accent);transition:transform 160ms var(--ease-out)}
  .faq-list details[open] summary::after{transform:rotate(45deg)}
  .faq-a{padding:0 0 16px}
  .faq-a p{margin:0;font-size:14px;line-height:1.8;color:var(--body);word-break:keep-all;overflow-wrap:anywhere}
  .faq-a .a{font-family:var(--serif);font-weight:700;color:var(--accent)}

  /* 5 · visit facts, map buttons, closing invite card */
  .visit{border-top:1px solid var(--rule);padding-top:36px}
  .facts{margin:16px 0 0;border-top:1.5px solid var(--ink)}
  .facts > div{display:flex;gap:16px;padding:11px 2px;border-bottom:1px solid var(--rule)}
  .facts > div:last-child{border-bottom:1.5px solid var(--ink)}
  .facts dt{flex:none;width:58px;font-size:11px;font-weight:600;letter-spacing:.14em;line-height:2.15;color:var(--accent)}
  .facts dd{margin:0;min-width:0;font-size:15px;line-height:1.85;font-weight:400;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
  .facts dd a{text-decoration:none;border-bottom:1px solid var(--hair);padding-bottom:1px;text-underline-offset:3px}
  .map-row{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
  .map-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;border:1px solid var(--hair);border-radius:var(--btn-radius);background:var(--map-bg);color:var(--ink);font-size:14px;font-weight:500;letter-spacing:.03em;text-decoration:none;white-space:nowrap;touch-action:manipulation;-webkit-user-select:none;user-select:none;transition:transform 160ms var(--ease-out),opacity 160ms var(--ease-out)}
  .map-btn:active{transform:scale(.97);opacity:.92}
  .invite{margin-top:24px;padding:28px 24px 24px;border-radius:4px;background:var(--invite-bg);text-align:center}
  .inv-sub{margin:0;font-size:10px;font-weight:600;letter-spacing:.28em;color:var(--invite-sub);text-transform:uppercase}
  .inv-title{margin:10px 0 0;font-family:var(--serif);font-weight:400;font-size:22px;line-height:1.65;letter-spacing:-.012em;color:var(--invite-ink);word-break:keep-all;overflow-wrap:anywhere}
  .inv-cta{display:flex;align-items:center;justify-content:center;min-height:52px;margin-top:20px;border-radius:var(--btn-radius);background:var(--invite-cta-bg);color:var(--invite-cta-ink);font-size:15px;font-weight:600;letter-spacing:.02em;text-decoration:none;white-space:nowrap;font-variant-numeric:tabular-nums;touch-action:manipulation;-webkit-user-select:none;user-select:none;transition:transform 160ms var(--ease-out),opacity 160ms var(--ease-out)}
  .inv-cta:active{transform:scale(.97);opacity:.92}

  /* footer */
  .foot{margin-top:38px;padding:24px 24px 40px;border-top:1px solid var(--rule)}
  .foot-row{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:11px;letter-spacing:.12em;color:var(--muted)}
  .foot-name{font-family:var(--serif);font-weight:500;font-size:13px;letter-spacing:.04em;color:var(--ink)}
  .powered{display:block;margin-top:18px;padding-bottom:2px;text-align:center;font-size:11px;font-weight:500;letter-spacing:.16em;color:var(--muted);text-decoration:none}
  .powered .abi{font-weight:700;letter-spacing:.12em;color:var(--accent)}

  /* slim sticky bottom bar (mobile) */
  .bar{display:none}
  @media (max-width:640px){
    .foot{padding-bottom:calc(106px + env(safe-area-inset-bottom, 0px))}
    .bar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:30;max-width:640px;margin:0 auto;align-items:center;justify-content:space-between;gap:12px;padding:8px 14px calc(8px + env(safe-area-inset-bottom, 0px));background:var(--bar-bg);border-top:1px solid var(--rule);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
    .bar-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-left:4px;font-family:var(--serif);font-weight:500;font-size:14px;color:var(--bar-ink)}
    .bar-cta{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 22px;border-radius:var(--btn-radius);background:var(--btn-solid-bg);color:var(--btn-solid-ink);font-size:14px;font-weight:600;letter-spacing:.02em;text-decoration:none;touch-action:manipulation;-webkit-user-select:none;user-select:none;transition:transform 160ms var(--ease-out),opacity 160ms var(--ease-out)}
    .bar-cta:active{transform:scale(.97);opacity:.92}
  }
  /* v6.2 — 손가락에 붙는 호버는 (hover:hover)+(pointer:fine) 에서만. 터치엔 :active 로만 반응한다. */
  @media (hover:hover) and (pointer:fine){
    .btn:hover,.map-btn:hover,.inv-cta:hover,.bar-cta:hover{opacity:.9}
    .faq-list summary:hover .qt{color:var(--accent)}
    .powered:hover .abi{text-decoration:underline;text-underline-offset:3px}
  }
  @media (prefers-reduced-motion:reduce){
    html{scroll-behavior:auto}
    .btn,.map-btn,.inv-cta,.bar-cta,.faq-list summary::after{transition:none}
    .btn:active,.map-btn:active,.inv-cta:active,.bar-cta:active{transform:none;opacity:.85}
  }
  @media print{.bar{display:none!important}.page{max-width:none;box-shadow:none}}
`;

/* ── 01 베이커리 · 음식 (store → bakery) — 승인된 v3 bakery.html 그대로 ── */
const BAKERY_TONE_CSS = `
  :root{
    --paper:#FAF6EE;--ink:#2A2118;--accent:#6E4427;--muted:#5E5042;--body:#473B2F;
    --rule:#DDD3C4;--hair:#CFC0A9;--soft:#F1E8D8;--tint:#F3ECE0;--faq-bg:#F7F1E7;
    --chip-bg:#FBF8F1;--btn-solid-bg:#2A2118;--btn-solid-ink:#FAF6EE;--btn-line:#B5A288;--btn-radius:3px;
    --badge-ink:#FAF6EE;--dot-line:#B7A58E;--map-bg:#FBF8F1;
    --invite-bg:#2A2118;--invite-sub:#D8C6AC;--invite-ink:#FAF6EE;--invite-cta-bg:#FAF6EE;--invite-cta-ink:#2A2118;
    --bar-bg:rgba(250,246,238,.95);--bar-ink:#2A2118;
    --serif:'Gowun Batang','Noto Serif KR',serif;
  }
  .hero-photo{margin:0}
  .hero-photo picture{display:block}
  .hero-photo img{display:block;width:100%;height:44vh;min-height:330px;max-height:400px;object-fit:cover;object-position:50% 58%}
  .nophoto .hero-photo{display:none}
  /* v6.2.2 — 본인 사진 + 글자형 히어로: 작은 강조 헤어라인으로 매스트해드처럼 시작한다 */
  .nophoto .hero-copy{padding-top:44px}
  .nophoto .hero-copy::before{content:"";display:block;width:34px;height:1px;margin-bottom:20px;background:var(--accent)}
  .hero-copy{padding:30px 24px 28px;border-bottom:1px solid var(--rule)}
  .hero-copy h1{margin:14px 0 0;font-family:var(--serif);font-weight:700;font-size:clamp(36px,10.2vw,48px);line-height:1.14;letter-spacing:-.02em;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere;text-wrap:balance}
  .hero-sub{margin:13px 0 0;font-size:15.5px;line-height:1.75;font-weight:400;color:var(--muted);word-break:keep-all;overflow-wrap:anywhere}
`;

/* ── 02 뷰티 · 살롱 (pro → beauty) — 비대칭 매거진 커버 + 아치 사진 ── */
const BEAUTY_TONE_CSS = `
  :root{
    --paper:#FBF8F6;--ink:#2D2322;--accent:#7A5651;--muted:#6E5A58;--body:#3D3231;
    --rule:#E6DCD8;--hair:#E6DCD8;--soft:#F5EFEC;--tint:#F5EFEC;--faq-bg:#F8F2F0;
    --chip-bg:#FFFDFC;--btn-solid-bg:#7A5651;--btn-solid-ink:#FBF8F6;--btn-line:#D9C7C2;--btn-radius:999px;
    --badge-ink:#FBF8F6;--dot-line:#D3BDB8;--map-bg:#FFFDFC;
    --invite-bg:#3A2A2C;--invite-sub:#D8BFBB;--invite-ink:#FBF8F6;--invite-cta-bg:#FBF8F6;--invite-cta-ink:#3A2A2C;
    --bar-bg:rgba(251,248,246,.95);--bar-ink:#2D2322;
    --serif:'Gowun Batang','Noto Serif KR',serif;
  }
  .page{max-width:600px}
  .cover{display:grid;grid-template-columns:52px minmax(0,1fr);gap:12px;padding:20px 22px 0 16px}
  .rail{display:flex;flex-direction:column;align-items:center;gap:14px;padding-top:46px}
  .rail-t{writing-mode:vertical-rl;font-family:'Cormorant Garamond',serif;font-weight:500;font-size:11px;letter-spacing:.34em;color:var(--accent);text-transform:uppercase}
  .rail-t.ko{font-family:'Noto Sans KR',sans-serif;font-size:10px;font-weight:500;letter-spacing:.3em}
  .rail-line{flex:1 1 auto;width:1px;min-height:52px;background:var(--hair)}
  .kicker{margin:2px 0 14px;font-size:10.5px;font-weight:500;letter-spacing:.22em;color:var(--accent)}
  .arch{position:relative;margin:0;overflow:hidden;border-radius:999px 999px 0 0;background:var(--soft);border:1px solid var(--hair)}
  .arch picture{display:block}
  .arch img{display:block;width:100%;height:auto;aspect-ratio:3/4;object-fit:cover}
  .arch-mark{display:none}
  .nophoto .arch{display:flex;align-items:center;justify-content:flex-start;aspect-ratio:auto;border:0;border-radius:0;background:transparent;overflow:visible;padding:2px 0 0}
  .nophoto .arch picture{display:none}
  .nophoto .arch-mark{display:grid;place-items:center;width:56px;height:56px;border:1px solid var(--accent);border-radius:50%;font-family:var(--serif);font-weight:700;font-size:24px;line-height:1;color:var(--accent)}
  .nophoto .arch-col h1{margin-top:18px}
  .arch-col h1{margin:24px 0 0;font-family:var(--serif);font-weight:700;font-size:clamp(30px,8.4vw,42px);line-height:1.24;letter-spacing:-.01em;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere;text-wrap:balance}
  .arch-col .hero-sub{margin:10px 0 0;font-size:14.5px;line-height:1.7;font-weight:400;letter-spacing:.01em;color:var(--accent);word-break:keep-all;overflow-wrap:anywhere}
  .arch-col .chips li{background:transparent}
  .cover-end{border-bottom:1px solid var(--rule)}
  .arch-col{padding-bottom:28px}
  .menu-sec{padding-top:34px}
  .faq-list summary .q{font-style:italic}
  @media (min-width:641px){.cover{grid-template-columns:52px minmax(0,420px);justify-content:center}}
  @media (max-width:640px){.bar{max-width:600px}}
`;

/* ── 03 부티크 · 공방 (teacher → boutique) — 화이트 갤러리 매트 플레이트 ── */
const BOUTIQUE_TONE_CSS = `
  :root{
    --paper:#FFFFFF;--ink:#1C1C1B;--accent:#5E5A4C;--muted:#6B675D;--body:#3E3B34;
    --rule:#E7E3DA;--hair:#E7E3DA;--soft:#F3F1ED;--tint:#F3F1ED;--faq-bg:#FAF9F6;
    --chip-bg:#FFFFFF;--btn-solid-bg:#1C1C1B;--btn-solid-ink:#FFFFFF;--btn-line:#CFC9BC;--btn-radius:0px;
    --badge-ink:#FFFFFF;--dot-line:#C9C3B5;--map-bg:#FFFFFF;
    --invite-bg:#1C1C1B;--invite-sub:#C9C3B5;--invite-ink:#FFFFFF;--invite-cta-bg:#FFFFFF;--invite-cta-ink:#1C1C1B;
    --bar-bg:rgba(255,255,255,.96);--bar-ink:#1C1C1B;
    --serif:'Noto Serif KR','Libre Baskerville',serif;
  }
  .mast{padding:46px 24px 0;text-align:center}
  .kind{margin:0;font-size:10px;font-weight:500;letter-spacing:.34em;text-indent:.34em;color:var(--accent);text-transform:uppercase}
  .brand{margin:16px 0 20px;font-family:var(--serif);font-weight:600;font-size:clamp(26px,7.2vw,36px);line-height:1.3;letter-spacing:.1em;text-indent:.1em;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere;text-wrap:balance}
  .m-rule{display:flex;align-items:center;justify-content:center;gap:12px}
  .m-rule span{display:block;width:96px;height:1px;background:var(--hair)}
  .m-rule i{display:block;width:4px;height:4px;background:var(--accent);transform:rotate(45deg)}
  .plate{margin:30px 22px 0}
  .mat{background:#fff;border:1px solid var(--hair);padding:12px;box-shadow:0 30px 50px -44px rgba(28,28,27,.4)}
  .mat picture{display:block}
  .mat img{display:block;width:100%;height:auto;aspect-ratio:4/3;object-fit:cover}
  .plate-fallback{display:none}
  .pf-initial{display:grid;place-items:center;width:96px;height:96px;border:1px solid var(--accent);border-radius:50%;font-family:var(--serif);font-weight:600;font-size:36px;line-height:1;color:var(--accent)}
  .nophoto .mat picture{display:none}
  .nophoto .plate{margin:20px 24px 0}
  .nophoto .mat{border:0;padding:0;background:transparent;box-shadow:none}
  .nophoto .plate-fallback{display:flex;align-items:center;justify-content:center}
  .nophoto .pf-initial{display:grid;place-items:center;width:58px;height:58px;border:1px solid var(--accent);border-radius:50%;font-family:var(--serif);font-weight:600;font-size:24px;line-height:1;color:var(--accent)}
  .plate figcaption{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:12px 2px 0;font-family:'Libre Baskerville',serif;font-size:9.5px;letter-spacing:.24em;color:var(--accent);text-transform:uppercase}
  .nophoto .plate figcaption{display:none}
  .hero-copy{padding:26px 24px 28px;border-bottom:1px solid var(--rule);text-align:center}
  .hero-copy .hero-sub{margin:0 auto;max-width:22em;font-family:var(--serif);font-size:15.5px;line-height:1.8;color:var(--muted);word-break:keep-all;overflow-wrap:anywhere}
  .hero-copy .chips{justify-content:center}
  .hero-copy .hero-cta{text-align:left}
  .hero-copy .hero-meta{justify-content:center}
`;

/* ── 04 로컬 서비스 · 전문직 (b2b → service) — 다크 슬레이트 헤더 + 신뢰 배지 ── */
const SERVICE_TONE_CSS = `
  :root{
    --paper:#F8FAFC;--ink:#14212E;--accent:#1D608B;--muted:#475569;--body:#334155;
    --rule:#CBD5E1;--hair:#CBD5E1;--soft:#EAF2F8;--tint:#EAF2F8;--faq-bg:#FFFFFF;
    --chip-bg:#EAF2F8;--btn-solid-bg:#1D608B;--btn-solid-ink:#FFFFFF;--btn-line:#94B8D2;--btn-radius:4px;
    --badge-ink:#FFFFFF;--dot-line:#9DB9CE;--map-bg:#FFFFFF;
    --invite-bg:#14212E;--invite-sub:#7FA3BC;--invite-ink:#FFFFFF;--invite-cta-bg:#FFFFFF;--invite-cta-ink:#14212E;
    --bar-bg:rgba(20,33,46,.97);--bar-ink:#FFFFFF;
    --serif:'Noto Sans KR',sans-serif;
  }
  .head{background:var(--ink);color:#fff;border-top:5px solid var(--accent);padding:20px 22px 28px}
  .head-top{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
  .head-kind{margin:0;font-size:11px;font-weight:500;letter-spacing:.16em;color:#9CC3DE}
  .head-en{margin:0;font-size:9.5px;font-weight:700;letter-spacing:.26em;color:#7FA3BC;text-transform:uppercase}
  .head h1{margin:24px 0 0;font-size:clamp(32px,9vw,46px);font-weight:900;line-height:1.16;letter-spacing:-.035em;color:#fff;word-break:keep-all;overflow-wrap:anywhere;text-wrap:balance}
  .head .hero-sub{margin:12px 0 0;font-size:15px;line-height:1.7;font-weight:400;letter-spacing:-.005em;color:#C9D8E5;word-break:keep-all;overflow-wrap:anywhere}
  .head .chips{gap:8px;margin-top:22px}
  .head .chips li{min-height:32px;border:1px solid rgba(156,195,222,.42);border-radius:2px;background:rgba(29,96,139,.5);color:#EAF2F8;font-size:12px;font-weight:600;letter-spacing:.01em;padding:0 12px 0 24px;position:relative}
  .head .chips li::before{content:'';position:absolute;left:11px;top:50%;width:5px;height:5px;margin-top:-2.5px;border-radius:50%;background:#7FC0E8}
  .head .btn-solid{background:#FFFFFF;color:var(--ink)}
  .head .btn-line{border-color:rgba(156,195,222,.6);color:#EAF2F8}
  .head .hero-meta{color:#A9BDCE}
  .head .hero-meta .dot{background:#4E7EA1}
  .band{margin:0}
  .band picture{display:block}
  .band img{display:block;width:100%;height:auto;aspect-ratio:16/10;object-fit:cover;object-position:50% 55%}
  .nophoto .band{display:none}
  .sec-head{display:flex;align-items:baseline;gap:10px;padding-bottom:11px;border-bottom:2px solid var(--ink)}
  .sec-head h2{margin:0;font-family:var(--serif);font-size:18px;font-weight:700;line-height:1.3;letter-spacing:-.02em;color:var(--ink)}
  .sec-idx{flex:none;font-size:11.5px;font-weight:700;letter-spacing:.04em;color:var(--accent);font-variant-numeric:tabular-nums}
  .sec-en{margin-left:auto;font-size:9.5px;font-weight:700;letter-spacing:.22em;color:var(--muted);text-transform:uppercase}
  .svc{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;margin-top:8px}
  .svc th{padding:12px 0 10px;border-bottom:1px solid var(--rule);font-size:9.5px;font-weight:700;letter-spacing:.14em;color:var(--muted);text-align:left;white-space:nowrap}
  .svc th:first-child,.svc td.n{width:34px}
  .svc th:last-child,.svc td.pr{text-align:right}
  .svc td{padding:15px 0;border-bottom:1px solid var(--rule);vertical-align:top}
  .svc td.n{font-size:11.5px;font-weight:700;color:var(--accent);letter-spacing:.04em;padding-top:18px}
  .svc td.nm{font-size:15px;font-weight:600;line-height:1.5;letter-spacing:-.015em;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .svc .dur{display:block;margin-top:2px;font-size:11px;font-weight:500;letter-spacing:.02em;color:var(--muted)}
  .svc td.pr{font-size:15px;font-weight:700;line-height:1.5;color:var(--ink);white-space:nowrap}
  .svc td.pr.alt{font-size:13px;font-weight:600;color:var(--accent);padding-top:17px}
  .svc .badge{margin-left:6px;vertical-align:2px}
  .steps{list-style:none;display:flex;margin:16px 0 0;padding:0;border:1px solid var(--rule);background:#fff}
  .steps li{position:relative;flex:1 1 0;display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 2px 13px}
  .steps li + li{border-left:1px solid var(--rule)}
  .steps li:not(:last-child)::after{content:'';position:absolute;right:-4.5px;top:50%;width:8px;height:8px;margin-top:-4px;border-top:1.5px solid var(--rule);border-right:1.5px solid var(--rule);transform:rotate(45deg);background:#fff}
  .steps .s-n{display:grid;place-items:center;width:21px;height:21px;background:var(--accent);color:#fff;font-size:10.5px;font-weight:700;line-height:1}
  .steps .s-t{font-size:12.5px;font-weight:600;line-height:1.2;letter-spacing:-.01em;color:var(--ink);white-space:nowrap}
  .subsec{margin-top:32px}
  .menu-sec .gallery{margin-top:22px}
  .promises li > p{margin-left:33px}
`;

/* ── v6.2.1 버튼형 미니 영업본부장 — 4업종 공통 (업종 CSS 변수를 그대로 물려받는다) ── */
const MINI_DIRECTOR_CSS = `
  /* ============ v6.2.1 · 버튼형 미니 영업본부장 (고정 위젯) ============
     · 닫힘: 48px 원형 아바타 버튼 + 작은 \`문의\` 칩 (점멸·맥박 없음)
     · v6.2.2 — 첫 화면(스크롤 0)에서는 히어로 버튼을 가리지 않도록 숨겨 두고,
       스크롤을 내리면(>110px) 슬쩍 올라온다(.shown). 패널이 열려 있으면 계속 보인다.
     · 열림: 위로 뜨는 종이 팝오버 — 등록된 가게 정보 즉답 + 전화 걸기
     · AI 호출 0 · 네트워크 요청 0 — 답변은 페이지에 이미 있는 사장님 데이터만 사용 */
  .abi-dock{
    position:fixed;z-index:40;
    right:max(16px, calc((100vw - 640px) / 2 + 16px));
    bottom:calc(74px + env(safe-area-inset-bottom, 0px));
    display:flex;flex-direction:column;align-items:flex-end;
    pointer-events:none;font-family:'Noto Sans KR','Apple SD Gothic Neo',system-ui,sans-serif;
    opacity:0;visibility:hidden;transform:translateY(10px);
    transition:opacity .2s cubic-bezier(.23,1,.32,1), transform .2s cubic-bezier(.23,1,.32,1), visibility 0s linear .2s;
  }
  .abi-dock.shown{opacity:1;visibility:visible;transform:none;transition:opacity .2s cubic-bezier(.23,1,.32,1), transform .2s cubic-bezier(.23,1,.32,1), visibility 0s}
  .abi-dock.abi-nobar{bottom:calc(16px + env(safe-area-inset-bottom, 0px))}
  @media print{.abi-dock{opacity:1!important;visibility:visible!important;transform:none!important}}
  .abi-trigger-row{display:flex;align-items:center;gap:6px;pointer-events:auto}
  .abi-chip{
    display:inline-flex;align-items:center;height:26px;padding:0 10px;border-radius:999px;
    background:var(--chip-bg);border:1px solid var(--hair);color:var(--accent);
    font-size:12px;font-weight:700;letter-spacing:.04em;
    box-shadow:0 6px 16px -12px rgba(42,33,24,.4);
    transition:opacity .16s cubic-bezier(.23,1,.32,1), transform .16s cubic-bezier(.23,1,.32,1);
  }
  .abi-dock.open .abi-chip{opacity:0;transform:translateX(6px)}
  .abi-trigger{
    width:48px;height:48px;padding:0;border-radius:50%;border:1px solid var(--hair);
    background:var(--chip-bg);overflow:hidden;cursor:pointer;display:block;flex:0 0 48px;
    box-shadow:0 10px 24px -14px rgba(42,33,24,.5);
    transition:transform .16s cubic-bezier(.23,1,.32,1), box-shadow .16s;
  }
  .abi-trigger:active{transform:scale(.97)}
  .abi-face{display:block;width:100%;height:100%;border-radius:50%;background-image:url("data:image/webp;base64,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");background-size:cover;background-position:center}
  .abi-trigger:focus-visible,.abi-close:focus-visible,.abi-q:focus-visible{outline:2px solid var(--accent);outline-offset:2px}

  .abi-panel{
    width:min(340px, calc(100vw - 32px));
    margin-bottom:10px;padding:12px 14px 12px;
    background:var(--paper);border:1px solid var(--hair);border-radius:16px;
    box-shadow:0 22px 48px -22px rgba(42,33,24,.5), 0 2px 8px rgba(42,33,24,.08);
    opacity:0;visibility:hidden;pointer-events:none;
    transform:translateY(8px) scale(.97);transform-origin:calc(100% - 26px) 100%;
    transition:opacity .16s cubic-bezier(.23,1,.32,1), transform .16s cubic-bezier(.23,1,.32,1), visibility 0s linear .16s;
    text-align:left;
  }
  .abi-dock.open .abi-panel{
    opacity:1;visibility:visible;pointer-events:auto;transform:none;
    transition:opacity .16s cubic-bezier(.23,1,.32,1), transform .16s cubic-bezier(.23,1,.32,1), visibility 0s;
  }
  .abi-head{display:flex;align-items:center;gap:9px}
  .abi-head-avatar{width:36px;height:36px;border:1px solid var(--hair);flex:0 0 36px}
  .abi-title{margin:0;flex:1;min-width:0;font-family:var(--serif);font-weight:700;font-size:15.5px;line-height:1.35;letter-spacing:-.01em;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .abi-close{flex:0 0 40px;width:40px;height:40px;margin-right:-8px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--muted);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:transform .16s cubic-bezier(.23,1,.32,1), background-color .16s}
  .abi-close:active{transform:scale(.97);background:var(--soft)}
  .abi-greet{margin:8px 0 0;font-size:14px;line-height:1.55;color:var(--muted);word-break:keep-all}

  .abi-quick{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:11px}
  .abi-q{
    min-height:44px;padding:0 8px;border-radius:10px;border:1px solid var(--hair);background:var(--chip-bg);
    color:var(--ink);font-family:'Noto Sans KR','Apple SD Gothic Neo',system-ui,sans-serif;font-size:14px;font-weight:600;letter-spacing:-.01em;line-height:1.3;
    display:inline-flex;align-items:center;justify-content:center;text-align:center;text-decoration:none;cursor:pointer;
    word-break:keep-all;touch-action:manipulation;
    transition:transform .16s cubic-bezier(.23,1,.32,1), background-color .15s ease, border-color .15s ease, color .15s ease;
  }
  .abi-q:active{transform:scale(.97)}
  .abi-q[aria-pressed="true"]{background:var(--tint);border-color:var(--accent);color:var(--accent);font-weight:700}
  .abi-q.abi-call{background:var(--btn-solid-bg);border-color:var(--btn-solid-bg);color:var(--btn-solid-ink);font-weight:700}
  .abi-q.abi-call:active{opacity:.9}

  .abi-bubble{margin-top:11px;padding:11px 13px 12px;border-radius:12px 12px 12px 4px;background:var(--chip-bg);border:1px solid var(--rule);animation:abiPop .16s cubic-bezier(.23,1,.32,1) both}
  .abi-bubble[hidden]{display:none}
  @keyframes abiPop{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
  .abi-ans-label{margin:0;font-size:11px;font-weight:700;letter-spacing:.14em;color:var(--accent)}
  .abi-ans-body{margin:5px 0 0;font-size:14.5px;line-height:1.62;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
  .abi-ans-body .row{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:4px 0;font-variant-numeric:tabular-nums}
  .abi-ans-body .row + .row{border-top:1px dotted var(--hair)}
  .abi-ans-body .row span{min-width:0;overflow-wrap:anywhere}
  .abi-ans-body .row b{font-weight:700;white-space:nowrap;text-align:right}
  .abi-ans-body .big{font-size:16.5px;line-height:1.5;font-weight:700;font-variant-numeric:tabular-nums}
  .abi-ans-body .gap{margin-top:7px;padding-top:7px;border-top:1px dotted var(--hair)}
  .abi-foot{margin:10px 0 0;text-align:center;font-size:11.5px;line-height:1.4;letter-spacing:.01em;color:var(--muted)}

  @media (hover:hover) and (pointer:fine){
    .abi-trigger:hover{box-shadow:0 12px 26px -14px rgba(42,33,24,.6)}
    .abi-q[data-answer]:hover{border-color:var(--accent)}
  }
  @media (prefers-reduced-motion: reduce){
    .abi-panel,.abi-chip,.abi-trigger,.abi-q,.abi-close,.abi-dock{transition:none !important}
    .abi-bubble{animation:none !important}
  }
  @media print{.abi-dock{display:none !important}}
`;

export const BAKERY_CSS = `${BASE_LANDING_CSS}${BAKERY_TONE_CSS}${MINI_DIRECTOR_CSS}`;
export const BEAUTY_CSS = `${BASE_LANDING_CSS}${BEAUTY_TONE_CSS}${MINI_DIRECTOR_CSS}`;
export const BOUTIQUE_CSS = `${BASE_LANDING_CSS}${BOUTIQUE_TONE_CSS}${MINI_DIRECTOR_CSS}`;
export const SERVICE_CSS = `${BASE_LANDING_CSS}${SERVICE_TONE_CSS}${MINI_DIRECTOR_CSS}`;
