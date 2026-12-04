import * as THREE from 'three';
import { RoomEnvironment } from './node_modules/three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from './node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';

// 티고다 캐디 친구 4종(범이·마루·창창이·꾸이) 얼굴만, 점토 같은 3D 로 그립니다.
const P = new URLSearchParams(location.search);
const W = +P.get('w') || 512, WHO = P.get('m') || 'kr';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
r.setPixelRatio(+P.get('dpr') || 1); r.setSize(W, W);
r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; r.outputColorSpace = THREE.SRGBColorSpace;
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(r.domElement);
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45;
scene.add(new THREE.HemisphereLight(0xfff6ea, 0xb9c2b5, 1.0));
const key = new THREE.DirectionalLight(0xfff1de, 2.3); key.position.set(-3, 5, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -0.0005;
Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); scene.add(key);
const rim = new THREE.DirectionalLight(0xdfefff, 0.9); rim.position.set(4, 2, -4); scene.add(rim);

const mat = (c, rough = 0.5, x = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: rough, clearcoat: 0.3, clearcoatRoughness: 0.45, ...x });
const M = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; return o; };
const sph = (r0, m, seg = 64) => M(new THREE.SphereGeometry(r0, seg, Math.round(seg * 0.75)), m);
const G = new THREE.Group(); scene.add(G);
const at = (o, x, y, z, sx = 1, sy = 1, sz = 1) => { o.position.set(x, y, z); o.scale.set(sx, sy, sz); G.add(o); return o; };

// 공통: 반짝이는 눈, 볼 터치
function eyes(y, x, z, s = 1) {
  const ink = mat(0x1c1f24, 0.18, { clearcoat: 1, clearcoatRoughness: 0.05 }), wh = mat(0xffffff, 0.2);
  for (const sx of [-1, 1]) {
    at(sph(0.17 * s, ink), sx * x, y, z, 1, 1.15, 0.6);
    at(sph(0.05 * s, wh, 24), sx * x + 0.05 * s, y + 0.07 * s, z + 0.09 * s);
  }
}
function cheeks(y, x, z, c = 0xff9db0) { for (const sx of [-1, 1]) at(sph(0.16, mat(c, 0.7, { clearcoat: 0, transparent: true, opacity: 0.75 })), sx * x, y, z, 1, 0.6, 0.25); }
function smile(y, z, w = 0.16) {
  const m = mat(0x2a1e1e, 0.4);
  const t = M(new THREE.TorusGeometry(w, 0.025, 12, 32, Math.PI * 0.8), m); t.rotation.z = Math.PI * 1.1; at(t, 0, y, z);
}
function cap(color, brim = 0xffffff, y = 0.82, emblem) {
  // 머리에 딱 붙는 골프 캡: 머리보다 살짝 큰 반구를 뒤로 기울이고, 앞챙은 이마 위로
  const c = mat(color, 0.45), T = new THREE.Group();
  T.add(M(new THREE.SphereGeometry(1.0, 96, 64, 0, Math.PI * 2, 0, Math.PI * 0.36), c));
  const rim = M(new THREE.TorusGeometry(Math.sin(Math.PI * 0.36) * 1.0, 0.035, 16, 96), c); rim.rotation.x = Math.PI / 2; rim.position.y = Math.cos(Math.PI * 0.36); T.add(rim);
  const vis = M(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 64, 1, false, -Math.PI * 0.5, Math.PI), mat(brim, 0.45));
  vis.position.set(0, Math.cos(Math.PI * 0.36) + 0.01, Math.sin(Math.PI * 0.36) * 0.62); vis.scale.set(1.05, 1, 0.85); vis.rotation.x = 0.18; T.add(vis);
  const bt = M(new THREE.SphereGeometry(0.08, 24, 18), c); bt.position.y = 1.0; T.add(bt);
  T.position.set(0, y - 0.86, 0); T.scale.set(1.09, 1.0, 1.0); T.rotation.x = -0.32; G.add(T);
  T.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  if (emblem) emblem(c);
}

const head = (c, sx = 1.05, sy = 0.95) => at(sph(1, mat(c, 0.55), 96), 0, 0, 0, sx, sy, 0.95);

if (WHO === 'kr') { // 범이: 호랑이, 파란 골프 모자
  const O = 0xf39a3a;
  head(O);
  for (const sx of [-1, 1]) { at(sph(0.32, mat(O, 0.55)), sx * 0.86, 0.66, -0.05, 1, 1, 0.55); at(sph(0.19, mat(0xffc7c7, 0.6)), sx * 0.88, 0.66, 0.1, 1, 1, 0.4); }
  at(sph(0.55, mat(0xfff4e6, 0.6)), 0, -0.38, 0.62, 1.15, 0.72, 0.6);
  for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) { const s = M(new RoundedBoxGeometry(0.3, 0.075, 0.1, 4, 0.035), mat(0x3a2a22, 0.5)); s.rotation.set(0, sx * 0.75, sx * (0.12 - i * 0.22)); at(s, sx * 0.86, 0.12 - i * 0.2, 0.5); }
  eyes(0.08, 0.36, 0.84); cheeks(-0.18, 0.6, 0.72);
  at(sph(0.11, mat(0xff7f8f, 0.35)), 0, -0.22, 0.95, 1.4, 0.9, 0.8); smile(-0.42, 0.93, 0.12);
  cap(0x2f6fe0, 0xffffff, 0.86, () => { const b = M(new THREE.CircleGeometry(0.16, 32), mat(0xffd23f, 0.4)); at(b, 0, 0.83, 0.62).rotation.x = -0.93; });
}
if (WHO === 'jp') { // 마루: 시바견, 빨간 모자
  const T = 0xe39a4c;
  head(T, 1.06, 0.93);
  for (const sx of [-1, 1]) { const e = M(new THREE.ConeGeometry(0.34, 0.62, 48), mat(T, 0.55)); e.rotation.z = sx * -0.35; at(e, sx * 0.62, 0.92, -0.05, 1, 1, 0.55); const ei = M(new THREE.ConeGeometry(0.2, 0.4, 32), mat(0xfff1df, 0.6)); ei.rotation.z = sx * -0.35; at(ei, sx * 0.6, 0.88, 0.07, 1, 1, 0.4); }
  at(sph(0.62, mat(0xfff3e2, 0.6)), 0, -0.36, 0.55, 1.2, 0.78, 0.65);
  for (const sx of [-1, 1]) at(sph(0.12, mat(0xfff3e2, 0.6)), sx * 0.32, 0.32, 0.82, 1.2, 0.7, 0.5);
  eyes(0.1, 0.36, 0.86, 0.95); cheeks(-0.16, 0.62, 0.72, 0xffa3a3);
  at(sph(0.13, mat(0x1c1f24, 0.2, { clearcoat: 1 })), 0, -0.2, 1.0, 1.35, 0.9, 0.8); smile(-0.42, 0.95, 0.13);
  cap(0xe0313f, 0xffffff, 0.84);
}
if (WHO === 'th') { // 창창이: 코끼리, 금색 모자
  const Gy = 0xa9b4cf;
  head(Gy);
  for (const sx of [-1, 1]) { at(sph(0.62, mat(Gy, 0.55)), sx * 1.05, 0.05, -0.2, 0.45, 1, 0.9).rotation.y = sx * 0.4; at(sph(0.46, mat(0xf6bcc9, 0.6)), sx * 1.12, 0.05, -0.1, 0.25, 0.85, 0.75).rotation.y = sx * 0.4; }
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.15, 0.85), new THREE.Vector3(0, -0.55, 1.05), new THREE.Vector3(0.05, -0.85, 1.05), new THREE.Vector3(0.22, -0.98, 1.12)]);
  const tr = M(new THREE.TubeGeometry(curve, 48, 0.17, 32, false), mat(Gy, 0.55)); G.add(tr);
  at(sph(0.17, mat(Gy, 0.55)), 0.22, -0.98, 1.12);
  eyes(0.15, 0.38, 0.84); cheeks(-0.12, 0.62, 0.7);
  cap(0xe2b13c, 0xfff3d1, 0.86, () => { at(sph(0.1, mat(0xd7263d, 0.3), 24), 0, 0.83, 0.62); });
}
if (WHO === 'vn') { // 꾸이: 금거북, 빨간 모자에 노란 별
  const Gn = 0x86c46c;
  head(Gn, 1.0, 0.96);
  at(sph(0.6, mat(0xb4e09d, 0.6)), 0, -0.35, 0.55, 1.15, 0.75, 0.6);
  eyes(0.12, 0.36, 0.84); cheeks(-0.16, 0.6, 0.72);
  for (const sx of [-1, 1]) at(sph(0.04, mat(0x3f6e33, 0.5), 16), sx * 0.08, -0.18, 0.97);
  smile(-0.38, 0.95, 0.15);
  cap(0xd7263d, 0xffd23f, 0.86, () => {
    const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 0.07 : 0.17; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, -Math.sin(a) * rr); }
    const st = M(new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015 }), mat(0xffd23f, 0.35)); at(st, 0, 0.82, 0.6).rotation.x = -0.93;
  });
}

const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
G.rotation.y = -0.28; G.rotation.x = 0.04;
const box = new THREE.Box3().setFromObject(G), ctr = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()).length();
cam.position.set(ctr.x + 0.2, ctr.y + 0.35, ctr.z + sz * 2.05); cam.lookAt(ctr);
r.render(scene, cam);
window.DONE = r.domElement.toDataURL('image/png');
