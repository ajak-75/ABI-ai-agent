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
| 2 | `npx expo-doctor` | **19/20** — Expo 58.0.26에 맞춰 패치 버전 5건을 의도적으로 고정(빌드 영향 없음). Expo 58.1.2에서는 20/20이었지만 아래 Gradle 문제로 되돌림 |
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
- Android 네이티브 `fetch`는 CORS가 없어 Kilo Gateway(`kilo-auto/free`, 시간당 200회)를 첫 경로로 쓰고, 웹 빌드에서는 즉시 건너뜁니다.

## 빌드 · APK (2026-12-10)

| 항목 | 결과 |
| --- | --- |
| GitHub Actions | run `48517950836` **success** (debug + standalone) |
| APK | `downloads/ABI-v4.0-standalone.apk` · 30,187,063 bytes · arm64-v8a · `assets/index.android.bundle` 포함 · APK v2 서명 확인 |
| 패키지/버전 | `com.ajak75.androidaiagent` · versionName `4.0.0`(매니페스트 확인) · versionCode 6 |
| Google Drive | 비공개 업로드 완료(권한: 소유자 1명) · id `1QlQ_UWcfsWEwHhn1L7cr7xNTEOYi8tXJ` |
| 드라이브 링크 | https://drive.google.com/file/d/1QlQ_UWcfsWEwHhn1L7cr7xNTEOYi8tXJ/view?usp=drivesdk |

### 빌드 이슈와 수정

- Expo 58.1.2의 Android 템플릿이 `org.gradle.toolchains.foojay-resolver-convention:1.0.0`을 요구했고, CI에서 이 플러그인을 받지 못해 `assembleDebug`가 20초 만에 실패했습니다(플러그인 저장소 미해결).
- v3.2에서 성공했던 **Expo 58.0.26 / RN 0.88.1**로 고정하고 lock을 다시 생성하자 debug·standalone 모두 통과했습니다. 58.0.26 템플릿에는 foojay 플러그인이 없습니다.
- 이 과정에서 `expo install --fix`가 `node_modules`를 비운 뒤 설치가 중단되어 복구 설치를 한 번 수행했습니다. 최종 lock으로 `npm ci --dry-run` 통과.

## v4.1 (1페이지 영업 사이트) 검증 · 빌드 — 2026-12-11

| # | 확인 | 결과 |
| --- | --- | --- |
| 1 | `npx tsc --noEmit` | **통과** (오류 0) |
| 2 | `npm test` (6단계) | **통과** — 새 5·6단계: 영업 사이트 렌더러 12검사(escape·tel:/https: 링크·빈 페이지·톤 색·문구 병합) |
| 3 | `npx expo export --platform web` | **통과** — `dist/` (661 modules) |
| 4 | `.verify/preview_check_v41.py` (390×844) | **54/54 통과** — 페이지 오류 0 · 콘솔 오류 0 |
| 5 | GitHub Actions run `48815615736` | **success** (debug + standalone) |

### 검증한 실제 흐름 (Playwright, 웹 빌드)

1. 첫 실행 온보딩 — "AI 직원이 내 가게 1페이지 영업 사이트부터 사업 서류까지" 문구 확인
2. 직원 1:1 대화 — 실제 LLM 답변 + `[미확인]` 규칙 유지
3. 홈(직원) 탭 맨 위 `1PAGE SALES SITE` 입구 → 빌더 진입
4. 문서·앱 → **영업사이트** 탭 기본 선택, 4칸 안내 그리드
5. 4칸 입력(업종 톤 강사·클래스) → AI 생성 → WebView 미리보기
   - 상호·태그라인·강점 3·전화 표시, AI가 문구 다듬음("AI 작성")
   - `tel:01023456789` · 예약 `https://booking.naver.com/...` · 네이버 `https://blog.naver.com/...` 실링크
   - 카톡 ID `data-copy` 복사 버튼, 모바일 하단 고정 CTA, `.btn`은 전부 `<a href>`
   - 종이 `rgb(255,255,255)` / 바깥 `rgb(244,243,240)` / 강사 톤 잉크 `rgb(30,63,94)`
6. **HTML 파일** 버튼 → `.html` 다운로드(8,803 bytes, DOCTYPE~`</html>`, tel 링크 포함) → 1280px에서도 동일 렌더
7. **코드 복사** → "HTML 코드를 복사했습니다" 확인
8. 보관함 저장("1개 영업 사이트") → 다시 열기 → **수정**(전화번호 변경) → 다시 만들기 → 중복 없이 1건 유지
9. 새로고침 후에도 보관함 유지, 서류(견적서 580,000원)·미니앱 템플릿 회귀 정상

### 스크린샷

- `downloads/abi-v41-onboarding.png` — 새 포지셔닝 문구가 들어간 첫 화면
- `downloads/abi-v41-home.png` — 직원 탭의 `1PAGE SALES SITE` 입구
- `downloads/abi-v41-sales-builder.png` — 4칸 입력(톤 칩·상호·소개·강점 3·연락처)
- `downloads/abi-v41-sales-preview.png` — 앱 안 미리보기, 실제 CTA·상단 액션 바
- `downloads/abi-v41-sales-desktop.png` — 1280px에서 같은 페이지(공유 파일)
- `downloads/abi-v41-sales-contact.png` — 연락처 행(전화·카톡 복사·네이버·예약)
- `downloads/abi-v41-studio-empty.png` / `abi-v41-studio-saved.png` — 영업사이트 탭 보관함

### 공유 방식 — 실제로 되는 것만

| 버튼 | 구현 | 근거 |
| --- | --- | --- |
| `HTML 파일` | `expo-file-system/legacy` `writeAsStringAsync` + `expo-sharing` `shareAsync(text/html)` | 네이티브 번들에 포함(`bundle has expo-file-system`), 웹은 Blob 다운로드로 검증 |
| `코드 복사` | `expo-clipboard` `setStringAsync(html)` | 웹에서 확인 문구 확인 |
| `PDF·인쇄` | `expo-print` `printAsync` | v4.0 문서와 같은 경로 |

- **무료 정적 공유 링크는 넣지 않았습니다.** 앱만으로 100% 동작하는 무료 정적 호스팅이 없어,
  실패할 버튼을 두지 않는 원칙(거짓 버튼 금지)에 따라 제외했습니다. 파일·코드·PDF만 노출합니다.

### 빌드 · APK

| 항목 | 결과 |
| --- | --- |
| APK | `downloads/ABI-v4.1-standalone.apk` · 31,538,255 bytes · arm64-v8a · `assets/index.android.bundle`(2.56MB) |
| 패키지/버전 | `com.ajak75.androidaiagent` · versionName `4.1.0` · versionCode 7 (매니페스트 확인) |
| 서명 | APK Sig Block 42(v2) 존재 · v4.0과 **같은 인증서**(SHA-256 `fac61745…`, 895 bytes) → 덮어 설치(업데이트) 가능 |
| 아이콘 | APK `res/-6.webp`(192×192) = `assets/icon.png`와 픽셀 차이 0.16 (새 블랙 3D ABI 아이콘) |
| 번들 확인 | `sales-site-frame` · `salesBuilder` · `expo-file-system` 문자열 포함 |
| Google Drive | 비공개 업로드(권한: 소유자 1명) · id `1ugSRrEqkppPa6CVGLjd-wet5yFMbCwab` |
| 드라이브 링크 | https://drive.google.com/file/d/1ugSRrEqkppPa6CVGLjd-wet5yFMbCwab/view?usp=drivesdk |

### 남은 확인

- 실기기에서 `HTML 파일` 공유 시트가 카톡·드라이브·메일로 실제 전달되는지 1회 확인(코드 경로·번들은 검증됨).
- 실기기 설치 후 4칸 생성 → 미리보기 → 보관함 → 수정 흐름 확인.
- CI 첫 실행에서 Gradle 플러그인(`org.gradle.toolchains.foojay-resolver-convention`) 해석이
  일시적으로 실패(run `48810626689`, 1분)했고 **재실행으로 통과**했습니다. 저장소 문제가 아니라
  plugins.gradle.org 일시 장애로 보이며, 같은 커밋의 재실행(`48812611073`)은 13분 25초에 성공했습니다.

## v4.2 (아비 영업본부장 · 실제 링크 · 발송 키트) 검증 — 2026-12-13

대상: `versionName 4.2.0` / `versionCode 8`. 첫 탭이 **아비 영업본부장**이 되고, 만든
홈페이지에 **실제 https 링크**가 붙으며, 손님 문자·카톡에 보낼 **인사말과 홍보 카드**까지
한 화면(발송 키트)에서 나간다.

### 호스팅 — 진짜로 열리는 주소

| 항목 | 내용 |
| --- | --- |
| 구현 | Cloudflare Worker + KV (`worker/`) — 서버·도메인·고정비 없음 |
| 주소 | `https://abi-biz.pages.dev` |
| 발급 | `POST /api/site` `{html, cover}` → `{ok, id, url, key}` (id 8자) |
| 수정 | `PUT /api/site/{id}` `{html, cover, key}` — key는 SHA-256 해시로만 저장 |
| 확인 | v4.1 샘플 페이지 POST → `…/63nxkm9b` GET **200 text/html**, og:title·og:description 유지 |
| 링크 미리보기 | og:url·**og:image(1080×1350)**·twitter:card를 서버가 덧붙임, `/cover.jpg` **200 image/jpeg 68KB** |
| 한도 | IP당 하루 120회, HTML 900KB, 커버 1.5MB |

### 오프라인 테스트 (`npm test`, 8단계)

| # | 확인 | 결과 |
| --- | --- | --- |
| 1 | `npx tsc --noEmit` | **통과** (오류 0) |
| 2~4 | 스키마·라우팅·승인 정책 | **통과** (6 checks) |
| 5~6 | 1페이지 영업 사이트 렌더러 | **통과** (12 checks) |
| 7~8 | **v4.2 발송 키트** — 인사말(상호·강점·전화 유지, 링크 없음, 업종 문구), 이모지·마크다운 제거, 카드 캔버스(1080×1350·외부 자원 0·JSON 이스케이프), 링크 표시 도우미, 톤 색 | **통과** (10 checks) |

### Playwright 390×844 (`.verify/preview_check_v42.py`) — **45/45 통과**

1. 첫 실행 온보딩 문구가 "아비 영업본부장 … 인사말·홍보 카드"로 바뀜
2. 앱을 열면 **첫 탭이 홈페이지** — 스크롤 없이 상호 칸부터 보임, 탭 6개(홈페이지·직원·대화·문서·앱·할일·회사)
3. 4칸 입력 + 대표 사진(선택) → `홈페이지 만들고 링크 받기`
4. 결과 화면 01에 **실제 링크**(`abi-sites.…/3spvu85h`) → 파이썬이 직접 GET **200**, og:title·description·url·tel 링크 확인
5. `링크 복사` 확인 문구, `열어보기` 활성
6. 인사말 자동 작성(상호·강점·전화 포함, 링크·이모지 없음), `인사말+링크 복사` 확인 문구, `카톡·문자` 버튼
7. 홍보 카드 **1080×1350 JPEG**가 실제로 그려져 화면에 표시(4:5), 공유/저장 버튼 활성
8. 카톡 미리보기 이미지 `/cover.jpg` **200 image/jpeg 68KB**, og:image가 그 주소를 가리킴
9. 미리보기 iframe에 가게 페이지 렌더(tel: 링크·강점 유지), 보조 수단(HTML 파일·코드·PDF) 유지
10. **수정 → 같은 링크에 반영(PUT)**: 전화번호를 010-9999-8888로 고쳐 다시 만들자 **주소 동일**, 페이지에 새 번호 반영
11. 보관함에 링크와 함께 표시, 콘솔 오류 **0** · 페이지 오류 **0**

스크린샷: `downloads/abi-v42-onboarding.png`, `abi-v42-sales-home.png`, `abi-v42-builder.png`,
`abi-v42-sendkit.png`, `abi-v42-sendkit-lower.png`, `abi-v42-card.png`, `abi-v42-updated.png`,
`abi-v42-cover.jpg`, `abi-v42-published.html`

### 앱 아이콘 비율 보정 (실기기 피드백)

- 증상: 삼성 스쿼클 마스크 안에서 `ABI` 글자가 테두리에 바짝 닿아 답답함.
- 원인: `adaptive-icon.png`(foreground)가 아이콘 판 전체를 담고 있어 글자가 아이콘 폭의 82%를 차지.
- 조치: 원본 3D 글자만 알파로 분리(`scripts/make_icon_v42.py`) → **adaptive 60% · 레거시 62%**로 축소·정중앙,
  66% safe zone 안에 여백 확보. 배경은 웜 아이보리 `#FAF7F2`(adaptive·스플래시 배경색도 동일).
  테마 아이콘(monochrome)·스플래시·파비콘도 같은 비율로 다시 생성.
- 확인: `downloads/abi-v42-icon-compare.png`(이전/레거시/스쿼클/원형), `abi-v42-icon-masks.png`.

## v5.8.0 — 대표님 지시로 main을 아작 구현으로 교체 (2026-12-13)

대표님: "알아, 마음에 안 들어서 다시 아작에게 부탁한거야!"
→ v5.x(한장 홈페이지·예약·카톡 링크)를 **걷어내고** 아작이 만든 v4.2 구현으로 main을 대체했습니다.
(v5 커밋 22개는 이력에 그대로 남아 있어 `git revert 07596fb` 한 번으로 되돌릴 수 있습니다.)

| 항목 | 결과 |
| --- | --- |
| 커밋 | `07596fb` — 112 files changed, −17,942 / +6,929 |
| 버전 | `versionName 5.8.0` · `versionCode 27` (기존 설치 위에 덮어 설치) |
| 서명 | v2 인증서 SHA-256 `fac61745…` — v4.0·v4.1 APK와 **동일** → 삭제 없이 업데이트 설치 |
| 아이콘 | adaptive 66% safe zone 안에 `ABI` 글자 56%, 배경 `#FAF7F2`. APK `res/-6.webp`(192×192)가 새 아이콘과 픽셀 차이 0.36 |
| 빌드 | GitHub Actions run `49109915934` **success** (debug + standalone) |
| APK | `downloads/ABI-v5.8.0-standalone.apk` · 30,812,270 bytes · arm64-v8a · 번들 2.65MB |
| 번들 확인 | `SALES DIRECTOR` · `abi-biz.pages.dev` 문자열 포함 |
| Google Drive | 비공개(소유자 1명 · 연결된 Google 계정) · id `1hAymC207D9Vn37CIJaMvnrdXbn7aBKwN` |
| 드라이브 링크 | https://drive.google.com/file/d/1hAymC207D9Vn37CIJaMvnrdXbn7aBKwN/view?usp=drivesdk |

검증: `npx tsc --noEmit` 0건 · `npm test` 8단계(발송 키트 10 checks) 통과 ·
Playwright 390×844 **45/45** (첫 탭 영업본부장 → 4칸 입력 → 실제 링크 POST→GET 200 →
OG·커버 이미지 → 인사말 복사 → 카드 생성 → 수정 PUT 같은 주소 유지 → 콘솔 오류 0).
스크린샷: `downloads/abi-v42-*.png`, `downloads/abi-v58-icon-before-after.png`.

## v5.9.6 — 스레드·인스타 본문만 + 첫 댓글 링크 · 개인정보 제거 · Pages 이전 (2026-12-14)

대표님 지시 네 가지(`#56373`, `#56384`, `#56385`, `#56399`, `#56425`): 실기기 테스트에 대표님
전화번호가 들어갔고, 스레드 본문에 전화번호·링크가 나갔고, 링크 주소에 계정 핸들이 그대로 보였다.

| 무엇을 | 어떻게 |
| --- | --- |
| **개인정보 제거** | 저장소·문서·스크립트의 실제 전화번호를 전부 `010-0000-0000`으로 교체(`grep` 0건), 전화번호가 찍힌 `downloads/abi-v59*.png` 삭제 후 재촬영, Cloudflare KV에서 전화번호가 든 `site:*` 29개 + `cover:*` 29개 삭제(재검사 0건) |
| **스레드·인스타 본문** | 본문에서 전화번호·링크 제거. 스레드는 반말 이야기만(`오늘 구운 소금빵 1+1 이벤트야. / 모모네 빵집이야. … / 근처면 편하게 들러 봐. 궁금한 건 댓글로 물어봐.`), 인스타는 글 + 해시태그 2~3개만. 모델 프롬프트에도 전화·링크를 주지 않고, 돌아온 글이 전화·링크를 담으면 로컬 문장으로 대체 |
| **첫 댓글 링크** | `03 완성된 글` 아래 `첫 댓글(고정 댓글)에 달 링크` 박스 + `[첫 댓글 링크 복사]`(testID `sns-first-comment`, `sns-copy-link`). 복사 값이 매장 주소와 같은지 검증 |
| **스레드는 로컬 문장** | 짧은 반말은 모델이 말투를 흔들어("입장 즉시 끊어줄게") 앱이 만든 문장을 그대로 쓴다. 인스타·당근·네이버는 AI + 번역체/전화/링크 필터 유지 |
| **호스팅 이전** | `…workers.dev`(계정 서브도메인 노출) → **Cloudflare Pages `https://abi-biz.pages.dev`**. `pages/_worker.js`(Advanced Mode) + KV `SITES`(`b1207758270846da8ce7bb47b1e2fb79`), `/health` 추가. 기존 Worker `abi-sites`는 `wrangler delete`로 삭제(이전 주소 404 확인). 저장소의 옛 서브도메인 문자열 0건 |

검증
- `npx tsc --noEmit` 0건 · `npm test` 10단계(사이트 18 · 발송 키트 14 · SNS/답장 17 · 한국어 9).
- Playwright 390×844 **41/41** (`scripts/verify_v596_web.py`): 2×2 세 화면(390·360dp) · 홈페이지 만들면 바로 02 ·
  `https://abi-biz.pages.dev/{id}` 200 · og:image 1200×630 · 카드 1200×630 · 카톡 크롭 흰 픽셀 0% ·
  스레드 본문에 전화·링크·해시태그 0 · 존댓말 어미 0 · 첫 댓글 박스·복사 값 일치 · 01~04 `완료` · 콘솔 오류 0.
- Pages API: `POST /api/site` → `GET /{id}` 200 · `GET /{id}/cover.jpg` 200 image/jpeg · `GET /health` `{"ok":true,"kv":true}`.
- APK `ABI-v5.9.6-standalone.apk` · 30,284,221 bytes · GitHub Actions run `49166133397` success ·
  번들에 `abi-biz.pages.dev`·`sns-first-comment` 포함, `…workers.dev`·전화번호 문자열 0,
  AndroidManifest versionName **5.9.6**.
- Google Drive 비공개(소유자 1명 · 연결된 Google 계정): id `18KYxHWV20IW8TC5zCRG1AsLgRdZ93bJq`
  https://drive.google.com/file/d/18KYxHWV20IW8TC5zCRG1AsLgRdZ93bJq/view?usp=drivesdk
- 스크린샷: `downloads/abi-v596-sns-threads.png`, `abi-v596-sns-comment.png`(첫 댓글 링크),
  `abi-v596-builder.png`, `abi-v596-reply.png`, `abi-v596-sendkit.png`, `abi-v596-sendkit-card.png`,
  `abi-v596-og-cover.png`, `abi-v596-og-kakao-crop.png`, `abi-v596-home-flow.png`, `abi-v596-home.png`, `abi-v596-home-done.png`,
  `abi-v596-card-store/teacher/b2b/pro.png`.

## v5.9.8 — A·BI 새 아이콘 · 바통터치 · 원터치 상황 버튼 8종 · 4종 광고페이지 리디자인 · 14일 무료 체험 (2026-12-21)

대표님 지시: *"손보는데, 아작 진짜 하기쉽게하는데, 결과물은 좋아야 한다! 최적이여야 해!"* ·
*"광고페이지라도 퀄리티 상위급으로 만들어줘!"* · *"AI가 만든 느낌 빼고"* · *"색상에 맞는 폰트도"* · *"네가 마케팅까지 생각해서 최적으로 맞춰놔"*

| 무엇을 | 어떻게 |
| --- | --- |
| **A·BI 새 아이콘** | `scripts/make_icon_v598.py` — `downloads/abi-icon-navy-gold-dot.png`에서 골드기(R−B)로 글자를 뽑아 네이비를 언믹싱, 딥 네이비 그라디언트(`#1C2B41→#162235`) 위에 얹었다. `adaptive-icon.png`(1024·투명+글자 폭 **599px** — 66% safe zone 676px 안, **잘림 0px**) · `android-icon-foreground.png`(512) · `android-icon-background.png`(512, `#1C2B41`) · `icon.png`(1024, 꽉 찬 네이비·모서리 `#1C2B41~#162235`) · `favicon.png`(96) · `splash-icon.png`(1024, 글자 82%) · `android-icon-monochrome.png`. `app.json` adaptiveIcon 배경 `#1C2B41` · 스플래시 배경 `#162235` |
| **1→2→3→4 바통터치** | `BatonButton` 신설. 1번 완성 화면(`SalesSiteScreen`) 아래 `[2. 단골에게 문자·카톡 보내기 →]` → 인사말 칸으로 스크롤·강조(`stepBoxOn`). 인사말 복사·전송(`sharedAt`) 후 `[3. 오늘 SNS 홍보 글도 써 보기 →]`(인사말 아래 + 하단) → `SnsWriterScreen`. SNS 글 복사 후 `[4. 고객·리뷰 답장 준비하기 →]` → `CustomerReplyScreen`. 매장 기본 정보(상호·업종 `tone`·영업시간 `hours`·전화·카카오·네이버·예약·`siteUrl`)는 `documents.meta`(SQLite/localStorage)에 저장. 01에 `영업시간(선택)` 입력칸 + 광고페이지 연락처에 영업시간 줄 추가 |
| **원터치 상황 버튼 8종** | `src/docs/quickCopy.ts` 신설. SNS `open·closed·deal·thanks` = 오늘 영업 안내·오늘 휴무 안내·신메뉴·할인·단골 감사 인사 / 답장 `price_booking·hours_location·review5·apology` = 가격·예약 문의·위치·영업시간·별점 5점 감사·불만 정중 사과. 버튼 하나로 로컬 완성 문구 즉시 출력(스레드 반말·무해시태그·전화/링크 0, 인스타 해요체·해시태그 2~3, 당근 친근·전화/링크, 네이버 `[상호]` 공지). 자유 입력칸·`SNS 글 써 주기`·`고객 답장 써 주기` 유지, 자유 입력 답장은 `detectReplyQuick`으로 상황 자동 판별 |
| **4종 광고페이지 리디자인** | `src/docs/salesTemplate.ts` 전면 재작성 — 톤이 고른 업종의 CSS 변수만 페이지에 내보낸다(`toneCss`·`heroCardCss`). 1px 헤어라인·번호 인덱스 01/02/03·영문 섹션 캡션·프레임 히어로 워터마크·라벨/값 방문 정보·풀블리드 사진 히어로. 업종별 폰트 페어링: 크림 `Gowun Batang / Noto Serif KR + Cormorant Garamond`, 로즈 `Hahmlet / Noto Serif KR + Playfair Display`(히어로만 가운데), 아이보리 `Pretendard / Noto Sans KR + Montserrat`, 블랙 `Pretendard / Noto Sans KR 900 + Cinzel`(딥 블랙 페이지 `#0F0F10` + 샴페인 골드 `#C9A96B`). 그라디언트·둥근 카드 나열·이모지·별점 배지 0. 푸터 `Powered by A·BI` → `https://ajak-75.github.io/`(새 창), 손님 인사말에는 미포함 |
| **명칭 통일** | 앱 화면·버튼·안내문·오류 문구·체험 시트의 "홈페이지" → "광고페이지" (예: 01 버튼 `매장 광고페이지 만들기`) |
| **14일 무료 체험(로컬)** | `src/docs/trial.ts` · `SETTING_KEYS.trialStartAt = 'trial_start_at'` · `loadTrialStart()`(첫 실행 시각만 기기 저장·감사 기록 `trial.started`). 첫 화면 오른쪽 위 `무료 체험 D-14` 배지 → 이용 안내 시트(카드 등록 없이 14일 전체 무료 체험 · 14일 후에도 광고페이지 1장 유지(`Powered by A·BI`) · 정식 유료 플랜 출시 예정 월 9,900원(3·4번 무제한 · 표기 제거 · 추가 수정/매장 확장) · 결제 버튼 없음 "정식 오픈 시 안내") |

검증
- `npx tsc --noEmit` 0건 · `npm test` **12단계**: SQL/논리 6 · 사이트 **20** · 발송 키트 14 · SNS/답장 17 · 한국어 9 · 옛 링크/상호 7 · **원터치/체험 13**.
- Playwright 390×844 **65/65** (`scripts/verify_v598_web.py`; 호스팅 API는 가짜 응답으로 모의 — 실제 `abi-biz.pages.dev`에 테스트 매장을 올리지 않았고, AI 공용 게이트웨이는 차단해 로컬 폴백 경로를 검증):
  첫 화면 `광고페이지` 표기·`홈페이지` 0건 · 4버튼 · `무료 체험 D-14` 배지·`trial_start_at` 저장 → 시트 문구·결제 버튼 없음 → 01 빌더(톤 2×2·영업시간 칸) → 링크 발급·생성 HTML(푸터 `Powered by A·BI`→`ajak-75.github.io`, 프레임·번호 인덱스·`SIGNATURE`, 크림 폰트 3종, 다른 톤 색 0) → 인사말 자동 생성(A·BI 문구 없음) →
  `[2]` 바통터치 → 인사말 칸 보임 · 로컬 저장소 `businessName/tone/hours/phone/siteUrl` · 인사말+링크 복사 값 · `sharedAt` → `[3]` → SNS 화면(모모네 빵집 기준·상황 버튼 4종 2×2) → 스레드·오늘 영업(반말·`#`0·영업시간 반영·전화/링크 0) · 인스타·신메뉴(해시태그 3) · 당근·휴무(전화·링크) · 네이버·감사(`[모모네 빵집]` 공지) · 자유 입력칸 유지 · 글 복사 → `[4]` →
  답장 화면(모모네 빵집 기준·상황 버튼 4종 2×2) → 4종 답장(인사·매장명·가격 단정 0·저장된 영업시간·별점 감사·사과) · 자유 입력 "영업시간 몇 시까지예요?"→위치·영업시간 답장 · 복사 → 첫 화면 **4/4 완료** · 새로고침 후 유지 · 콘솔/페이지 오류 **0**.
- 스크린샷: `downloads/abi-v598-home.png` · `abi-v598-trial-sheet.png` · `abi-v598-step1-baton.png` · `abi-v598-step3-chips.png` · `abi-v598-step4-chips.png`
  · 페이지 비교: `abi-v598-page-before.png`(4종 나란히) / `abi-v598-page-before-{cream,rose,ivory,black}.png` → `abi-v598-page-after.png` / `abi-v598-page-after-{cream,rose,ivory,black}.png` (390×844 전체 페이지, Google Fonts 로딩 확인).
- 아이콘: adaptive 글자 상자 x 212..810(폭 599px, 66% safe zone 676px 안) y 385..639 · 잘림 0px · `icon.png` 모서리 `(28,43,65)…(22,34,53)` · 근접 흰 픽셀 8개(가장자리 안티앨리어스).
- 개인정보: 테스트·예시·스크린샷·코드·웹 번들·Hermes 번들에서 대표님 전화번호·계정명·이메일·가족 실명 **0건**(`SalesSiteBuilderScreen`의 예시 이름을 가상 `온새미 스튜디오`로, 이력 문서의 이메일은 `연결된 Google 계정`으로 정리). 저장소에 남은 1건은 기존 `LICENSE`의 저작권자 이름뿐.
- 커밋 `0b79258` · APK `ABI-v5.9.8-standalone.apk` · **30,274,157 bytes** · sha256 `1ea4482112a323500e87308aefbc6b4ba57b5b3cc748fe9c69fd167efd0788c6` ·
  GitHub Actions run **`50730526758`** success · `AndroidManifest` versionName **5.9.8** · Hermes 번들에서 `무료 체험 D-`·`매장 광고페이지 만들기`·상황 버튼 8종·`Powered by`·`https://ajak-75.github.io/`·`월 9,900원`·`trial_start_at` 확인, 개인정보·`홈페이지` 0.
- Google Drive 비공개(소유자 1명): id `1CQI97zSTkXR4vV6nmZXmjmlPeT2RtAb3`
  https://drive.google.com/file/d/1CQI97zSTkXR4vV6nmZXmjmlPeT2RtAb3/view?usp=drivesdk

## v5.9.7 — 입력칸 예시 연한 회색 · 옛 링크 매장 자동 정리 · 매장 지우기(×) (2026-12-14)

대표님 실기기 피드백 두 가지(`#56542`, `#56549`): 첫 화면 맨 밑 `지금 보는 매장`이 무슨 버튼인지 모르겠고
옛 `…workers.dev` 매장이 아직 남아 있었고, 입력칸 예시(`예: 모모네 빵집`)가 너무 진해 이미 적힌 글처럼 보였다.

| 무엇을 | 어떻게 |
| --- | --- |
| **예시 글자 연하게** | `theme/index.ts`에 `colors.placeholder = '#9CA3AF'` 토큰 신설. `src/` 전체 `placeholderTextColor` 26곳(01 빌더·03 SNS·04 답장·온보딩·설정·대화·문서 작성 등)을 이 토큰으로 통일. 실제 입력값 `#111111`·안내문 `#3F3F46/#52525B`는 그대로 |
| **옛 링크 자동 정리** | `src/docs/legacySites.ts` 신설 — `isLegacyHostedUrl`/`isLegacySalesPage`/`splitLegacySalesPages`/`purgeLegacySalesPages`. 앱 부팅(`AppContext`) 때 한 번 저장된 문서를 훑어 `siteUrl`·`publishedUrl`·`hostUrl`에 `workers.dev`가 든 **영업 사이트만** 삭제하고 감사 기록(`sales_site.legacy_removed`)을 남긴다. 저장소가 막혀 있으면 앱 시작을 막지 않는다. 첫 화면·빌더 최근 목록도 같은 필터로 한 번 더 거른다 |
| **칩 지우기(×)** | `SalesHomeScreen` 칩 = 선택 영역 + `×` 버튼(testID `home-shopRemove-<id>`). 누르면 `confirmActionAsync`로 한 번 물어본 뒤 `deleteDocument`. 지운 매장이 선택 중이었으면 다음 매장으로 넘기고, **매장 0개면 `지금 보는 매장` 칸을 숨긴다**. 칩 위에 "03·04번 글을 쓸 때 기준이 되는 매장입니다. 필요 없는 매장은 × 로 지우세요." 설명 추가 |
| **같은 상호 중복 방지** | `src/docs/shopIndex.ts` 신설 — `normalizeShopName`(공백·대소문자 무시) + `findSameShopName`(가장 최근 수정본). 01에서 새로 만들 때 같은 상호가 있으면 「'모모네 빵집' 매장이 이미 있습니다 — 그 매장 고치기 / 새로 만들기」로 묻고, 고치기를 고르면 그 매장의 링크(hostId·hostKey)를 그대로 두고 내용만 갱신 |
| **확인 대화상자** | `ui/confirm.ts`에 `confirmActionAsync`(Promise) 추가 — 기존 `confirmAction`은 그대로 위임. 웹 미리보기에서도 `window.confirm`으로 동작해 자동 검증이 가능 |

검증
- `npx tsc --noEmit` 0건 · `npm test` **11단계**(사이트 18 · 발송 키트 14 · SNS/답장 17 · 한국어 9 · 옛 링크/상호 7).
- Playwright 390×844 **19/19** (`scripts/verify_v597_web.py`): 옛 `workers.dev` 매장 2개+살아 있는 1개를 저장소에 심고 새로고침 → 화면·저장소 모두 옛 매장 0, `live-1`만 남음 · 칩 1개+× 1개 · × → 확인 창 → 저장소 0 · 0개면 칸 숨김 · 상호 예시 `rgb(156,163,175)`·입력값 `rgb(17,17,17)` · 01 입력칸 9개 전부 `#9CA3AF` · 03·04 예시도 `#9CA3AF` · 같은 상호로 01 → 「매장이 이미 있습니다」 · 콘솔 오류 0. (검증 중 `abi-biz.pages.dev` 요청은 라우트 차단 — 실제 호스팅에 테스트 매장을 올리지 않았다.)
- 스크린샷: `downloads/abi-v597-builder.png`(예시 연한 회색 vs 입력값 검정), `downloads/abi-v597-home.png`(× 버튼·설명·살아 있는 주소만).
- APK `ABI-v5.9.7-standalone.apk` · 30,291,049 bytes · GitHub Actions run `49171619926` success ·
  `app.config` versionName **5.9.7** / versionCode **35**, Hermes 번들에서 `#9CA3AF`·`sales_site.legacy_removed`·
  `workers.dev`·`abi-biz.pages.dev`·「매장을 지울까요」·「매장이 이미 있습니다」 확인,
  전화번호·계정 이름 문자열 0.
- Google Drive 비공개(소유자 1명 · 연결된 Google 계정): id `1tdDcgyjnkIM6zmK31eVmjrYjPheceVeN`
  https://drive.google.com/file/d/1tdDcgyjnkIM6zmK31eVmjrYjPheceVeN/view?usp=drivesdk

## v5.9.5 — 2×2 고정 칩 · 스레드 반말 · 자연스러운 문구 · 카톡 1.91:1 카드 (2026-12-14)

대표님 실기기 피드백 세 갈래를 반영한 판입니다(`#56264`, `#56271`, `#56279`, `#56300`, `#56311`):
① 업종 톤 네 버튼이 폰에서 세로로 떨어짐 ② 글이 번역체이고 스레드가 반말이 아님
③ 카톡 링크 미리보기가 **하얀 빈 네모**(세로 카드 가운데를 잘라서).

| 무엇을 | 어떻게 |
| --- | --- |
| **2×2 고정** | `ChipGrid`(새 컴포넌트)로 행을 직접 나누고 각 칸을 `flex: 1` — 업종 톤·SNS 채널·답장 상황 세 곳 모두. 기존 `flexWrap` + `width: '48.5%'`는 360dp 폰에서 0.4px 넘치면 한 줄에 하나씩 떨어졌다 |
| **자연스러운 문구** | `src/docs/korean.ts` 신설 — 받침으로 조사(을/를·이/야·으로/로)를 정하고, `습니다·합니다·해요` 어미를 해요체/반말로 바꾸고, 강점 세 개를 `-고`로 이어 한 문장으로(`매일 아침 직접 굽고, 주차와 포장이 편하고, 예약 손님은 기다리지 않아요.`). 확인할 수 없는 문장은 건드리지 않는다 |
| **번역체 금지** | 프롬프트에 금지 목록(만났어요·함께 만나요·경험하세요·선사합니다·최상의 …)을 넣고, AI가 돌려준 글을 `awkwardPhrases()`로 **다시 검사**해 하나라도 걸리면 앱이 만든 문장으로 대체. 홈페이지 문구(`salesSite.ts`)에도 같은 필터 |
| **스레드 반말** | 스레드 글은 반말 구어체(`오늘 구운 소금빵 1+1 이벤트야. / 모모네 빵집이야. …`)로 쓰고 **해시태그 0개**. AI 글이 반말·무해시태그 규칙을 어기면 로컬 글로 대체. 인스타만 해시태그 2~3개, 당근·네이버는 해시태그 없음 |
| **카톡 카드** | `promoCard.ts`를 **1200×630**(1.91:1)으로 다시 그림. 배경은 홈페이지와 같은 업종 색(크림 `#F5EBDC`·아이보리 `#F6F3EC`·딥블랙 `#111111`·로즈 `#F3E6E2`), 얇은 안쪽 프레임, 왼쪽 위 첫 글자 모노그램(외곽선), 가운데 큰 상호·한 줄 소개, 아래 전화·주소·ABI. 사진이 있으면 풀블리드 + 어두운 막 + 흰 글자. Worker `og:image:width=1200`, `height=630`, `og:image:type`, `og:image:alt`, `?v=<updatedAt>` 캐시 무효화 |
| **1→2→3→4** | 첫 화면에 `현재 매장: … · 1→2→3→4 순서대로 눌러 보세요`와 `n/4 단계 완료`, 카드마다 작은 `완료` 표시(`meta.sharedAt·snsAt·replyAt`). 01로 만들면 바로 02가 열리고, 02/03/04 하단에 `첫 화면으로` |

검증
- `npx tsc --noEmit` 0건 · `npm test` **10단계**: 사이트 18 · 발송 키트 14 · SNS/답장 17 · 한국어 9 checks.
- Playwright 390×844 **37/37** (`scripts/verify_v595_web.py`): 업종 톤 2×2(390 폭 y=132/196, **360dp에서도** 155px 두 칸) · SNS 채널 2×2 · 답장 상황 2×2 ·
  홈페이지 만들면 바로 02 · 링크 200 · og:image 1200×630 · 카드 1200×630 · 카톡 크롭(1200/1.91) 가운데 흰 픽셀 0% ·
  스레드 글에 `#` 없음·존댓말 어미 없음 · 인사말/답장 번역체 없음 · 01~04 `완료` 표시 · 콘솔 오류 0.
- Worker 재배포(`wrangler 3.114.17`, `CLOUDFLARE_ACCOUNT_ID=d70ac542c4b66bffd8f36669adfc3afc`) → 게시 페이지에서
  `og:image:width 1200`·`height 630`, `/cover.jpg` **200 image/jpeg 1200×630** 확인.
- 스크린샷: `downloads/abi-v595-builder.png`(2×2), `abi-v595-sns-threads.png`(반말·무해시태그),
  `abi-v595-reply.png`(2×2·자연스러운 답장), `abi-v595-sendkit.png`, `abi-v595-sendkit-card.png`(1200×630 카드가 앱에),
  `abi-v595-og-cover.png`(1200×630 원본), `abi-v595-og-kakao-crop.png`(카톡이 자르는 1.91:1 그대로),
  `abi-v595-home-flow.png`(1→2→3→4 안내 + 네 개 완료), `abi-v595-home.png`, `abi-v595-home-done.png`,
  `abi-v595-card-store/teacher/b2b/pro.png`(업종별 카드).

## v5.9.0 → v5.9.4 — 네 가지만 남기고, 큰 글씨, 네 버튼, 업종별 홈페이지 (2026-12-14)

대표님 지시가 이어진 하루입니다: "글자가 너무 작아! … 심플하게 아까 내가 적어준 네가지만
하는거야! 그 전꺼는 지워줘!" → "아비타 다시 넣어줘" → "첫 화면에 4가지 기능 버튼으로 놓기"
→ "매장 홈페이지를 진짜 고급스럽게 AI티 안나게" → "홈페이지 글씨체도 네가지 스타일로".

| 버전 | 무엇이 바뀌었나 |
| --- | --- |
| **5.9.0** (`93f241c`, versionCode 28) | 하단 탭 5개·온보딩을 걷어내고 아비 영업본부장 한 흐름만. 큰 글씨 스케일(제목 29 · 섹션 19 · 본문 17.5 · 설명 15.5 · 버튼 18/62 · 칩 16), 흐린 회색 `#A1A1AA` 폐기. 발송 키트에서 HTML 파일·코드·PDF 버튼 제거 |
| **5.9.1** (`4d7146a`, versionCode 29) | v5.5의 본부장 아바타(`DirectorCharacter`)·노트북 로딩(`DirectorLoading`) 복원 |
| **5.9.2** (`125dbfb`, versionCode 30) | 첫 화면을 **네 개의 큰 버튼**으로 (매장 홈페이지 만들기 / 매장 링크 문자·카톡 보내기 / SNS 글 써 드릴게요 / 고객 답장 써 드릴게요) + 지금 보는 매장 칩. 새 화면 `SnsWriterScreen`·`CustomerReplyScreen`, 홈페이지를 에디토리얼 럭셔리로 전면 재작성. 아바타 배경을 순백으로 치환 |
| **5.9.3** (`8061c14`, versionCode 31) | 사진이 없을 때 업종별 히어로 카드 — 얇은 안쪽 프레임, 카테고리 라인, 명조 상호명, 첫 글자 워터마크(opacity 0.06), 나란한 버튼 2개. 매장 크림 `#F5EBDC`+에스프레소 `#6D3F27` / 전문직 로즈 베이지 `#F3E6E2`+로즈 브라운 `#7B5459`(가운데 정렬·필 버튼) / 강사 아이보리 `#F6F3EC`+포레스트 `#2E4235` / B2B 딥 블랙 `#111111`+화이트 직각 버튼 |
| **5.9.4** (`90b6d5f`, versionCode 32) | 업종별 **네 가지 서체** — Noto Serif KR 700 / Gowun Batang 400 / Gowun Dodum 400 / Noto Sans KR 900(tight). 발송 키트 02번을 `[인사말 + 링크 복사]`·`[인사말 + 링크 보내기 (카톡·문자)]` 두 버튼으로 정리, 링크 옆은 `[링크만 복사]`·`[열어보기]`만 작게 |

검증(최종 5.9.4)
- `npx tsc --noEmit` 0건 · `npm test` 9단계 통과 — 사이트 18 · 발송 키트 10 · SNS/답장 15 checks.
- Playwright 390×844 **42/42** (`scripts/verify_v594_web.py`): 네 버튼 실제 클릭 → 매장 없이 02번 안내 →
  01번 입력 → 실제 `https://abi-biz.pages.dev/...` GET 200 → 링크만 복사 값 일치 →
  인사말+링크 복사 → 카드 1080×1350 → 02번이 같은 링크를 바로 열기 → SNS 4채널·글·복사 →
  답장 상황 칩·글·복사 → 콘솔 오류 0.
- APK `ABI-v5.9.4-standalone.apk` · 30,252,313 bytes · GitHub Actions run `49155470200` success.
  Hermes 번들에 `매장 홈페이지 만들기`·`SNS 글 써 드릴게요`·`인사말 + 링크 복사`·`Gowun Batang`·
  `Gowun Dodum` 포함, `AndroidManifest` versionName **5.9.4** 확인.
- Google Drive 비공개(소유자 1명 · 연결된 Google 계정): id `1pu1yGdtdeSBP_yepYYi7dfNxC4JVvp9R`
  https://drive.google.com/file/d/1pu1yGdtdeSBP_yepYYi7dfNxC4JVvp9R/view?usp=drivesdk
- v5.9.1 APK도 지시대로 먼저 올렸다: id `15Z3pw9kNoBzbMxXNAFEy8sqVcad60xNF` (30,199,057 bytes).
- 참고: `8061c14`(5.9.3) 첫 빌드가 Gradle 플러그인(`foojay-resolver-convention`) 일시 오류로 실패해
  재실행(run `49153318766`)으로 성공했다 — 코드 문제가 아니었다.

스크린샷: `downloads/abi-v594-home.png`, `abi-v594-builder.png`, `abi-v594-sendkit.png`,
`abi-v594-sendkit-actions.png`, `abi-v594-sns.png`, `abi-v594-reply.png`, `abi-v594-loading.png`,
`abi-v594-published-site.png`(상단+하단), `abi-v594-published-top.png` / `-bottom.png`,
`abi-v594-hero-tones.png`(네 업종 서체·색 비교), `abi-v593-hero-tones.png`.

## v6.0.0 — 한지 에디토리얼 통일(#1D608B) · 01→02→로딩→03 3단계 흐름 · 6프레임 본부장 애니메이션 · 통일 A·BI 아이콘 (2026-12-26)

승인된 v2 로컬 프리뷰(`work/abi-v6-preview`)를 앱에 그대로 옮긴 판입니다.

| 무엇을 | 어떻게 |
| --- | --- |
| **한지 팔레트 통일** | `src/theme/index.ts` — 한지 바탕 `#FCF9F2` · 베이지 띠 `#F3E9DD` · 먹빛 제목 `#322A22` · 부제 `#655C53` · 조용한 링크 `#8C8173` · 헤어라인 `#D8D1C7` · 입력칸 `#FDFCF7`/테두리 `#A39C90` · 예시 `#9CA3AF` · **기본 버튼·아이콘 바탕 `#1D608B`**(통일 CTA). SNS 글·고객 답장 화면도 같은 토큰을 씁니다 |
| **글꼴 번들** | `assets/fonts/` + `expo-font` `useFonts()` — **Gowun Batang Bold**(제목) · **Libre Baskerville Bold**(A·BI 워드마크) · **Noto Sans KR Regular/Bold**(본문). OFL 서브셋(KS X 1001 음절+라틴, 합계 2.55MB). APK 안 `res/LR.ttf`(1,400,204) · `res/ED.ttf`(556,260) · `res/Ki.ttf`(555,832) · `res/iV.ttf`(38,524)로 들어감 |
| **머리글** | `FlowHeader` — 01/02/로딩/03 모두 `#1D608B` A·BI 배지(30dp) + Libre Baskerville `A·BI` + `01 / 03`·`02 / 03`·`03 / 03` 단계 + 좌우 28dp 헤어라인 |
| **01 / 03** | `우리 가게를 / 손님에게 / 소개해요` · `전담 영업본부장이 / 가게 이름만 받아서 다 만들어요` · idle 본부장 108dp · 베이지 띠 단일 `#1D608B` 버튼 `[우리 가게 소개 만들기 →]` · 조용한 링크 `만든 가게 보기 · SNS 글 쓰기 · 고객 답장 쓰기` · `무료 체험 D-14 · 이용 안내` 배지(시트 그대로) |
| **02 / 03** | `‹` 뒤로 · `가게 정보를 / 적어 주세요` · `이름만 주시면, 나머지는 영업본부장이 채울게요.` · `가게 이름`(필수)·`전화번호`(선택)·`한 줄 소개`(선택) · `더 적기 ⌄`(업종·주소·영업시간·대표 메뉴·사진 넣기 — 기존 빌더 필드로 연결, 업종 글에서 4가지 톤 자동 선택) · `[소개 만들기 →]` · 빈 이름 막힘 · 같은 상호 중복 방지 · 저장 매장 `고치기` |
| **로딩 (02 → 03)** | `DirectorTyping` — 4프레임 노트북 타자(`type_a·type_b·type_c_open·type_c`, anim-manifest 2,440ms 루프, 겹친 Image opacity만 교체) · `잠깐만 기다려 주세요. / 영업본부장이 다 하고 있어요.` · 캡션 · 진행 막대. 실제로 `generateSalesSite → 저장 → publishSalesSite`를 돌리고 최소 1.9초 뒤 03으로 |
| **03 / 03** | `영업본부장이 / 소개를 완성했어요` · 베이지 띠 `우리 가게`+상호 · 본부장 92dp · `[손님 화면 보기 →]`=실제 `https://abi-biz.pages.dev/{id}` 열기 · `[카톡으로 보내기 →]`=인사말+링크 공유(공유 시트가 없으면 복사) · `카카오톡이 열리면 보낼 사람을 골라 직접 보내세요.` · 조용한 링크 `SNS 글도 쓰기 · 고객 답장도 쓰기` (SNS → 고객 답장 1→2→3→4 바통터치 유지) |
| **본부장 프레임** | `directorAssetsV6.ts` — 승인된 512px WebP 6장(`idle_open·idle_blink·type_a·type_b·type_c_open·type_c`)을 data URI로 박음. `DirectorCharacter`=idle 5,200ms 눈 깜빡임+2.6초 숨쉬기, `DirectorLoading`=타자 2,440ms |
| **통일 A·BI 아이콘** | `scripts/make_icon_v600.py` — 원본에서 네이비만 `(−9,+43,+66)`로 올려 `#1D608B` 계열로(승인된 unified-512와 평균차 1.24), 골드 글자는 그대로. `icon.png`(1024 꽉 찬 그라디언트) · `adaptive-icon.png`(1024 투명+글자 폭 **599px=58.5%**, 66% safe zone 676px 안 · 잘림 0) · `android-icon-background.png #1D608B` · `splash-icon.png`(둥근 판, 스플래시 바탕 `#FCF9F2`) · `favicon.png` · `monochrome` |
| **생성 페이지** | 기존 4업종 에디토리얼 템플릿 유지 + 연락처에 `대표 메뉴`·`주소` 줄 추가(`SalesSiteInput.kind/address/menu`). 호스팅·옛 `workers.dev` 정리·중복 방지·× 지우기·14일 체험 모두 유지 |

검증
- `npx tsc --noEmit` **0건** · `npm test` **12단계 통과** (ALL TESTS PASSED).
- `npx expo export --platform web` 통과 — 번들에 `GowunBatangBold`·`LibreBaskervilleBold`·`NotoSansKR`·`NotoSansKRBold` 4종 포함.
- Playwright 390×844 @2x **72/72** (`scripts/verify_v600_web.py`, 호스팅 API 가짜 응답·AI 게이트웨이 차단):
  01(단계 표시·제목·부제·한지 바탕 `rgb(252,249,242)`·버튼 `rgb(29,96,139)`·베이지 띠 `rgb(243,233,221)`·Gowun Batang 적용·idle 프레임 open↔blink·108dp·조용한 링크 3종·`무료 체험 D-14`·시트) →
  SNS·고객 답장 화면 왕복 → 02(제목·부제·라벨 3·예시 3·`더 적기` 접힘→펼침·빈 이름 막힘) → 제출 → 로딩(문구·캡션·`data-v6frame` a·b·c_open 순환) → 03 자동 전환(제목·`우리 가게` 띠·버튼 2·도움말·조용한 링크·92dp) →
  로컬 저장소 `businessName/kind/address/hours/menu/phone/tone/siteUrl/greeting` · 생성 HTML(상호·한 줄 소개·전화·영업시간·대표 메뉴·주소·`page store`·`Powered by A·BI`→`ajak-75.github.io`) →
  `[손님 화면 보기]` → 팝업 `https://abi-biz.pages.dev/k7m2p9qd` 에 가게 내용 표시 · `[카톡으로 보내기]` → 인사말+`\n\n`+링크 복사·`sharedAt` →
  `SNS 글도 쓰기`(모모네 빵집 기준) → 글 복사 → `[4]` 바통터치 → 고객 답장(영업시간 반영) → `첫 화면으로` → 01 + `만든 가게 보기` →
  새로고침 유지 → 만든 가게 시트(상호·`abi-biz.pages.dev/k7m2p9qd`·×) → 열기 → 03 그대로 → 같은 상호 재제출 시 중복 질문(새로 만들기=2개) → × 지우기(1개·0개면 버튼 사라짐) · 가로 넘침 0 · 콘솔/페이지 오류 **0** · 실제 전화번호·계정 문자열 0.
- 스크린샷: `downloads/abi-v600-01.png` · `abi-v600-01-trial.png` · `abi-v600-02.png` · `abi-v600-02-more.png` · `abi-v600-loading.png` · `abi-v600-03.png` · `abi-v600-customer-page.png`(생성 페이지 전체) · `abi-v600-saved-sheet.png` · `abi-v600-sns.png` · `abi-v600-step3-sns.png` · `abi-v600-reply.png` · `abi-v600-step4-reply.png` · `abi-v600-icon-preview.png`(원형·스쿼클·사각 마스크). 생성 HTML 원본 `downloads/abi-v600-generated-page.html`.
- 아이콘: adaptive 글자 상자 x 212..810(폭 599px) y 385..639 · safe zone 675.8px · 잘림 0px · `icon.png` 모서리 `(36,106,150)`…`(19,80,117)` · 중심 `(27,92,133)`.
- 개인정보: 앱 UI·예시·테스트·웹 번들·Hermes 번들에서 실제 전화번호·계정명 0건(가상 번호 `010-0000-0000`만). 저장소의 기존 `LICENSE` 저작권자 이름은 그대로.
- 커밋 **`7d90377`** (Ajak Studio <k.culture75@gmail.com>) · APK `ABI-v6.0.0-standalone.apk` · **32,254,173 bytes** · sha256 `5fc4954a3307b5055e0d869bd80a468a56898de6e2f70f52b1f65e02d6fba5fb` ·
  GitHub Actions run **`51866658590`** success (11m25s) · `app.config` version **6.0.0** / versionCode **37** / adaptiveIcon `#1D608B` · `AndroidManifest` versionName **6.0.0** ·
  v2 서명 인증서 sha256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` — v5.9.8과 **동일**(덮어 설치 가능) ·
  Hermes 번들(UTF-16)에 `우리 가게 소개 만들기`·`손님 화면 보기`·`카톡으로 보내기`·`잠깐만 기다려 주세요.`·`가게 정보를`·`GowunBatangBold`·`#1D608B`·`01 / 03` 확인, `4024-5785`·`songa5785` 0.
- Google Drive 비공개(소유자 1명): id `12kVmPzOX3ZsbpGzxHE3pAD5fOBZzT9kg`
  https://drive.google.com/file/d/12kVmPzOX3ZsbpGzxHE3pAD5fOBZzT9kg/view?usp=drivesdk

## v6.1.0 — 4종 광고페이지 v2 아키텍처 · 업종별 기본 사진 · 대표 사진 3선택+자동 리사이즈 · LocalBusiness JSON-LD (2026-12-26)

승인된 4종 손님용 페이지(`work/abi-customer-pages-v2`)를 `renderSalesSite()`에 그대로 옮기고, 사진을 안 올려도 업종 사진이 자동으로 들어가게 한 판입니다.

| 무엇을 | 어떻게 |
| --- | --- |
| **4종 아키텍처** | `src/docs/salesTemplate.ts` + `src/docs/salesStyles.ts`(승인 v2 CSS 그대로) — store→bakery · pro→beauty · teacher→boutique · b2b→service. 기존 `SalesSiteInput`/`SalesCopy`/`ABI_CREDIT_URL`/`salesToneStyle`/`salesHeroPalette`/`salesToneFont` 호환 |
| **업종 라우팅** | `toneFromKind` — 베이커리·빵·카페·커피·디저트·식당·음식·맛집→store / 뷰티·네일·헤어·미용·피부·에스테틱·왁싱·속눈썹·살롱·메이크업→pro / 공방·플라워·꽃·도자기·세라믹·부티크·소품·의류·편집샵·클래스·스튜디오·선생·레슨→teacher / 청소·수리·홈케어·에어컨·배관·방역·이사·인테리어·세무·법무·노무·보험·학원·케어·시공·설치·업체·B2B→b2b. `SALES_TONE_LABELS` = 베이커리·음식 / 뷰티·살롱 / 부티크·공방 / 서비스·전문직 |
| **대표 사진 모드** | `photoMode?: 'custom' \| 'stock' \| 'none'` + `resolveSalesPhoto()` — 없음→custom이 있으면 custom, 없으면 stock(업종 기본 사진 URL) · 'none'→`<html class="nophoto">` · 'custom'인데 못 읽으면 stock 폴백 · 레거시 `photo` 인자 호환 |
| **기본 사진 4종 배포** | `pages/stock/{bakery,beauty,boutique,service}.webp`(합계 160KB) + `pages/_worker.js` `/stock/*`(ASSETS→KV 폴백) → Cloudflare Pages `abi-biz` 배포 `c7c09b27`. 라이브 4종 HTTP 200 · `content-type: image/webp` · sha256 일치. 배포용 임시 Pages 토큰은 대시보드·vault에서 즉시 삭제(기존 ABI 토큰 1개만 유지) |
| **02 / 03 사진 UI** | `SalesFlowStepTwo.tsx` — `대표 사진` 블록을 `더 적기` 밖으로 → `내 사진`(갤러리/카메라) · `기본 사진`(업종 썸네일 미리보기, 업종 바꾸면 사진 바뀜) · `글자만`. `expo-image-manipulator ~58.0.16` + `src/docs/photoResize.ts` — 긴 변 1200px·0.78 → 960px·0.68 → 800px·0.6, 580KB 넘으면 재시도, `MAX_INLINE_PHOTO` 620KB |
| **GEO** | `localBusinessJsonLd()` — `Bakery`/`BeautySalon`/`Store`/`LocalBusiness` · name·description·telephone·address(PostalAddress, KR)·openingHours·image(기본 사진일 때만)·hasOfferCatalog(숫자 KRW 가격만, Offer+itemOffered) · `jsonForScript()` `<`→`\u003c` · description·og:title·og:description·og:image |

검증
- `npx tsc --noEmit` **0건** · `npm test` **12단계 통과** (ALL TESTS PASSED) — sales 34검사(4종 아키텍처·사진 3모드·폴백·JSON-LD·`</script>` 차단·XSS·resize·업종 라우팅 49케이스) · send kit 14검사.
- `scripts/verify_v610_web.py` Playwright 390×844 @2x **28/28** — 02 대표 사진 블록 접힘 없이 표시 · 기본값 `기본 사진`(#1D608B) · 베이커리 webp 로드(780px) · 업종 네일/공방/에어컨 청소별 beauty/boutique/service 미리보기 전환 · 글자만/내 사진 전환 · 더 적기 안 사진 없음 · 제출→03 · meta.photoMode 'stock' · 생성 HTML `page bakery`+기본 사진+JSON-LD `Bakery`+description+Powered by A·BI · PII 0 · 앱 오류 0.
- `scripts/verify_v610_pages.py` — 실제 `renderSalesSite()` 출력 4종+글자만 8페이지 ALL OK: 콘솔/페이지 오류 0 · 실패 요청 0 · 기본 사진 자연 크기 780/720/780/960 로드 · 390/360/1280 가로 넘침 0 · 대비 최소 6.86/6.06/5.64/5.44(≥4.5) · `Powered by A·BI`와 고정 바 간격 35/35/35/34px · JSON-LD 파싱 · og:image · 글자만 html.nophoto·이미지 0 · PII 0.
- 스크린샷: `downloads/abi-v610-step2-photo.png`(02 대표 사진) · `downloads/abi-v610-live-4up.jpg`(실제 렌더 4종 비교 시트) · `downloads/abi-v610-live-{bakery,beauty,boutique,service}.png` · `-nophoto.png` · 생성 HTML `downloads/abi-v610-generated-page.html`.
- 커밋 **`5cd899f`** (Ajak Studio <k.culture75@gmail.com>) · APK `ABI-v6.1.0-standalone.apk` · **32,310,837 bytes** · sha256 `caa7ad4b151e35688b506c828118db190c1bdc54034617f2e4373e8d8abcfdca` · GitHub Actions run **`51891805180`** success · `AndroidManifest` versionName **6.1.0** / versionCode **38** · v2 서명 인증서 sha256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` — v6.0.0과 **동일**(덮어 설치 가능) · Hermes 번들에 `대표 사진`·`기본 사진`·`글자만`·`abi-biz.pages.dev/stock`·`bakery.webp`…`service.webp`·`hasOfferCatalog`·`nophoto` 확인, 실제 개인정보 0.
- Google Drive 비공개(소유자 1명): id `1jtKIe09baP8svZMtcMmItYb213gNX9kQ`
  https://drive.google.com/file/d/1jtKIe09baP8svZMtcMmItYb213gNX9kQ/view?usp=drivesdk

## v6.1.1 — 광고페이지 문구 확정 · 자동 번역 차단 · 카톡 '상호 - ' 접두 제거 · JPEG og:image 한 장 (2026-12-26)

승인된 최종 문구(`광고페이지`)를 01→02→로딩→03과 카톡 인사말에 반영하고, 웹 체험판에서 폰 크롬이 `<html lang="en">`을 보고 한국어를 자동 번역하던 문제(전담 영업본부장→전담 오두막집, 업종→요소, 손님→게스트)를 막은 판입니다.

| 무엇을 | 어떻게 |
| --- | --- |
| **화면 문구** | 01 `우리 가게 광고페이지, 한 번에 완성해요` / `가게 이름만 알려 주세요. 나머지는 영업본부장이 챙길게요.` / `시작하기` (제목 3줄·46px) · 02 `기본 정보만 알려 주세요` / `비워 둔 칸은 알아서 깔끔하게 채울게요.` / `영업시간 · 메뉴 · 주소 더 넣기` / `광고페이지 만들기`(고치기 `광고페이지 다시 만들기`) · 로딩 `잠시만요. 영업본부장이 광고페이지를 꾸미고 있어요.` · 03 `우리 가게 광고페이지가 준비됐어요` / `완성된 화면 보기` / `손님 카톡으로 보내기` / `누를 때 열리는 카톡에서 받을 분만 고르시면 돼요.` |
| **자동 번역 차단** | `public/index.html`(Expo web 템플릿 — `public/`에 두면 `expo export --platform web`이 템플릿으로 사용) · `public/__preview.html` · `src/docs/salesTemplate.ts pageHead()` · `abi-preview/index.html`(재빌드) 모두 `<html lang="ko" translate="no" class="notranslate">` + `<meta name="google" content="notranslate">`. `app.json` `web.lang: "ko"` · `package.json`/`package-lock.json` 6.1.1 |
| **카톡 인사말** | `src/docs/export.ts shareText()` — Android `Share.share({ message }, { dialogTitle: title })`로 바꿔 EXTRA_SUBJECT(카톡이 본문 앞에 붙이던 `상호 - `) 제거 · `greeting.ts AI_SYSTEM` 10규칙(2~4문장·250자, 조건부 약속·`만들어놨어요`·`꼭 한 번` 금지) · `korean.ts` `awkwardPhrases` 4규칙 추가(`만들어놨어요`, `찾아주시면 … 약속`, `꼭 한 번 찾아주세요`, `더 … 만들어드릴게요`) · `greetingCopy.ts` 로컬 인사말(`준비해 두었어요`, 메뉴·영업시간이 있으면 `편하실 때 아래에서 메뉴와 영업시간 확인해 보세요.`) |
| **og:image 한 장** | `salesTemplate.ts` — 기본 사진 og:image를 `stock/{bakery,beauty,boutique,service}.jpg`(1200×630 JPEG, 새 파일 4종)로 바꾸고 `og:image:width/height/type/alt` + `twitter:*` 추가 · `pages/_worker.js decorate()` — 페이지에 og:image가 이미 있으면 그대로 두고(기본 사진), 없으면 커버(내 사진·글자만, `/{id}/cover.jpg`) → 없으면 업종 기본 JPEG 폴백. 어느 경우든 `og:image`는 딱 1장 · `serveStock`이 `.jpg`도 서빙 · `scripts/build_pages_bundle.py`에 JPEG 4종 포함 · Cloudflare Pages `abi-biz` 재배포(임시 Pages 토큰은 대시보드·vault에서 즉시 삭제, 기존 ABI 토큰만 유지) |
| **체험판 `__preview.html`** | noindex 유지 · `og:title` `ABI · 광고페이지 미리보기` · `og:description` `가게 정보로 만든 모바일 1장 광고페이지` · `og:image` `https://abi-biz.pages.dev/stock/bakery.jpg`(1200×630 JPEG, 카톡 스크래퍼 webp 미지원) · iframe srcdoc 광고페이지에도 translate 차단 주입 |

검증
- `npx tsc --noEmit` **0건** · `npm test` **12단계 ALL TESTS PASSED** — sales 34검사(신규: og:image jpg 1장·1200×630·translate 차단·`nophoto` 클래스 병합) · send kit(신규: 메뉴·영업시간 초대 문장) · korean(신규: 엉성한 약속 4문장 차단 + 자연 문장 통과).
- `scratch/abi_v611_preview_check.py` 라이브 Playwright 390×844 @2x **50/50 ALL OK**: index·`__preview.html` 200/noindex · DOM `lang=ko translate=no class=notranslate` + google meta · 01/02/로딩/03 새 문구 · 생성 HTML translate 차단 + `og:image` jpg 1장(1200×630) · `손님 카톡으로 보내기` 클립보드 인사말에 `상호 - ` 접두 없음·`안녕하세요, 모모네 빵집입니다.` · 호스팅 POST·PUT 0건 · 콘솔/페이지 오류 0 · 실패 요청 0 · 4xx/5xx 0 · PII 0.
- `scratch/abi_worker_og_check.mjs` — `pages/_worker.js decorate()` 실제 생성 HTML로 6케이스(stock/custom/none ±cover) ALL OK: 모든 경우 `og:image` 1장.
- 라이브 `abi-biz.pages.dev/stock/{bakery,beauty,boutique,service}.jpg` HTTP 200 `image/jpeg` · 1200×630 · 카카오 스크랩 UA로도 200 · `/health` 200.
- 스크린샷: `downloads/abi-v611-preview-live.png`(01·02·03·광고페이지 4칸) · `downloads/abi-v611-preview-live-01.png`·`-02.png`·`-03.png`·`-page.png`.
- 커밋 **`6355f66`** (+ `f7068f0`, Ajak Studio <k.culture75@gmail.com>) · APK `ABI-v6.1.1-standalone.apk` · **32,313,797 bytes** · sha256 `7ad2114c6350c3a859f0433631994bc948bb8ae8b99baa20db8c126e59bb21aa` · GitHub Actions run **`51900794227`** success · `AndroidManifest` versionName **6.1.1** / versionCode **39** · v2 서명 인증서 sha256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` — v6.1.0과 **동일** · Hermes 번들에 새 문구·`translate`·`notranslate`·`만들어놨어요`·`찾아주시면` 확인, 옛 문구(`다 하고 있어요`·`전담 영업본부장이`·`손님 화면 보기` 등) 0, 실제 개인정보 0.
- Google Drive 비공개(소유자 1명): id `1-ZBMyulAOPoUmGW70QfMmVio2W7MKtYf`
  https://drive.google.com/file/d/1-ZBMyulAOPoUmGW70QfMmVio2W7MKtYf/view?usp=drivesdk

## v6.1.2 — 제목 글꼴 Noto Sans KR Bold 전환 · 01·02·03 겹침 0 · 고아 줄바꿈 0 (2026-12-26)

실기기 캡처(360dp·안드로이드 Chrome)에서 01 제목 `한 번에 완성해 / 요`(고아 줄바꿈), 부제 `나머지는 영업본부장이 챙길게요.`가 본부장 흰 카드에 가려지던 문제를 고치고, 사용자가 고른 제목 글꼴(1안 **Noto Sans KR Bold**)로 바꾼 판입니다.

| 무엇을 | 어떻게 |
| --- | --- |
| **제목 글꼴** | `src/theme/index.ts` `fonts.heading = 'NotoSansKRBold'` · `v6Type.display/headline/headlineSm` · `SalesHomeScreen.savedTitle` → Noto Sans KR Bold. `LibreBaskervilleBold`는 `A·BI` 워드마크(`FlowHeader`) 전용 유지. `App.tsx` `useFonts()`에서 `GowunBatangBold` 제거 + `assets/fonts/GowunBatang-Bold.ttf` 번들에서 삭제(APK −367KB, 리소스에 Gowun 없음). 손님용 광고페이지(`src/docs/salesTemplate.ts`·`salesStyles.ts` 크림 톤)의 Gowun Batang은 그대로. |
| **겹침 원인** | `SalesHomeScreen.tsx` `airy: { flex:1, minHeight:120, position:'relative' }` + `directorOne: { position:'absolute', right:28, bottom:22 }` — 캐릭터 108 + 아래 22 = 130 > minHeight 120 이라 캐릭터 윗부분이 airy 위로 10dp 튀어나와 부제 두 번째 줄을 덮었음(라이브 실측 360×740: sub.bottom 498 vs director.top 489, 가로 224–307 겹침). |
| **겹침 해결** | `airy` = `minHeight:152`(22+108+22) · `alignItems/justifyContent:'flex-end'` · `paddingRight:28`, `directorOne: { marginTop:22, marginBottom:22 }` — 절대 위치 제거, 세로 흐름 안으로. 02 본부장은 subrow flex 흐름 그대로(부제 오른쪽 끝 270 ≤ 본부장 왼쪽 280). 03 `bandDirector`의 `position:'absolute'` → 가게 이름과 나란한 flex 행(`bandText flex:1` + `bandDirector flexShrink:0`). |
| **고아 줄바꿈 0** | `fitHeadlineSize(windowWidth, fontScale, em, maxSize, minSize, reserve)` (theme) — `useWindowDimensions()`의 폭·fontScale로 제목 크기를 계산(글씨 배율 상한 `HEADLINE_MAX_SCALE = 1.25` + `maxFontSizeMultiplier`). 01 `한 번에 완성해요` 6.9em → 360dp 40px / 320dp 38px / 360dp·1.25× 43.75px(기본 35×1.25); 부제 13.6em → 21/19px. 02 제목 `기본 정보만 / 알려 주세요`(2줄 고정, 5.0em, 42px), 부제 8.0em·reserve 62(본부장 52+10). 03 `광고페이지가` 5.65em, 40px. 로딩 `잠시만요. / 영업본부장이 광고페이지를 / 꾸미고 있어요.` 11.5em, 20px. 01 `display.marginTop` 108→64(360×740에서 스크롤 없이 `시작하기`까지 화면 안). |

검증
- `npx tsc --noEmit` **0건** · `npm test` **12단계 ALL TESTS PASSED**.
- `scratch/abi_v612_layout_check.py` — 로컬·라이브 Playwright 320×700 / 360×740 / 390×844 @2x + 큰 글씨 1.25× 시뮬레이션 **92/92 ALL OK**: 01 제목 3줄(고아 `요` 0)·부제 2줄·부제↔본부장 세로 간격 30.1(360)·22.1(320)·134.1(390) ≥ 18 · 02 제목 2줄·부제↔본부장 겹침 0 · 03 제목 3줄·가게 이름↔본부장 겹침 0 · 로딩 3줄 · 가로 넘침 0 · `html { font-size:120% }` 무영향 · 콘솔/실패 요청/4xx 0.
- `scratch/abi_v612_preview_check.py` — 라이브 390×844 @2x 기능 흐름 **52/52 ALL OK**: `NotoSansKR`·`NotoSansKRBold`·`LibreBaskervilleBold` loaded, `GowunBatangBold` 없음 · 01 제목 computed `NotoSansKRBold` · `A·BI` 워드마크 `LibreBaskervilleBold` 유지 · 02·로딩·03·생성 페이지(bakery)·인사말·미리보기·PII 0·오류 0.
- 체험판 라이브: https://ajak-75.github.io/abi-preview/ — 커밋 `ec08fa5`(ajak-75.github.io, Ajak Studio). 스크린샷: `downloads/abi-v612-preview-360.png`(360×740 @2x) · `downloads/abi-v612-preview-live.png`(01·02·로딩·03 4칸).
- 앱 커밋 **`b6c3eff`** (Ajak Studio <k.culture75@gmail.com>) · APK `ABI-v6.1.2-standalone.apk` · **31,946,861 bytes** · sha256 `9a39b97df8223eb780e6092e55dc533e8f269ab1cf269bdae2f7a2c18f4d9016` · GitHub Actions run **`51912792775`** success · `AndroidManifest` versionName **6.1.2** / versionCode **40** · v2 서명 인증서 sha256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` (이전과 동일) · APK 리소스에 Gowun Batang 없음(NotoSansKR ×2 · LibreBaskerville · 아이콘 폰트), Hermes 번들에 `NotoSansKRBold`·`LibreBaskervilleBold` 있고 `GowunBatangBold` 없음.
- Google Drive 비공개(소유자 1명, permissionCount 1): id `1r2E79hxXUciSuV5rDUrogn3sFoq2Yym5`
  https://drive.google.com/file/d/1r2E79hxXUciSuV5rDUrogn3sFoq2Yym5/view?usp=drivesdk

## v6.2.0 — 4종 5단락 에디토리얼 랜딩페이지 · 갤러리 사진 8종 · FAQPage JSON-LD · 크래프트 패스 (2026-12-26)

승인된 `work/abi-landing-v3/bakery.html`(모모네 빵집, 5단락·약 4화면)을 베이커리·뷰티·부티크·서비스 4업종 모두에 옮기고, 갤러리 사진 8장을 `abi-biz.pages.dev/stock/`에 배포한 판입니다. 사장님이 추가로 입력할 항목은 0개입니다.

| 무엇을 | 어떻게 |
| --- | --- |
| **5단락 랜딩 뼈대** (`salesTemplate.ts` · `salesStyles.ts`) | 히어로(사진·이름·소개·약속 칩 3·듀얼 CTA·영업시간/주소) → 인용 스트립+소개 문단+`01·02·03` 헤어라인 약속 → 2열 4:5 갤러리+점선 리더 가격판(첫 항목 `BEST`) → 네이티브 `<details>` FAQ 3문(첫 항목 open, JS 없음) → 사실 표·지도 버튼·다크 마감 카드 + `Powered by A·BI` + 슬림 고정 바. 업종별 히어로 아이덴티티(베이커리 세리프 밴드 · 뷰티 아치+세로 MENU 레일 · 부티크 매트 플레이트 · 서비스 다크 슬레이트 헤더·배지·서비스 표·3단계 진행 순서) 유지. |
| **빈 칸 자동 문구** | 강점이 없으면 업종 기본 약속(당일 생산·천연발효·예약 포장 / 1:1 상담·예약제·프리미엄 제품 / 직접 제작·소량 한정·맞춤 수선 / 투명한 견적·당일 응대·작업 후 A/S), 마무리·소개가 없으면 업종 인용·소개 문장. 수상·별점·후기·가격 지어내기 0. 지도 버튼은 `address`가 있을 때만(네이버지도·카카오맵, `encodeURIComponent`), 전화가 없으면 하단 바·`tel:` 링크·초대 CTA 없이 단일 CTA. |
| **갤러리 사진 8장** (`pages/stock/*-gallery-{1,2}.webp`) | 업종 히어로와 같은 35mm 자연광 톤의 새 사진 6장(뷰티 2·부티크 2·서비스 2) + 승인된 베이커리 2장. 560×700 4:5 WebP, 18~53KB(합계 220KB), 텍스트·워터마크·사람 얼굴/손 0. `stock`: 히어로+갤러리 자동 / `custom`: 올린 사진=히어로, 갤러리는 업종 기본 2장 / `none`(글자만): `<img>` 0개·`html.nophoto`(베이커리·서비스 사진 숨김, 뷰티 이니셜 아치, 부티크 이니셜 매트). |
| **JSON-LD** | `@graph`: 업종 하위 타입(`Bakery`·`BeautySalon`·`Store`·`ProfessionalService`) + `FAQPage`(화면 FAQ 문답과 글자까지 일치). `store`=`hasMenu`(Menu·MenuItem·Offer), 나머지=`hasOfferCatalog`. 기본 사진일 때만 `image`=[히어로 webp, 갤러리 2장]. |
| **크래프트 패스** (Emil skills: emil-design-eng·mobile-native·break-ui + Impeccable craft-floor) | 버튼·지도·초대 CTA·하단 바 `:active{transform:scale(.97)}` `160ms cubic-bezier(.23,1,.32,1)` · `-webkit-tap-highlight-color:transparent` · 호버는 `@media (hover:hover) and (pointer:fine)` 안에만 · `env(safe-area-inset-bottom, 0px)` 폴백 · `.page` `100svh` · `prefers-reduced-motion` · `::selection`·`:focus-visible` 팔레트 · FAQ `+` 회전 160ms ease-out · 긴 강점 칩 줄바꿈(nowrap 제거) · 긴 메뉴 이름은 이름만 줄고 `BEST`·가격은 화면 안(`flex:0 1 auto;min-width:0`) · `overflow-wrap:anywhere`+h1 `text-wrap:balance` · 앱 01·02·03 `pressed` `transform:[{scale:0.97}]`. |
| **03 도움말** | `SalesFlowStepThree` 도움말을 의미 단위 2줄(`누를 때 열리는 카톡에서` / `받을 분만 고르시면 돼요.`)로 — 320·360·390 모두 같은 2줄, `고르시 / 면 돼요.` 낱말 끊김 0. |
| **호스팅** (`pages/_worker.js`) | `/stock/` 정규식 `[a-z-]+` → `[a-z0-9-]+`(숫자 파일명 404 수정), `STOCK_FILES`에 갤러리 8종 추가. `decorate()` og:image 단일성 6/6 그대로. |

검증
- `npx tsc --noEmit` **0건** · `npm test` **12단계 ALL TESTS PASSED** — sales **37검사**(5단락 골격·칩/CTA 조건·갤러리 3장·photoMode 3종·FAQPage 화면문답 일치·지도 조건부·`@graph` 타입 4종·XSS·비허위 문구).
- `scripts/verify_v620_pages.py` — 실제 TS `renderSalesSite()` 출력 8페이지(4업종 × 스톡/글자만) **ALL OK**: 높이 3,282 / 3,315 / 3,284 / 3,217px(글자만 2,640~3,046px ≥ 2,000) · 이미지 3장(히어로 780/720/780/960 + 갤러리 560×2) 라이브 로드 · 대비 최소 7.1 / 5.63 / 5.64 / 5.99(≥4.5) · `Powered by A·BI`와 고정 바 간격 45px(≥30) · FAQ 토글 `[T,T,F]→[T,F,F]` · 390/360/1280 넘침 0 · 콘솔·실패·PII 0.
- `scripts/verify_v620_worst.py` (break-ui 최악 데이터 — 긴 상호·공백 없는 긴 업종·긴 메뉴 「유기농 무화과 호두 통밀 깜빠뉴 스페셜」·긴 강점·빈 태그라인·주소 없음·전화 없음, 390·320·1280·글자 125%, 8케이스) **ALL OK**: 화면 밖 요소 0 · 넘친 상자 0 · `BEST`·가격 모두 화면 안 · 주소 없음 → 지도 0 · 전화 없음 → 하단 바 0·단일 CTA.
- `abi-biz.pages.dev/stock/` 16파일(webp 12 + jpg 4) **HTTP 200** · `image/webp`/`image/jpeg` · sha256 로컬과 일치 · `/health` 200 · `/` 200 · `/stock/evil.webp` 404 · `/api/site/abcdefgh` 404 JSON. Cloudflare 배포는 7일 Pages:Edit 임시 토큰으로 수행 후 대시보드·vault에서 삭제(401 확인, 토큰 목록 기존 `ABI sites hosting` 1개).
- 체험판 라이브 https://ajak-75.github.io/abi-preview/ — 커밋 `603ddbc`(ajak-75.github.io, Ajak Studio). 기능 흐름 **52/52**, 레이아웃(320/360/390 + 1.25×) **95/95**(03 도움말 2줄 고정 포함).
- 스크린샷: `downloads/abi-v620-4up-landing.jpg`(4업종 전체 비교) · `downloads/abi-v620-preview-live.png`(01·02·03·손님 페이지 + 03 도움말 확대) · `downloads/abi-v620-live-{bakery,beauty,boutique,service}[-nophoto].png`.
- 앱 커밋 **`ae378cb`** (Ajak Studio <k.culture75@gmail.com>) · APK `ABI-v6.2.0-standalone.apk` · **31,944,337 bytes** · sha256 `b3fad6782ddbdae76d1aabf6041d62361744943a90f927a820bbd5c00cec8a68` · GitHub Actions run **`51924332615`** success · `AndroidManifest` versionName **6.2.0** / versionCode **41** · v2 서명 인증서 sha256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` (이전과 동일) · Hermes 번들에 `bakery-gallery-1.webp`·`FAQPage`·`ProfessionalService`·`hasMenu`·`오늘의 빵`·`누를 때 열리는 카톡에서`·`받을 분만 고르시면 돼요.` 있고 예전 한 줄 도움말·`GowunBatangBold` 없음, APK 전체 압축 해제 스캔 실제 개인정보 0.
- Google Drive 비공개(소유자 1명, permissionCount 1): id `132i9Zazh9IU-KkevmaLTes9D_BLRKRKT`
  https://drive.google.com/file/d/132i9Zazh9IU-KkevmaLTes9D_BLRKRKT/view?usp=drivesdk
- 실기기 확인 필요: 카메라/갤러리 리사이즈 경로 · 시스템 큰 글씨 · 실제 카카오톡 링크 미리보기(라이브 KV 사이트).

## v6.2.1 — 고유 주소+[복사] · 버튼형 미니 영업본부장 · tel target=_top · 강점/예약/주차/FAQ 간편 수정 (2026-12-26)

사용자 지시 `#77600`(고유 주소를 알려 주고 본부장을 챗봇처럼) · `#77655`(전화걸기 버튼이 다이얼로 안 감 — 번호 자체만 눌러야 감 / 강점·FAQ도 주인이 간단히 적어야)를 `v6.2.1`(`versionCode 42`)로 반영했습니다.

| 무엇을 | 어떻게 |
| --- | --- |
| **`03` 고유 주소 카드** (`SalesFlowStepThree.tsx`) | `우리 가게` 띠 아래 흰 카드(334×103·라운드 12): `내 가게 고유 주소` + 모노스페이스 `link.url`(한 줄·가운데 말줄임, 폭<360→12 / <390→13 / 그 외 14.5) + 1탭 `[복사]`(`expo-clipboard`) → `복사됨 ✓` `#2F6B4F` 1.8초 원복 + `AccessibilityInfo.announceForAccessibility`. `publishing`이면 카드 안 `고유 주소를 만들고 있어요…`(복사 숨김, 옛 상태 줄 삭제), `failed`면 기존 재시도 상자 유지. `actions.marginTop` 42→14 · `tail.paddingTop` 24→4로 390×844 스크롤 0. 조용한 링크 `#8C8173`→`#756C60`(≈4.6:1). 캡션은 의미 단위 2줄(`당근 · 인스타 · 네이버 플레이스에` / `그대로 붙여 넣으세요.`). |
| **버튼형 미니 영업본부장** (`salesTemplate.ts`·`salesStyles.ts`, 4업종 공통) | 오른쪽 아래 **48px 원형 아바타 + `문의` 칩**(닫힘, 점멸 0). 탭 → 위로 뜨는 팝오버(`role=dialog`·`inert`, 160ms `cubic-bezier(.23,1,.32,1)`, `:active scale(.97)`, `prefers-reduced-motion`, `Escape`/바깥 탭/`×` 닫기 + 포커스 복귀). 버튼 `영업시간`(빈 값이면 뺌) · `대표 메뉴·가격`(상위 5개) · `위치·예약`(주소 + 실제 화면 FAQ의 예약 답변, 없으면 뺌) · `전화 바로 걸기`(`tel:`, `target="_top"`). 답변은 `RenderBits`의 사장님 데이터만(`var DATA` jsonForScript 이스케이프, `innerHTML`). **AI 호출 0 · 네트워크 요청 0**, 푸터 `가게에 등록된 정보로만 안내해요`. 아바타는 CSS `data:image/webp;base64` data URI — `<img>`를 늘리지 않아 글자만 모드 이미지 0 유지. 업종 변수(`--paper/--ink/--accent/--hair/--btn-solid-*/--serif`) 상속, 하단 바 있으면 `bottom:74px`·없으면 `.abi-nobar` `16px`. |
| **`tel:` 즉시 다이얼** | `heroCtaOf`·`contactValue(전화)`·`inviteCardOf`·`barOf`·미니 본부장까지 **모든 `tel:` 링크에 `target="_top"`**. `.btn/.inv-cta/.bar-cta`의 `-webkit-touch-callout:none` 제거(`touch-action:manipulation`·`scale(.97)` 유지), `tel:` 클릭을 가로채는 JS 0. `__preview.html` iframe은 sandbox 없이 유지(srcdoc 동일 출처) — Playwright로 srcdoc 안에서 `details`·위젯·`tel` target 확인. |
| **`02` 접힌 칸** (`SalesFlowStepTwo.tsx`·`salesFlowShared.ts`·`salesSite.ts`·`store/types.ts`) | 첫 화면은 그대로(이름·전화·한 줄 소개·대표 사진). `영업시간 · 강점 · 자주 묻는 질문 더 넣기` 안에 ① **가게 강점 3줄**(업종 기본 약속 자리표시, 빈 줄은 기본 문구로, 직접 적은 줄은 그 자리) ② **예약 가능?** `미선택(안내 숨김)/가능/불가(현장 방문)` ③ **주차 가능?** `미선택(안내 숨김)/가능/불가/인근 유료 주차`(원터치 칩·`aria-selected`) ④ **자주 묻는 질문 한 줄**(「업종 질문」 답으로 들어감 안내). 값은 `DocumentMeta`(`strengths·reserve·parking·extraFaq`)에 저장되고 `formFromDoc`/`inputFromDoc`으로 되돌아옴. |
| **동적 FAQ + FAQPage JSON-LD** (`salesFaqFor(tone, opts)`·`faqPageJsonLd`·`faqOptionsOf`) | 예약·주차 칩을 고른 경우에만 해당 문답이 3문 안에 들어가고 **불가·미선택이면 약속하지 않음**(`불가`= 예약 안 받음 / 주차 공간 없음, `인근 유료 주차`= 근처 유료 주차장). 미선택이면 업종 안전 기본 문답으로 채움. `불가`를 고르면 기본 약속 칩·문구도 예약 표현 제거(store `예약 포장`→`꼼꼼한 포장`·menuNote, pro `예약제`→`현장 방문`). 하드코딩 `매일 아침 7시 반, 첫 빵이 나옵니다.` 제거 → `매일 아침, 갓 구운 빵으로 하루를 열어요.`, story `골목` 가정 완화. 화면 `<details>` 문답과 JSON-LD 글자까지 일치. |

검증
- `npx tsc --noEmit` **0건** · `npm test` **12단계 ALL TESTS PASSED** — sales **45검사**(tel target=_top 5개·미선택 시 예약/주차 약속 0·예약/주차/한 줄 조합별 FAQ+JSON-LD 일치·7시 반 없음·강점 자리 채움·미니 본부장 데이터/네트워크 0·touch-callout 제거·소스 PII 0).
- `scripts/verify_v621_pages.py` — 실제 `renderSalesSite()` 8페이지(4업종 × 스톡/글자만) **ALL OK**: 높이 3,271 / 3,290 / 3,284 / 3,192px(글자만 2,629~3,021px) · 대비 7.1 / 5.63 / 5.64 / 5.99 · FAQ 3문 첫 항목 열림·화면==JSON-LD · 미니 본부장 닫힘(패널 숨김+inert·48px 아바타·`문의` 칩) → 열림(뷰포트 안·버튼 4개 44px·글자 잘림 0) → 답변 3종이 화면 DOM 원문과 일치 → 바깥 탭/Escape/× 닫힘+포커스 복귀 → 조작 중 새 요청 0(폰트 제외) → 320×700 패널 화면 안 · 하단 바 위 13px·`Powered by A·BI` 겹침 0 · 오류·PII 0.
- `scripts/verify_v621_worst.py` (break-ui 최악 데이터 + 긴 예약/주차/한 줄 FAQ) **ALL OK**: 4업종×스톡/글자만 8장 390·320·1280·글자 125% 모두 넘침 0·화면 밖 요소 0·미니 본부장 패널 안 줄바꿈·전화 없으면 `.abi-nobar` 16px.
- 체험판 라이브 https://ajak-75.github.io/abi-preview/ — 커밋 `09cd43d`(ajak-75.github.io, Ajak Studio). 흐름 **90/90** · 레이아웃 **92/92**(390×844@2x·360×740·320×700·1.25× 글씨): 02 강점 자리표시가 업종 따라 바뀜 · 칩 선택 → meta 저장 · 03 카드 [복사]→`복사됨 ✓`→1.8초 원복·클립보드 원문 일치·카드 높이 변동 0·390×844 스크롤 0 · `__preview.html` srcdoc 안에서 생성 페이지(예약 불가·주차 불가·한 줄 FAQ·tel 5개 target=_top·지도 `_blank`·미니 본부장 열기/즉답/전화 클릭 `defaultPrevented=false`) 정상 · 호스팅 POST 0.
- 스크린샷: `downloads/abi-v621-live-check.jpg`(4패널 증빙: 03 카드·02 칩·01 베이커리 주차 불가 FAQ+미니 본부장·04 서비스 미니 본부장 열림) · `downloads/abi-v621-4up-landing.jpg` · `downloads/abi-v621-live-{bakery,beauty,boutique,service}[-nophoto].png` · `downloads/abi-v621-director-open-{key}-320.png`.
- 앱 커밋 **`8296f73`** (Ajak Studio <k.culture75@gmail.com>) · Actions run **`51930748475`** success · APK `ABI-v6.2.1-standalone.apk` · **31,994,429 bytes** · sha256 `cb36eb7416b4243b052b6b13ecbfabe6673656a79bd84761d6bd987ad84f8429`.
- Manifest **6.2.1 / 42** · v2 서명 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` **동일(덮어 설치 가능)** · 번들에 `내 가게 고유 주소`·`복사됨 ✓`·`abi-dock`·`target="_top"`·`가게 강점 3줄`·`예약 가능?`·`주차 가능?`·`인근 유료 주차`·`가게에 등록된 정보로만 안내해요`·`예약은 받지 않고`·`근처 유료 주차장`·`매일 아침, 갓 구운 빵으로 하루를 열어요.` 있고 옛 `7시 반` 문구·`영업시간 · 메뉴 · 주소 더 넣기` 없음 · **APK 전체 엔트리 압축 해제 스캔 실제 PII 0**.
- Google Drive 비공개(소유자 1명, permissionCount 1): id `1oDn_45TEwML-mAlBdlJsEoD41j_W8Qh-`
  https://drive.google.com/file/d/1oDn_45TEwML-mAlBdlJsEoD41j_W8Qh-/view?usp=drivesdk
- 실기기 확인 필요: 안드로이드 크롬(또는 인앱 브라우저)에서 `전화 주문/전화 바로 걸기` 버튼 탭 시 실제 다이얼러가 뜨는지(체험판 srcdoc·실제 abi-biz 링크 양쪽), 카메라/갤러리, 시스템 큰 글씨.

## v6.2.2 — 본인 사진 + 글자형(업종 기본 사진 제거) · 업종별 문구 완전 분리(해장국·한식·카페·베이커리·일반) · 도크 스크롤 등장 (2026-12-26)

사용자 지시 `#77720`(뼈해장국인데 빵 사진·빵 문구가 나옴) → `#77806`("사진 세트만 확장하면 답이 없다! 천가지 만가지 가게가 있는데 본인 사진과 텍스트로만 가자!")를 `v6.2.2`(`versionCode 43`)로 반영했습니다.

| 무엇을 | 어떻게 |
| --- | --- |
| **대표 사진 = 2선택** (`SalesFlowStepTwo.tsx`·`salesFlowShared.ts`) | `내 사진 올리기`(갤러리·카메라, 자동 리사이즈 유지) / `사진 없이 글자로만`(기본값 `photoMode: 'none'`). 안내 한 줄 "가게·대표 메뉴 사진이 있으면 넣어 주세요. 없으면 깔끔한 글자형으로 만들어요." `기본 사진` 버튼·썸네일 제거. 저장된 예전 문서(`photoMode: 'stock'` 또는 사진 있는 레거시)도 안전하게 매핑, 예전 'stock' 값은 화면·렌더 모두 글자형으로 처리. |
| **업종 기본 사진 0** (`salesTemplate.ts`) | `abi-biz.pages.dev/stock/*` 히어로·갤러리(2장)·캡션(`01 소금빵` 등)·og:image 전부 제거. `resolveSalesPhoto` = `custom` / `none` 만. 사장님이 올린 사진이 있을 때만 `<img class="hero-img">` 1장(갤러리 없음). JSON-LD `image` 없음. `photoMode` 없음(레거시)은 올린 사진이 있으면 custom, 없으면 글자형. |
| **업종별 문구 완전 분리** (`storeSubtypeOf`·`STORE_SUBTYPE_TEXT/FAQ/NO_RESERVE`) | 매장(store) 안에서 이름 → 메뉴 → (두루뭉술하지 않은) 업종 → 소개·강점 → 두루뭉술한 업종(일반음식점·한식당·식당) 순으로 `korean-soup`(해장국·국밥·찌개·탕·칼국수…) / `korean`(한식당) / `cafe` / `bakery` / `general`(음식 단서 없는 가게)을 고른다. 한 메뉴판에 국물 메뉴와 삼겹살·비빔밥처럼 한식 메뉴가 섞여 있으면 한식당(`korean`). `toneFromKind` 도 일반음식점·한식·해장국·국밥·카페·감자탕 등을 store 로 보냄. `엄가네 시골집 뼈해장국`(일반음식점·뼈다귀 해장국 10,000원) → 눈썹 `매일 끓여내는 한 그릇 · 일반음식점` · `대표 메뉴` · `정성껏 우려내 따뜻하게 내어 드립니다.` · `단체 주문·포장은 미리 전화 주시면 빠르게 준비해 드려요.` · FAQ `남은 음식은 어떻게 보관하나요?` / `포장·식사 모두 가능한가요?` / `국물에 어떤 재료가 들어가나요?` · JSON-LD `Restaurant` + `hasMenu(대표 메뉴)`. 비베이커리 화면에 `빵·오븐·소금빵·바게트·깜빠뉴·FRESH DAILY` 0. 02 화면의 강점 자리표시·FAQ 질문·한 줄 안내 예시·한 줄 소개/대표 메뉴 예시도 세부 업종을 따라감. |
| **글자형 히어로 크래프트 패스** (`salesStyles.ts`) | store: 짧은 강조 헤어라인 + 큰 세리프 제목(`.nophoto .hero-copy::before`). 뷰티: 3:4 빈 아치 → 56px 모노그램 씰. 부티크: 4:3 빈 매트 플레이트 → 58px 모노그램 씰(테두리·그림자 제거). 서비스: 다크 슬레이트 헤더 유지. `html.nophoto` · `<img>` 0 · 빈 이미지 구멍 0. |
| **미니 영업본부장 도크** (`salesStyles.ts`·`miniDirectorScriptOf`) | v6.2.1 위젯 유지 + **스크롤 0에서는 숨김**(`opacity:0·visibility:hidden`, 히어로 CTA 가림 0) → 스크롤 >110px 이면 `.shown` 으로 슬쩍 올라옴(패널 열림 중엔 유지, 맨 위로 돌아오면 다시 숨김). |
| **`_worker.js` `decorate()`** | og:image 는 사장님 사진 커버(`/{id}/cover`, 1200×630 JPEG)만. 사진이 없으면 업종 기본 사진(bakery.jpg 등)을 절대 넣지 않음 → og:image 없음. 페이지가 이미 가진 og:image(예전 발급 페이지)는 그대로 둠. `/stock/*` 정적 자산은 예전 KV 페이지 호환용으로만 계속 서빙. `public/__preview.html` 의 stock og:image 제거. |

검증
- `npx tsc --noEmit` **0건** · `npm test` **12단계 ALL TESTS PASSED** — sales **57검사**: 사진 없는 모든 생성 페이지(4업종 + 해장국·한식·카페·베이커리·일반)에 `abi-biz.pages.dev/stock/` URL 0 · `<img>` 0 · og:image 0, 비베이커리 `빵·오븐·소금빵·바게트·깜빠뉴·FRESH DAILY` 0, 베이커리 문구 유지(가짜 빵 사진 없이), legacy `photoMode:'stock'` → 글자형, 본인 사진 → 정확히 1장 히어로(갤러리 0), `resolveSalesPhoto` 표, FAQ==FAQPage JSON-LD 글자까지 일치, tel 5개 전부 `target="_top"`, 미니 본부장 답변==DOM, 도크 스크롤 등장, 소스 PII 0.
- `scripts/verify_v622_pages.py` **ALL OK (199검사)** — 390×844@2x·360×740·320×700·1280×800: 해장국·한식·카페·베이커리·세탁소·해장국+본인사진·뷰티·부티크·서비스 **9장** — nophoto·img 0·stock 0·og:image 0·JSON-LD `Restaurant`/`CafeOrCoffeeShop`/`Bakery`/`LocalBusiness`·FAQ 3문 첫 항목 열림·지도 2개·도크 스크롤0 숨김→ 등장→답변 3종==DOM→Escape→새 요청 0·가로 넘침 0·오류 0·PII 0 · 대비 최저 7.1(뷰티 5.63·부티크 5.64·서비스 5.99) · 높이 2,504~3,025px · 본인 사진 장: 320×214 data URL 1장만(히어로)·nophoto 아님.
- worker `decorate()` 로컬 하네스 32케이스 **ALL OK** (사진 없음 → og:image 0, 사진+커버 → `cover.jpg`, 예전 자체 og:image 페이지 유지, 업종 기본 사진 폴백 없음).
- 체험판 라이브 https://ajak-75.github.io/abi-preview/ — 커밋 `2754e79`(ajak-75.github.io, Ajak Studio). 흐름 **103/103**(390×844@2x): 02 대표 사진 2선택·안내·업종 기본 사진 미리보기 0 · 강점/예약/주차/한줄 FAQ → 03 고유 주소 [복사]→`복사됨 ✓`→1.8초 원복 → srcdoc 미리보기(글자형·img 0·미니 본부장) + **해장국 시나리오**(엄가네 시골집 뼈해장국·일반음식점·24시간·직산 산동로·뼈다귀 해장국 10,000원 → 02 자리표시 `매일 끓여낸 국물`/`남은 음식은 어떻게 보관하나요?`/`예: 뼈 해장국 10,000원`/`예: 매일 뼈를 우려낸 해장국` → 생성 HTML `data-subtype="korean-soup"`·`매일 끓여내는 한 그릇 · 일반음식점`·빵 0·img 0·og:image 0 → 미리보기 iframe 동일) · 호스팅(abi-biz) POST 0.
- `abi-biz.pages.dev` 라이브 재배포(`12539a6b` production): `/health` 200·`/` 200·`/stock/evil.webp` 404·`/api/site/abcdefgh` 404. 임시 Cloudflare Pages:Edit 토큰은 대시보드 삭제 + vault 삭제 + 401 확인.
- 스크린샷: `downloads/abi-v622-textonly-sheet.jpg`(4패널: 02 2선택 · 엄가네 시골집 뼈해장국 글자형 · 한솥밥상 글자형 · 본인 사진 1장 버전) · `downloads/abi-v622-live-{korean-soup,korean,cafe,bakery,general,owner}.png` · `downloads/abi-v622-live-tone-{beauty,boutique,service}.png` · `downloads/abi-v622-hero-{key}-320.png`.
- 앱 커밋 **`a972d6a`** (Ajak Studio <k.culture75@gmail.com>) · Actions run **`51953996794`** success · APK `ABI-v6.2.2-standalone.apk` · **32,006,981 bytes** · sha256 `0aeac3abb615a80627f2b0529910f1626e79c339aa09f9b6ac996168a96ac8b8`.
- Manifest **6.2.2 / 43** · v2 서명 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` **동일(덮어 설치 가능)** · 번들에 `사진 없이 글자로만`·`내 사진 올리기`·`가게·대표 메뉴 사진이 있으면 넣어 주세요`·`data-subtype`·`korean-soup`·`매일 끓여내는 한 그릇`·`남은 음식은 어떻게 보관하나요?`·`Restaurant`·`abi-dock.shown` 등 있고 `기본 사진`·`abi-biz.pages.dev/stock`·`bakery-gallery-1.webp` 없음 · **APK 전체 엔트리 압축 해제 스캔 실제 PII 0**.
- Google Drive 비공개(소유자 1명): id `1wLaf8X0kbUFUg-NWMnjFeD72iGrmWcsd`
  https://drive.google.com/file/d/1wLaf8X0kbUFUg-NWMnjFeD72iGrmWcsd/view?usp=drivesdk
- 실기기 확인 필요: 갤러리/카메라 사진 선택·리사이즈 경로, 시스템 큰 글씨, 실제 카카오톡 링크 미리보기(본인 사진 커버).
