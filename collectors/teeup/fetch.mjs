// 티업엔조이(app.teeupnjoy.com) 국내 티타임 수집기.
// 티업은 카카오골프예약에도 티타임을 공급하는 회사라, 카카오가 막혀 있을 때 같은 가격을 볼 수 있습니다.
// robots.txt 허용 범위만 씁니다: 사이트맵(/sitemap.xml)의 골프장 목록과 공개 골프장 페이지(/club/{id})에
// 검색엔진용으로 들어 있는 구조화 데이터(schema.org JSON-LD: 시간·코스·홀·가격·예약 링크).
// 로그인·예약·결제 페이지와 /api 는 건드리지 않고, 느린 속도(기본 2.5초 간격)로 요청합니다.
// 차단 응답(403/429)을 받으면 우회하지 않고 바로 멈춥니다.
// 사용법: node collectors/teeup/fetch.mjs --date 2026-12-08 [--delay 2500] [--max-clubs 20]
import { writeFile, mkdir } from 'node:fs/promises';

const B = 'https://app.teeupnjoy.com';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const date = args.date;
if (!date) { console.error('--date YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
const delay = Number(args.delay ?? 2500);
const maxClubs = Number(args['max-clubs'] ?? Infinity);
const until = Date.now() + Number(args['max-ms'] ?? Infinity); // 실시간 조회용 시간 제한: 넘으면 받은 것까지만 저장
const only = args.ids ? new Set(String(args.ids).split(',')) : null; // 실시간 조회: 그 지역 골프장 번호만
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR' };
class Blocked extends Error {}

async function get(p) {
  await sleep(delay);
  const r = await fetch(B + p, { headers: H });
  if (r.status === 403 || r.status === 429) throw new Blocked(`${p} HTTP ${r.status}`);
  if (!r.ok) throw new Error(`${p} HTTP ${r.status}`);
  return r.text();
}

const [, m, d] = date.split('-').map(Number);
const dayLabel = `${m}월 ${d}일`;
// 예: "12월 8일 09:30 가든 18홀 예약"
const OFFER = /^(\d{1,2})월\s*(\d{1,2})일\s+(\d{1,2}):(\d{2})\s*(.*?)\s*(\d+)\s*홀/;
const cleanName = (s) => s.replace(/_.*$/, '').trim();

const rows = [];
let stopped = null, clubsWithTimes = 0;
const fetchedAt = new Date().toISOString();
try {
  const sm = await get('/sitemap.xml');
  const ids = [...new Set([...sm.matchAll(/\/club\/(\d+)(?=[<?"])/g)].map((x) => x[1]))].filter((id) => !only || only.has(id)).slice(0, maxClubs);
  console.log(`사이트맵 골프장 ${ids.length}곳`);
  for (const id of ids) {
    if (Date.now() > until) { console.log('시간 제한으로 여기까지만 저장합니다'); break; }
    let html;
    try { html = await get(`/club/${id}?dateFirst=${date}`); } catch (e) { if (e instanceof Blocked) throw e; console.log(`${id}: ${e.message}`); continue; }
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((x) => { try { return JSON.parse(x[1]); } catch { return null; } });
    const g = blocks.find((b) => b && b['@type'] === 'GolfCourse');
    if (!g) continue;
    const offers = (g.makesOffer ?? []).filter((o) => o.name?.startsWith(dayLabel));
    const addr = g.address?.streetAddress?.trim() ?? '';
    let n = 0;
    for (const o of offers) {
      const x = o.name.match(OFFER);
      const price = Number(o.price);
      if (!x || !(price > 0) || o.priceCurrency !== 'KRW') continue;
      if (o.availability && !/InStock|LimitedAvailability/.test(o.availability)) continue;
      n++;
      rows.push({
        source: 'teeup', courseId: id, courseName: cleanName(g.name ?? `티업 ${id}`), deal: (g.name ?? '').split('_')[1] || null,
        region: addr.split(/\s+/).slice(0, 2).join(' '), address: addr,
        lat: g.geo?.latitude ?? null, lng: g.geo?.longitude ?? null,
        // 골프장 페이지에 공개된 대표 사진(JSON-LD image 첫 장). 화면에는 출처(티업)와 함께 원래 주소로 띄웁니다.
        imageUrl: [].concat(g.image ?? []).find((u) => typeof u === 'string' && /^https:/.test(u)) ?? null,
        playDate: date, teeTime: `${x[3].padStart(2, '0')}:${x[4]}`, courseLayout: x[5] || '', holes: Number(x[6]),
        priceKrw: price, reserveUrl: o.url?.startsWith(B) ? o.url : `${B}/club/${id}?dateFirst=${date}`, fetchedAt,
      });
    }
    if (n) { clubsWithTimes++; console.log(`${g.name}: 티타임 ${n}개`); }
  }
} catch (e) {
  if (!(e instanceof Blocked)) throw e;
  stopped = e.message;
  console.log(`차단 응답으로 수집을 멈춥니다 (우회하지 않음): ${stopped}`);
}
await mkdir('data', { recursive: true });
await writeFile(`data/teeup-${date}.json`, JSON.stringify(rows, null, 1));
console.log(`완료: 골프장 ${clubsWithTimes}곳, 티타임 ${rows.length}개${stopped ? ` (중단: ${stopped})` : ''}`);
