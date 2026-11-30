# 티고다 인수인계 (2026-11-27 기준)

다른 컴퓨터나 새 세션에서 이어서 작업할 때 이 문서부터 읽으세요.

## 1. 지금 상태

| 영역 | 상태 | 결과 |
|---|---|---|
| 일본 · 라쿠텐 GORA API | 완료 | 47개 현 전역, 2026-12-05 기준 골프장 1,190곳 · 플랜 5,468개, 예약 링크 포함 |
| 국내 · 티스캐너 | 완료 | 전 지역 365곳 · 티타임 6,511건 (가격 공개 318곳) |
| 국내 · 골프장 공식 홈페이지 | 시작 | 어댑터 1개(서원힐스 공개 JSON). 서원밸리는 회원제라 비회원 티타임 없음 |
| 국내 · XGOLF 조인 | 보류 | GitHub 서버에서 접속하면 403. 공개 조인 글 1건뿐, 부킹은 로그인 필요 |
| 국내 · 카카오골프예약 웹(www.kakao.golf) | 완료 | 로그인 없이 공개된 티타임·그린피. robots.txt 허용 경로만, 4초 간격(약 5분에 100회를 넘기면 403이 나서 그 아래로 유지). GitHub 서버에서 접속 확인(2026-11-28 기준 예약 가능 116곳). 매일 수집에 포함 |
| 국내 · 더블이글 | 일부 | 골프장 정보·공식 홈페이지 주소·최근 취소티 샘플만. 날짜별 캘린더는 robots 금지라 제휴 대상 |
| 국내 · 골팡 부킹(www.golfpang.com) | 완료 | 로그인 없이 공개된 부킹(양도 포함) 목록. 날짜당 약 9,500건, 100건씩 페이지, 3초 간격 |
| 국내 · 골팡 조인(www.golfpang.com) | 완료 | 로그인 없이 공개된 조인 목록(날짜당 약 4,000건, 100건씩 페이지). 3초 간격. 개인 닉네임은 저장 안 함 |
| 국내 · 골프몬 조인(www.golfmon.net) | 보류 | 웹에서는 공개(날짜당 약 9,000건)지만 GitHub 서버에서 첫 요청부터 403. 우회하지 않음. 수집기는 준비돼 있고 매일 시도만 함 |
| 스마트스코어, 골프락 | 불가 | 앱 전용이라 공개 웹 데이터 없음. 제휴 대상 |
| 실제 데이터 프로토타입 | 완료 | `prototype/real.html` (한 파일, 데이터 포함) |
| 목업 프로토타입 | 완료 | `prototype/index.html` |

원칙: 로그인이 필요한 화면은 수집하지 않습니다. 차단을 우회하지 않습니다(헤더 위조, 우회 프록시 등). 공개 화면만 느린 속도로 읽습니다.

## 2. 폴더 구조

- `collectors/rakuten-gora/fetch.mjs`: 라쿠텐 GORA 플랜 검색 API. 현별(1~47)로 조회합니다(전국 한 번에 조회하면 504).
- `collectors/teescanner/fetch.mjs`: 골프장 목록은 Playwright로 공개 목록 페이지를 열어 그 페이지의 응답을 읽고, 티타임은 공개 GET API로 받습니다.
- `collectors/official/fetch.mjs`: 골프장 공식 홈페이지 어댑터 모음. 새 골프장은 어댑터 객체를 하나 추가하면 됩니다.
- `collectors/xgolf/fetch.mjs`: XGOLF 조인 목록(현재 보류).
- `collectors/kakaogolf/fetch.mjs`: 카카오골프예약 웹 공개 API(`/api/golf/info/list`, `/api/tee-time/search`, `/api/tee-time/detail`). 지역 1~6별로 예약 가능 골프장을 찾고 골프장별 티타임을 읽습니다. 403/429면 멈춥니다.
- `collectors/golfpang/fetch.mjs`: 골팡 부킹(`--kind booking`, `/web/round/booking_tblList.do`)과 조인(`--kind join`) 목록, 날짜별 페이지. 조인을 화면에 어떻게 보여줄지는 사용자와 추후 논의 예정.
- `collectors/golfmon/fetch.mjs`: 골프몬 조인 목록(`/api/booking/transfer_join_location`). 응답의 담당자 이름·전화번호는 버림.
- 조인은 지역 체계가 달라 `embed-data.mjs`에서 골프장 이름만으로 묶습니다(후보가 하나일 때만).
- `collectors/doubleeagle/fetch.mjs`: 더블이글 골프장 페이지(사이트맵 기준, 3초 간격).
- `scripts/build-prototype-data.mjs`: 수집 결과를 골프장 단위로 묶어 `real-<날짜>.json`을 만듭니다.
- `scripts/embed-data.mjs`: 그 JSON을 `prototype/real-template.html`에 넣어 `prototype/real.html`을 만듭니다.
- `docs/mvp-plan.md`: MVP 기획 요약.

## 3. GitHub Secrets (값은 GitHub에만 있음)

저장소 Settings → Secrets and variables → Actions:

- `RAKUTEN_APP_ID`: 라쿠텐 애플리케이션 ID (`RAKUTEN_APPLICATION_ID` 이름도 인식)
- `RAKUTEN_ACCESS_KEY`: 라쿠텐 액세스 키
- `RAKUTEN_AFFILIATE_ID`: 라쿠텐 어필리에이트 ID (예약 링크 수익용)
- `RAKUTEN_REFERER`: 라쿠텐 앱에 등록한 사이트 주소 (https:// 없어도 됨)

키는 채팅이나 코드에 붙여 넣지 마세요. 로컬에서 돌릴 때는 `.env`(gitignore 됨)나 환경 변수로 넣습니다.

## 4. 수집 실행 방법

GitHub → Actions 탭에서 워크플로를 고르고 "Run workflow"를 누릅니다. 결과는 실행 화면 아래 Artifacts에서 내려받습니다.

| 워크플로 | 입력 | 소요 |
|---|---|---|
| 라쿠텐 GORA 수집 (`rakuten-gora.yml`) | date, area=`all`, pages=`all` | 약 15분 |
| 티스캐너 가격 수집 (`teescanner.yml`) | date, area(비우면 전체), max_courses | 전체 약 12분 |
| 골프장 공식 홈페이지 수집 (`official.yml`) | date, only(비우면 전체) | 1분 |
| XGOLF 조인 수집 (`xgolf.yml`) | max_pages | 보류 중 |
| 카카오골프예약 수집 (`kakaogolf.yml`) | date, max(비우면 전체) | 전체 약 20분 |
| 매일 자동 수집 (`daily.yml`) | dates(비우면 자동) | 매일 오전 6시. 저장소가 **공개**면 오늘부터 30일을 매일(동시 8개), **비공개**면 다가오는 주말 4일만(동시 2개). 일본은 같은 날짜를 하나씩(약 7~8시간). 국내가 끝나면 먼저 게시(publish), 일본까지 끝나면 다시 게시(publish-final). 결과는 `data` 브랜치 `site/`(index.html + days/*.json, 날짜별로 불러옴). 날짜 6개 이하일 때만 한 파일 `real.html`도 생성 |
| 카카오 빈 날짜 다시 받기 (`kakao-retry.yml`) | 없음 | 매일 낮 12시 자동. 아침 수집에서 카카오가 0건인 날짜만 다시 받아 data 브랜치 갱신 |
| 프로토타입 데이터 만들기 (`prototype-data.yml`) | date, run_ids(위 수집 실행 번호들, 공백 구분) | 1분, 결과는 `data` 브랜치 |

프로토타입 갱신 순서:
1. 같은 날짜로 라쿠텐, 티스캐너, 공식 홈페이지 수집을 실행합니다.
2. 각 실행 주소 끝의 번호를 모아 "프로토타입 데이터 만들기"를 실행합니다.
3. `data` 브랜치의 `real-<날짜>.json`을 받아 `node scripts/embed-data.mjs real-<날짜>.json`을 실행하면 `prototype/real.html`이 갱신됩니다.

로컬 실행: Node 22, `npm i playwright && npx playwright install chromium` 후 예) `node collectors/teescanner/fetch.mjs --date 2026-12-05`.
한국 사이트 일부는 해외 서버에서 막히므로 GitHub Actions에서 실패하면 그 사실만 기록하고 우회하지 않습니다.

## 5. 다음 할 일

1. 공식 홈페이지 어댑터 늘리기: 티스캐너에 없는 골프장부터. 로그인 없이 가격이 보이는 곳만 대상.
2. (완료) 매일 자동 수집: 다가오는 주말 4일치. 화면에서 날짜를 고를 수 있음.
3. (완료) 같은 골프장을 출처 간에 묶기(이름 정규화 + 지역). 남은 것: 좌표 매칭으로 이름이 많이 다른 골프장까지 묶기, 카카오골프 이름 표기 차이 점검.
4. 일본 데이터에 티타임 단위 가격 추가 검토, 그리고 동남아 → 중국 순으로 출처 조사.
5. 앱 전용 업체(스마트스코어, 골팡, 골프몬, 골프락)와 더블이글 캘린더는 제휴 제안 준비.
6. 카카오골프예약:
   - 2026-11-27 오전 자동 수집은 성공(4일치, 날짜당 티타임 1,420~2,084개). 예약 조건(회원가입 필수, 3인 추가금 등)은 가격 칸 아래 주황 글씨로 표시.
   - 같은 날 오후 1시경(KST)부터 GitHub 서버에서 접속하면 CloudFront "Request blocked" 403. 우회하지 않음. 다음 자동 수집에서 풀렸는지 확인하고, 계속 막히면 제휴 문의로 전환.
   - (2026-11-27 수정) 지역 검색 버그: 지역 코드가 1~6이 아니라 1 서울/경기, 12 강원, 22 충청, 31 경상, 41 전라, 46 제주였음. 수집기가 `/api/location/area`에서 코드를 받아 씀.

7. (다음 작업) 골프몬·골프락 데이터 넣기:
   - 골프몬: 웹(www.golfmon.net)에서는 로그인 없이 부킹·양도·조인이 보이지만 GitHub 서버에서는 첫 요청부터 403. 수집기(`collectors/golfmon/fetch.mjs`)는 조인용으로 준비돼 있음. 부킹/양도 목록 API 확인, 그리고 서버에서 막히는 문제를 어떻게 풀지(제휴 문의 등) 사용자와 결정.
   - 골프락: 아직 조사 전. 웹에 공개 목록이 있는지부터 확인.
8. 조인을 화면에 어떻게 보여줄지 사용자와 함께 정하기(지금은 '골팡 조인' 열로 같이 나옴).

## 6. 알려진 문제

- 라쿠텐 GORA는 아오모리현 결과가 0건(겨울 휴장 추정).
- 티스캐너 일부 티타임은 가격이 0원(비공개)이라 화면에서 제외합니다.
- 엔화 옆 원화는 1엔=9.3원 고정 참고 환율입니다.
- 원격 브랜치 `claude/xgolf-debug`는 지워도 됩니다(진단용).
