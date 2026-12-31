# ABI — 표준 검증 절차서 (VERIFY.md · v7.0 기준)

> 기준일 2026-12-31 · 짝 문서: `PRODUCT.md` · `DESIGN.md` · `SECURITY.md`
> 원칙(Felix Rieseberg — Depth): **스스로 채점하지 않는다. 바깥 심판(외부 스크립트·실측 숫자)이 판정한다.** 모델이 "됐다"고 말하는 것은 증거가 아니다.

## 0. 언제 돌리나

- 코드·문서·광고페이지 템플릿·프리뷰를 **바꾼 뒤 매번** (Phase 1 프리뷰 포함).
- 커밋·배포·APK 빌드 **직전 게이트**로 한 번 더.
- 같은 대화 안에서 "아까 통과했으니 됐다"고 생략하지 않는다(바뀐 것이 없을 때만 생략).

## 1. 명령 모음

```bash
# A. 타입체크 (1단계)
cd work/abi-main && npx tsc --noEmit

# B. 오프라인 단위 테스트 12단계 (타입체크·SQL 스키마·렌더러·발송 키트·한국어·레거시·판매 테스트)
cd work/abi-main && npm test          # = bash scripts/run-tests.sh

# C. v7.0 글자형 광고페이지 4종 프리뷰 — 바깥 심판 165개 체크
LD_LIBRARY_PATH=/workspace/.pwlibs/root/usr/lib/x86_64-linux-gnu \
  python3 work/abi-v7-preview/verify_v7_preview.py

# D. 생성 페이지(v6.2.2 현재 템플릿) 회귀 — 템플릿을 만졌을 때만
cd work/abi-main && npx tsc src/store/types.ts src/docs/templates.ts src/docs/salesTemplate.ts \
  src/ui/screens/salesFlowShared.ts --ignoreConfig --outDir .scratch --module commonjs \
  --target es2020 --skipLibCheck --moduleResolution node --ignoreDeprecations 6.0 \
  && LD_LIBRARY_PATH=/workspace/.pwlibs/root/usr/lib/x86_64-linux-gnu python3 scripts/verify_v622_pages.py
```

## 2. 프리뷰(광고페이지) 체크리스트 — `verify_v7_preview.py`가 자동 판정

대상: `work/abi-v7-preview/{01-korean-soup,02-bakery,03-beauty,04-service}.html` + `index.html`
뷰포트: **320×568 · 360×680 · 390×844** + **390에서 글자 1.25×(`html{font-size:20px}`)**

| # | 게이트 | 기준 | 2026-12-31 실측 |
| --- | --- | --- | --- |
| 1 | 콘솔 오류 · 페이지 오류 · 실패 요청 | 모두 0 | 0 / 0 / 0 |
| 2 | 가로 넘침 | `scrollWidth <= innerWidth` (전 뷰포트·1.25×) | 0 |
| 3 | 화면 밖 요소 | 본문 요소 rect가 뷰포트 밖 0 (도우미·하단 바·스킵 링크 제외) | 0 |
| 4 | 「홈페이지」 문자열 | 0건 | 0 |
| 5 | 개인정보 | `010-0000-0000` 외 전화 0 · 이메일 0 · 주민번호 0 | 0 |
| 6 | 이모지 | 0 | 0 |
| 7 | 가짜 별점·후기·수상·실적 | 0 | 0 |
| 8 | 사진 | `<img>` 0 · `<picture>` 0 | 0 |
| 9 | 언어·번역 | `lang=ko` · `translate=no` · `notranslate` | 통과 |
| 10 | `tel:` 링크 | 전부 `tel:010-0000-0000` · `target="_top"` (페이지당 4개 이상) | 통과 |
| 11 | 5단락 | `#top`·`#story`·`#menu`·`#faq`·`#visit` 모두 존재 | 통과 |
| 12 | FAQ | `details` 3문 · 첫 항목 열림 · **화면 문답 == FAQPage JSON-LD 글자까지 일치** | 통과 |
| 13 | JSON-LD | `FAQPage` + 사업장(`Restaurant`/`Bakery`/`HealthAndBeautyBusiness`/`HomeAndConstructionBusiness`) · 전화 `010-0000-0000` | 통과 |
| 14 | 푸터 배지 | `ABI로 만든 광고페이지` + `10초 만에 만들기` + `https://ajak-75.github.io/` | 통과 |
| 15 | 도우미 버튼 | 48×48px · 스크롤 0 숨김 → 스크롤 후 등장 → 열림 → 즉답 버블 · 패널 화면 안 · Escape 닫힘 · **조작 중 외부 요청 0** | 통과 |
| 16 | 하단 바 | 모바일에서 표시(전화 CTA) | 통과 |
| 17 | 글자 대비 | 전 텍스트 ≥ 4.5:1 (WCAG AA) | 최저 5.43:1 (02 bakery) |
| 18 | 최소 글자 | ≥ 12px | 통과 |
| 19 | 고아 줄바꿈 | 마지막 줄 1글자 0 (기본 + 1.25×) | 0 |

결과는 `work/abi-v7-preview/_qa_report.json`에 전체 165줄로 남는다. 스크린샷은 `downloads/abi-v7-preview-*.png`.

## 3. 수동 "사람 눈" 검수 (자동이 놓치는 것)

1. **첫 화면 10초 테스트**(Altitude): 360×680 스크린샷에서 가게명 · 한 줄 약속 · 영업 상태 · `전화하기`가 **스크롤 없이** 한 화면에 다 보이는가. 하단 바에 가려지지 않는가.
2. **`break-ui` 최악 데이터**(Emil): 긴 상호("모모네 천연발효 수제 베이커리 본점"), 긴 메뉴("유기농 무화과 호두 통밀 깜빠뉴 스페셜"), 주소 없음, 전화 없음, 한 줄 소개 빈 값, 가격 6자리 → 넘침·겹침 0인지 (§5 실기기 체크리스트와 함께).
3. **잡지 표지급인가**: 사진 0장인데 히어로가 비어 보이지 않는가. 업종 4종이 서로 다른 잡지처럼 보이는가.
4. **한국어**: 어절 중간 줄바꿈 0 · 고아 줄 0 · 띄어쓰기·맞춤법(사용자 지시: 묻지 말고 고친다) · 문장이 "번역체"가 아닌가.
5. **하지 않은 말을 인용하지 않았는가**(사용자 지시): 후기·수치·"진짜!" 같은 강조 카피를 지어내지 않는다.

## 4. 정적 게이트 (grep — 숫자로 확인)

```bash
cd work/abi-main
# 「홈페이지」 잔존: 코드·화면 카피에 0이어야 함(문서 이력은 목록으로 관리)
grep -rn "홈페이지" package.json app.json src pages/_worker.js | grep -v "^src/.*\.md"
# 옛 이름 잔존(내부 식별자·호환 상수만 허용)
grep -rniE "abiceo|abico" package.json app.json src | grep -v node_modules
# 업종 기본 사진이 새 페이지에 들어가는지(0이어야 함)
grep -n "stock/" src/docs/salesTemplate.ts | grep -v "^\s*[0-9]*:\s*\*"
# 개인정보 패턴 (프리뷰·캡처 문서)
grep -rnE "01[0-9][-. ]?[0-9]{3,4}[-. ]?[0-9]{4}" work/abi-v7-preview/*.html | grep -v "010-0000-0000"
```

기준: 1번(카피) 0건 · 2번은 §`V7_AUDIT_AND_PLAN.md` 허용 목록만 · 3번 0건 · 4번 0건.

## 5. 실기기 3종 체크리스트 (Phase 2 — APK 빌드 후, 사람이 직접)

| 기기(예) | 폭 | 확인 |
| --- | --- | --- |
| 작은 폰(갤럭시 A 구형·320~360dp) | 320~360 | 앱 첫 실행 → 온보딩 → 01·02·03 화면 잘림 없음 · 광고페이지 스크롤 끊김 없음 · 글자 확대(설정 → 글자 크기 최대)에서 버튼 두 줄 깨짐 없음 |
| 주력 폰(360~390dp) | 360~390 | 가게 이름 입력 → 03 완성까지 **30초 이내** · `전화하기` 탭 → 다이얼러에 `010-0000-0000` 표시 · 뒤로가기 정상 |
| 큰 폰(390~430dp) | 390~430 | 도우미 열림·답변·닫힘 · 링크 복사 → 카톡 미리보기(제목·설명) · 가로 회전 잠김 유지 |

각 기기에서: 앱 크래시 0 · ANR 0 · 검은 화면 0 · 키보드가 입력칸을 가리지 않음 · 알림 권한 요청 없음(현재 미사용) · 스토어 스크린샷 5컷 확보.

## 6. 기록 규칙

- 모든 검증은 **실측 숫자 + 통과/실패 개수 + 산출물 경로**로 보고한다. "확인함"만 쓰지 않는다.
- 실패가 하나라도 있으면 "통과"라고 쓰지 않는다. 실패 원인·수정·재실행 결과를 같은 표에 남긴다.
- 검증 스크립트 자체는 **작업 중에 수정하지 않는다**(바깥 심판 불변 원칙). 기준을 바꿔야 하면 별도 커밋으로 사유를 남긴다.

## 7. v7.1 검증 (2026-12-31) — 218개 바깥 심판 체크 + 앱 흐름 캡처

```bash
cd work/abi-main && export PATH=/workspace/.tmp-node/node-v22.20.0-linux-x64/bin:$PATH
npx tsc --noEmit
npm test                       # 12단계 + v7.1 신규(extractBgWordmark · 5문답 생략/비환각 · SNS 초안 3종)
LD_LIBRARY_PATH=/workspace/.pwlibs/root/usr/lib/x86_64-linux-gnu python3 scripts/verify_v710_pages.py
```

- `verify_v710_pages.py` = v7.0 179검사 그대로 + v7.1 39검사 → **218/218 ALL OK**
  - `jini`(지니네 뼈해장국 · 5문답 실입력): `.hero-bgword`=`지니` · `aria-hidden` · `rgba(158,43,32,0.11)` · `Noto Serif KR 900` · `pointer-events:none` · `.seal` 0개 · 상태/제목과 겹침 0 · 320/360/390·1.25× 넘침 0 · 첫 화면 전화 CTA 보임.
  - `eomgane`(엄가네 → `엄가네`), `jini-long`(정성한상 → `정성`) 가로 넘침 0.
  - `jini-upload`: `<img>` 1장(800×600) · `.hero-bgword` 0(사진과 겹침 0) · 첫 화면 CTA 보임.
  - `jini-skip`: 가격표 자리 `.menu-ask`(“대표 상품과 가격은 전화나 매장에서 문의해 주세요.”) · `.board` 0 · 약속 0 · `#faq` 0 · `FAQPage` 0 · 가짜 가격·별점 0.
- 앱 로컬 웹 export(`expo export --platform web`)를 Playwright 로 실제 조작(호스팅 POST는 가짜 응답): 360×680·320×568 — 첫 화면 일러스트·라벨 3개·`시작하기` 첫 화면 안, 5문답 `1/5`~`5/5`·건너뛰기, 2페이지 링크+1200×630 홍보 카드, 3페이지 초안 3종+1탭 복사, 라벨 탭 이동·뒤로 가기. 캡처: `downloads/abi-v71-*.png`.

### 7.1 배포 전 미세 4곳 다듬기 (v7.1.0, 2026-12-31)

| 곳 | 수정 | 검수 캡처(`downloads/`) |
| --- | --- | --- |
| 홈 첫 화면 `SalesHomeScreen` | 부제 `가게 이름만 알려 주세요.` → `5가지 짧은 질문만 답해 주세요.\n나머지는 영업본부장이 챙길게요.` · 하단 중복 조용한 링크 `SNS 글 쓰기` 제거(`고객 답장 쓰기`만 유지, 정식 `3 SNS 글` 라벨·단계와 겹침 0) | `abi-v710-final-home-360.png` |
| 카톡 1200×630 홍보 카드 `promoCard.ts` | 모서리 첫 글자 워터마크(`지`) 삭제 → `extractBgWordmark`(지니·엄가네)를 카드 가운데 뒤에 `rgba(158,43,32,0.09)` 인주빛 배경 타이포로(01 히어로와 같은 장치, 글자형만·사진형 0) | `abi-v710-final-step2-card-360.png` |
| 어절 줄바꿈 `SalesFlowStepTwo`·`SalesFlowStepThree`·`SnsWriterScreen`(+`Screen` 부제) | `src/ui/keepAll.ts` 신규 — 글자 사이에 Word Joiner(U+2060)를 넣어 띄어쓰기에서만 줄이 바뀌게(Android·웹 공통 keep-all). 2페이지 제목 `2페이지 · 카톡 이미지와\n문자 보내기`(fit 10.2em) · 3페이지 제목 `3페이지 · SNS 글 쓰기`(fit 9.4em, 320에서도 1줄) · 말풍선·안내문·버튼 글자 전부 | `abi-v710-final-step2-360.png` · `abi-v710-final-step3-sns-360.png` |
| `StudioScreen` 부제 | `0개 미니앱`의 `미니앱`이 두 줄로 쪼개지지 않게 — `Screen` 부제에 keepAll, 356px 미만에선 `문서` 뒤에서 줄을 나눔 | `abi-v710-final-studio-360.png` |

- `npx tsc --noEmit` 0 · `npm test` 12단계 ALL PASS(send kit 15 — 카드 `bgWordmark`·`drawBgWordmark`·인주빛 rgba 검사로 갱신) · `scripts/verify_v710_pages.py` **218/218 ALL OK**.
- 앱 로컬 웹 export Playwright(360×680·320×568·390×844, 호스팅 POST 가짜 응답): 화면 13컷 × 3폭 = 39컷 전부 **어절 중간 줄바꿈 0** · 가로 넘침 0 · 콘솔/페이지 오류 0 · 홈 부제·조용한 링크·2페이지 제목 문구 검사 통과.
  - 어절 감사 = 모든 텍스트 노드의 글자별 줄 위치를 재서, 줄이 바뀌는 자리에 공백·줄바꿈·`-`·`/`가 없으면 실패. SNS 초안 본문은 원문을 주소만 빼고 keepAll(주소는 `-`에서 원래대로 꺾임), 복사 버튼은 원문 `draft.text` 그대로.
