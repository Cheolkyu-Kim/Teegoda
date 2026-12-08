# 골프장 사진

화면의 골프장 사진은 아래 순서로 정해요. 사진은 내려받지 않고 원래 주소로 띄우며, 사진 위에 `사진: 출처`와 사진이 나온 페이지 링크를 붙여요.

1. 예약처(CP) 사진: 바이골프, 라쿠텐 GORA, 아코디아, 골프딕, 티업, 골프T 등 수집하는 페이지에 공개된 골프장 사진
2. 같은 골프장이 다른 예약처나 다른 날짜에 가진 사진
3. 공식 홈페이지 전경 사진: `scripts/course-images.json`

## 공식 홈페이지 사진 추가

1. `collectors/course-images/homepages.json` 에 `"골프장 이름": "홈페이지 주소"` 를 넣어요.
2. Actions 의 "골프장 공식 홈페이지 사진 찾기"를 돌리면 `course-images-run` 브랜치에 `found.json` 과 확인용 `sheet.png` 가 올라와요.
3. 사진을 눈으로 확인한 뒤 `scripts/course-images.json` 에 `{ "image": 사진 주소, "page": 홈페이지, "by": "OO 홈페이지" }` 로 옮겨요.

## 삭제 요청이 오면

`scripts/course-images-blocked.json` 에 넣고 머지하면, 바로 다음 사이트 빌드(머지 직후 자동)부터 그 사진이 빠져요.

- 사진 하나만: `"images": ["사진 주소"]`
- 그 골프장 사진 전부: `"courses": ["골프장 이름"]`

## 참고 이미지 (2026-12-08)
예약처·공식 홈페이지 어디서도 사진을 못 찾은 골프장에는 `scripts/course-images-fallback.json`의 무료 골프장 사진(Unsplash License, 상업적 이용 가능, 21장)을 넣고 화면에 '참고 이미지'라고 표시합니다. 그 골프장 사진이 아니에요.
사진은 이름 가나다순으로 돌려 써서 골고루 쓰이고, 같은 골프장은 늘 같은 사진이에요. 진짜 사진을 찾으면 `scripts/course-images.json`에 넣으면 참고 이미지 대신 그 사진이 나와요.
