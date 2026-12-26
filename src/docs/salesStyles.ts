/**
 * ABI 손님용 광고페이지 v6.1 — 4종 에디토리얼 아키텍처 스타일시트.
 *
 * `work/abi-customer-pages-v2/build.py`에서 승인된 4종 CSS를 그대로 옮긴 것이다.
 * (bakery=store / beauty=pro / boutique=teacher / service=b2b)
 * 손대지 말고 salesTemplate.ts에서 import해서 쓴다.
 */

export const BAKERY_CSS = `
  :root{--paper:#FAF6EE;--ink:#2A2118;--crust:#6E4427;--muted:#5E5042;--rule:#DDD3C4;--soft:#F1E8D8}
  *{box-sizing:border-box;-webkit-text-size-adjust:100%}
  html,body{margin:0;padding:0}
  html{background:var(--paper)}
  body{background:var(--paper);color:var(--ink);font-family:'Noto Sans KR','Apple SD Gothic Neo',system-ui,sans-serif;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
  a{color:inherit}
  .page{max-width:640px;margin:0 auto;min-height:100vh;background:var(--paper);overflow-x:clip}

  /* 1 — full-bleed natural daylight photograph */
  .lede{margin:0}
  .lede picture{display:block}
  .lede img{display:block;width:100%;height:auto;aspect-ratio:390/420;object-fit:cover;object-position:50% 54%}
  .nophoto .lede{display:none}
  .lede-fallback{display:none}
  .nophoto .lede-fallback{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;height:196px;background:var(--soft);border-bottom:1px solid var(--rule)}
  .nophoto .plate .micro{display:none}
  .lf-top{font-size:11px;font-weight:600;letter-spacing:.36em;text-indent:.36em;color:var(--crust)}
  .lf-line{display:block;width:44px;height:1px;background:var(--crust);opacity:.55}
  .lf-bot{font-family:'Gowun Batang','Noto Serif KR',serif;font-size:14px;letter-spacing:.22em;text-indent:.22em;color:var(--muted)}

  /* 2 — serif title band */
  .plate{padding:32px 24px 28px;border-bottom:1px solid var(--rule)}
  .micro{margin:0;font-size:10px;font-weight:500;letter-spacing:.3em;color:var(--crust);text-transform:uppercase}
  .plate h1{margin:16px 0 0;font-family:'Gowun Batang','Noto Serif KR',serif;font-weight:700;font-size:clamp(33px,9vw,46px);line-height:1.2;letter-spacing:-.015em;color:var(--ink);word-break:keep-all}
  .tagline{margin:14px 0 0;font-size:15px;line-height:1.75;font-weight:400;color:var(--muted);word-break:keep-all;max-width:24em}
  .about{margin:18px 0 0;font-family:'Gowun Batang',serif;font-size:16px;line-height:1.95;color:var(--ink);word-break:keep-all;max-width:30em}

  /* 3 — menu price board with dotted leaders */
  .menu{padding:30px 24px 6px}
  .menu-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:16px}
  .menu-head h2{margin:0;font-family:'Gowun Batang',serif;font-weight:700;font-size:19px;letter-spacing:-.01em;color:var(--ink)}
  .board{list-style:none;margin:0;padding:0;border-top:1.5px solid var(--ink);border-bottom:1.5px solid var(--ink)}
  .board li{display:flex;align-items:baseline;padding:14px 2px}
  .board li + li{border-top:1px solid var(--rule)}
  .m-nm{flex:none;font-family:'Gowun Batang',serif;font-weight:500;font-size:17.5px;line-height:1.4;letter-spacing:-.01em;color:var(--ink);word-break:keep-all}
  .m-dur{margin-left:6px;font-size:11px;font-weight:400;letter-spacing:.02em;color:var(--crust);white-space:nowrap}
  .m-dots{flex:1;min-width:16px;height:1px;margin:0 9px 5px;border-bottom:1.5px dotted #B7A58E}
  .m-pr{flex:none;font-size:15.5px;font-weight:500;line-height:1.4;font-variant-numeric:tabular-nums;color:var(--crust);white-space:nowrap}
  .m-pr.alt{font-weight:600;font-size:13px;letter-spacing:.04em}

  /* optional strengths */
  .sig{padding:6px 24px 4px}
  .sig-list{list-style:none;margin:12px 0 0;padding:0}
  .sig-list li{display:flex;gap:12px;align-items:baseline;padding:12px 0;border-top:1px solid var(--rule)}
  .sig .s-n{flex:none;width:24px;font-size:12px;font-weight:600;letter-spacing:.06em;color:var(--crust);font-variant-numeric:tabular-nums}
  .sig .s-t{font-family:'Gowun Batang',serif;font-size:16px;line-height:1.5;color:var(--ink);word-break:keep-all}

  /* 4 — warm paper quote strip */
  .quote{margin:28px 24px 0;padding:24px 22px 24px 24px;background:var(--soft);border-left:2px solid var(--crust)}
  .quote p{margin:0;font-family:'Gowun Batang',serif;font-weight:400;font-size:clamp(18px,4.9vw,21px);line-height:1.8;letter-spacing:-.01em;color:var(--ink);word-break:keep-all}
  .quote .qm{color:var(--crust);font-weight:700}

  /* 5 — compact info row */
  .info{padding:30px 24px 34px}
  .info dl{margin:0}
  .info dl > div{display:flex;gap:14px;padding:12px 0;border-top:1px solid var(--rule)}
  .info dt{flex:none;width:64px;font-size:11px;font-weight:500;letter-spacing:.14em;line-height:2.05;color:var(--crust)}
  .info dd{margin:0;font-size:15px;line-height:1.8;font-weight:400;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
  .info a{text-decoration:none;border-bottom:1px solid var(--rule);padding-bottom:1px}

  /* footer + sticky bar */
  .foot{padding:26px 24px 36px;border-top:1px solid var(--rule)}
  .foot-row{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:11px;letter-spacing:.12em;color:var(--muted)}
  .foot-name{font-family:'Gowun Batang',serif;font-weight:500;font-size:12.5px;letter-spacing:.04em;color:var(--ink)}
  .powered{display:block;margin-top:18px;padding-bottom:2px;text-align:center;font-size:11px;font-weight:500;letter-spacing:.16em;color:var(--muted);text-decoration:none}
  .powered .abi{font-weight:700;letter-spacing:.12em;color:var(--crust)}
  .bar{display:none}

  @media (min-width:641px){
    .lede img{aspect-ratio:640/430}
  }
  @media (max-width:640px){
    .foot{padding-bottom:calc(96px + env(safe-area-inset-bottom))}
    .bar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:30;max-width:640px;margin:0 auto;align-items:center;justify-content:space-between;gap:12px;padding:8px 14px calc(8px + env(safe-area-inset-bottom));background:rgba(250,246,238,.95);border-top:1px solid var(--rule);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
    .bar-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:'Gowun Batang',serif;font-weight:500;font-size:14px;color:var(--ink);padding-left:4px}
    .bar-cta{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 22px;border-radius:3px;background:var(--ink);color:#FAF6EE;font-size:14px;font-weight:600;letter-spacing:.02em;text-decoration:none}
  }
  @media print{.bar{display:none!important}.page{max-width:none}}
`;

export const BEAUTY_CSS = `
  :root{--paper:#FBF8F6;--ink:#2D2322;--rose:#8B6762;--rose-deep:#7A5651;--hair:#E6DCD8;--soft:#F5EFEC}
  *{box-sizing:border-box;-webkit-text-size-adjust:100%}
  html,body{margin:0;padding:0}
  html{background:var(--paper)}
  body{background:var(--paper);color:var(--ink);font-family:'Noto Sans KR','Apple SD Gothic Neo',system-ui,sans-serif;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
  a{color:inherit}
  .page{max-width:600px;margin:0 auto;min-height:100vh;background:var(--paper);overflow-x:clip}

  /* 1 — asymmetric magazine cover: slim rail + arch portrait */
  .cover{display:grid;grid-template-columns:52px minmax(0,1fr);gap:12px;padding:20px 22px 0 16px}
  .rail{display:flex;flex-direction:column;align-items:center;gap:14px;padding-top:46px}
  .rail-t{writing-mode:vertical-rl;font-family:'Cormorant Garamond',serif;font-weight:500;font-size:11px;letter-spacing:.34em;color:var(--rose-deep);text-transform:uppercase}
  .rail-t.ko{font-family:'Noto Sans KR',sans-serif;font-size:10px;font-weight:500;letter-spacing:.3em}
  .rail-line{flex:1 1 auto;width:1px;min-height:52px;background:var(--hair)}
  .kicker{margin:2px 0 14px;font-size:10.5px;font-weight:500;letter-spacing:.22em;color:var(--rose-deep)}
  .arch{position:relative;margin:0;overflow:hidden;border-radius:999px 999px 0 0;background:var(--soft);border:1px solid var(--hair)}
  .arch picture{display:block}
  .arch img{display:block;width:100%;height:auto;aspect-ratio:3/4;object-fit:cover}
  .arch-mark{display:none}
  .nophoto .arch{display:flex;align-items:center;justify-content:center;aspect-ratio:3/4}
  .nophoto .arch picture{display:none}
  .nophoto .arch-mark{display:grid;place-items:center;width:108px;height:108px;border:1px solid var(--rose);border-radius:50%;font-family:'Gowun Batang',serif;font-weight:700;font-size:42px;line-height:1;color:var(--rose-deep)}
  .arch-col h1{margin:24px 0 0;font-family:'Gowun Batang','Noto Serif KR',serif;font-weight:700;font-size:clamp(30px,8.4vw,42px);line-height:1.24;letter-spacing:-.01em;color:var(--ink);word-break:keep-all}
  .tagline{margin:10px 0 0;font-size:14.5px;line-height:1.7;font-weight:400;letter-spacing:.01em;color:var(--rose-deep);word-break:keep-all}
  .intro{margin:16px 0 0;font-family:'Gowun Batang',serif;font-size:15.5px;line-height:1.95;color:var(--ink);word-break:keep-all}

  /* 2 — numbered treatment list 01 · 02 · 03 */
  .treat{padding:34px 22px 0}
  .treat-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding-bottom:11px;border-bottom:1px solid var(--ink)}
  .treat-head h2{margin:0;font-family:'Gowun Batang',serif;font-weight:700;font-size:17px;letter-spacing:.06em;color:var(--ink)}
  .treat-head .en{font-family:'Cormorant Garamond',serif;font-weight:500;font-size:10.5px;letter-spacing:.3em;color:var(--rose-deep);text-transform:uppercase}
  .treat-list{list-style:none;margin:0;padding:0}
  .treat-list li{display:grid;grid-template-columns:30px minmax(0,1fr) auto;align-items:baseline;gap:10px;padding:20px 0;border-bottom:1px solid var(--hair)}
  .t-no{font-family:'Cormorant Garamond',serif;font-style:italic;font-weight:500;font-size:21px;line-height:1.1;color:var(--rose-deep)}
  .t-nm{font-family:'Gowun Batang',serif;font-weight:500;font-size:18px;line-height:1.4;letter-spacing:-.005em;color:var(--ink);word-break:keep-all}
  .t-dur{display:inline-block;margin-left:6px;font-family:'Noto Sans KR',sans-serif;font-size:11px;font-weight:400;letter-spacing:.03em;color:var(--rose-deep);white-space:nowrap}
  .t-pr{font-family:'Gowun Batang',serif;font-weight:500;font-size:16.5px;line-height:1.4;font-variant-numeric:tabular-nums;color:var(--rose-deep);white-space:nowrap}
  .t-pr.alt{font-size:12.5px;font-weight:600;letter-spacing:.05em}

  /* optional strengths */
  .sig{margin:26px 22px 0;padding-top:20px;border-top:1px solid var(--hair)}
  .sig .en{margin:0;font-family:'Cormorant Garamond',serif;font-size:10.5px;letter-spacing:.3em;color:var(--rose-deep);text-transform:uppercase}
  .sig-list{list-style:none;margin:10px 0 0;padding:0}
  .sig-list li{display:flex;gap:12px;align-items:baseline;padding:10px 0}
  .sig-list .s-n{flex:none;width:26px;font-family:'Cormorant Garamond',serif;font-style:italic;font-size:17px;color:var(--rose-deep)}
  .sig-list .s-t{font-family:'Gowun Batang',serif;font-size:15.5px;line-height:1.6;color:var(--ink);word-break:keep-all}

  /* 3 — quiet booking rule strip */
  .rule{margin:28px 22px 0;padding:17px 12px;border-top:1px solid var(--hair);border-bottom:1px solid var(--hair);text-align:center;font-size:13px;line-height:1.7;font-weight:400;letter-spacing:.02em;color:var(--rose-deep);word-break:keep-all}

  /* 4 — info + slim pill CTA */
  .info{padding:28px 22px 0}
  .info dl{margin:0;display:grid;gap:14px}
  .info dl > div{display:grid;grid-template-columns:56px minmax(0,1fr);gap:12px;align-items:baseline}
  .info dt{font-size:10px;font-weight:500;letter-spacing:.2em;line-height:2.1;color:var(--rose-deep)}
  .info dd{margin:0;font-size:14.5px;line-height:1.75;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
  .info a{text-decoration:none;border-bottom:1px solid var(--hair);padding-bottom:1px}
  .pill{display:flex;align-items:center;justify-content:center;margin:26px auto 0;max-width:300px;min-height:52px;border-radius:999px;background:var(--rose-deep);color:#FBF8F6;font-size:14.5px;font-weight:500;letter-spacing:.06em;text-decoration:none}

  .foot{margin-top:34px;padding:24px 22px 36px;border-top:1px solid var(--hair)}
  .foot-row{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:11px;letter-spacing:.12em;color:var(--rose-deep)}
  .foot-name{font-family:'Gowun Batang',serif;font-weight:500;font-size:12.5px;letter-spacing:.04em;color:var(--ink)}
  .powered{display:block;margin-top:18px;text-align:center;font-family:'Cormorant Garamond',serif;font-weight:500;font-size:12px;letter-spacing:.18em;color:var(--rose-deep);text-decoration:none}
  .powered .abi{font-weight:600;letter-spacing:.12em;color:var(--ink)}
  .bar{display:none}

  @media (min-width:641px){
    .cover{grid-template-columns:52px minmax(0,420px);justify-content:center}
  }
  @media (max-width:640px){
    .foot{padding-bottom:calc(96px + env(safe-area-inset-bottom))}
    .bar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:30;max-width:600px;margin:0 auto;align-items:center;justify-content:space-between;gap:12px;padding:9px 16px calc(9px + env(safe-area-inset-bottom));background:rgba(251,248,246,.95);border-top:1px solid var(--hair);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
    .bar-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:'Gowun Batang',serif;font-weight:500;font-size:14px;color:var(--ink)}
    .bar-cta{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:0 22px;border-radius:999px;background:var(--rose-deep);color:#FBF8F6;font-size:13.5px;font-weight:500;letter-spacing:.05em;text-decoration:none}
  }
  @media print{.bar{display:none!important}.page{max-width:none}}
`;

export const BOUTIQUE_CSS = `
  :root{--paper:#FFFFFF;--stone:#F3F1ED;--ink:#1C1C1B;--moss:#5E5A4C;--muted:#6B675D;--hair:#E7E3DA}
  *{box-sizing:border-box;-webkit-text-size-adjust:100%}
  html,body{margin:0;padding:0}
  html{background:var(--paper)}
  body{background:var(--paper);color:var(--ink);font-family:'Noto Sans KR','Apple SD Gothic Neo',system-ui,sans-serif;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
  a{color:inherit}
  .page{max-width:680px;margin:0 auto;min-height:100vh;background:var(--paper);overflow-x:clip}

  /* 1 — centered masthead + hairline */
  .mast{padding:46px 24px 0;text-align:center}
  .kind{margin:0;font-size:10px;font-weight:500;letter-spacing:.34em;text-indent:.34em;color:var(--moss);text-transform:uppercase}
  .brand{margin:16px 0 20px;font-family:'Noto Serif KR','Libre Baskerville',serif;font-weight:600;font-size:clamp(26px,7.2vw,36px);line-height:1.3;letter-spacing:.14em;text-indent:.14em;color:var(--ink);word-break:keep-all}
  .m-rule{display:flex;align-items:center;justify-content:center;gap:12px}
  .m-rule span{display:block;width:96px;height:1px;background:var(--hair)}
  .m-rule i{display:block;width:4px;height:4px;background:var(--moss);transform:rotate(45deg)}

  /* 2 — gallery-framed plate with museum mat */
  .plate{margin:30px 22px 0}
  .mat{background:#fff;border:1px solid var(--hair);padding:12px;box-shadow:0 30px 50px -44px rgba(28,28,27,.4)}
  .mat picture{display:block}
  .mat img{display:block;width:100%;height:auto;aspect-ratio:4/3;object-fit:cover}
  .plate-fallback{display:none}
  .nophoto .mat picture{display:none}
  .nophoto .plate-fallback{display:flex;align-items:center;justify-content:center;aspect-ratio:4/3;background:var(--stone)}
  .pf-initial{display:grid;place-items:center;width:96px;height:96px;border:1px solid var(--moss);border-radius:50%;font-family:'Noto Serif KR',serif;font-weight:600;font-size:36px;line-height:1;color:var(--moss)}
  .plate figcaption{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:12px 2px 0;font-family:'Libre Baskerville',serif;font-size:9.5px;letter-spacing:.24em;color:var(--moss);text-transform:uppercase}

  /* 3 — 2-column minimalist grid: 소개 / 대표 작품 */
  .cols{display:grid;grid-template-columns:1fr 1fr;gap:26px;margin:34px 24px 0;padding-top:26px;border-top:1px solid var(--hair)}
  .col h2{display:flex;align-items:baseline;gap:8px;margin:0 0 13px;font-family:'Noto Serif KR',serif;font-weight:600;font-size:15px;letter-spacing:.05em;color:var(--ink)}
  .col h2 .en{font-family:'Libre Baskerville',serif;font-weight:400;font-size:8.5px;letter-spacing:.22em;color:var(--moss);text-transform:uppercase}
  .about{margin:0;font-size:13px;line-height:1.95;font-weight:400;color:var(--muted);word-break:keep-all;text-wrap:balance}
  .notes{list-style:none;margin:14px 0 0;padding:0}
  .notes li{margin-top:8px;padding-top:8px;border-top:1px solid var(--hair);font-size:12px;line-height:1.6;color:var(--ink);word-break:keep-all}
  .notes li:first-child{margin-top:0;padding-top:0;border-top:0}
  .works{list-style:none;margin:0;padding:0}
  .works li{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:8px 0;border-bottom:1px solid var(--hair)}
  .works li:first-child{padding-top:0}
  .w-nm{min-width:0;font-size:12.5px;line-height:1.5;font-weight:400;color:var(--ink);word-break:keep-all}
  .w-dur{margin-left:5px;font-size:10px;color:var(--moss);white-space:nowrap}
  .w-pr{flex:none;font-family:'Libre Baskerville','Noto Sans KR',serif;font-size:11px;line-height:1.5;font-variant-numeric:tabular-nums;color:var(--moss);white-space:nowrap}
  .w-pr.alt{font-family:'Noto Sans KR',sans-serif;font-size:10.5px;font-weight:500;letter-spacing:.02em}

  /* 4 — location / hours grid */
  .visit{display:grid;grid-template-columns:1fr 1fr;gap:16px 24px;margin:30px 24px 0;padding-top:24px;border-top:1px solid var(--ink)}
  .v.wide{grid-column:1 / -1}
  .v .k{display:block;margin-bottom:8px;font-family:'Libre Baskerville',serif;font-size:8.5px;letter-spacing:.26em;color:var(--moss)}
  .v p{margin:0;font-size:13.5px;line-height:1.7;font-weight:400;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
  .v a{text-decoration:none;border-bottom:1px solid var(--hair);padding-bottom:2px}

  /* 5 — closing + underlined text CTA */
  .closing{margin:26px 24px 0;text-align:center;font-family:'Noto Serif KR',serif;font-size:15px;line-height:1.85;color:var(--moss);word-break:keep-all}
  .cta-wrap{padding:34px 24px 0;text-align:center}
  .text-cta{display:inline-flex;align-items:baseline;gap:8px;padding-bottom:8px;border-bottom:1px solid var(--ink);font-family:'Noto Serif KR',serif;font-weight:500;font-size:14px;letter-spacing:.12em;color:var(--ink);text-decoration:none}
  .text-cta .arr{font-family:'Noto Sans KR',sans-serif;font-size:13px;letter-spacing:0}

  .foot{margin-top:36px;padding:22px 24px 36px;border-top:1px solid var(--hair)}
  .foot-row{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:11px;letter-spacing:.12em;color:var(--moss)}
  .foot-name{font-family:'Noto Serif KR',serif;font-weight:500;font-size:12.5px;letter-spacing:.05em;color:var(--ink)}
  .powered{display:block;margin-top:18px;text-align:center;font-family:'Libre Baskerville',serif;font-size:11px;letter-spacing:.18em;color:var(--moss);text-decoration:none}
  .powered .abi{font-weight:700;letter-spacing:.12em;color:var(--ink)}
  .bar{display:none}

  @media (max-width:640px){
    .foot{padding-bottom:calc(96px + env(safe-area-inset-bottom))}
    .bar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:30;max-width:680px;margin:0 auto;align-items:center;justify-content:space-between;gap:12px;padding:8px 20px calc(8px + env(safe-area-inset-bottom));background:rgba(255,255,255,.96);border-top:1px solid var(--hair);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
    .bar-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:'Noto Serif KR',serif;font-weight:500;font-size:14px;letter-spacing:.04em;color:var(--ink)}
    .bar-cta{flex:none;display:inline-flex;align-items:center;min-height:44px;border-bottom:1px solid var(--ink);font-family:'Noto Serif KR',serif;font-weight:500;font-size:13px;letter-spacing:.1em;color:var(--ink);text-decoration:none}
  }
  @media print{.bar{display:none!important}.page{max-width:none}}
`;

export const SERVICE_CSS = `
  :root{--bg:#F8FAFC;--ink:#14212E;--steel:#1D608B;--steel-dark:#184E70;--line:#CBD5E1;--muted:#475569;--tint:#EAF2F8}
  *{box-sizing:border-box;-webkit-text-size-adjust:100%}
  html,body{margin:0;padding:0}
  html{background:var(--bg)}
  body{background:var(--bg);color:var(--ink);font-family:'Noto Sans KR','Apple SD Gothic Neo',system-ui,sans-serif;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
  a{color:inherit}
  .page{max-width:640px;margin:0 auto;min-height:100vh;background:var(--bg);overflow-x:clip}

  /* 1 — dark slate-navy header strip with promise badges */
  .head{background:var(--ink);color:#fff;border-top:5px solid var(--steel);padding:20px 22px 28px}
  .head-top{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
  .head-kind{margin:0;font-size:11px;font-weight:500;letter-spacing:.16em;color:#9CC3DE}
  .head-en{margin:0;font-size:9.5px;font-weight:700;letter-spacing:.26em;color:#7FA3BC;text-transform:uppercase}
  .head h1{margin:24px 0 0;font-size:clamp(32px,9vw,46px);font-weight:900;line-height:1.16;letter-spacing:-.035em;color:#fff;word-break:keep-all}
  .head .tagline{margin:12px 0 0;font-size:15px;line-height:1.7;font-weight:400;letter-spacing:-.005em;color:#C9D8E5;word-break:keep-all}
  .head .intro{margin:10px 0 0;font-size:14px;line-height:1.75;color:#A9BDCE;word-break:keep-all}
  .badges{list-style:none;display:flex;flex-wrap:wrap;gap:8px;margin:22px 0 0;padding:0}
  .badges li{display:inline-flex;align-items:center;gap:7px;padding:8px 12px;border:1px solid rgba(156,195,222,.42);background:rgba(29,96,139,.5);color:#EAF2F8;font-size:12px;font-weight:600;line-height:1;letter-spacing:.01em}
  .badges li::before{content:'';width:5px;height:5px;flex:none;border-radius:50%;background:#7FC0E8}

  /* 2 — sunlit interior photo band */
  .band{margin:0}
  .band picture{display:block}
  .band img{display:block;width:100%;height:auto;aspect-ratio:16/10;object-fit:cover;object-position:50% 55%}
  .nophoto .band{display:none}

  /* 3 — factual service table */
  .sec{padding:28px 22px 0}
  .sec-head{display:flex;align-items:baseline;gap:10px;padding-bottom:11px;border-bottom:2px solid var(--ink)}
  .sec-idx{flex:none;font-size:11.5px;font-weight:700;letter-spacing:.04em;color:var(--steel);font-variant-numeric:tabular-nums}
  .sec-head h2{margin:0;font-size:18px;font-weight:700;line-height:1.3;letter-spacing:-.02em;color:var(--ink)}
  .sec-en{margin-left:auto;font-size:9.5px;font-weight:700;letter-spacing:.22em;color:var(--muted);text-transform:uppercase}
  table.svc{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
  .svc th{padding:12px 0 10px;border-bottom:1px solid var(--line);font-size:9.5px;font-weight:700;letter-spacing:.14em;color:var(--muted);text-align:left;white-space:nowrap}
  .svc th:first-child,.svc td.n{width:34px}
  .svc th:last-child,.svc td.pr{text-align:right}
  .svc td{padding:15px 0;border-bottom:1px solid var(--line);vertical-align:top}
  .svc td.n{font-size:11.5px;font-weight:700;color:var(--steel);letter-spacing:.04em;padding-top:18px}
  .svc td.nm{font-size:15px;font-weight:600;line-height:1.5;letter-spacing:-.015em;color:var(--ink);word-break:keep-all}
  .svc .dur{display:block;margin-top:2px;font-size:11px;font-weight:500;letter-spacing:.02em;color:var(--muted)}
  .svc td.pr{font-size:15px;font-weight:700;line-height:1.5;color:var(--ink);white-space:nowrap}
  .svc td.pr.alt{font-size:13px;font-weight:600;color:var(--steel);padding-top:17px}

  /* 4 — 3-step booking line */
  .steps{list-style:none;display:flex;margin:16px 0 0;padding:0;border:1px solid var(--line);background:#fff}
  .steps li{position:relative;flex:1 1 0;display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 2px 13px}
  .steps li + li{border-left:1px solid var(--line)}
  .steps li:not(:last-child)::after{content:'';position:absolute;right:-4.5px;top:50%;width:8px;height:8px;margin-top:-4px;border-top:1.5px solid var(--line);border-right:1.5px solid var(--line);transform:rotate(45deg);background:#fff}
  .steps .s-n{display:grid;place-items:center;width:21px;height:21px;background:var(--steel);color:#fff;font-size:10.5px;font-weight:700;line-height:1}
  .steps .s-t{font-size:12.5px;font-weight:600;line-height:1.2;letter-spacing:-.01em;color:var(--ink);white-space:nowrap}

  /* 5 — fact sheet + closing */
  .facts{padding:28px 22px 0}
  .facts dl{margin:0;border-top:2px solid var(--ink)}
  .facts dl > div{display:flex;gap:14px;padding:13px 0;border-bottom:1px solid var(--line)}
  .facts dt{flex:none;width:74px;font-size:9.5px;font-weight:700;letter-spacing:.16em;line-height:2.1;color:var(--muted)}
  .facts dd{margin:0;font-size:15px;font-weight:500;line-height:1.7;letter-spacing:-.01em;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
  .facts a{text-decoration:none;border-bottom:1px solid var(--line);padding-bottom:2px}
  .closing{margin:24px 22px 0;padding-left:14px;border-left:3px solid var(--steel);font-size:14.5px;line-height:1.75;color:var(--muted);word-break:keep-all}

  /* 6 — direct high-contrast CTA */
  .cta-wrap{padding:26px 22px 0}
  .cta{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:60px;padding:0 20px;border-radius:4px;background:var(--steel);color:#fff;text-decoration:none}
  .cta:active{background:var(--steel-dark)}
  .cta-label{font-size:16px;font-weight:700;letter-spacing:-.01em}
  .cta-sub{font-size:13px;font-weight:500;letter-spacing:.04em;font-variant-numeric:tabular-nums;color:#D7E9F5;white-space:nowrap}

  .foot{margin-top:30px;padding:20px 22px 36px;border-top:1px solid var(--line)}
  .foot-row{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:11px;letter-spacing:.1em;color:var(--muted)}
  .foot-name{font-weight:700;font-size:12px;color:var(--ink)}
  .powered{display:block;margin-top:16px;text-align:center;font-size:10.5px;font-weight:600;letter-spacing:.16em;color:var(--muted);text-decoration:none}
  .powered .abi{font-weight:900;letter-spacing:.1em;color:var(--steel)}
  .bar{display:none}

  @media (max-width:640px){
    .foot{padding-bottom:calc(96px + env(safe-area-inset-bottom))}
    .bar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:30;max-width:640px;margin:0 auto;align-items:center;justify-content:space-between;gap:12px;padding:9px 14px calc(9px + env(safe-area-inset-bottom));background:rgba(20,33,46,.97);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
    .bar-tel{font-size:15px;font-weight:700;letter-spacing:.02em;font-variant-numeric:tabular-nums;color:#fff;text-decoration:none;white-space:nowrap}
    .bar-cta{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border-radius:4px;background:var(--steel);color:#fff;font-size:14px;font-weight:700;text-decoration:none}
  }
  @media print{.bar{display:none!important}.page{max-width:none}}
`;
