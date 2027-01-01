// 高尔夫预订网(golfreservations.club, 베이징 宏源时代) 중국·태국·베트남·말레이시아·싱가포르·인도네시아 골프장 날짜별 요금 수집기.
// robots.txt 에 막은 주소가 없고, 이용약관(/Article/ArticleDetail/18)에 자동 수집 금지 조항이 없습니다(2027-01-01 확인).
// 로그인 없이 보이는 일반 요금만 읽습니다. 회원권 거래·중고·패키지 메뉴는 보지 않습니다.
//  1) 지역별 목록(/Booking?RegionId=, /Abroad?CityId=)에서 골프장 번호  2) 골프장 화면(/Booking/Detail?CourtId=)에서 영어 이름·주소·한 달 요금 달력
//  3) 날짜를 누르면 화면이 부르는 공개 조회(SupplierOffer/GetOffersByCourtIdAndDate)에서 시간대별 1인 요금과 포함 항목(18홀 그린피·캐디·카트)
// 차단 응답(403/429)을 받으면 우회하지 않고 멈춥니다.
// 사용법: node collectors/golfres/fetch.mjs --dates "2027-01-16 2027-01-17" [--delay 1100] [--shard 0/2] [--max-courses 10] [--budget 150]
import { writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const B = 'https://golfreservations.club';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'zh-CN' };
const PID = { 3334: 'MY', 3339: 'SG', 3352: 'ID', 3301: 'TH', 3312: 'VN' };
const ent = (s = '') => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

export function parseList(html) {
  return [...html.matchAll(/class="court-box"\s+href="\/Booking\/Detail\?CourtId=(\d+)"([\s\S]*?)<\/a>/g)].map(([, id, s]) => {
    const t = [...s.matchAll(/class="court-box-title[^"]*"[^>]*>([\s\S]*?)<\/div>/g)].map((m) => ent(m[1]));
    return { id, name: t[0] || '', nameEn: t[1] || '', image: (s.match(/<img src="(https:\/\/oss[^"]+)"/) || [])[1] || null, price: Number((s.match(/￥<\/span>\s*([\d.]+)/) || [])[1]) || 0 };
  });
}
export function parseDetail(html) {
  const info = (html.match(/class="court-info-left">([\s\S]*?)class="court-info-right"/) || ['', ''])[1];
  const line = [...info.matchAll(/class="court-phone-number">([\s\S]*?)<\/div>/g)].map((m) => ent(m[1]));
  const lat = Number((html.match(/Map\?lat=(-?[\d.]+)/) || [])[1]) || null, lng = Number((html.match(/Map\?lat=[^"]*?lng=(-?[\d.]+)/) || [])[1]) || null;
  const cal = {};
  for (const m of html.matchAll(/data-dt="(\d{4}-\d{2}-\d{2})"[\s\S]*?<span>([\d.]*)<\/span>/g)) cal[m[1]] = Number(m[2]) || 0;
  return { nameEn: line.find((x) => !/^(地址|电话)/.test(x)) || '', address: (line.find((x) => /^地址/.test(x)) || '').replace(/^地址[:：]\s*/, ''), holes: Number((html.match(/洞数[:：]\s*(\d+)/) || [])[1]) || null, lat, lng, cal };
}
// 포함 항목 문구 → 캐디·카트·홀. 预=예약 조건 문구는 그대로 남깁니다.
export function parseOffer(o) {
  const s = String(o.services || '');
  const h = (v) => (v ? v.slice(0, 5) : null);
  return { price: Number(o.price) || 0, teeFrom: h(o.startTime), teeTo: h(o.endTime), services: s, caddie: /球[僮童]/.test(s), cart: /球车|電瓶车|电瓶车/.test(s), holes: /(^|\D)9\s*洞/.test(s) ? 9 : 18, greenOnly: !/果岭/.test(s), note: o.offerText || null };
}

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
  const dates = (args.dates || args.date || '').split(/[\s,]+/).filter(Boolean);
  if (!dates.length || !dates.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) { console.error('--dates YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
  const delay = Math.max(1000, Number(args.delay ?? 1100)), max = Number(args['max-courses'] ?? Infinity), deadline = Date.now() + Number(args.budget ?? 170) * 60000;
  const [si, sn] = String(args.shard || '0/1').split('/').map(Number), tag = sn > 1 ? `-s${si}` : '';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  class Blocked extends Error {}
  let reqs = 0;
  async function get(path, init = {}) {
    let last = '';
    for (const wait of [0, 20000, 60000]) {
      if (wait) await sleep(wait);
      await sleep(delay); reqs++;
      let r;
      try { r = await fetch(B + path, { ...init, headers: { ...H, ...(init.headers || {}) }, signal: AbortSignal.timeout(40000) }); } catch (e) { last = e.message; continue; }
      if (r.status === 403 || r.status === 429) throw new Blocked(`HTTP ${r.status} ${path}`);
      if (r.ok) return r.text();
      last = `HTTP ${r.status}`; if (r.status < 500) break;
    }
    throw new Error(`${last} ${path}`);
  }
  const soft = async (f) => { try { return await f(); } catch (e) { if (e instanceof Blocked) throw e; console.log(`실패: ${e.message}`); return null; } };
  const courts = new Map(), rows = [];
  let stopped = null, closed = 0, noOffer = 0;
  const save = async () => { await mkdir('data', { recursive: true }); for (const d of dates) await writeFile(`data/golfres${tag}-${d}.json`, JSON.stringify(rows.filter((r) => r.playDate === d), null, 1)); };
  try {
    const take = (html, country, region) => { for (const c of parseList(html)) if (c.price > 0 && !courts.has(c.id)) courts.set(c.id, { ...c, country, region }); };
    const pages = async (first, country, region) => { // 첫 쪽과 이어지는 쪽
      const h = await soft(() => get(first)); if (!h) return;
      take(h, country, region);
      const more = [...new Set([...h.matchAll(/href="(\/(?:Booking|Abroad)\?PageIndex=(\d+)[^"]*)"/g)].filter((m) => Number(m[2]) > 1).map((m) => ent(m[1])))];
      const total = Number((h.match(/TotalCount=(\d+)/) || [])[1]) || 0, size = Number((h.match(/PageSize=(\d+)/) || [])[1]) || 12;
      for (let p = 2; more.length && p <= Math.ceil(total / size); p++) { const x = await soft(() => get(more[0].replace(/PageIndex=\d+/, `PageIndex=${p}`))); if (x) take(x, country, region); }
    };
    const cn = await get('/Booking');
    const regions = [...new Map([...cn.matchAll(/href="\/Booking\?RegionId=(\d+)&amp;TabIndex=1">([^<]+)</g)].map((m) => [m[1], ent(m[2])]))];
    for (const [id, name] of regions) await pages(`/Booking?RegionId=${id}&TabIndex=1`, name === '香港' ? 'HK' : name === '澳门' ? 'MO' : 'CN', name);
    for (const [pid, cc] of Object.entries(PID)) {
      const h = await soft(() => get(`/Abroad?Pid=${pid}`)); if (!h) continue;
      const cities = [...new Map([...h.matchAll(/href="\/Abroad\?CityId=(\d+)&amp;Pid=\d+"[^>]*>([^<]+)</g)].map((m) => [m[1], ent(m[2])]))];
      for (const [cid, name] of cities) await pages(`/Abroad?CityId=${cid}&Pid=${pid}`, cc, name);
    }
    const all = [...courts.values()], list = all.filter((_, i) => i % sn === si).slice(0, max);
    const cc = {}; for (const c of all) cc[c.country] = (cc[c.country] || 0) + 1;
    console.log(`요금이 있는 골프장 ${all.length}곳 ${JSON.stringify(cc)}, 이 묶음 ${list.length}곳`);
    let n = 0;
    for (const c of list) {
      if (Date.now() > deadline) { stopped = `시간 한도, ${n}/${list.length}곳까지`; break; }
      if (++n % 20 === 0) { await save(); console.log(`${n}/${list.length}곳, 요청 ${reqs}번`); }
      const html = await soft(() => get(`/Booking/Detail?CourtId=${c.id}`)); if (!html) continue;
      const d = parseDetail(html);
      for (const date of dates) {
        if (date in d.cal && !d.cal[date]) continue; // 달력에 요금이 없는 날
        const t = await soft(() => get(`/api/services/app/SupplierOffer/GetOffersByCourtIdAndDate?courtId=${c.id}&teeDate=${date}`)); if (!t) continue;
        let j; try { j = JSON.parse(t); } catch { continue; }
        const os = (j.result || []).map(parseOffer).filter((o) => o.price > 0 && !o.greenOnly);
        if (!os.length) { noOffer++; continue; }
        if (args.closure) { const x = await soft(() => get('/api/services/app/Closure/JudgeCourtIsClose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ courtId: Number(c.id), date, time: 0 }) })); if (x && JSON.parse(x).result) { closed++; continue; } }
        for (const o of os) rows.push({ source: 'golfres', country: c.country, region: c.region, courseId: c.id, courseName: c.name, courseNameEn: d.nameEn || c.nameEn, address: d.address, lat: d.lat, lng: d.lng, courseHoles: d.holes, imageUrl: c.image, playDate: date, ...o, calendarPrice: d.cal[date] ?? null, cur: 'CNY', reserveUrl: `${B}/Booking/Detail?CourtId=${c.id}`, fetchedAt: new Date().toISOString() });
      }
    }
  } catch (e) { stopped = e.message; }
  await save();
  if (stopped) console.log(`高尔夫预订网 수집 중단: ${stopped}`);
  for (const d of dates) { const r = rows.filter((x) => x.playDate === d); console.log(`${d}: 골프장 ${new Set(r.map((x) => x.courseId)).size}곳, ${r.length}건`); }
  console.log(`요청 ${reqs}번 · 휴장 ${closed} · 요금 없음 ${noOffer}`);
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
