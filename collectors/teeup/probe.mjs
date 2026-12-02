// 티업엔조이(app.teeupnjoy.com) 공개 데이터 구조 확인용 (로그로만 출력)
const B = 'https://app.teeupnjoy.com';
const date = process.argv[2] || new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; price comparison)' };
async function get(p) { await sleep(1500); const r = await fetch(B + p, { headers: H }); const t = await r.text(); console.log(`\n===== ${p} → ${r.status} len=${t.length}`); return t; }
const sm = await get('/sitemap.xml');
const clubs = [...sm.matchAll(/\/club\/(\d+)/g)].map((m) => m[1]);
console.log('sitemap clubs', new Set(clubs).size, sm.slice(0, 1500));
for (const q of ['&page=2', '&pageNo=2', '&size=100', '&limit=100', '&rows=100']) {
  const t = await get(`/api/proxy/recommend/club?dateFirst=${date}&category=ARE20&isManager=false${q}`);
  try { const j = JSON.parse(t); console.log(q, j.length, j.map((x) => x.clubId).join(',')); } catch { console.log(t.slice(0, 300)); }
}
for (const p of ['/api/proxy/club/list', `/api/proxy/teetime/list?dateFirst=${date}&category=ARE20`, `/api/proxy/location/teetime/list?dateFirst=${date}&category=ARE20&isManager=false`, `/api/proxy/location/teetime/club?dateFirst=${date}&category=ARE20&isManager=false`]) {
  const t = await get(p); console.log(t.slice(0, 800));
}
// 목록 페이지 HTML 에서 호출하는 API 이름 찾기
const lp = await get(`/teetime?dateFirst=${date}&category=ARE20`);
console.log([...new Set([...lp.matchAll(/\/api\/proxy\/[a-zA-Z/_-]+/g)].map((m) => m[0]))]);
const js = [...new Set([...lp.matchAll(/\/_next\/static\/chunks\/[^"']+\.js/g)].map((m) => m[0]))];
const found = new Set();
for (const s of js.slice(0, 40)) { const t = await (await fetch(B + s, { headers: H })).text(); for (const m of t.matchAll(/["'`](\/?(?:api\/proxy\/)?[a-z]+\/[a-zA-Z/_-]*(?:club|teetime|booking|location)[a-zA-Z/_-]*)["'`?]/g)) found.add(m[1]); await sleep(300); }
console.log('JS endpoints', [...found].join('\n'));
const h = await get(`/club/21?dateFirst=${date}`);
const ld = JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
console.log('LD offers', ld.makesOffer?.length, JSON.stringify(ld).slice(0, 600), JSON.stringify(ld.makesOffer?.at(-1)));
