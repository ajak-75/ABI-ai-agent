# AbiCEO — 1인 사업자 AI 직원 사령부

이름을 붙여 쓰는 1인 사업자용 AI 직원 앱입니다. 기본 이름은 **AbiCEO**이고, 사용자가 원하면
`모모CEO`처럼 언제든 바꿀 수 있습니다. 상단 헤더의 이름을 누르면 바로 수정됩니다.

**v3 · 미니멀 화이트 럭셔리** — 순백 종이 바탕(`#FFFFFF`) + 웜 오프화이트(`#F7F7F5`) + 딥 차콜 잉크(`#111111`),
1px 헤어라인 보더, 이모지 대신 **한 글자 모노그램**, 그리고 첫 실행 **온보딩** 화면.

- Expo SDK 58 · React Native 0.88 · TypeScript 6 (strict)
- `expo-sqlite` 로컬 DB(Android/iOS) · 웹 미리보기는 동일 모델의 localStorage 어댑터
- `expo-secure-store`(Android Keystore)에 API 키만 저장 · 앱 화면·로그·SQLite에는 키가 남지 않음
- Development Build 기준(`expo-dev-client` + `eas.json` APK 프로파일)

## 핵심 기능

| 항목 | 내용 |
| --- | --- |
| 온보딩 | 첫 실행 시 `사령부를 세웁니다` 화면 — 호칭/회사명 + 시작 방식(빈 팀 0명 / 추천 스타터 4명). `onboarding_done` 설정으로 1회만 표시 |
| 직원 명부 | 원하는 만큼 채용·이름 변경·직책/해야 할 일/말투 수정·비활성화·삭제. 카드에는 모노그램 한 글자·이름·직책·2줄 요약만 |
| 업무실 | 직원별 대화방 + **전체 회의**. 회의에서는 참여 직원이 각자 자기 업무 관점으로 1건씩 보고 |
| 답변 도구 | 모든 답변에 `[복사]`, 실제 폰 실행 버튼(캘린더·문자·전화·검색)을 미니멀 라인 칩으로 |
| 할일 | 직원별 추출·배정 체크리스트, 완료 토글, 직원별 오늘 현황 |
| 두뇌 | 0원 내장 로컬 엔진(기본) ↔ Groq/Gemini 무료 API 키, 실패 시 자동 로컬 폴백 |
| 회사 설정 | 회사명·대표자명·업종·공통 규칙이 모든 직원 시스템 프롬프트에 자동 주입 |
| 데이터 | 기기 안에만 저장, 백업 JSON 복사, 대화만 지우기, 전체 초기화(스타터 재채용), **초기 화면(신규 회원)으로 리셋** |

## v3 디자인 토큰

`src/theme/index.ts` 한 곳에서 관리합니다.

| 토큰 | 값 | 쓰임 |
| --- | --- | --- |
| `background` / `surface` | `#FFFFFF` | 모든 화면의 종이 바탕 |
| `surfaceMuted` / `surfaceSunken` | `#F7F7F5` / `#F4F4F2` | 입력창·보조 칩·선택 카드 |
| `text` / `textMuted` / `textFaint` | `#111111` / `#71717A` / `#A1A1AA` | 본문 / 메타 / 보조 |
| `border` / `divider` | `#EAEAE6` / `#EFEFEB` | 1px 헤어라인 |
| `accent` | `#111111` (텍스트 `#FFFFFF`) | CTA·선택 상태·내 말풍선, 앱의 유일한 "색" |
| `success` / `warning` | `#15803D` / `#92400E` | 활성 점, 미확인 표시 — 면이 아니라 점·글자로만 |
| `monogramTones` | 웜스톤·슬레이트·세이지·클레이·차콜 | `Monogram` 아바타 배경 5종 |

- 아바타는 `StaffAvatar` → `Monogram`: 이름 첫 글자 1자를 톤 배경 위에. 이모지는 데이터(`staff.emoji`)에만 남고 화면에는 나오지 않습니다.
- 카드는 흰 바탕 + 1px 보더(r16), 그림자 없음. 하단 탭은 라인 아이콘 + 차콜/그레이 색 구분.
- 온보딩·설정의 파괴적 확인은 `src/ui/confirm.ts`의 `confirmAction`을 씁니다. React Native Web의 `Alert`가 no-op이라
  웹 미리보기에서는 브라우저 confirm으로 대체합니다.

## 온보딩 (첫 실행 · 신규 회원)

1. `onboarding_done` 설정이 없으면 탭 대신 환영 화면이 뜹니다.
2. ① 사장님 호칭/회사명(비우면 `AbiCEO`) ② 시작 방식 — **직접 채용하며 시작하기(빈 팀 0명)** 또는 **추천 스타터 팀(4명)**.
3. `[사령부 시작하기]` → `brandTitle` 저장 + 선택한 팀 세팅 + `onboarding_done = '1'`.
4. 이미 쓰던 데이터가 있으면 호칭이 미리 채워지고, 스타터 팀을 고르면 중복 채용하지 않습니다.
   빈 팀을 고르면 **대화가 없는** 스타터 직원만 정리합니다.
5. `회사·설정` 맨 아래 **초기 화면(신규 회원)으로 리셋** — 모든 데이터를 지우고 온보딩부터 다시. (진행 전 확인창)

## 절대 원칙 (잠금 · 끌 수 없음)

1. **답변 전 실시간 서치 필수** — 위키백과 검색 API + DuckDuckGo Instant Answer를 먼저 조회하고,
   실제 확인된 출처만 `서치 근거` 칩으로 표시합니다. Gemini 사용 시 Google Search Grounding을 켤 수 있습니다.
2. **거짓·추정 금지** — 확인되지 않은 가격·날짜·판매량·재고·법령 수치를 지어내지 않습니다.
3. **[확인됨] / [미확인] 구분** — 확인한 사실과 못 한 항목을 나눠 보고합니다.
4. **없는 숫자는 요청** — 원가·수수료·판매가가 없으면 임의로 넣지 않고 필요한 값을 요청하며,
   가정한 값은 "가정"이라고 표시합니다.
5. **검색 실패는 솔직하게** — 오프라인·차단·결과 없음이면 `실시간 검색 확인 불가 — 추정하지 않음`을 표시합니다.

## 로컬 엔진이 실제로 하는 계산

- **소싱·마진**: 도매가·배송비·판매가·수수료(기본 11%, 가정 표시)로 수수료·순수익·마진율·손익분기 판매가를
  계산하고 `진행 추천 / 보류 / 패스`로 판정합니다. 판매가가 없으면 목표 마진별 권장가를 계산합니다.
- **SNS**: 유튜브 본편 3안·설명·태그, 쇼츠 훅·고정댓글, 인스타 캡션·해시태그, 틱톡 훅을 한 번에 만듭니다.
- **일정·실행**: 날짜/시간/할 일을 파싱해 체크리스트로 저장하고 캘린더·전화·문자·검색 인텐트를 만듭니다.
- **CS·거래처**: 반품·교환·배송·불량·견적 유형별 정중한 답장 초안과 내부 처리 메모를 만듭니다.

## 실행

```bash
npm install
npm run typecheck        # tsc --noEmit
npm run config           # Expo 설정 검증
npm start                # development build 서버 (expo-dev-client)
```

웹 미리보기(검증용): `npx expo export --platform web` → `dist/`를 정적 서버로 열기.

### APK 빌드

```bash
npx eas-cli build -p android --profile development
# 또는 JDK 17 + Android SDK 로컬 빌드
npm run prebuild:android && cd android && ./gradlew assembleDebug
```

CI 워크플로우 `.github/workflows/android-debug-apk.yml`은 그대로 유지됩니다(패키지명 `com.ajak75.androidaiagent` 유지).

## 구조

```
App.tsx                       브랜드/탭 내비게이션 · 부팅
src/
  store/                      도메인 모델 · SQLite 어댑터 · localStorage 어댑터 · 시드
  brain/                      검색 파이프라인 · 로컬 엔진 · Groq/Gemini · 폰 인텐트 · 잠금 원칙
  ui/                         AppContext · 4개 화면 · 공용 컴포넌트
  theme/                      색·간격·타이포 토큰
  (legacy) memory/ router/ engine/ tools/ security/  — 1단계 코드, 새 화면에서는 사용하지 않음
docs/                         설계·검증 문서
```

## 검증 (2026-12-10)

- `npx tsc --noEmit` 오류 0건
- `npx expo export --platform web` 성공, Playwright 390×844에서 콘솔/페이지 오류 0건
- 실제 확인: 스타터 시드 · 새 직원 채용 · 브랜드 `모모CEO` 변경(새로고침 후 유지) · 전체 회의 5명 보고 ·
  `[복사]` 동작 · 마진 계산(순수익 6,311원 / 마진율 31.7% / 손익분기 12,900원 / 진행 추천) · 할일 저장 · 잠금 원칙 표시

## 남은 것

- APK 빌드·폰 설치 검증(메인 확인 후)
- 실기기에서 `expo-sqlite` 어댑터 검증(웹은 localStorage 어댑터로 검증 완료)
- Groq/Gemini 실제 키로 호출 검증(키 미보유 상태에서는 로컬 폴백 경로만 확인)
