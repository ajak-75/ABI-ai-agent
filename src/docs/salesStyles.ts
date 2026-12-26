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
  .btn{display:inline-flex;align-items:center;justify-content:center;min-height:52px;border-radius:var(--btn-radius);text-decoration:none;font-size:15px;font-weight:600;letter-spacing:.03em;white-space:nowrap;touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;transition:transform 160ms var(--ease-out),opacity 160ms var(--ease-out)}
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
  .inv-cta{display:flex;align-items:center;justify-content:center;min-height:52px;margin-top:20px;border-radius:var(--btn-radius);background:var(--invite-cta-bg);color:var(--invite-cta-ink);font-size:15px;font-weight:600;letter-spacing:.02em;text-decoration:none;white-space:nowrap;font-variant-numeric:tabular-nums;touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;transition:transform 160ms var(--ease-out),opacity 160ms var(--ease-out)}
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
    .bar-cta{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 22px;border-radius:var(--btn-radius);background:var(--btn-solid-bg);color:var(--btn-solid-ink);font-size:14px;font-weight:600;letter-spacing:.02em;text-decoration:none;touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;transition:transform 160ms var(--ease-out),opacity 160ms var(--ease-out)}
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
  .nophoto .arch{display:flex;align-items:center;justify-content:center;aspect-ratio:3/4}
  .nophoto .arch picture{display:none}
  .nophoto .arch-mark{display:grid;place-items:center;width:108px;height:108px;border:1px solid var(--accent);border-radius:50%;font-family:var(--serif);font-weight:700;font-size:42px;line-height:1;color:var(--accent)}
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
  .nophoto .mat picture{display:none}
  .nophoto .plate-fallback{display:flex;align-items:center;justify-content:center;aspect-ratio:4/3;background:var(--soft)}
  .pf-initial{display:grid;place-items:center;width:96px;height:96px;border:1px solid var(--accent);border-radius:50%;font-family:var(--serif);font-weight:600;font-size:36px;line-height:1;color:var(--accent)}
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

export const BAKERY_CSS = `${BASE_LANDING_CSS}${BAKERY_TONE_CSS}`;
export const BEAUTY_CSS = `${BASE_LANDING_CSS}${BEAUTY_TONE_CSS}`;
export const BOUTIQUE_CSS = `${BASE_LANDING_CSS}${BOUTIQUE_TONE_CSS}`;
export const SERVICE_CSS = `${BASE_LANDING_CSS}${SERVICE_TONE_CSS}`;
