# AbiCEO v3 — 미니멀 화이트 럭셔리 UI 개편 기록

작업일: 2026-12-10 (KST) · 대상: `work/android-ai-agent`
범위: UI 전면 개편 + 첫 실행 온보딩. **DB 스키마 · 뇌(로컬/LLM) · 검색 · 거짓금지 정책 로직 유지.**
커밋·푸시·APK 빌드는 이번 작업에서 하지 않았습니다.

## 1. 왜 바꿨나

사용자가 v2 화면을 보고 **"너무 촌스럽고 AI틱 해!"**라고 지적 → 디자인 선택지에서
**🤍 미니멀 화이트 럭셔리(순백 여백 + 차콜 블랙 + 깔끔한 이니셜)**를 선택.
v2의 보라색(`#4F46E5`) 액센트·파스텔 알약 칩·이모지 아바타·`4 / 4 / ∞` 통계 박스가 원인이었습니다.

## 2. 바뀐 것

### 컬러 & 타이포 (`src/theme/index.ts`)
| 역할 | v2 | v3 |
| --- | --- | --- |
| 배경 | `#F4F5FA` (푸른 회색) | `#FFFFFF` / 웜 오프화이트 `#F7F7F5` |
| 액센트(CTA·선택·내 말풍선) | `#4F46E5` 보라 | `#111111` 차콜 (텍스트 흰색) |
| 보더 | `#E2E6F0` | `#EAEAE6` 1px 헤어라인, 구분선 `#EFEFEB` |
| 본문/메타 | `#12141A` / `#5F6775` | `#111111` / `#71717A` / `#A1A1AA` |
| 상태 | 초록·주황 파스텔 면 | 세이지 `#15803D`, 미확인 `#92400E` — 점·글자로만 |
| 제목 | 22px · 700 | 26px · 600 · letterSpacing -0.7 (에디토리얼) |

### 화면
- **직원**: `4 / 4 / ∞` 통계 박스·설명 카드 삭제. 헤더는 `AbiCEO ✎` 워드마크 + 큰 `직원` + `4명 · 회의 참여 4명`,
  우측 검정 pill `+ 새 직원`. 카드는 모노그램 · 이름 · 직책 · 2줄 요약 · 회의 참여 스위치 + `수정`(회색 텍스트)/`대화하기`(차콜).
  스킬 알약 칩(`마진·원가 계산`), `말투 · …` 칩, 이모지 전부 제거.
- **업무실/전체 회의**: 선택 pill은 모노그램 + 이름(선택 시 차콜 채움), `📢` 제거. AI 말풍선은 흰 바탕 + 헤어라인,
  상단에 모노그램 + 이름 + 직책(작은 회색). 액션(복사·캘린더·문자·전화·검색)은 단색 라인 아이콘 + 텍스트 칩.
- **할일**: 직원별 현황 카드(모노그램 24 · 3px 진행선), 필터 pill, 체크박스 r6, 마감 표시는 색 글자로.
- **회사·설정**: 입력창은 오프화이트 면, AI 두뇌 선택은 차콜 채움, 원칙 카드는 잠금 배지 + 세이지 체크. 맨 아래
  **처음부터 다시 → 초기 화면(신규 회원)으로 리셋** 섹션 추가.
- **탭바**: 라인 아이콘 4종, 활성 차콜/비활성 `#A1A1AA`, 상단 헤어라인.
- **직원 편집 모달**: 이모지 선택 대신 **모노그램 톤 5종** 선택(저장값은 `staff.color`, 톤 배경 hex). 이모지 데이터는 유지.

### 온보딩 (신규)
- `src/ui/screens/OnboardingScreen.tsx` — `onboarding_done` 없을 때 자동 표시.
- 입력: 사장님 호칭/회사명(placeholder `AbiCEO`), 시작 방식 2카드(빈 팀 0명 / 추천 스타터 4명), `[사령부 시작하기]`.
- 저장: `brand_title` + 팀 세팅 + `onboarding_done = '1'`. 빈 팀은 **대화가 없는** 스타터 직원만 정리(사용자 작업 보존).
- 기존 사용자가 업그레이드하면 호칭이 미리 채워져 그대로 진행해도 값이 유지됩니다.
- `회사·설정 → 초기 화면(신규 회원)으로 리셋`(`resetToOnboarding`): 전체 삭제 + `onboarding_done='0'` → 환영 화면부터 재시작.

### 그 밖
- `confirmAction`(`src/ui/confirm.ts`): RNW의 `Alert`가 no-op이라 삭제·리셋 확인이 웹 미리보기에서 조용히 무시되던 문제 해결
  (네이티브=시스템 다이얼로그, 웹=브라우저 confirm).
- `MiniSwitch`: RNW가 `trackColor`를 무시해 스위치가 초록으로 나오던 문제 → `activeTrackColor`/`activeThumbColor` 동시 전달.
- 회의 보고 본문에서 말풍선 헤더와 중복되던 `🧮 이름 · 직책` 머리줄과 인사말 앞 이모지 제거(내용·계산 로직은 그대로).
- `package.json` / `app.json` 버전 3.0.0 (versionCode 3).

## 3. 검증 (2026-12-10)

| # | 명령 | 결과 |
| --- | --- | --- |
| 1 | `npx tsc --noEmit` | **오류 0** |
| 2 | `npx expo export --platform web` | **성공** — `dist/` (index 1.5MB + webStore 청크) |
| 3 | `npx expo export --platform android --output-dir dist-android` | **성공** — Hermes 번들 `index-*.hbc` 2.7MB |
| 4 | `.verify/preview_check_v3.py` (Playwright 390×844, dsf 2) | **19/19 체크 통과, 콘솔 오류 0, 페이지 오류 0** |
| 5 | `.verify/legacy_upgrade_check.py` (v2 localStorage 데이터 + `onboarding_done` 없음) | **통과** — 환영 화면에 기존 호칭(`모모CEO`) 미리 채움, 진행 후 직원 1명 유지·스타터 중복 없음 |
| 6 | `npm test` (스키마·로직 6건) | **통과** — TypeScript 6의 `moduleResolution node` 폐기 경고로 깨져 있던 `scripts/run-tests.sh`의 컴파일·경로를 함께 수정 |

스크린샷(`downloads/`): `abi-v3-onboarding.png`, `abi-v3-staff.png`, `abi-v3-meeting.png`, `abi-v3-settings.png`
+ 보조 `abi-v3-tasks.png`, `abi-v3-settings-reset.png`, `abi-v3-onboarding-reset.png`, `abi-v3-staff-empty.png`,
`abi-v3-hire.png`, `abi-v3-meeting-full.png`.

재현:

```bash
export PATH=/workspace/.local/node/bin:$PATH
cd work/android-ai-agent
npx tsc --noEmit
npx expo export --platform web
# 이 컨테이너의 Chromium은 /workspace/.local/browserlibs의 공유 라이브러리가 필요합니다
LD_LIBRARY_PATH=/workspace/.local/browserlibs python3 .verify/preview_check_v3.py
LD_LIBRARY_PATH=/workspace/.local/browserlibs python3 .verify/legacy_upgrade_check.py
```

검증 로그: `.verify/run-v3.log`
