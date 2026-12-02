// 골프락(m.golfrock.co.kr) 공개 목록 구조 확인용 (로그로만 출력)
const B = 'https://m.golfrock.co.kr';
const ymd = (process.argv[2] || '2026-12-08').replace(/-/g, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
async function get(p, n = 4000) {
  await sleep(2000);
  const r = await fetch(B + p, { headers: H });
  const buf = Buffer.from(await r.arrayBuffer());
  const ct = r.headers.get('content-type') || '';
  let t = buf.toString('utf8');
  if (/euc-kr|ks_c_5601/i.test(ct) || /charset=euc-kr/i.test(t.slice(0, 2000))) t = new TextDecoder('euc-kr').decode(buf);
  console.log(`\n===== ${p} → ${r.status} ${ct} len=${t.length}`);
  console.log(t.slice(0, n));
  return t;
}
await get('/robots.txt', 1000);
const home = await get('/', 0);
console.log('LINKS', [...new Set([...home.matchAll(/(?:href|location\.href)\s*=\s*["']([^"']+\.asp[^"']*)/g)].map((m) => m[1]))].slice(0, 60).join('\n'));
console.log('FUNCS', [...new Set([...home.matchAll(/function\s+(fn\w+)\s*\(([^)]*)\)\s*\{([\s\S]{0,300})/g)].map((m) => m[1] + '(' + m[2] + ') ' + m[3].replace(/\s+/g, ' ')))].slice(0, 30).join('\n'));
await get(`/booking_more.asp?cond_area=000&cond_date=${ymd}&cond_am_yn=Y&cond_pm_yn=Y&cond_night_yn=Y&cond_sort=0&page=1`, 6000);
await get(`/booking_more.asp?cond_area=000&cond_date=${ymd}&cond_am_yn=Y&cond_pm_yn=Y&cond_night_yn=Y&cond_sort=0&page=2`, 1500);
for (const p of ['/join.asp', '/join/join_list.asp', '/join_more.asp?page=1', `/join_more.asp?cond_area=000&cond_date=${ymd}&page=1`]) await get(p, 2500);
