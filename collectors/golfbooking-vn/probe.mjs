// 내국인/외국인 요금 구분 확인(읽기만, 저장 없음): 골프부킹 바나힐 요금 선택 팝업, 골프딕·골프세이버스·바이골프 응답의 국적 관련 항목.
const date = process.argv[2] || '2026-12-12';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko,en;q=0.8,vi;q=0.6' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const grab = async (u, init = {}) => { await sleep(1500); try { const r = await fetch(u, { ...init, headers: { ...H, ...(init.headers || {}) } }); return await r.text(); } catch (e) { console.log('FAIL', u, e.message); return ''; } };
const show = (html, k, n = 3, before = 300, after = 900) => { let i = -1, c = 0; while ((i = html.indexOf(k, i + 1)) >= 0 && c < n) { console.log(`--- ${k} @${i}:`, html.slice(Math.max(0, i - before), i + after).replace(/\s+/g, ' ')); c++; } };
const NAT = ['foreign', 'Foreign', 'FOREIGN', 'national', 'National', 'thai', 'Thai', 'THAI', 'local', 'Local', 'resident', 'Resident', 'visitor', 'Visitor', 'expat', 'nước ngoài', 'Việt Nam', 'nationality', '外籍', '外国', '本地', '国籍', '内宾', '外宾', '韩国', '韓國', 'Korean'];

console.log('##### 골프부킹 바나힐');
const B = 'https://golfbooking.com.vn';
const html = await grab(`${B}/bang-gia-golf-ba-na-hills-sf36?datetime=${date}&lang=kr`);
console.log('len', html.length);
show(html, "orderHotdeal('10:56'", 2, 300, 1200);
show(html, 'function orderHotdeal', 1, 100, 5000);
for (const k of ['ajax', '$.post', 'fetch(', 'url:', '외국인', '내국인', 'Request Tee time', '특별 요금', 'nuoc-ngoai', 'khach']) show(html, k, 4, 200, 600);
const srcs = [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/g)].map((m) => m[1]);
console.log('scripts', srcs);
for (const s of srcs) {
  if (/jquery|bootstrap|gtag|google|facebook|swiper|select2|moment|slick|lazy|cdn/i.test(s)) continue;
  const u = s.startsWith('http') ? s : B + (s.startsWith('/') ? '' : '/') + s;
  const js = await grab(u);
  console.log('=== JS', u, js.length);
  for (const k of ['orderHotdeal', 'ajax', 'foreign', 'customer', 'price_type', 'url:', 'popup']) show(js, k, 5, 200, 800);
}

console.log('##### 골프딕 렘차방');
const gd = await grab(`https://api.golfdigg.com/golfdigg/slot/v4/list/?courseId=590026f1e4b03cdaa467dc78&date=${date}`, { headers: { Accept: 'application/json', Referer: 'https://golfdigg.com/' } });
console.log('len', gd.length);
try { const j = JSON.parse(gd); const s = j.model?.slots || []; console.log('slots', s.length); console.log(JSON.stringify(s[0], null, 0).slice(0, 4000)); const keys = new Set(); for (const x of s) for (const k of Object.keys(x)) keys.add(k); console.log('keys', [...keys].join(',')); console.log('top', JSON.stringify({ ...j.model, slots: undefined }).slice(0, 2000)); } catch (e) { console.log(gd.slice(0, 500)); }
for (const k of NAT) show(gd, k, 3, 200, 300);
const gdp = await grab('https://golfdigg.com/en/courses/laem-chabang-international-country-club');
for (const k of ['Thai', 'thai', 'national', 'Foreign', 'foreign']) show(gdp, k, 3, 150, 250);

console.log('##### 골프세이버스 렘차방');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const [y, m, dd] = date.split('-');
const gs = await grab('https://www.golfsavers.com/public/pricing/golfcourse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ courseId: '51037496-b1a5-4b78-8ea2-b587cd4d5d54', date: `${dd} ${MON[Number(m) - 1]} ${y}`, players: 2, earliestTime: null, latestTime: null }) });
try { const j = JSON.parse(gs); console.log(JSON.stringify((j.products || [])[0]).slice(0, 3000)); console.log('top keys', Object.keys(j).join(',')); } catch { console.log(gs.slice(0, 500)); }
for (const k of NAT) show(gs, k, 3, 200, 300);
const gsp = await grab('https://www.golfsavers.com/thailand/pattaya-golf-courses/laem-chabang-international-country-club');
for (const k of ['Thai national', 'nationals', 'Thai residents', 'resident', 'Foreign', 'passport', 'work permit']) show(gsp, k, 3, 200, 300);

console.log('##### 바이골프');
for (const id of ['6511']) {
  const bg = await grab(`https://www.baigolf.com/course.php?id=${id}&date=${date}&lan=zh_cn`);
  console.log('len', bg.length);
  show(bg, 'combo_list', 1, 50, 3000);
  for (const k of NAT) show(bg, k, 3, 200, 300);
}
