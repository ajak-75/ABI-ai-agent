# ABI 영업 사이트 호스팅 (Cloudflare Pages)

ABI의 **아비 영업본부장**이 만든 1페이지 가게 광고페이지를 실제 `https://` 주소로 띄우는
경량 호스팅입니다. Cloudflare Pages(Advanced Mode `_worker.js`) + KV 하나로 돌아가고
별도 서버·도메인·비용이 없습니다.

## 주소

- 사이트: `https://abi-biz.pages.dev`
- 발급된 가게 페이지: `https://abi-biz.pages.dev/{id}` (id 8자)
- 상태 확인: `https://abi-biz.pages.dev/health`

> v5.9.6에서 `…workers.dev` 주소(계정 서브도메인에 사용자 핸들이 노출됨)를 쓰지 않기로
> 하고 Pages로 옮겼습니다. 기존 Worker는 삭제했습니다.

## API

| 요청 | 본문 | 응답 |
| --- | --- | --- |
| `POST /api/site` | `{ "html": "...", "cover": "data:image/jpeg;base64,..." }` | `{ ok, id, url, key }` |
| `PUT /api/site/{id}` | `{ "html": "...", "cover": "...", "key": "..." }` | `{ ok, id, url }` |
| `GET /api/site/{id}` | — | `{ ok, id, url, title, hasCover, updatedAt }` |
| `GET /health` | — | `{ ok, service, kv }` |
| `GET /{id}` | — | 손님에게 보이는 가게 광고페이지 |
| `GET /{id}/cover.jpg` | — | 카톡·문자 링크 미리보기 이미지 (**1200×630**, 1.91:1) |
| `GET /stock/{bakery\|beauty\|boutique\|service}.webp` | — | v6.1 업종별 기본 사진 (정적 자산 `pages/stock/*.webp`, 4종 합계 160KB) |
| `GET /stock/{tone}-gallery-{1,2}.webp` | — | v6.2 5단락 랜딩 갤러리 사진 8종 (4:5 · 560×700 · 18~53KB) |
| `GET /stock/{tone}.jpg` | — | v6.1.1 og:image용 JPEG 1200×630 4종 |

- v6.1부터 사장님이 사진을 안 올리면 생성 페이지가 `https://abi-biz.pages.dev/stock/{업종}.webp` 를
  자동으로 넣는다. `/stock/*` 는 `env.ASSETS.fetch` 로 같은 배포의 정적 파일을 먼저 읽고,
  없으면 KV `stock:<file>`(base64) 백업을 사용한다.

- 첫 발급 때 돌려준 `key`를 가진 쪽만 같은 주소를 고칠 수 있습니다. `key`는 SHA-256 해시로만 저장합니다.
- 올린 HTML의 `og:title`·`og:description`은 그대로 두고 `og:url`·`og:image`(1200×630)·`og:image:type`·`twitter:*`를 덧붙입니다. 주소에 `?v=<updatedAt>`를 붙여 그림이 바뀌면 카톡이 새로 읽습니다.
- IP당 하루 120회 발급 제한, HTML 900KB·커버 1.5MB 상한.

## 배포 (Direct Upload)

```bash
python3 scripts/build_pages_bundle.py     # pages/abi-pages.zip 생성 (_worker.js + index.html + stock/*.webp + stock/*.jpg)
```

또는 `npx wrangler pages deploy <배포폴더> --project-name=abi-biz --branch=main` (Cloudflare Pages: Edit 토큰).
배포폴더에는 `_worker.js` · `index.html` · `stock/` 16개 파일(webp 12 + jpg 4) 만 넣는다.

> v6.2 주의 — `/stock/` 파일명은 숫자를 포함한다(`bakery-gallery-1.webp`). `serveStock` 정규식은 `[a-z0-9-]+`여야 한다(숫자 빠지면 404).

1. Cloudflare 대시보드 → Workers & Pages → `abi-biz` → **Create deployment** → zip 업로드 → Save and deploy
2. Settings → Bindings 에 **KV namespace** `SITES` → `abi-sites-SITES`(`b1207758270846da8ce7bb47b1e2fb79`) 연결
   (바인딩을 바꾸면 다음 배포부터 적용되므로 한 번 더 배포합니다)
3. `GET /health`가 `{"ok":true,"kv":true}`인지 확인
