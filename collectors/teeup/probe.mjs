// 티업엔조이(app.teeupnjoy.com) 공개 데이터 구조 확인용 (한 번만 실행, 로그로 출력)
// robots.txt 가 /api/proxy/ 를 허용합니다. 느린 속도로 몇 번만 요청합니다.
const B = 'https://app.teeupnjoy.com';
const date = process.argv[2] || new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; price comparison)', Accept: 'application/json, text/html' };
async function get(p, n = 3000) {
  await sleep(1500);
  const r = await fetch(B + p, { headers: H });
  const t = await r.text();
  console.log(`\n===== ${p} → ${r.status} ${r.headers.get('content-type')} len=${t.length}`);
  console.log(t.slice(0, n));
  return t;
}
await get('/robots.txt', 2000);
const main = await get(`/api/proxy/location/teetime/main?dateFirst=${date}&isManager=false`, 6000);
await get(`/api/proxy/recommend/club?dateFirst=${date}&category=ARE10&isManager=false`, 4000);
const html = await get(`/club/21?dateFirst=${date}`, 0);
// HTML 안의 티타임 부분과 __NEXT_DATA__ 같은 내장 JSON 찾기
const nd = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
if (nd) console.log('NEXT_DATA', nd[1].slice(0, 8000));
const i = html.search(/\d{2}:\d{2}/);
console.log('AROUND TIME', html.slice(Math.max(0, i - 1500), i + 2500).replace(/\s+/g, ' '));
const flight = [...html.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)].map((m) => m[1]).join('');
const k = flight.search(/teeTime|teetime|greenFee|price/i);
console.log('FLIGHT len', flight.length, flight.slice(Math.max(0, k - 500), k + 4000));
