# 실시간 추가 조회 서버 (설계)

사이트는 저장해 둔 가격을 먼저 보여주고, 이 서버가 같은 나라·지역·날짜의 다른 예약처를 그 자리에서 조회해
결과를 Server-Sent Events 로 흘려보냅니다. 사이트(`prototype/real-template.html` 의 `liveStart`)는 결과가 오는 대로
카드에 더하고 "방금 확인" 표시를 붙입니다.

## 원칙
- 조회 결과는 디스크에 저장하지 않습니다. 같은 나라·지역·날짜 요청은 10분 동안 한 번만 조회해 함께 씁니다.
- 예약은 항상 원래 예약처 링크로 보냅니다.
- 예약처마다 동시 요청 1~2개, 요청 사이 간격 유지, robots.txt 준수.
- 끝난 조회 결과는 메모리에 1시간만 둡니다. 10분이 지난 같은 조회가 오면 이전 결과를 `cached`(조사 시각 포함)로 먼저 보내고, 새 조회 결과로 이어서 고칩니다. 디스크에는 쓰지 않습니다.
- 예약처마다 시간 제한 20초(`LIVE_BUDGET_MS`). 넘으면 그때까지 받은 것만 보내고 끝냅니다.
- 지역만 조회: 티스캐너는 지역, 골팡은 지역 코드, 티업은 저장 데이터에서 찾은 그 지역 골프장 번호만 엽니다.
- 지역 이름 체계가 다른 예약처(골팡·이츠골프)는 사이트 저장 데이터의 "골프장 이름 → 지역" 표로 맞춥니다.
- 403·캡차·로그인 요구 같은 차단 응답이 오면 그 예약처는 그 요청에서 바로 빼고(`source` 이벤트 `ok:false`), 우회하지 않습니다.
- 개인정보(게시자 이름·전화번호)는 받지도 기록하지도 않습니다.

## 엔드포인트
`GET /live?country=KR&region=경기남부&date=2026-12-05` → `text/event-stream`

| 이벤트 | data(JSON) | 뜻 |
|---|---|---|
| `plan` | `{"sources":["티스캐너","골팡"]}` | 이번에 조회할 예약처 목록 |
| `offers` | `{"course":{"id","country","name","area","image?","urls?"},"offers":[{"site","time","price","cur","url?",...}]}` | 골프장 하나의 새 결과. 필드는 날짜 파일(`site/days/real-*.json`)의 courses·offers 와 같아요 |
| `source` | `{"source":"골팡","ok":true,"ms":5200}` | 예약처 하나 끝남(ok:false 면 건너뜀) |
| `done` | `{}` | 모두 끝남 |

사이트는 `window.TG_LIVE`(예: `https://live.teegoda.com/`)가 있을 때만 이 서버를 부릅니다. 빌드할 때 `TG_LIVE_URL` 환경 변수로 넣어요.
CORS: `Access-Control-Allow-Origin: https://teegoda.com`
