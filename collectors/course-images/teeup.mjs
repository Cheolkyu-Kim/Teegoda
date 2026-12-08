// 티업엔조이 공개 골프장 페이지(/club/{id})의 대표 사진(JSON-LD image 첫 장)을 한 번에 모읍니다.
// 매일 수집을 기다리지 않고 빈 사진을 바로 채울 때 씁니다. 결과는 scripts/course-images.json 형식(by: 티업, page: 골프장 페이지)입니다.
// robots.txt 허용 경로(사이트맵·/club/{id})만 읽고, 403/429 를 받으면 바로 멈춥니다.
// 사용법: node collectors/course-images/teeup.mjs --out /tmp/out/teeup.json [--delay 1500]
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

const B = 'https://app.teeupnjoy.com';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const out = args.out || 'teeup.json';
const delay = Number(args.delay ?? 1500);
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(p) {
  await sleep(delay);
  const r = await fetch(B + p, { headers: H });
  if (r.status === 403 || r.status === 429) throw Object.assign(new Error(`${p} HTTP ${r.status}`), { blocked: true });
  if (!r.ok) throw new Error(`${p} HTTP ${r.status}`);
  return r.text();
}
const res = {};
try {
  const sm = await get('/sitemap.xml');
  const ids = [...new Set([...sm.matchAll(/\/club\/(\d+)(?=[<?"])/g)].map((x) => x[1]))];
  console.log(`사이트맵 골프장 ${ids.length}곳`);
  for (const id of ids) {
    let html;
    try { html = await get(`/club/${id}`); } catch (e) { if (e.blocked) throw e; console.log(id, e.message); continue; }
    const g = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map((x) => { try { return JSON.parse(x[1]); } catch { return null; } })
      .find((b) => b && b['@type'] === 'GolfCourse');
    const image = g && [].concat(g.image ?? []).find((u) => typeof u === 'string' && /^https:/.test(u));
    if (!image) continue;
    const name = (g.name || '').replace(/_.*$/, '').trim();
    if (name && !res[name]) res[name] = { image, page: `${B}/club/${id}`, by: '티업', address: g.address?.streetAddress?.trim() || '' };
  }
} catch (e) { if (!e.blocked) throw e; console.log('차단 응답으로 멈춥니다(우회하지 않음):', e.message); }
await mkdir(dirname(out), { recursive: true });
await writeFile(out, JSON.stringify(res, null, 1));
console.log(`사진 ${Object.keys(res).length}곳`);
