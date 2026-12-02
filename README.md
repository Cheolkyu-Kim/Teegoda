# Teegoda (티고다)

항공권은 스카이스캐너, 호텔은 아고다, 아시아 골프장은 티고다.

여러 골프 예약 사이트의 그린피를 한 번에 모아 비교하고 최저가 예약처로 연결하는 골프장 메타서치 서비스입니다. 1차 런칭은 한국 골퍼 대상입니다.

## 구성

| 경로 | 내용 |
|---|---|
| `prototype/real-template.html` | 실제 수집 데이터로 만드는 사이트 화면 (가짜·목업 데이터 없음) |
| `docs/mvp-plan.md` | MVP 기획 요약: 범위, 예약처 후보, 데이터 수집 방식, 법적 고려, 수익 모델, 다음 단계 |
| `collectors/rakuten-gora/` | 라쿠텐 GORA 공식 API 가격 수집 스크립트 |

## 데이터 수집 원칙

1. 공식 API·제휴가 있는 곳은 API로 수집합니다 (예: 라쿠텐 GORA).
2. API가 없는 곳은 robots.txt와 이용약관을 확인한 뒤, 허용되는 범위에서 낮은 빈도로만 수집을 시험합니다.
3. API 키 등 비밀값은 저장소에 커밋하지 않고 환경변수 또는 GitHub Secrets로만 다룹니다.

## 라쿠텐 GORA 수집 실행

```bash
export RAKUTEN_APP_ID=...        # 라쿠텐 웹서비스에서 발급
export RAKUTEN_ACCESS_KEY=...
export RAKUTEN_AFFILIATE_ID=...  # 선택: 예약 링크를 어필리에이트 링크로
node collectors/rakuten-gora/fetch.mjs --date 2026-12-05 --pages 1
```

Node.js 18 이상이 필요합니다. 결과는 `data/` 폴더에 저장되며 저장소에는 올라가지 않습니다.

## 이어서 작업하기

[docs/handoff.md](docs/handoff.md)에 현재 상태, Secrets 목록, 수집 실행 방법, 다음 할 일을 정리해 두었습니다.
