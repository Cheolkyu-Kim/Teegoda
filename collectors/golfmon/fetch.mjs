// 골프몬(www.golfmon.net) 조인 목록에서 날짜별 조인 티타임과 1인 그린피를 모읍니다.
// 로그인 없이 웹 화면에 공개된 목록을, 웹 화면이 쓰는 것과 같은 공개 API로 읽습니다(robots.txt 전체 허용).
// 요청 사이 3초, 403/429면 우회하지 않고 멈춥니다. 응답에 있는 담당자 이름·전화번호는 저장하지 않습니다.
// 사용법: node collectors/golfmon/fetch.mjs --date 2026-12-05 [--max-pages 400] [--delay 3000]
import { writeFile, mkdir } from 'node:fs/promises';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith('--') ? [...acc, [a.slice(2), arr[i + 1]]] : acc), [])
);
const date = args.date;
if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) throw new Error('--date YYYY-MM-DD 가 필요합니다');
const BASE = 'https://www.golfmon.net';
const delay = Math.max(2000, Number(args.delay ?? 3000));
const maxPages = Number(args['max-pages'] ?? Infinity);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fetchedAt = new Date().toISOString();
const AREA = { 9: '인천', 1: '경인', 8: '경기북부', 2: '경기동부', 3: '경기남부', 4: '충청', 5: '강원', 6: '전라', 7: '경상', 10: '제주' };


class Blocked extends Error {}
async function post(path, body) {
  await sleep(delay);
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/plain, */*', appType: 'W', Referer: `${BASE}/`, 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf green-fee comparison)' },
    body: JSON.stringify(body),
  });
  if (res.status === 403 || res.status === 429) throw new Blocked(`${path} HTTP ${res.status}`);
  if (!res.ok) throw new Error(`${path} HTTP ${res.status}`);
  return res.json();
}

const rows = [];
let stopped = null;
try {
  const cnt = await post('/api/booking/schedule_list_count', { startDt: date, tblType: '2' });
  const day = (cnt.data ?? []).find((d) => d.fullDate === date);
  const locs = (day?.dateList ?? []).filter((x) => x.count > 0).map((x) => Number(x.locationFk));
  console.log(`지역 ${locs.length}곳: ${(day?.dateList ?? []).map((x) => `${AREA[x.locationFk] ?? x.locationFk} ${x.count}`).join(', ')}`);
  let pages = 0;
  for (const loc of locs) {
    for (let p = 1; pages < maxPages; p++) {
      pages++;
      const r = await post('/api/booking/transfer_join_location', {
        transferJoinTypeID: 2, dates: date, location_fk: loc, latitude: '37.5665', longitude: '126.9780', teeOff: 0, greenFee: 0,
        sort: 'latest', page: p, teeOffBuckets: [], joinPeopleFilters: [], caddyTypes: [], priceRangeTypes: [], specialOptions: [], golfView: false,
      });
      const list = r.data?.content ?? [];
      for (const j of list) {
        const [d, t] = String(j.dates ?? '').split(' ');
        if (d !== date || !(j.greenFee > 0) || j.done) continue;
        rows.push({
          source: 'golfmon', kind: 'join', joinId: String(j.id), golfId: String(j.golfFk), courseName: j.ccName, region: AREA[loc] ?? String(loc),
          playDate: date, teeTime: (t ?? '').slice(0, 5), holes: j.hole ?? null, priceKrw: j.greenFee,
          caddyCode: j.caddy ?? null, joinType: j.target ?? null, golfmonOwned: !!j.golfMon,
          reserveUrl: `${BASE}/booking/joinlist?locationFk=${loc}&date=${date}&bookingType=2`, fetchedAt,
        });
      }
      const pg = r.data?.pagination;
      if (!list.length || pg?.last || (pg?.totalPages && p >= pg.totalPages)) { console.log(`${AREA[loc] ?? loc}: ${p}페이지`); break; }
    }
  }
} catch (e) {
  if (!(e instanceof Blocked)) throw e;
  stopped = e.message;
  console.log(`차단 응답으로 수집을 멈춥니다 (우회하지 않음): ${stopped}`);
}
await mkdir('data', { recursive: true });
const out = `data/golfmon-${date}.json`;
await writeFile(out, JSON.stringify(rows, null, 1));
console.log(`골프몬 조인 ${rows.length}건 → ${out}${stopped ? ' (중간 차단)' : ''}`);
