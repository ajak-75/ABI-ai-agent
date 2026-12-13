# ABI 영업 사이트 호스팅 (Cloudflare Pages)

ABI의 **아비 영업본부장**이 만든 1페이지 가게 홈페이지를 실제 `https://` 주소로 띄우는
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
| `GET /{id}` | — | 손님에게 보이는 가게 홈페이지 |
| `GET /{id}/cover.jpg` | — | 카톡·문자 링크 미리보기 이미지 (**1200×630**, 1.91:1) |

- 첫 발급 때 돌려준 `key`를 가진 쪽만 같은 주소를 고칠 수 있습니다. `key`는 SHA-256 해시로만 저장합니다.
- 올린 HTML의 `og:title`·`og:description`은 그대로 두고 `og:url`·`og:image`(1200×630)·`og:image:type`·`twitter:*`를 덧붙입니다. 주소에 `?v=<updatedAt>`를 붙여 그림이 바뀌면 카톡이 새로 읽습니다.
- IP당 하루 120회 발급 제한, HTML 900KB·커버 1.5MB 상한.

## 배포 (Direct Upload)

```bash
python3 scripts/build_pages_bundle.py     # pages/abi-pages.zip 생성 (_worker.js + index.html)
```

1. Cloudflare 대시보드 → Workers & Pages → `abi-biz` → **Create deployment** → zip 업로드 → Save and deploy
2. Settings → Bindings 에 **KV namespace** `SITES` → `abi-sites-SITES`(`b1207758270846da8ce7bb47b1e2fb79`) 연결
   (바인딩을 바꾸면 다음 배포부터 적용되므로 한 번 더 배포합니다)
3. `GET /health`가 `{"ok":true,"kv":true}`인지 확인
