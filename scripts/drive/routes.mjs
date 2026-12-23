// 한 나라의 골프장마다 가까운 도심들에서 차로 걸리는 시간(분)을 계산합니다. 같은 컴퓨터에 띄운 OSRM(OpenStreetMap 도로)에 물어요.
// 막히지 않을 때 기준이에요. 실행: node scripts/drive/routes.mjs --cc TH --points points.json --out drive-TH.json [--osrm http://127.0.0.1:5000]
// 결과: { 골프장 id 조각: [정밀도, [도심, 분], [도심, 분]…] } — 가까운 순, 최대 4곳, 4시간 안. 4시간 안에 도심이 없으면 정밀도만 적어요(추천순에서 가장 먼 곳으로 봄).
import { readFile, writeFile } from 'node:fs/promises';
import { km } from './lib.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, r) => (x.startsWith('--') ? [...a, [x.slice(2), r[i + 1]]] : a), []));
const HUBS = JSON.parse(await readFile(new URL('../../collectors/geo/city-hubs.json', import.meta.url), 'utf8'));
const O = args.osrm || 'http://127.0.0.1:5000', pts = JSON.parse(await readFile(args.points, 'utf8'));
const out = {}, cache = new Map(); let ok = 0, far = 0, bad = 0, all = 0;
for (const [k, [lat, lon, prec, cc]] of Object.entries(pts).filter(([k]) => k !== '_v')) {
  if (!args.cc.split(',').includes(cc)) continue; all++;
  const key = `${lat},${lon}`;
  if (!cache.has(key)) {
    const hubs = (HUBS[cc] || []).map((h) => [h, km([h[1], h[2]], [lat, lon])]).filter(([, d]) => d < 350).sort((a, b) => a[1] - b[1]).slice(0, 8).map(([h]) => h);
    let v = [];
    if (hubs.length) {
      const r = await fetch(`${O}/table/v1/driving/${[...hubs.map((h) => `${h[2]},${h[1]}`), `${lon},${lat}`].join(';')}?destinations=${hubs.length}&sources=${hubs.map((_, i) => i).join(';')}`).then((x) => x.json());
      // 골프장 자리에서 5km 안에 차가 다닐 길이 없으면(섬·바다로 잘못 찾은 곳) 쓰지 않아요.
      if (r.code !== 'Ok' || r.destinations[0].distance >= 5000) v = null; else v = hubs.map((h, i) => [h[0], r.durations[i][0]]).filter((x) => x[1] != null && x[1] <= 14400).map(([h, s]) => [h, Math.round(s / 60)]).sort((a, b) => a[1] - b[1]).slice(0, 4);
    }
    cache.set(key, v);
  }
  const v = cache.get(key); if (v) { out[k] = [prec, ...v]; v.length ? ok++ : far++; } else bad++;
}
await writeFile(args.out, JSON.stringify(out));
console.log(`${args.cc}: ${all}개 중 시간 계산 ${ok}개, 4시간 안에 도심이 없음 ${far}개, 길이 없음 ${bad}개`);
