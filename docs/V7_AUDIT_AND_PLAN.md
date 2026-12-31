# ABI v7.0 — 감사(Audit) · 수익화 · 플레이스토어 출시 로드맵

> 작성 2026-12-31 · Phase 1(로컬 설계·진단·프리뷰) 결과물 · **git commit / push / 배포 / APK 빌드 / stock 삭제 없음**
> 짝 문서: `PRODUCT.md` · `DESIGN.md` · `SECURITY.md` · `VERIFY.md`

---

## 1. 코드 잔존 감사 (v6.2.2 시점, 2026-12-31)

### 1.1 「홈페이지」 잔존 — 총 46건 (신규 문서 4건 포함)

| 위치 | 건수 | 성격 | v7.0 처리 |
| --- | --- | --- | --- |
| `src/ui/screens/SalesSiteBuilderScreen.tsx:397` | 1 | **사용자에게 보이는 힌트 문구**: "넣으면 홈페이지와 홍보 카드 맨 위에 들어갑니다…" | **P0** — 「광고페이지」로 교체 |
| `pages/_worker.js` | 6 | 213–214행 랜딩 `<h1>가게 홈페이지 호스팅</h1>` + 안내, 235·238행 오류 문구("홈페이지 내용이 비어 있습니다" 등) | **P0** — 서버 응답 문구 「광고페이지」로 교체 후 `abi-biz` 배포 |
| `package.json:6` description | 1 | 패키지 설명 | P1 — 문구 교체 |
| `src/docs/salesTemplate.ts:2005` | 1 | 코드 주석 | P1 — 주석 교체 |
| `src/ui/screens/salesFlowShared.ts:55` | 1 | 코드 주석 | P1 — 주석 교체 |
| `pages/README.md` | 2 | 운영 문서 | P1 |
| `docs/VERIFICATION.md` | 15 | 과거(v5.x) 검증 기록 | 이력 보존(수정 안 함) |
| `scripts/verify_v594/v596/v598_web.py` · `sendkit_test.js` | 14 | 옛 검증 스크립트가 "홈페이지 0건"을 검사 | 이력 보존 |
| `docs/PRODUCT.md` · `docs/VERIFY.md` | 4 | 새 기준 문서의 "금지" 설명 | 의도적 |

→ **사용자에게 보이는 화면·서버 문구에 남은 곳은 2파일 7건**(BuilderScreen 1 + `_worker.js` 6). Phase 2 P0.

### 1.2 옛 이름 `AbiCEO` / `abiceo` — `package.json`·`src` 7건 (내부 식별자·호환만) + 문서·스크립트 이력

| 위치 | 내용 | 처리 |
| --- | --- | --- |
| `app.json` expo.name | `ABI` (정상) | 유지 |
| `package.json` name / `package-lock.json` | `abiceo` | P2 — 바꾸면 CI 캐시·스크립트 영향, 선택 |
| `src/store/sqliteStore.ts:29` `DATABASE_NAME='abiceo.db'` | 기기 DB 파일명 | **바꾸지 않음**(기존 사용자 데이터 보존) |
| `src/store/webStore.ts:23` `'abiceo.store.v1'` | 웹 localStorage 키 | 유지 |
| `src/brain/keyStore.ts:12` `'abiceo.apikey.'` | 키 저장 접두사 | 유지 |
| `src/brain/search.ts:112` `t=abiceo` | DuckDuckGo 요청 UA 파라미터 | P2 — `abi`로 |
| `src/store/types.ts:443` `LEGACY_BRAND_TITLE='AbiCEO'` + `store/index.ts:94` | 예전 저장값을 기본값으로 되돌리는 호환 상수 | 유지(마이그레이션용) |
| `src/ui/screens/OnboardingScreen.tsx:30` | `brandTitle==='ABI' \|\| 'AbiCEO'` 빈 값 처리 | 유지 |
| `docs/ABICEO_V2.md` · `ABICEO_V3_DESIGN.md` · `VERIFICATION.md` | 옛 이력 | 보존 |
| `scripts/verify_v597/v598/v600/v610_web.py`, `shot_v597_chips.py` | 테스트의 `STORE_KEY="abiceo.store.v1"` | 유지 |

→ **화면 표시 이름 잔존 0건**(`app.json` = `ABI`, 온보딩 placeholder `ABI`). 바꿀 수 없는 것은 기기 저장 키(데이터 이전 위험)뿐.

### 1.3 업종 기본 사진 `pages/stock/` — 실제 **16개 파일 · 780KB** (brief의 "12장" 정정)

| 종류 | 파일 | 크기 합 |
| --- | --- | --- |
| 톤 대표 webp (v6.1) | bakery / beauty / boutique / service `.webp` | 210.7KB |
| 톤 대표 jpg (og:image용) | bakery / beauty / boutique / service `.jpg` | 365.0KB |
| 5단락 갤러리 webp (v6.2) | `*-gallery-1/2.webp` × 4톤 8장 | 203.9KB |
| 합계 | 16파일 | **779.6KB** |

- **새 광고페이지 사용 여부: 0.** `salesTemplate.ts`는 `photoMode 'stock'`을 `'none'`으로 처리하고, `ogImage: null`(4곳 모두) — 사진이 없으면 og:image도 없다. `/stock/` 문자열은 주석에만 남음.
- `pages/_worker.js`는 옛 KV 페이지 호환을 위해 `/stock/*`를 계속 서빙(정적 자산 → 없으면 KV `stock:<file>` 백업). → **삭제 금지, 유지.**
- v7.0 이후: 새 페이지 0건 · 유지 비용 0(정적 780KB) → 그대로 둔다.

### 1.4 무인증 두뇌 `src/brain/llm.ts` `askAutoFree()` — 폴백 구조 (요약만, 수정 없음)

```
askAutoFree(system, user, opts)
  ├─ 웹(Platform.OS==='web'): AUTO_ENDPOINTS 4개 순차 시도
  └─ 네이티브: [Kilo → AUTO_ENDPOINTS 4개] 순차 시도
       1) Kilo  ai-gateway.kilo.ai  kilo-auto/free   (네이티브 전용, IP 200회/시간)
       2) JarvisClaw  api.jarvisclaw.ai  auto/free    30s
       3) OVHcloud  oai.endpoints.kepler.ai.cloud.ovh.net  gpt-oss-120b  35s (maxTokens ≥1500)
       4) flm  flm.stonech.at  auto  25s
       5) Pollinations  text.pollinations.ai/openai  openai  30s
  └─ 전부 실패 → throw LlmError("이름: 메시지 / …")
        → src/brain/index.ts catch → 로컬 엔진 답변 + fallbackNote 기록("API 키 없음" 등)
```
- 각 엔드포인트는 OpenAI 호환 `/chat/completions` 형식. 키 없음. 실패 사유는 배열에 모아 마지막 오류 메시지에 남긴다.
- 리스크: 무료 게이트웨이는 언제든 닫힐 수 있음 → 폴백(로컬 엔진)이 항상 답한다는 점이 안전장치. v7.0에서 각 엔드포인트 **응답 시간 상한·연속 실패 시 건너뛰기(회로 차단)**는 Phase 2 검토 항목(이번엔 수정 금지).

---

## 2. ABI 앱 직원·회의·설정 화면 톤 진단 (Before 실측)

**Before 캡처(2026-12-31, 라이브 `https://ajak-75.github.io/abi-preview/` 360×680@2x)**
- `work/abi-v7-preview/_before/before-01-360.png` — `01 / 03` "우리 가게 광고페이지, 한 번에 완성해요" (한지 톤 정상)
- `work/abi-v7-preview/_before/before-02-360.png` — `02 / 03` "기본 정보만 알려 주세요" — 대표 사진 선택지 `내 사진 올리기 / 사진 없이 글자로만` (v6.2.2 반영 정상)
- `03 / 03`은 v6.2.1 캡처 `downloads/abi-v621-step3-url.png` 로 대체(이후 변경 없음, 라이브에서 실제 제출은 새 가게 페이지를 만들므로 하지 않음)
- 현재 v6.2.2 글자형 결과물: `downloads/abi-v7-before-textonly-360.png` ← `.scratch/v622_pages/korean-soup-nophoto.html`(엄가네 시골집 뼈해장국, 글자형)

### 2.1 화면 목록 (19개 · 줄 수)

| 화면 | 줄 | 톤 상태 | 근거 |
| --- | --- | --- | --- |
| `SalesHomeScreen.tsx` | 1045 | 한지 토큰 + 하드코딩 3색 `#B5AB9C`(×2) | v6.2.2 흐름 정상, hex만 토큰화 |
| `SalesFlowStepTwo.tsx` | 865 | hex 7종(`#3F372D`×6, `#C9C1B4`, `#E2DACE`, `#B0563F`, `#A39C90`, `#A04B36`, `#7C7164`) | 한지 계열이지만 토큰 밖 색 → P1 |
| `SalesFlowStepThree.tsx` | 426 | hex 5종(`#B5AB9C`×2, `#756C60`×2, `#D8D1C7`, `#8C8173`, `#6B6053`, `#3F372D`) | P1 |
| `SalesFlowLoading.tsx` | 119 | `#E5DCCC` 1 | P1 |
| `StudioScreen.tsx` | 619 | **구 v3/v4 파스텔 타일**: 문서·미니앱 종류별 색 `#FADCD9`·`#D6E8FA`·`#D5EFE3`·`#E6DDF7`(라벤더)·`#FAF0CA`·`#F4F4F2` (10색, 20 hex) | **P0 불일치** — v6.2.2 한지/`#1D608B`와 어긋나는 유일한 화면. 라벤더 `#E6DDF7`은 슬롭 색 |
| `StaffScreen.tsx` | 294 | `#FADCD9` 1 (직원 아바타 바탕?) | P1 — 토큰/중립色으로 |
| `OnboardingScreen.tsx` | 359 | 토큰 사용 · `brandTitle` 호환 1줄 | 정상 |
| `SettingsScreen.tsx` | 706 | 토큰 사용 | 정상(키 고급 영역 확인 필요) |
| `ChatRoomScreen`·`ComposerScreen`·`ConversationListScreen`·`CustomerReplyScreen`·`DocumentViewerScreen`·`MemoryScreen`·`MiniAppRunnerScreen`·`SnsWriterScreen`·`TaskScreen`·`SalesSiteScreen`·`SalesSiteBuilderScreen` | — | 토큰만 사용(hex 0) | 정상 (BuilderScreen 힌트 문구 1건만 P0) |

→ **불일치 목록 = ① StudioScreen 파스텔 타일(라벤더 포함) ② StaffScreen 분홍 타일 1 ③ SalesFlow 3화면·SalesHome의 토큰 밖 hex 8종.** 옛 v3/v4 "직원·회의" 자체는 이미 한지 토큰으로 넘어왔고, 남은 것은 **스튜디오 탭의 파스텔 타일**과 **판매 흐름의 하드코딩 hex**다.

### 2.2 Phase 2 통일 계획 (앱 본체)

1. `StudioScreen.tsx` `kindTint()`의 10색 → `theme/index.ts` 토큰(`surfaceMuted`·`accentSoft`·`band` + 한지 계열 4색 파생)으로 교체, 라벤더 제거. 아이콘은 선 아이콘 유지.
2. `SalesFlowStepTwo/Three`·`SalesFlowLoading`·`SalesHome`의 hex → `colors.*` 토큰으로 치환(값이 같은 것은 직접 매핑, 다른 3~4색은 토큰 신설: `warmInk #3F372D` → `colors.text`).
3. `StaffScreen` `#FADCD9` → `colors.surfaceMuted`, 아바타는 `Monogram`/`StaffAvatar` 기본색.
4. `SalesSiteBuilderScreen` 힌트 "홈페이지" → "광고페이지", `_worker.js` 6문구 → "광고페이지".
5. 검증: `npx tsc --noEmit` · `npm test` · 웹 빌드(`expo export --platform web`) 후 360px 캡처 01/02/03 비교.

---

## 3. v7.0 글자형 광고페이지 4종 — 프리뷰 결과 (로컬)

- 위치: `work/abi-v7-preview/` — `index.html`(비교 허브) · `01-korean-soup.html`(종로 뼈해장국) · `02-bakery.html`(온기 제과점) · `03-beauty.html`(결 스킨랩) · `04-service.html`(바른 설비케어) · `verify_v7_preview.py` · `_qa_report.json`
- 바깥 심판 결과 **165/165 통과**: 콘솔·페이지 오류 0 · 가로 넘침 0(320/360/390 + 1.25×) · 화면 밖 요소 0 · 「홈페이지」 0 · 개인정보 0(`010-0000-0000`만) · 이모지 0 · 가짜 별점·후기·수상 0 · `<img>` 0 · FAQ 3문 == JSON-LD · 도우미 48px 흐름 · 외부 요청 0 · 대비 최저 5.43:1(02) · 최소 글자 12px · 고아 줄바꿈 0(기본·1.25×).
- 스크린샷(`downloads/`): `abi-v7-before-textonly-360.png` · `abi-v7-preview-0{1..4}-*-360.png`(첫 화면) · `-360-full.png`(전체) · `-360-dock.png`(도우미 열림) · `-320.png` · `-390-zoom125.png` · `abi-v7-preview-index-360.png`
- 디자인 시스템 정본: `docs/DESIGN.md` §3.

---

## 4. 수익화 설계 (마케팅 52선 관점 · **가격은 전부 가설·미확정**)

### 4.1 14일 체험(`src/docs/trial.ts`) → 유료 전환

| 단계 | 언제 | 무엇 | 목표(가설) |
| --- | --- | --- | --- |
| Day 0 | 설치 | 체험 시작(D-14), 카드 등록 없음. 01→02→03 30초 완성 | 완성률 25% |
| Day 1 | 다음 날 | "어제 만든 광고페이지 조회 N회" 알림(조회수는 로컬·호스팅 카운트 없음 → **문구는 "손님이 열었는지 확인" 대신 "링크를 다시 보내 보세요"**로) | 2일 내 재방문 20% |
| Day 10 | D-4 | 체험 종료 안내 + 구독 가격 1회 제시 | 전환 20% of engaged |
| Day 14 | 종료 | 무료 티어로 전환: **광고페이지 1개는 계속 열림**, AI 직원은 월 N회 | 30일 내 전환 5~10% |

가격 가설: 무료 0원 / **ABI 월 4,900원** / **ABI 플러스 월 9,900원**(가설, 미확정). 한국 Play 수수료(§5.2) 반영 시 실수령: 4,900원 → 약 4,165원(15% 기준) 또는 4,165원(10%+5% 새 구조 가정), 9,900원 → 약 8,415원.

### 4.2 `abi-biz` 바이럴 루프 지표 (가설)

| 지표 | 정의 | 목표 | 측정 |
| --- | --- | --- | --- |
| 배지 노출 | 광고페이지 조회 | — | 호스팅 요청 수(개인정보 없음, 집계만) |
| 배지 클릭률 | 배지 클릭 ÷ 조회 | 1~3% | 링크에 UTM 없이 `ajak-75.github.io` 랜딩 요청(또는 Play 스토어 링크로 교체) |
| 랜딩→설치 | 클릭→설치 | 20% | Play Console Install referrer |
| 설치→완성 | 광고페이지 완성 | 25% | 로컬 이벤트(선택 동의 시) |
| K-팩터 | 신규 설치 ÷ 기존 사장님 | 0.1~0.3 | 위 곱 |

### 4.3 플레이스토어 등록 초안

- **앱 이름**(30자): `ABI — 30초 광고페이지·AI 직원` (22자)
- **짧은 설명**(80자): `가게 이름 몇 칸으로 30초 만에 광고페이지 완성. AI 직원이 견적·회의·고객 답장까지 맡습니다.` (55자)
- **긴 설명 도입 2문장**: "사진 한 장 없어도 잡지 표지 같은 가게 광고페이지를 30초 만에 만들어 드립니다. 손님은 광고페이지에서 바로 전화를 겁니다. 그 뒤로는 AI 직원이 사장님의 서류·회의·고객 답장을 함께합니다."
- **스크린샷 5컷 기획**(폰 1080×1920, 실제 화면 캡처 + 1줄 캡션):
  1. "가게 이름만 넣으면" — 02 입력 화면(가상 가게 · `010-0000-0000`)
  2. "30초 만에 광고페이지 완성" — 03 완성 화면
  3. "사진 없이도 잡지처럼" — 01 종로 뼈해장국 광고페이지
  4. "업종마다 다른 디자인" — 02·03·04 광고페이지 3분할
  5. "AI 직원에게 맡기기" — AI 직원 화면(문서/회의)
- 개인정보처리방침 URL·데이터 보안 양식: `SECURITY.md` §7. (v7.0에서 게시 페이지 필요)

### 4.4 2027 `모두의 창업`(2~3월) 사업계획서 연결 KPI 초안

| 항목 | 실측/출처 | 사업계획서 표현 |
| --- | --- | --- |
| 문제 | 동네 소상공인 온라인 진입 장벽(스토어·홈페이지 제작 비용) — **아직 자체 설문 0건** | "1차 사용자 12명 비공개 테스트 피드백 N건" (테스트 후 기입) |
| 실행 증빙 | 앱 6.2.2 APK 빌드 이력, 라이브 웹 미리보기, 광고페이지 4종 프리뷰 165개 QA 통과, v6.2.2 사용자 승인 | "작동하는 앱 + 자동 QA 파이프라인 보유" |
| 수익 모델 | 구독 월 4,900/9,900원(가설) · 14일 체험 | "체험→구독 SAAS, Play Billing" |
| 지표(테스트 후) | 비공개 테스터 12명 · 14일 · 완성률 · 전환 수 | "초기 리텐션·전환 실측치" |
| 수치 출처 | Google Play 수수료·테스트 요건은 공식 문서(§5) — 인용 가능 | 모든 수치에 출처 기재(체크리스트) |
| 지출 | Play 등록 $25(1회) · 디자인/폰트 OFL 무료 · 도메인·호스팅 소액 | 지원금 사용처: 앱 개발·스토어 출시·마케팅 |

---

## 5. 플레이스토어 출시 요건·수수료 — 실측 (2026-12-31 조회)

### 5.1 신규 개인 개발자 계정 — 비공개 테스트 요건

| 항목 | 실측 값 | 출처 |
| --- | --- | --- |
| 대상 | **2023-11-13 이후 생성된 개인(personal) 계정** | Play Console 고객센터 「App testing requirements for new personal developer accounts」 |
| 요건 | **비공개(closed) 테스트에 참여한 테스터 최소 12명**이 **직전 14일 동안 연속으로 opted-in** | 같은 문서 (2026-12 조회 시점에도 12명/14일) |
| 변천 | 2023-11 도입 당시 20명 → **2024-12-11경 12명으로 하향** (20명은 옛 기준) | Android Authority 2024-12-19 · 앱submitter 2026 가이드 |
| 인정 안 되는 것 | 내부(internal) 테스트는 불인정 · 이메일/구글그룹 가입만으로는 불인정(설치·opt-in 필요) · 14일 중 opt-out하면 리셋 | 같은 문서 FAQ |
| 신청 | 요건 충족 후 Play Console Dashboard 「Apply for production」 — 3개 섹션 질문(테스트·앱·출시 준비) | 같은 문서 |
| 심사 | 보통 **7일 이내** (길어질 수 있음) | 같은 문서 |
| 추가 요건 | 개인 계정 소유자는 **Android 기기 접근을 Play Console 모바일 앱으로 인증**해야 게시 가능(device verification) | Play Console 「Get started with Play Console」 Step 6 |
| 등록비 | **US$25 1회** (선불카드 불인정) | 같은 문서 Step 3 |
| 신원 확인 | 개인: 정부 신분증 + 법인명의 카드(허위 시 등록비 환불 없음) · 연락 이메일·전화 OTP 인증 | 「Required information to create a Play Console developer account」 |

→ 출시 일정: APK 준비(1일) → 테스트 트랙 개설 + **테스터 12명(여유분 15명) 모집·설치** → **14일 대기** → production 신청(심사 ≤7일). **최소 15~21일은 외부 일정으로 확보해야 한다.**

### 5.2 Play Billing 수수료 구조 (2026-12-31 · 한국 새 요율 적용 시작일)

**새 구조(요율·빌링 수수료 분리)** — 2026-06-30 미국·EEA·영국 → 2026-09-30 호주·일본 → **2026-12-31 한국·터키·남아공** → 2027-09-30 그 외 지역 (지역 롤아웃 일자가 "new install" 기준일).

| 거래 | 표준 서비스 수수료 | 첫 연 $1M | 비고 |
| --- | --- | --- | --- |
| 자동 갱신 구독 | **10%** + 빌링 수수료(현재 출시 지역 5%, 그 외 지역 추후 발표) | 10% + 빌링 수수료 | 신규/기존 설치 동일 |
| 기타 거래(신규 설치) | 20% + 빌링 수수료 | 10% + 빌링 수수료 | 인앱 결제/대안 결제 |
| 기타 거래(기존 설치) | 25% + 빌링 수수료(외부 웹 링크 20%) | 10% + 빌링 수수료 | |
| Apps Experience·Games Level Up 프로그램 참여 | 신규 15% / 기존 20% | — | 2026-12-31 KR·TR·ZA 개시 |

**아직 새 구조 전인 지역(참고, 구 구조)**: 15% 첫 연 $1M·초과분 30% / 구독 15% / 기타 15%+ (Play Media Experience 등).

출처: `support.google.com/googleplay/android-developer/answer/16954621`(Understanding Google Play's lower service fees — 타임라인 표) · `answer/112622`(Service fees) · `android-developers.googleblog.com/2026/06/play-expanded-billing.html`.
※ 한국의 **빌링 수수료율은 공식 문서에 "추후 발표"로만** 적혀 있음(미국·영국·EEA만 5% 확정) → 사업계획서에는 "구독 10% + 빌링 수수료(확정 전)"로 표기.

### 5.3 출시 전에 필요한 기술 게이트 (2026-12 말 기준)

- **Google Play Billing Library v8 이상**(v7은 2026-08-31/확장 11-01 마감 — 지금 업데이트에는 v8·v9만 수용. v8 마감 2027-08-31, v9 2028-08-31). ABI v7.0은 구독 출시 시점에 `expo-in-app-purchases` 대체로 **Play Billing v8+** 사용 필요.
- **target API 36 (Android 16)** — 2026-08-31부터 신규 앱·업데이트 필수. `app.json`의 `android.targetSdkVersion` 확인 필요(현재 43 versionCode 빌드 설정 확인 항목).
- 개인정보처리방침 URL · 데이터 보안 양식 · 계정/데이터 삭제 경로(`SECURITY.md` §7).

---

## 6. Phase 2 (`v7.0` 본 반영 · `abi-preview` · APK) 작업 목록과 예상 소요

| # | 작업 | 산출물 | 예상 | 승인 |
| --- | --- | --- | --- | --- |
| P0-1 | 광고페이지 4종 CSS·마크업을 프리뷰(DESIGN.md §3)로 이식 — `salesStyles.ts` 4종 토큰·타이포·섹션 교체, `salesTemplate.ts`(히어로·이야기·가격표·FAQ·오시는 길·도우미) | v7.0 템플릿 | 6~8h | 승인 후 |
| P0-2 | `sales_test.js` 기대값 갱신 + `verify_v622_pages.py` → `verify_v700_pages.py`(165개 기준 동등 이상) | 테스트 통과 로그 | 2h | 승인 후 |
| P0-3 | 화면 문구 "홈페이지" → "광고페이지" (BuilderScreen 1 + `_worker.js` 6 + description) | 0건 | 0.5h | 승인 후 |
| P1-1 | 앱 본체 톤 통일: StudioScreen 파스텔 타일 → 토큰, StaffScreen 1색, SalesFlow 3화면·SalesHome hex → 토큰 | 화면 캡처 비교 | 3~4h | 승인 후 |
| P1-2 | `expo export --platform web` 재빌드 → `abi-preview`(비공개) 배포 → 360px Before/After 캡처 | 캡처·검증 | 1.5h | 승인 후 |
| P1-3 | APK v7.0 빌드(versionCode 44, versionName 7.0.0) — CI/EAS, target API 36 확인 | APK·드라이브 링크 | 1~1.5h(+큐) | 승인 후 |
| P2-1 | 스토어 등록 자료: 제목·짧은/긴 설명·스크린샷 5컷(1080×1920)·그래픽 이미지·개인정보처리방침 URL·데이터 보안 양식 | 등록 초안 | 2~3h | 승인 후 |
| P2-2 | 구독 상품 설계(월 4,900/9,900 가설 확정·Billing v8 연동·체험 14일) | 요금제 확정 | 3~4h | **대표님 가격 결정 필요** |
| P2-3 | Play Console 등록($25·신원 확인) + 비공개 테스트 12명(여유 15명)·14일 → production 신청 | 출시 | 1h + **14일 대기** + ≤7일 심사 | 대표님 + 결제 필요 |
| P2-4 | 2027 `모두의 창업` 사업계획서 KPI 페이지(§4.4 실측 반영) | 사업계획서 초안 | 1~2h | — |

**합계: 본체·템플릿·검증 약 15~20시간 + 외부 대기 15~21일(Play 테스트 14일 + 심사).**

---

## 7. 총동원 스킬 — 어디에 무엇을 썼는가

| 스킬 | 실제 적용 지점 |
| --- | --- |
| **보리스 체르니 7원칙** | #8 원칙 문서 3종+verify 박제 → `docs/PRODUCT.md`·`DESIGN.md`·`SECURITY.md`·`VERIFY.md` · #3/#9 승인 경계 → `SECURITY.md` §1·§2, 이번 작업의 금지 목록 · #5 누락 정보 진단 → `V7_AUDIT_AND_PLAN.md` §1–2 감사 · #7 위임·피드백 루프 → §6 Phase 2 우선순위(P0/P1/P2) · #11 시각 요약 → 프리뷰 index 허브·스크린샷 |
| **Felix Rieseberg 4대 프레임** | Speed 30초·1.0초 목표 / Altitude "지하철에서 10초" 첫 화면 게이트 / Depth 바깥 심판 `verify_v7_preview.py` 165개(자기 채점 금지) / Range 4업종 디자인 언어 분리 → `PRODUCT.md` §4, `VERIFY.md` §2–3 |
| **Emil Kowalski · Impeccable** | `break-ui` 관점 최악 데이터 규칙을 `VERIFY.md` §3 · `mobile-native`(호버는 hover:hover만·탭 하이라이트 제거·safe-area·54px 버튼·인터럽트 가능한 전환) → 4종 CSS · 슬롭 63규칙 수동 대조(보라·형광·이모지·키커·번호 섹션 라벨·호흡 없는 점멸 0) → `DESIGN.md` §2 금지 룩·§3 캡션 아래로 이동 · `typeset`/`harden`(12px·대비 5.43:1·고아 0) → `VERIFY.md` §2 |
| **Hallmark / Unslop (한국어 타이포)** | `word-break:keep-all`·`overflow-wrap:anywhere`·`text-wrap:balance/pretty`·`tabular-nums`·고아 줄바꿈 실측 스크립트(ORPHAN_JS) → `DESIGN.md` §4 · 01 한자 수·02 French 라벨·03 Roman 숫자 등 테마 재료 3종씩 고정 |
| **MotionSites v2.0.0** | 단일 HTML·시맨틱·alt·focus-visible·`prefers-reduced-motion`·시그니처 1개(01 낙관, 02 마스트헤드, 03 세로선, 04 모노 라벨) · IntersectionObserver 등장 0.7s, 2.8s 안전 표시 · 스크린샷 1회 보고 → 고치기(히어로 압축 3라운드) |
| **마케팅 스킬 52선** | 바이럴 푸터 배지·배지 클릭→설치 퍼널 지표 → `PRODUCT.md` §6 · `V7_AUDIT_AND_PLAN.md` §4.1–4.2 · 14일 체험→구독 가격 가설 §4.1 · 스토어 제목·설명·스크린샷 5컷 §4.3 · 2027 사업계획서 KPI §4.4 |
| **사업·정부지원·사고방지 체크리스트** | 개인정보 0건(가상 번호·주소·상호, 검증 스크립트 PII 게이트) · 가짜 별점·후기·수상 0 · 출처 있는 숫자(Play 요건·수수료 URL 기재) · 사업계획서 "문제→해결→실증→수익 모델" 구조 · 배포·삭제·결제 승인 경계 |

---

## 8. 이번 Phase 1에서 하지 않은 것

- `git commit` / `git push` / `abi-preview`·`abi-biz` 배포 / APK 빌드 / `pages/stock/` 삭제 — **전부 미실행**.
- `src/` 앱 코드 수정 0줄(문서 5개 신규 + 프리뷰 폴더 `work/abi-v7-preview/` 신규 + `downloads/` 캡처만).

---

## 9. Phase 2 실행 결과 (2026-12-31 · `v7.0.0` / `versionCode 44`)

| # | 결과 | 근거 |
| --- | --- | --- |
| P0-1 | 완료 — 4종 디자인(01 soup·02 bakery·03 beauty·04 service)을 `salesTemplate.ts`·`salesStyles.ts` 동적 템플릿으로 이식, 업로드 사진 CSS(16/9·26svh·높이≤640px 축소) 포함 | `work/abi-main` 커밋 `dc670fe` |
| P0-2 | 완료 — `scripts/sales_test.js` 58검사 통과 · `scripts/verify_v700_pages.py` **179/179** · `npx tsc --noEmit` 0 · `npm test` 12단계 ALL TESTS PASSED | `scratch/v700_pages_qa.json` |
| P0-3 | 완료 — 화면·워커·설명 `홈페이지` 0건(생성 HTML·앱 번들 포함 스캔) | verify 179 + APK 번들 검사 |
| P1-1 | 완료 — StudioScreen 파스텔 5색 → `surfaceMuted`/`accentSoft` 토큰, StaffScreen `#FADCD9` → `accentSoft`, SalesFlow 3화면·SalesHome hex → `colors.*` | `downloads/abi-v700-live-studio-360.png` |
| P1-2 | 완료 — `https://ajak-75.github.io/abi-preview/` HTTP 200 · noindex 유지 · 새 번들 `index-4ad35d87…js` (1,635,498 bytes) · 커밋 `5627c84` · 라이브 25/25 · 글자형·upload 흐름 확인 | `scratch/abi_v700_preview_check.py` |
| P1-3 | 완료 — CI run `52957378821` (head `dc670fe`) success · standalone APK 32,111,721 bytes · versionCode 44 / versionName 7.0.0 · v2 서명 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`(v6.x와 동일 키) · PII 0 · Drive 비공개 업로드(id `1t73nN6oDt771QfzB8b2BEZsGwXwyWA-3`, permissionCount 1 = 소유자만) | `scratch/apk_verify_v700.log` |
| — | `abi-biz.pages.dev` 워커 재배포 **보류** — 저장된 Cloudflare 토큰(`ABI_CLOUDFLARE_TOKEN`)은 유효하지만 Pages API 에 `Authentication error [code: 10000]`(Workers Scripts/KV Edit 권한만 보유, Cloudflare Pages: Edit 없음). `pages/_worker.js` 문구 수정은 `origin/main` 에 커밋됨 · `pages/abi-pages.zip` 재생성(771,599 bytes) → 대시보드 Direct Upload 또는 Pages Edit 권한 토큰으로 배포 필요 | `scratch/abi-biz-deploy-v700/` |

**APK**
- 파일: `ABI-v7.0.0-standalone.apk` (sha256 `0d18b0b60185da253d66cdf8aa1507916e8a97bc1787a56c86a046d9a79dadbb`)
- Drive: https://drive.google.com/file/d/1t73nN6oDt771QfzB8b2BEZsGwXwyWA-3/view (k.culture75@gmail.com · 비공개 · 이전 `ABI-v6.2.2-standalone.apk` 와 같은 위치 = 내 드라이브)
- 번들 검사: v7 마커(`data-design`·`dock-q`·`hero-img`·`var ANSWERS`·`var HOURS`·`openStatus`·`translate="no" class="notranslate`·`로 만든 광고페이지` … 51개) 전부 있음 · 옛 v6.2.2 마커(`class="page bakery"`·`abi-dock`·`data-answer`·`pull-text`·`홈페이지` …) 0 · 모든 엔트리 PII 0

**증거 캡처(`downloads/`)**
- `abi-v700-live-01-soup-360.png` · `-02-bakery-360.png` · `-03-beauty-360.png` · `-04-service-360.png` · `-01-soup-320.png` · `-upload-360.png`(upload-soup) · `-upload-bakery/beauty/service-360.png` · `-studio-360.png`(라벤더 제거 · 360×680) · `-390-zoom125.png` · `-{soup,bakery,beauty,service}-{320,360}.png` · `-*-full-390.png`

**실기기 확인 권장 3항목** — ① 사진 `내 사진 올리기` 리사이즈(긴 변 1200px 이하) ② 손님 페이지 `tel:` 탭 → 다이얼 즉시 열림 ③ 카톡 링크 미리보기(OG: 제목·설명·og:url, 사진 없으면 og:image 없음)

---

## 10. v7.1.0 배포 결과 (2026-12-31 · `7.1.0` / `versionCode 45`)

| # | 결과 | 근거 |
| --- | --- | --- |
| 미세 ① | 완료 — 홈 부제 `5가지 짧은 질문만 답해 주세요. / 나머지는 영업본부장이 챙길게요.` · 하단 중복 `SNS 글 쓰기` 링크 제거(`고객 답장 쓰기`만) | 커밋 `0262e5d` · `downloads/abi-v710-final-home-360.png` |
| 미세 ② | 완료 — 카톡 1200×630 카드: 모서리 '지' 워터마크 삭제 → `extractBgWordmark`(지니·엄가네) 가운데 뒤 `rgba(158,43,32,0.09)` 인주빛 배경 타이포(01 히어로와 통일, 사진형 0) | `downloads/abi-v710-final-step2-card-360.png` |
| 미세 ③ | 완료 — `src/ui/keepAll.ts`(Word Joiner U+2060)로 어절 안 줄바꿈 금지 · 2페이지 제목 `2페이지 · 카톡 이미지와\n문자 보내기` · 3페이지 제목 320에서도 1줄 · 말풍선·안내문·버튼·SNS 초안(주소 제외)까지 | `downloads/abi-v710-final-step2-360.png` · `-step3-sns-360.png` |
| 미세 ④ | 완료 — `StudioScreen` 부제: 356px 미만은 `문서` 뒤에서 줄 나눔 + `Screen` 부제 keepAll → `0개 미니앱` 한 덩어리 | `downloads/abi-v710-final-studio-360.png` |
| 검증 | `npx tsc --noEmit` 0 · `npm test` 12단계 ALL PASS · `scripts/verify_v710_pages.py` 218/218 · 앱 웹 export 360/320/390 × 13화면 어절 중간 줄바꿈 0 · 넘침 0 · 오류 0 | `scratch/abi_v710_final_shots.py` |
| main | `origin/main` `0262e5d` (ea68aab..0262e5d) — `feat/v7.1` fast-forward | https://github.com/ajak-75/ABI-ai-agent/actions/runs/52972430292 |
| 체험판 | `ajak-75/ajak-75.github.io` `68a2315` · https://ajak-75.github.io/abi-preview/ HTTP 200 · `noindex, nofollow, noarchive` · 새 번들 `index-470f04de…js` 1,680,737 bytes · 라이브 28/28 | `scratch/abi_v710_preview_check.py` |
| APK | CI run `52972430292` success(head `0262e5d`) · `ABI-v7.1.0-standalone.apk` 32,199,966 bytes · sha256 `f843400245c30d9efa10dccc4a062548e16bec6ee4c43e23a573a5d01ff1a860` · versionCode 45 / versionName 7.1.0 · v2 서명 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`(v6.x와 동일 키) · 번들 v7.1 마커 42개 · 옛 문구(`가게 이름만 알려 주세요`·`drawWatermark`·`class="seal"`·`홈페이지`·`v6-quiet-sns`) 0 · 모든 엔트리 PII 0 | `scratch/apk_verify_v710.log` |
| Drive | `ABI-v7.1.0-standalone.apk` id `1-ievfxm9JLWg8OnWz385KyoGNP_COHXb` · https://drive.google.com/file/d/1-ievfxm9JLWg8OnWz385KyoGNP_COHXb/view?usp=drivesdk · `permissionCount` 1 = `k.culture75@gmail.com` 소유자만(비공개) · 이전 v7.0.0과 같은 내 드라이브 루트 | `gog drive permissions` |

- `abi-biz.pages.dev` 워커는 이번에도 배포하지 않았다(토큰 Pages: Edit 권한 없음 — v7.0.0과 동일).
- `StudioScreen`·`StaffScreen`은 앱 셸(App.tsx)에 연결돼 있지 않아 릴리스 번들에는 포함되지 않는다(v7.0.0과 동일) — Studio 부제 캡처는 같은 소스의 로컬 하네스.
