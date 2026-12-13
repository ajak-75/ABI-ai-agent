# ABI 영업 사이트 호스팅 (Cloudflare Worker)

ABI 앱의 **아비 영업본부장**이 만든 1페이지 가게 홈페이지를 실제 `https://` 주소로 띄우는
경량 호스팅입니다. Cloudflare Worker + KV 하나로 돌아가고, 별도 서버·도메인·비용이 없습니다.

## 주소

- Worker: `https://abi-sites.songa5785.workers.dev`
- 발급된 가게 페이지: `https://abi-sites.songa5785.workers.dev/{id}` (id 8자)

## API

| 요청 | 본문 | 응답 |
| --- | --- | --- |
| `POST /api/site` | `{ "html": "...", "cover": "data:image/jpeg;base64,..." }` | `{ ok, id, url, key }` |
| `PUT /api/site/{id}` | `{ "html": "...", "cover": "...", "key": "..." }` | `{ ok, id, url }` |
| `GET /api/site/{id}` | — | `{ ok, id, url, title, hasCover, updatedAt }` |
| `GET /{id}` | — | 손님에게 보이는 가게 홈페이지 |
| `GET /{id}/cover.jpg` | — | 카톡·문자 링크 미리보기 이미지 (**1200×630**, 1.91:1) |

- 첫 발급 때 돌려준 `key`를 가진 쪽만 같은 주소를 고칠 수 있습니다. `key`는 SHA-256 해시로만 저장합니다.
- 올린 HTML의 `og:title`·`og:description`은 그대로 두고 `og:url`·`og:image`(1200×630)·`og:image:type`·`og:image:alt`·`twitter:*`를 덧붙입니다. 주소에 `?v=<updatedAt>`를 붙여 그림이 바뀌면 카톡이 새로 읽습니다.
- IP당 하루 120회 발급 제한, HTML 900KB·커버 1.5MB 상한.

## 배포

```bash
cd work/android-ai-agent/worker
npx wrangler@3.114.17 kv namespace create SITES   # 최초 1회 → id를 wrangler.toml에 넣기
npx wrangler@3.114.17 deploy
```

`CLOUDFLARE_API_TOKEN`(Workers Scripts:Edit + Workers KV Storage:Edit)과
`CLOUDFLARE_ACCOUNT_ID`가 필요합니다. 토큰은 vault의 `ABI_CLOUDFLARE_TOKEN`에 있습니다.
