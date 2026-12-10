# AbiCEO v2 — 1인 사업자 AI 직원 사령부

2026-12-10 작업. 1단계 `ABI` 셸(테스트 응답만)을 실제 직원 앱으로 확장한 기록.

## 1. 앱 이름

- 표시 이름은 `app.json`의 `expo.name` = **AbiCEO**, Android 라벨 `res/values/strings.xml`도 `AbiCEO`.
- slug(`android-ai-agent`)·패키지명(`com.ajak75.androidaiagent`)은 호환을 위해 유지.
- 사용자 회사 이름(`brandTitle`)은 기본 `AbiCEO`이며 `settings` 테이블 `brand_title`에 저장.
  - 상단 헤더의 이름 pill(모든 화면) 또는 회사·설정 탭에서 수정. 예: `모모CEO`.
  - 직원 보고 호칭과 헤더 부제("모모CEO 사령부 · 직원 5명")에 즉시 반영, 앱 재시작 후에도 유지.

## 2. 데이터 모델 (기기 로컬)

`src/store/types.ts`

| 테이블 | 필드 |
| --- | --- |
| `staff` | id, name, role, emoji, color, duties, tone, skills(JSON), is_active, created_at, updated_at |
| `threads` | id, staff_id(null=회의), kind, title, created_at, updated_at |
| `staff_messages` | id, thread_id, role, content, staff_id, staff_name, staff_emoji, sources(JSON), actions(JSON), created_at |
| `work_tasks` | id, staff_id, staff_name, title, detail, due_label, status, source, created_at, updated_at |
| `settings` | key, value, updated_at |
| `audit_logs` | id, action, detail, created_at |

- Android/iOS: `src/store/sqliteStore.ts` (`abiceo.db`, WAL, busy_timeout 3s).
- 웹 미리보기: `src/store/webStore.ts` (같은 모델을 localStorage `abiceo.store.v1`에 JSON으로).
  `src/store/index.ts`가 `Platform.OS`로 어댑터를 고르고, 최초 실행 시 스타터 직원 4명을 시드한다.

## 3. 검색 우선 파이프라인 (`src/brain/search.ts`)

- 키 없이 동작하는 공개 엔드포인트 2곳을 병렬 조회: 한국어 위키백과 `list=search`(origin=*), DuckDuckGo Instant Answer.
- 7초 타임아웃. 결과는 `ok`(출처 1~4건) / `empty`(연결됐지만 결과 없음) / `blocked`(오프라인·차단) 세 상태.
- 직원 개별 대화: 답변 전 1회 검색. 전체 회의: 안건으로 **1회만** 검색해 참여 직원에게 공유.
- 말풍선에는 실제 출처만 `🔍 서치 근거 n` 칩(탭하면 원문 링크)으로 표시.
  출처가 없으면 `실시간 서치 근거 없음 · 추정 안 함` 칩 + 본문에 `실시간 검색 확인 불가 — 추정하지 않음`.
- Gemini 사용 시 `tools: [{ google_search: {} }]`(Google Search Grounding)를 설정에서 켜고 끌 수 있고,
  groundingChunks의 실제 URL을 출처 칩에 합친다.

## 4. 무할루시네이션 원칙 (`src/brain/policy.ts`)

잠금(사용자가 끌 수 없음):

1. 답변 전 실시간 검색 필수
2. 확인되지 않은 가격·날짜·판매량·재고·법령 수치 금지
3. `[확인됨]` / `[미확인]` 구분 보고
4. 없는 숫자는 요청, 가정값은 "가정" 표시
5. 검색 실패는 "실시간 검색 확인 불가 — 추정하지 않음"

로컬 엔진·LLM 시스템 프롬프트·LLM 응답 후처리(`ensureHonestyFooter`)에 동일하게 적용된다.
회사·설정 탭에 잠금 카드로 상시 노출된다.

## 5. 로컬 엔진 (`src/brain/local.ts`)

- `margin_calc`: 도매가/배송비/판매가/수수료 파싱(만원·천원 지원). 수수료 미입력 시 11% 가정 표시.
  수수료·순수익·마진율·손익분기 판매가 계산. 마진 20%↑ 진행 추천, 10~20% 보류, 10%↓ 패스.
  판매가 없으면 목표 마진 15/20/30% 권장가 계산. 원가 없으면 숫자 요청(추정 금지).
- `sns_copy`: 유튜브 본편(제목 3안·설명·태그), 쇼츠(훅·고정댓글), 인스타(캡션·해시태그·고정댓글), 틱톡.
- `phone_action`/`checklist`: 날짜(오늘/내일/모레/N월 N일/요일)·시간 파싱, 할 일 분리 → `work_tasks` 저장 + 버튼.
- `cs_reply`: 반품·교환·배송·불량·거래처 견적 유형별 답장 초안 + 내부 메모.
- 전체 회의: 각 직원이 `이름 · 직책`과 담당 관점의 **실행안 1건**을 짧게 보고(판단/지금 할 일/제가 맡을 것/[확인됨]/[미확인]/서치).

## 6. 폰 실행 인텐트 (`src/brain/actions.ts`)

- `📅 캘린더`: Google Calendar TEMPLATE URL(시간 있으면 1시간 블록, 없으면 종일).
- `📞 전화` `tel:`, `💬 문자` `sms:?body=`, `🔍 검색` Google 검색 URL.
- 날짜·전화번호가 감지될 때만 해당 버튼 생성. 모두 사용자가 눌러야 열린다(자동 실행 없음).

## 7. 선택적 LLM (`src/brain/llm.ts`, `keyStore.ts`)

- Groq: `llama-3.3-70b-versatile` → 실패 시 `llama-3.1-8b-instant`.
- Gemini: `gemini-2.5-flash` → `gemini-2.0-flash`.
- 키는 Android Keystore(`expo-secure-store`), 웹은 localStorage. 화면에는 마지막 4자리만.
- 호출 실패·키 없음·한도 초과 시 로컬 엔진으로 자동 전환하고 말풍선에 실패 사유를 표시한다.
- 모든 요청의 system 프롬프트에 회사명·대표자·업종·공통 규칙·검색 결과·잠금 원칙이 들어간다.

## 8. 화면

| 탭 | 파일 | 내용 |
| --- | --- | --- |
| 직원 | `StaffScreen.tsx` | 명부, 채용/수정 모달(`StaffEditorModal`), 활성 토글, 대화하기 |
| 업무실 | `ChatScreen.tsx` | 직원 선택 바 + 📢 전체 회의, 말풍선(복사·출처·실행 버튼), 대화 비우기 |
| 할일 | `TaskScreen.tsx` | 직원별 현황·필터·완료 토글·수동 추가·삭제 |
| 회사 | `SettingsScreen.tsx` | 브랜드/회사 프로필, 두뇌 선택·키·grounding, 잠금 원칙, 백업/초기화 |

## 9. 검증 (2026-12-10)

`npx tsc --noEmit` 0건, `npx expo export --platform web` 성공, Playwright(390×844) 콘솔·페이지 오류 0건.

실제 수행: 시드 4명 → `모모CEO` 변경(새로고침 유지) → 새 직원 `마케팅 요정` 채용 → 전체 회의 5명 보고 →
`[복사]` → 할일 저장 → 단일 직원 마진 계산(`도매가 8,900 / 배송비 2,500 / 판매가 19,900 / 수수료 11%`
→ 수수료 2,189원, 순수익 6,311원, 마진율 31.7%, 손익분기 12,900원, 진행 추천) → 잠금 원칙 카드.

스크린샷: `downloads/abi-v2-staff.png`, `abi-v2-hire.png`, `abi-v2-meeting.png`, `abi-v2-meeting-all.png`,
`abi-v2-tasks.png`, `abi-v2-margin.png`, `abi-v2-settings.png`, `abi-v2-policy.png`.

## 10. 남은 확인

- 실기기 `expo-sqlite` 경로(웹 검증은 localStorage 어댑터), APK 빌드·설치.
- Groq/Gemini 실제 키 호출(키 미보유로 로컬 폴백만 확인).
- 검색 엔드포인트는 네트워크·CORS 환경에 따라 `blocked`가 될 수 있으며, 그때는 추정하지 않는다.
