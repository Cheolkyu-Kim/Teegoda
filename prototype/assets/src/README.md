# 3D 그림 다시 만들기

`scene.js` 는 three.js(0.170) 로 히어로 장면과 아이콘을 그리는 코드예요. 사진이나 남의 캐릭터를 쓰지 않고 공·티·깃발·카트·비행기를 직접 만들었어요.

1. 빈 폴더에 `npm i three@0.170.0`, `scene.js`·`shoot.cjs` 복사
2. `index.html`: `<script type="importmap">{"imports":{"three":"./node_modules/three/build/three.module.js"}}</script><script type="module" src="scene.js"></script>`
3. `python3 -m http.server 8797` 띄우고 `node shoot.cjs hero:1600:700 hero:820:900 ball:400:400 flag:400:400 cart:400:400 plane:400:400 clock:400:400 ticket:400:400`
4. 나온 PNG 를 WebP 로 줄여 `prototype/assets/` 에 넣기 (hero-wide, hero-tall, i-*.webp)

## 동반자 얼굴 (m-kr·m-jp·m-th·m-vn.webp)

`heads.js` 는 범이(호랑이)·마루(시바견)·창창이(코끼리)·꾸이(거북이)를 얼굴만 남긴 점토 느낌 3D 로 그려요. `h.html` 을 위 폴더에 함께 두고 `node shooth.cjs kr:512:512 jp:512:512 th:512:512 vn:512:512` 로 투명 PNG 를 뽑은 뒤, 여백을 잘라 256px WebP 로 줄여 넣어요.
