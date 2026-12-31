# ABI — 디자인 원칙 (DESIGN.md · v7.0 기준)

> 기준일 2026-12-31 · 적용 `6.2.2 → 7.0` · 짝 문서: `PRODUCT.md` · `SECURITY.md` · `VERIFY.md`
> 참고 스킬: **Emil Kowalski**(`emil-design-eng`·`mobile-native`·`break-ui`) · **Impeccable**(슬롭 탐지 63규칙·`critique`·`polish`·`typeset`·`harden`) · **Hallmark/Unslop**(한국어 `cjk.md`) · **MotionSites v2.0.0**(절제된 스크롤 모션).

## 1. 두 개의 다른 세계 — 절대 섞지 않는다

| | ABI 앱 본체 (사장님이 쓰는 화면) | 손님용 광고페이지 (손님이 보는 결과물) |
| --- | --- | --- |
| 목적 | 일하는 도구 — 조용하고 읽기 쉬움 | 가게의 간판 — 업종마다 완전히 다른 매거진 |
| 바탕 | Warm hanji `#FCF9F2` · 베이지 띠 `#F3E9DD` | 업종별 4종(§3) — 서로 공통 색 0 |
| 포인트 | 슬레이트 블루 `#1D608B` (통일 CTA·아이콘) | 업종별 1색(인주·카라멜·세이지·슬레이트) |
| 서체 | `Noto Sans KR`(제목 Bold·본문 Regular) + `Libre Baskerville Bold`(A·BI 워드마크만) | 업종별 세리프+라틴 조합(§3) |
| 원칙 | 화이트 여백 · 실물 사진 · 절제된 색 | 사진 0장 · 타이포 그래픽만으로 잡지 표지급 |

토큰 단일 출처: `src/theme/index.ts` (`colors`, `fonts`, `radius`, `spacing`).

## 2. ABI 앱 본체 토큰 (v6.0 한지 → v7.0 유지)

| 역할 | 값 | 비고 |
| --- | --- | --- |
| background (한지) | `#FCF9F2` | 모든 화면의 바탕 |
| band / surfaceMuted | `#F3E9DD` | 01·03 화면 아래 띠, 안내 블록 |
| field | `#FDFCF7` | 입력칸 속 |
| border / divider | `#D8D1C7` / `#E2DACE` | 1px 헤어라인 |
| borderStrong / outline | `#A39C90` / `#8F887C` | 입력 테두리·외곽선 버튼 |
| text (먹빛) | `#322A22` | 제목·본문 |
| textMuted | `#655C53` | 부제·도움말 |
| textFaint | `#8C8173` | 조용한 두 번째 링크 (본문에 쓰지 않음) |
| accent | `#1D608B` (pressed `#184F73`, soft `#E9F1F6`, onAccent `#FBF8F2`) | 통일 CTA · A·BI 아이콘 바탕 |
| gold | `#C7B089` | 샴페인 골드, 워드마크 장식만 |
| status | success `#2F6B4F` · warning `#8A5A1E` · danger `#A04B36` | 점 또는 한 단어, 배너 금지 |

- 서체: `fonts.heading = NotoSansKRBold`, `fonts.sans = NotoSansKR`, `fonts.serifLat = LibreBaskervilleBold`(A·BI 워드마크 전용). 제목에 Gowun Batang을 다시 쓰지 않는다(손님 광고페이지 전용).
- radius·spacing: `src/theme/index.ts` 값만 쓴다. 화면에 새 hex를 하드코딩하지 않는다(감사 대상: `V7_AUDIT_AND_PLAN.md` §2).

### 금지 룩 (보라·형광·이모지·AI 데모 룩 0건)

- 보라/인디고/네온 그라디언트 버튼, 형광 민트·시안 강조, 다크 글로우·방사형 후광.
- 이모지 아이콘(📌✨🚀 등) — 아이콘은 `@expo/vector-icons` 선 아이콘만.
- "AI 데모" 룩: 글자 그라디언트, 카드 속 카드, 제목마다 둥근 아이콘 타일, 01/02/03 번호 섹션 라벨, 작은 영문 키커를 제목 위에 얹기.
- 과한 그림자·하드 오프셋 섀도, 바운스 이징, 깜빡이는 커서·맥박 점.

## 3. 손님용 광고페이지 4종 — 업종별 디자인 시스템

공통: **5단락**(① 타이포 히어로 ② 이야기와 세 가지 약속 ③ 가격표 ④ FAQ 3문 아코디언 ⑤ 오시는 길·마감 CTA) + 바이럴 푸터 + 슬림 하단 바 + 48px 도우미 버튼.
공통 규칙: 사진 0장(`<img>` 0) · `lang="ko" translate="no" class="notranslate"` · `tel: target="_top"` · 가상 번호 `010-0000-0000` · FAQ 화면 문답 == `FAQPage` JSON-LD · `LocalBusiness` 계열 JSON-LD · 글자 최소 12px · 대비 4.5:1 이상 · 본문 `word-break: keep-all; text-wrap: pretty`, 제목 `text-wrap: balance`.

| | 01 종로 뼈해장국 (한식·국밥) | 02 온기 제과점 (베이커리) | 03 결 스킨랩 (뷰티) | 04 바른 설비케어 (출장 서비스) |
| --- | --- | --- | --- | --- |
| 무드 | 한지 · 먹빛 · 인주, 장부 같은 메뉴판 | 버터 크림 · 에스프레소, 유럽 소형 베이커리 매거진 | 화이트 · 딥 세이지, 럭셔리 에스테틱 룩북 | 클린 오프화이트 · 딥 슬레이트, 신뢰형 B2B 서비스 |
| 바탕 | `#F5EFE3` (상단 `#EFE7D7` → 아래로) | `#FBF2E0` · 띠 `#F3E5C8` | `#FDFCFA` · 띠 `#EEF1EC` | `#F6F8F8` · 띠 `#E6EEF3` |
| 먹/본문/보조 | `#1B1611` / `#3F3529` / `#5E5344` | `#2B1E14` / `#44332A` / `#6B5747` | `#1D201E` / `#3A3E3B` / `#5C625E` | `#12293A` / `#33424E` / `#4F5F6C` |
| 포인트(1색) | 인주 `#9E2B20` | 카라멜 `#8A4B1A` | 딥 세이지 `#2F5245` | 슬레이트 블루 `#17456A` |
| 헤어라인 | `#D3C5AC` / 규칙 `#C2B293` | `#D9C6A4` / `#CDB68F` | `#E3DFD6` / `#D6D2C7` | `#D3DDE3` / `#BFCED8` |
| 제목 서체 | Noto Serif KR 700·900 | Noto Serif KR 700 + Playfair Display 600·700 | Noto Serif KR 300·500 + Cormorant Garamond 400·500 | Noto Sans KR 700·900 + IBM Plex Mono 500·600 |
| 본문 서체 | Noto Sans KR 400 | Noto Sans KR 400 + Playfair italic | Noto Sans KR 400 | Noto Sans KR 400 |
| 모서리 | 2–3px (각진 인장) | 6px (둥근 카드) · 칩 999px | 0px (각진 럭셔리) | 3–4px (실용·명확) |
| 히어로 | 큰 세리프 3줄 + 붉은 낙관(鐘路) + 대형 `전화하기` | 마스트헤드 ONGGI + 세리프 헤드라인 + 프랑스어 이탤릭 | 워드마크 '결' + 얇은 세리프 2줄 + 1px 세로선 | 900 굵기 헤드라인(핵심 단어에 밑줄 포인트) + 3칸 신뢰 띠 |
| ② 이야기 | 인용 스트립 + 3약속(한자 수 一·二·三) | 밴드 인용 카드 + 3약속(프랑스어 라벨) | 얇은 인용 + 3약속(I·II·III 로마 숫자) | 강조 인용 + 3약속(체크 원형) |
| ③ 가격표 | 장부형 리스트 + 점선 리더 + BEST 배지 | 굽는 시간표(시각) + 2열 카드 그리드 | 헤어라인 가격 리스트 + 추천 배지 | 표(table) + 작업 전 체크리스트 + 출장 범위 + 4단계 |
| ④ FAQ | 세리프 Q + 붉은 A | 이탤릭 Q./A. + `+` 회전 | 얇은 세리프 + `+` 회전 | 모노 Q1/Q2/Q3 + `−/+` 바 | 
| ⑤ 마감 | 먹빛 초대 카드 + 인주 버튼 | 에스프레소 초대 카드 + 카라멜 버튼 | 세이지 초대 카드 + 화이트 버튼 | 네이비 초대 카드 + 베이지 버튼 |
| 도우미 버튼 | 인주 점·각진 패널 | 둥근 12px 패널·따뜻한 카드 | 각진 패널·헤어라인 | 각진 8px·왼쪽 포인트 바 |
| 프리뷰 파일 | `work/abi-v7-preview/01-korean-soup.html` | `02-bakery.html` | `03-beauty.html` | `04-service.html` |

### 5단락 불변 규칙

1. **히어로**: 가게명 · 한 줄 약속 · 영업 상태 · `전화하기`(tel) · 보조 링크 1개. 첫 화면(스크롤 0)에서 모바일 하단 바(≈65px)에 가리지 않고 CTA까지 보인다.
2. **이야기 & 세 가지 약속**: 인용 1 + 본문 1문단 + 약속 3행. 숫자 실적·후기·수상 금지.
3. **가격표**: 항목 이름 · 설명(한 줄) · 가격(원, `tabular-nums`) · 대표/추천 배지 1개 이하 + 안내 노트 1.
4. **FAQ**: `details/summary` 네이티브 3문(첫 항목 열림, JS 없이 동작) + `FAQPage` JSON-LD와 **글자까지 일치**.
5. **오시는 길 & 마감**: 사실 표(주소·전화·영업시간·주차·예약) + 칩 4~5 + 지도 버튼 2(네이버·카카오) + 마감 초대 카드 + 푸터(상호·주소·`ABI로 만든 광고페이지 · 우리 가게도 10초 만에 만들기 →`).

## 4. 타이포그래피 (Hallmark / Unslop `cjk.md` 한국어 규칙)

- `word-break: keep-all; overflow-wrap: anywhere` — 한국어 어절 중간 줄바꿈 금지(긴 URL·숫자만 예외적으로 끊김).
- 제목·인용·짧은 카피: `text-wrap: balance` / 본문: `text-wrap: pretty` — **고아 줄바꿈(마지막 줄 1글자) 0**.
- 최소 글자 **12px**(0.75rem). 라벨·배지도 12px 미만 금지.
- 본문 행간 1.7~1.9(한국어), 제목 행간 1.14~1.5. 본문 줄 길이 ≤ 30em(모바일 1열).
- 자간: 제목 -.01 ~ -.03em / 라틴 소형 라벨 .1~.5em는 **영문 장식에만**, 한국어 본문 자간 확대 금지.
- 숫자·가격: `font-variant-numeric: tabular-nums`(세리프는 `lining-nums`). 전화번호는 산세리프로 읽기 쉽게.
- 기울임(italic)은 라틴 장식 문구에만. 한국어 기울임 금지.

## 5. 320 / 360 / 390px + 글자 1.25× 규칙

| 항목 | 규칙 |
| --- | --- |
| 기준 뷰포트 | `320×568`(최소) · `360×680`(주력) · `390×844`(큰 폰) + `390`에서 `html{font-size:20px}`(1.25배) |
| 단위 | 모든 글자 크기는 `rem`(1.25× 검증이 실제로 커지도록). 여백은 `px`+`clamp()` |
| 좌우 여백 | `--pad: 22~24px` · 360px 이하 `18~20px` |
| 가로 넘침 | `documentElement.scrollWidth <= innerWidth` — 모든 뷰포트·1.25×에서 0 |
| 화면 밖 요소 | 본문 요소 `getBoundingClientRect()`가 뷰포트 밖으로 나가지 않음(도우미 패널·스킵 링크 제외) |
| 줄바꿈 허용 | 버튼·칩·표 칸은 `flex-wrap` / `min-width:0` / `overflow-wrap:anywhere`로 1.25×에서도 안 깨짐 |
| 히어로 높이 | 모바일 `min-height: calc(100svh - 66px)` — 하단 바에 CTA가 가리지 않음 |
| 버튼 | 최소 높이 54px(보조 48~50px), `touch-action: manipulation`, `:active scale(.97)`, 호버는 `(hover:hover) and (pointer:fine)`에서만 |
| 터치 | `-webkit-tap-highlight-color: transparent`, 고정 호버 없음(`mobile-native`) |
| 모션 | `IntersectionObserver` 등장(14px·0.7s·ease-out `cubic-bezier(.23,1,.32,1)`), 2.8s 뒤 전부 표시(안전장치), `prefers-reduced-motion: reduce`에서 즉시 표시·전환 없음 |
| 인쇄 | `@media print`에서 하단 바·도우미 숨김, 본문 전부 표시 |

## 6. 컴포넌트 규칙

- **버튼**: 한 화면에 주 행동 1개(채움). 보조는 외곽선 1개. 둥근 반경은 업종 토큰만.
- **칩**: 32px 높이, 글자 12~13px, 한 줄 말줄임 없음(줄바꿈 허용).
- **도우미(버튼형 미니 영업본부장)**: 48px 원형 + 작은 태그(열면 사라짐). 스크롤 90px 전에는 숨겨 히어로 CTA를 가리지 않는다. 패널은 `width min(328px, 100vw-28px)`, `max-height 68svh` 스크롤. 답변은 **페이지에 이미 있는 가게 정보만** 사용(네트워크 요청 0). Escape·바깥 클릭 닫힘, `aria-expanded` 갱신.
- **FAQ 아코디언**: 네이티브 `details`(JS 0), 첫 항목 열림, 열림 애니메이션 0.26s.
- **아이콘**: 업체 로고가 없을 때는 이모지 대신 글자 모노그램(예: 04의 `바`) 또는 선 SVG만.

## 7. v7.0 반영 시 지킬 것 (Phase 2)

- `src/docs/salesStyles.ts`의 4종 톤 CSS와 `salesTemplate.ts` 마크업을 이 문서의 4종 시스템으로 교체(§3 표가 정본).
- 기존 v6.2.2의 `eyebrow`·`01·02` 번호 라벨·작은 영문 키커는 위험 요소 → 새 시스템에서는 제목 **아래** 캡션으로 이동(프리뷰 02·03·04 방식).
- 앱 본체는 `src/theme/index.ts` 토큰만 사용. `StudioScreen.tsx`의 파스텔 타일 색(분홍·하늘·민트·라벤더·노랑)은 v6.2.2 한지 톤과 충돌 → Phase 2에서 토큰으로 교체(§`V7_AUDIT_AND_PLAN.md`).

## 8. v7.1 — 01 히어로의 은은한 인주빛 배경 타이포

- `01` 한식·국밥/한식당/일반 가게/공방(`soup`)의 빨간 네모 1글자 낙관(`.seal`)은 v7.1에서 **완전히 제거**했다.
- 대신 히어로 상단, 머리줄(상호·주소) 아래 빈 한지 공간에 상호 핵심어 2~3자를 `Noto Serif KR 900`, `rgba(158,43,32,0.11)`, `pointer-events:none`, `aria-hidden="true"`로 크게 둔다(장식 — 대비 기준에서 제외).
- 크기는 글자 수로 정한다: `font-size: min(88vw / 글자수, 600px / 글자수)` — 320/360/390 + 1.25×에서 가로 넘침 0.
- 사진 올리기형(`upload`)에서는 사진과 겹치지 않도록 배경 타이포를 그리지 않는다. `02`·`03`·`04`는 그대로.
- 앱 본체: 영업본부장 6프레임 양복은 앱 CTA와 같은 `#1D608B`. 첫 화면 `1→2→3` 일러스트(`assets/flow-123-skyblue.webp`, 1120×630) 아래 라벨(광고페이지·카톡·문자·SNS 글)은 `#1D608B` 숫자 배지 + 베이지(`#F3E9DD`) 알약 버튼.
