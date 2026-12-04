import * as THREE from 'three';
import { RoundedBoxGeometry } from './node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from './node_modules/three/examples/jsm/environments/RoomEnvironment.js';

const P = new URLSearchParams(location.search);
const W = +P.get('w') || 1600, H = +P.get('h') || 700, MODE = P.get('m') || 'hero';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: MODE !== 'hero' });
r.setPixelRatio(+P.get('dpr') || 1); r.setSize(W, H);
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92;
r.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(r.domElement);

const scene = new THREE.Scene();
const pm = new THREE.PMREMGenerator(r);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.4;

// 하늘: 따뜻한 크림 → 연한 하늘색
if (MODE === 'hero') {
  const c = document.createElement('canvas'); c.width = 4; c.height = 512; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#cfe6f2'); gr.addColorStop(0.55, '#f6efe2'); gr.addColorStop(1, '#fbe9d2');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t;
}

const cam = new THREE.PerspectiveCamera(MODE === 'hero' ? (W / H < 1.3 ? 44 : 30) : 26, W / H, 0.1, 400);
scene.add(new THREE.HemisphereLight(0xfff3e0, 0x6f9e74, 0.9));
const sun = new THREE.DirectionalLight(0xfff0d8, 2.8);
sun.position.set(-18, 30, 22); sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 6; sun.shadow.bias = -0.0004;
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 30, bottom: -30, near: 1, far: 120 });
scene.add(sun);

const mat = (color, rough = 0.45, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.4, ...extra });
const mesh = (geo, m, cast = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = true; return o; };
const rbox = (w, h, d, rad, m) => mesh(new RoundedBoxGeometry(w, h, d, 6, rad), m);

// 골프공: 피보나치 점 주변을 살짝 눌러 딤플을 만듭니다.
function golfBall(R = 1) {
  const g = new THREE.SphereGeometry(R, 220, 160); const p = g.attributes.position; const N = 320, pts = [];
  for (let i = 0; i < N; i++) { const y = 1 - (i / (N - 1)) * 2, rr = Math.sqrt(1 - y * y), th = i * 2.399963; pts.push(new THREE.Vector3(Math.cos(th) * rr, y, Math.sin(th) * rr)); }
  const v = new THREE.Vector3(), dr = 0.105;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let best = 9; for (const q of pts) { const d = v.distanceTo(q); if (d < best) best = d; }
    const k = best < dr ? Math.cos((best / dr) * Math.PI / 2) : 0; v.multiplyScalar(R * (1 - 0.022 * k)); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  return mesh(g, mat(0xfbfbf7, 0.32, { clearcoat: 0.8, clearcoatRoughness: 0.2 }));
}
function tee(color, s = 1) {
  const g = new THREE.Group(); const m = mat(color, 0.35);
  const cup = mesh(new THREE.CylinderGeometry(0.42 * s, 0.12 * s, 0.32 * s, 48), m); cup.position.y = 2.0 * s;
  const lip = mesh(new THREE.TorusGeometry(0.38 * s, 0.07 * s, 24, 64), m); lip.rotation.x = Math.PI / 2; lip.position.y = 2.16 * s;
  const stem = mesh(new THREE.CylinderGeometry(0.12 * s, 0.03 * s, 1.9 * s, 32), m); stem.position.y = 0.95 * s;
  g.add(cup, lip, stem); return g;
}
function flag(h = 5.2) {
  const g = new THREE.Group();
  const pole = mesh(new THREE.CylinderGeometry(0.08, 0.08, h, 24), mat(0xffffff, 0.3)); pole.position.y = h / 2;
  const knob = mesh(new THREE.SphereGeometry(0.16, 32, 24), mat(0xffc93c, 0.3)); knob.position.y = h + 0.1;
  const fg = new RoundedBoxGeometry(1.9, 1.2, 0.14, 6, 0.06); const fp = fg.attributes.position;
  for (let i = 0; i < fp.count; i++) { const x = fp.getX(i); fp.setZ(i, fp.getZ(i) + Math.sin((x + 0.95) * 2.2) * 0.18 * (x + 0.95) / 1.9); }
  fg.computeVertexNormals();
  const f = mesh(fg, mat(0xff5a4e, 0.4)); f.position.set(1.0, h - 0.7, 0);
  g.add(pole, knob, f); return g;
}
function cart() {
  const g = new THREE.Group(); const body = mat(0xffffff, 0.35), mint = mat(0x7fd6b0, 0.4), dark = mat(0x2b3a35, 0.6), seat = mat(0xffb347, 0.45);
  const base = rbox(3.4, 0.7, 1.9, 0.3, body); base.position.y = 0.95;
  const hood = rbox(1.0, 0.75, 1.8, 0.32, mint); hood.position.set(1.35, 1.45, 0);
  const s1 = rbox(1.3, 0.35, 1.6, 0.15, seat); s1.position.set(-0.2, 1.45, 0);
  const s2 = rbox(0.3, 0.9, 1.6, 0.14, seat); s2.position.set(-0.85, 1.85, 0);
  const roof = rbox(3.2, 0.22, 2.1, 0.11, mint); roof.position.set(0.1, 3.25, 0);
  g.add(base, hood, s1, s2, roof);
  for (const [x, z] of [[1.3, 0.85], [1.3, -0.85], [-1.25, 0.85], [-1.25, -0.85]]) { const p = mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.0, 16), body); p.position.set(x, 2.25, z); g.add(p); }
  for (const [x, z] of [[1.05, 0.95], [1.05, -0.95], [-1.05, 0.95], [-1.05, -0.95]]) { const w = mesh(new THREE.TorusGeometry(0.34, 0.17, 24, 48), dark); w.position.set(x, 0.5, z); g.add(w);
    const hub = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.2, 24), mat(0xe8eef0, 0.3)); hub.rotation.x = Math.PI / 2; hub.position.set(x, 0.5, z); g.add(hub); }
  const bag = rbox(0.55, 1.4, 0.55, 0.24, mat(0x5b8def, 0.45)); bag.position.set(-1.45, 1.9, 0); bag.rotation.z = 0.12; g.add(bag);
  for (let i = 0; i < 3; i++) { const c = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 12), mat(0xd9dde0, 0.25)); c.position.set(-1.5 + i * 0.1 - 0.05, 2.9, -0.12 + i * 0.12); c.rotation.z = 0.12; g.add(c);
    const hd = rbox(0.24, 0.16, 0.16, 0.07, mat(0xd9dde0, 0.25)); hd.position.set(-1.43 + i * 0.1 - 0.05, 3.3, -0.12 + i * 0.12); g.add(hd); }
  return g;
}
function plane() {
  const g = new THREE.Group(); const w = mat(0xffffff, 0.32), b = mat(0x4f8df5, 0.38), y = mat(0xffc93c, 0.38);
  const f = mesh(new THREE.CapsuleGeometry(0.55, 3.0, 16, 48), w); f.rotation.z = Math.PI / 2; g.add(f);
  const nose = mesh(new THREE.SphereGeometry(0.42, 32, 24), b); nose.position.x = 2.05; nose.scale.set(0.6, 1, 1); g.add(nose);
  const wing = rbox(1.2, 0.14, 4.8, 0.07, b); wing.position.set(0.2, -0.1, 0); g.add(wing);
  const tail = rbox(0.8, 1.0, 0.12, 0.06, y); tail.position.set(-1.75, 0.6, 0); tail.rotation.z = -0.3; g.add(tail);
  const ht = rbox(0.6, 0.1, 1.8, 0.05, b); ht.position.set(-1.8, 0.15, 0); g.add(ht);
  for (let i = 0; i < 4; i++) { const wd = mesh(new THREE.SphereGeometry(0.13, 20, 16), mat(0x2b3a55, 0.2)); wd.position.set(1.1 - i * 0.55, 0.22, 0.5); wd.scale.set(1, 1, 0.4); g.add(wd); }
  return g;
}
function cloud(s = 1) { const g = new THREE.Group(); const m = mat(0xffffff, 0.75, { clearcoat: 0 });
  for (const [x, y, z, rr] of [[0, 0, 0, 1], [1.1, -0.15, 0.1, 0.8], [-1.1, -0.2, 0, 0.75], [0.4, 0.5, -0.2, 0.7], [-0.5, 0.35, 0.2, 0.6]]) { const sp = mesh(new THREE.SphereGeometry(rr * s, 40, 28), m, false); sp.position.set(x * s, y * s, z * s); g.add(sp); }
  return g; }

// 지형: 부드러운 언덕 + 그린 + 벙커
function terrain() {
  const g = new THREE.PlaneGeometry(260, 160, 520, 320); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; const col = []; const c = new THREE.Color();
  const hgt = (x, z) => 0.9 * Math.sin(x * 0.08 + 1) * Math.cos(z * 0.11) + 0.6 * Math.sin(x * 0.17 + z * 0.07) + (z < -30 ? Math.min(9, (-(z + 30)) * 0.22) * (0.55 + 0.45 * Math.sin(x * 0.06 + 2)) : 0);
  const greenC = new THREE.Vector2(8, 2.5);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); let y = hgt(x, z);
    const dg = Math.hypot((x - greenC.x) / 7.5, (z - greenC.y) / 4.5);
    const dbk = Math.hypot((x - 1.5) / 3.0, (z - 6.5) / 1.3), dbk2 = Math.hypot((x - 13) / 2.6, (z - 1) / 1.2);
    if (dg < 1) y = y * (0.4 + 0.6 * dg) + 0.15;
    if (dbk < 1) y -= 0.35 * Math.cos(dbk * Math.PI / 2);
    if (dbk2 < 1) y -= 0.35 * Math.cos(dbk2 * Math.PI / 2);
    p.setY(i, y);
    const stripe = (Math.floor((x + 200) / 5) % 2) ? 0.0 : 0.03;
    c.set(0x46ad5c).offsetHSL(0, 0.02, stripe * 1.3 - Math.max(0, -z - 30) * 0.003);
    const sg = THREE.MathUtils.smoothstep(1.15 - dg, 0, 0.3); if (sg > 0) c.lerp(new THREE.Color(0x72d483), sg);
    const sb = THREE.MathUtils.smoothstep(1.06 - Math.min(dbk, dbk2), 0, 0.12); if (sb > 0) c.lerp(new THREE.Color(0xf6dfae), sb);
    col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), false);
  m.userData.hgt = (x, z) => { let y = hgt(x, z); const dg = Math.hypot((x - greenC.x) / 7.5, (z - greenC.y) / 4.5); if (dg < 1) y = y * (0.4 + 0.6 * dg) + 0.15; return y; };
  return m;
}

const tilt = (o, x, y, z) => { o.rotation.set(x, y, z); return o; };
if (MODE === 'hero') {
  const T = terrain(); scene.add(T); const hy = T.userData.hgt;
  const hole = mesh(new THREE.CircleGeometry(0.42, 48), new THREE.MeshStandardMaterial({ color: 0x1d2a24 }), false); hole.rotation.x = -Math.PI / 2; hole.position.set(8.5, hy(8.5, 2) + 0.03, 2); scene.add(hole);
  const fl = flag(5.2); fl.position.set(8.5, hy(8.5, 2), 2); fl.rotation.y = -0.45; scene.add(fl);
  const ball = golfBall(1.9); ball.position.set(-12.5, 4.6, 9); scene.add(ball);
  const b2 = golfBall(0.42); b2.position.set(6.4, hy(6.4, 4) + 0.42, 4); scene.add(b2);
  const t1 = tee(0xffc93c, 1.1); t1.position.set(-15.5, 1.0, 12); tilt(t1, 0.35, 0, 0.55); scene.add(t1);
  const t2 = tee(0xff7aa8, 0.95); t2.position.set(18.5, 6.5, 4); tilt(t2, -0.25, 0, -0.85); scene.add(t2);
  const t3 = tee(0x5b8def, 0.85); t3.position.set(-17, 8.5, 2); tilt(t3, 0.5, 0, 0.35); scene.add(t3);
  const ct = cart(); ct.position.set(10.5, hy(10.5, 13), 13); ct.rotation.y = -2.55; ct.scale.setScalar(1.15); scene.add(ct);
  const pl = plane(); pl.position.set(16, 13.5, -6); pl.rotation.set(0.12, 0.45, 0.2); pl.scale.setScalar(1.25); scene.add(pl);
  const c1 = cloud(1.8); c1.position.set(-24, 13.5, -14); scene.add(c1);
  const c2 = cloud(1.2); c2.position.set(-30, 21, -40); scene.add(c2);
  const c3 = cloud(1.1); c3.position.set(27, 9.5, -16); scene.add(c3);
  const tree = (x, z, s) => { const tr = new THREE.Group(); const tk = mesh(new THREE.CylinderGeometry(0.18 * s, 0.24 * s, 1.2 * s, 16), mat(0xb07a4f, 0.6)); tk.position.y = 0.6 * s;
    const cr = mesh(new THREE.SphereGeometry(1.1 * s, 40, 28), mat(0x2f8f4e, 0.55)); cr.position.y = 1.9 * s; cr.scale.y = 1.15; tr.add(tk, cr); tr.position.set(x, hy(x, z), z); scene.add(tr); };
  [[-26, -4, 1.4], [-22.5, -7, 1.1], [-29, -10, 1.2], [27, -6, 1.3], [30.5, -10, 1.0], [-6, -22, 1.0], [-2, -25, 0.8], [20, -24, 1.1], [-14, -30, 1.2]].forEach(a => tree(...a));
  if (W / H < 1.3) { for (const o of [ball, t1, t2, t3, ct, pl, c1, c3]) o.position.x *= 0.5; pl.position.y = 15.5; c2.visible = false; ct.position.y = hy(ct.position.x, ct.position.z); ct.scale.setScalar(0.95); ball.scale.setScalar(0.8); t1.visible = false; cam.position.set(0, 9, 38); cam.lookAt(0, 6.5, 0); } else { cam.position.set(0, 7.5, 36); cam.lookAt(0, 6.2, 0); }
} else {
  // 아이콘: 투명 배경에 오브젝트 하나
  const sh = mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.12 }), false); sh.rotation.x = -Math.PI / 2; scene.add(sh);
  let o; sun.position.set(-4, 30, 14);
  if (MODE === 'ball') { o = golfBall(1.4); o.position.y = 1.4; const t = tee(0xffc93c, 0.55); t.position.y = -0.0; scene.add(t); o.position.y = 1.32 + 1.4; }
  if (MODE === 'flag') { const g = new THREE.Group(); const d = mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.4, 64), mat(0x7fd38a, 0.6)); d.position.y = 0.2; const h = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.02, 40), mat(0x1d2a24, 0.9)); h.position.y = 0.41; const f = flag(4.4); f.position.y = 0.4; g.add(d, h, f); o = g; }
  if (MODE === 'cart') { o = cart(); o.rotation.y = -0.6; }
  if (MODE === 'plane') { o = plane(); o.rotation.set(0.25, -0.5, 0.15); o.position.y = 2.4; }
  if (MODE === 'clock') { const g = new THREE.Group(); const d = mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.6, 64), mat(0xffc93c, 0.4)); d.rotation.x = Math.PI / 2; const f = mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.62, 64), mat(0xffffff, 0.35)); f.rotation.x = Math.PI / 2; f.position.z = 0.02;
    const h1 = rbox(0.18, 0.95, 0.1, 0.05, mat(0x22302b, 0.5)); h1.position.set(0, 0.42, 0.36); const h2 = rbox(0.16, 1.2, 0.1, 0.05, mat(0xff5a4e, 0.5)); h2.position.set(0.42, 0.18, 0.38); h2.rotation.z = -1.2;
    g.add(d, f, h1, h2); g.position.y = 2.0; g.rotation.y = -0.35; o = g; }
  if (MODE === 'ticket') { const g = new THREE.Group(); const a = rbox(3.6, 2.2, 0.3, 0.14, mat(0x5b8def, 0.4)); const b = rbox(3.0, 0.22, 0.32, 0.1, mat(0xffffff, 0.35)); b.position.set(0, 0.45, 0.02); const c2 = rbox(2.0, 0.22, 0.32, 0.1, mat(0xffffff, 0.35)); c2.position.set(-0.5, -0.05, 0.02); const t = rbox(1.0, 0.5, 0.34, 0.12, mat(0xffc93c, 0.35)); t.position.set(1.0, -0.6, 0.03); g.add(a, b, c2, t); g.position.y = 1.8; g.rotation.set(-0.15, -0.45, 0.12); o = g; }
  scene.add(o);
  const box = new THREE.Box3().setFromObject(o), ctr = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()).length();
  cam.position.set(ctr.x + sz * 1.0, ctr.y + sz * 0.85, ctr.z + sz * 2.3); cam.lookAt(ctr);
}
r.render(scene, cam);
window.DONE = r.domElement.toDataURL('image/png');
