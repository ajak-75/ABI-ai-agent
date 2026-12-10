# 검증 기록 — PHASE 1

작업 환경: Linux 컨테이너(2 vCPU, RAM 1.5GB, JDK·Android SDK 없음) · Node 22.13.0(임시 설치) · npm 10.9.2 · Python 3.12
검증 일시: 2026-11-20 (KST)

## 실행한 명령과 결과

| # | 명령 | 결과 |
| --- | --- | --- |
| 1 | `npx tsc --noEmit` | **통과** (오류 0) |
| 2 | `npx expo config --type public` | **통과** — name/slug/package(`com.ajak75.androidaiagent`)/plugins/sdkVersion 58.0.0 정상 해석 |
| 3 | `npx expo-doctor` | **20/20 통과** (초기 18/20 → 아래 수정 후 통과) |
| 4 | `npx expo prebuild --platform android --clean` | **통과** — `android/` 생성, `android/app/src/main/AndroidManifest.xml`, `gradlew` 등 생성 |
| 5 | `npx expo export --platform android` | **통과** — Hermes 번들 `index-*.hbc` 2.6MB 생성(모듈 해석 오류 없음) |
| 6 | `./gradlew --version` (android/) | **실패** — `ERROR: JAVA_HOME is not set and no 'java' command could be found in your PATH.` |
| 7 | `npm test` (scripts/run-tests.sh) | **통과** — SQL 스키마·쿼리 검증 + 논리 테스트 6건 |
| 8 | `git push` + `.github/workflows/android-debug-apk.yml` | **거부** — `refusing to allow a GitHub App to create or update workflow ... without workflows permission`. 워크플로우 파일은 `ci/android-debug-apk.yml`로 저장(우회하지 않음) |

### 3번(doctor)에서 발견한 오류와 수정

| 발견 | 원인 | 수정 | 재검증 |
| --- | --- | --- | --- |
| `android.edgeToEdgeEnabled` not allowed | Expo SDK 58 스키마에서 제거된 필드(엣지투엣지가 기본) | `app.json`에서 필드 삭제 | 통과 |
| `newArchEnabled` not allowed | SDK 58에서 New Architecture가 기본이라 필드 제거됨 | `app.json`에서 필드 삭제 | 통과 |
| `expo-font` peer dependency 누락 | `@expo/vector-icons`가 요구 | `npx expo install expo-font` | 통과 |
| `userInterfaceStyle` 경고(prebuild) | `expo-system-ui` 미설치 | `npx expo install expo-system-ui` | 경고 사라짐 |

### 7번(npm test) 상세

- `scripts/validate_sql.py`: `src/memory/schema.ts`의 DDL 10개 문장을 실제 SQLite에 적용 → 세션·메시지·기억·작업·감사·설정 UPSERT·세션 삭제 CASCADE까지 10개 확인 항목 통과.
- `scripts/logic_test.js`: 라우팅 안내문 생성 3건, 승인 정책 3건 → **6/6 통과**.

## 실행하지 못한 검증

| 항목 | 사유 | 필요한 것 |
| --- | --- | --- |
| `gradlew assembleDebug` (APK) | JDK 없음, Android SDK 없음, RAM 부족 | JDK 17 + Android SDK(platform/build-tools 36)가 있는 PC, 또는 Expo 계정 로그인 후 EAS 클라우드 빌드 |
| 실기기 설치·대화 영속성 | APK 없음 | APK 설치 후 `scripts/README.md`의 확인 항목 1~6 |
| EAS 클라우드 빌드 | Expo 계정 로그인 필요(사용자 계정) | `npx eas-cli login` → `npx eas-cli init` → `npm run build:apk:eas` |

## 재현 방법

```bash
npm install
npm test            # 1, 7번
npm run config      # 2번
npm run doctor      # 3번
npm run prebuild:android   # 4번
npx expo export --platform android --output-dir dist-export   # 5번
cd android && ./gradlew assembleDebug   # 6번 (JDK·SDK 필요)
```

---

# 검증 기록 — v3.2 (사진 기능 제거 · v3 심플 레이아웃/5색 복원)

검증 일시: 2026-12-10 (KST) · Node 22.13.0 · npm 10.9.2 · Playwright Chromium 390×844

| # | 명령 | 결과 |
| --- | --- | --- |
| 1 | `npx tsc --noEmit` | **통과** (오류 0) |
| 2 | `npx expo export --platform web` | **통과** — `dist/` 번들 생성 |
| 3 | `python3 .verify/preview_check_v32.py` | **71/71 통과** — `.verify/run-v32.log` |

## 확인 항목 (스크린샷: `downloads/abi-v32-staff.png`, `downloads/abi-v32-editor.png`)

- 사진 기능 UI 0건: `사진첩`·`사진 바꾸기`·`사진 삭제`·`프로필 사진`·file input·사진 접근성 라벨 모두 0. `expo-image-picker`·`expo-file-system` 의존성과 사진첩 권한(`plugins`) 제거.
- v3 심플 레이아웃: 목록 카드·수정 화면 모두 **원형 모노그램(왼쪽) + 이름·직책(오른쪽)**, 이름이 모노그램보다 오른쪽(x 97 > 84)이고 세로 중심이 맞음.
- 모노그램 5색 복원: 스와치 5개 = `#EFEBE3` `#E9EBEE` `#EBEFE7` `#F0EAEA` `#1A1A1A`, 글자 없음(선택된 스와치의 체크 아이콘만). 밝은 4색은 어두운 글자, 차콜은 흰 글자. 톤 변경·저장·재시작 후 유지.
- 하단 탭바: 4개 탭 모두 844px 뷰포트 안(바닥 여백 12px 이내), 탭 터치 전환 4/4.
- 이름: `진아`·`AbiCEO`·`AbiCo` 4개 탭 전체 0건, 설정에 `ABI v3.2.0`.
- 버전: `app.json` 3.2.0 / versionCode 5.

---

# 검증 기록 — v4.0 (대화창·뒤로가기·파스텔 6색·문서 보관함·PPT·미니앱)

검증 일시: 2026-12-10 (KST) · Expo SDK 58.1.2 · RN 0.88.2 · TypeScript 6(strict) · Playwright Chromium 390×844

| # | 명령 | 결과 |
| --- | --- | --- |
| 1 | `npx tsc --noEmit` | **통과** (오류 0) |
| 2 | `npx expo-doctor` | **20/20 통과** |
| 3 | `npx expo export --platform web` | **통과** — `dist/` 번들 |
| 4 | `npx expo export --platform android --output-dir dist-android` | **통과** — Hermes `.hbc` 3MB |
| 5 | `python3 .verify/preview_check_v40_chat.py` | **59/59 통과** — 탭·파스텔·1:1 대화·대화 중 문서 생성·AI 답변·전체 회의·뒤로가기·문자열 감사 |
| 6 | `python3 .verify/preview_check_v40_studio.py` | **28/28 통과** — 견적서·상세페이지·카드뉴스·PPT 생성/보관함 저장/재열람, 미니앱 생성·계산·localStorage |
| 7 | `python3 .verify/doc_kinds_check.py` | **38/38 통과** — 10종 문서 템플릿 전부(로컬 엔진) + v3 색→v4 파스텔 매핑 |
| 8 | `python3 .verify/sql_v40.py` | **11/11 통과** — `documents`·`mini_apps` DDL/CRUD, resetAll |
| 9 | `bash scripts/run-tests.sh` | **통과** — 기존 SQL 검증 10항목 + 논리 테스트 6건 |

## 확인 항목 (스크린샷)

- `downloads/abi-v40-chat.png` — 1:1 대화창, 상단 `← 뒤로`, 실제 LLM 답변(마크다운 기호 제거), `문서 열기` 칩.
- `downloads/abi-v40-quote.png` — 대화/스튜디오에서 만든 실제 견적서(문서번호·공급가·부가세·합계 표·서명란).
- `downloads/abi-v40-docs.png` — 문서 보관함: 5개 하위 탭(서류·상세페이지·카드뉴스·PPT·미니앱), 4개 문서 저장.
- `downloads/abi-v40-miniapp.png` — 앱 안에서 실행된 마진 계산기(입력 → 순수익 10,750원, 마진율 43%, 진행 판정).

## 무료 AI 두뇌 실제 호출 검증 (2026-12-10)

브라우저(웹 빌드)에서 `fetch`로 직접 호출해 HTTP 200과 한국어 본문을 확인했습니다.

| 게이트웨이 | 모델 | 결과 | 비고 |
| --- | --- | --- | --- |
| JarvisClaw | `auto/free` | 200 · 0.4~9.5초 | 기본. CORS 허용, JSON 응답 지원 |
| OVHcloud AI | `gpt-oss-120b` | 200 | 2회/분/IP, 대체 경로 |
| flm | `auto` | 200 | 문장 품질 좋음, 대기열이 길어 최후 경로 |
| Pollinations | `openai` | 200 | 45초/1회/IP, 최후 경로 |
| Kilo Gateway | `kilo-auto/free` | 200(서버) · 브라우저 CORS 차단 | 앱에서 사용하지 않음 |

- 기본값 `brain_provider = auto`로 마이그레이션하며, 이전에 저장된 `local` 값은 1회만 `auto`로 옮깁니다.
- `내장 로컬 엔진`을 고르면 문서/미니앱도 AI를 호출하지 않고 즉시 로컬 템플릿으로 생성됩니다(검증 7).
- 앱 화면에는 키 입력 안내가 없고, `회사·설정 › 고급 설정(선택)`을 펼쳤을 때만 Groq/Gemini 키 입력이 나옵니다.
