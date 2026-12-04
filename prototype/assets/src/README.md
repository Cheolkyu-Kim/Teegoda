# 3D 그림 다시 만들기

`scene.js` 는 three.js(0.170) 로 히어로 장면과 아이콘을 그리는 코드예요. 사진이나 남의 캐릭터를 쓰지 않고 공·티·깃발·카트·비행기를 직접 만들었어요.

1. 빈 폴더에 `npm i three@0.170.0`, `scene.js`·`shoot.cjs` 복사
2. `index.html`: `<script type="importmap">{"imports":{"three":"./node_modules/three/build/three.module.js"}}</script><script type="module" src="scene.js"></script>`
3. `python3 -m http.server 8797` 띄우고 `node shoot.cjs hero:1600:700 hero:820:900 ball:400:400 flag:400:400 cart:400:400 plane:400:400 clock:400:400 ticket:400:400`
4. 나온 PNG 를 WebP 로 줄여 `prototype/assets/` 에 넣기 (hero-wide, hero-tall, i-*.webp)
