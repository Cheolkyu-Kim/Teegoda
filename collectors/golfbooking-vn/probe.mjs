// 바나힐 골프장(sf36) 화면에서 '요금 선택' 팝업(내국인/외국인 요금)이 어디서 오는지 확인(읽기만, 저장 없음).
const date = process.argv[2] || '2026-12-12';
const B = 'https://golfbooking.com.vn';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko,en;q=0.8,vi;q=0.6' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = await (await fetch(`${B}/danh-sach-san-golf`, { headers: H })).text();
const href = (list.match(/href=["'](?:https:\/\/golfbooking\.com\.vn)?(\/[a-z0-9-]*-sf36)["']/) || [])[1];
console.log('href', href);
await sleep(1500);
const html = await (await fetch(`${B}${href}?datetime=${date}&lang=kr`, { headers: H })).text();
console.log('len', html.length);
const show = (k, n = 3, before = 300, after = 900) => { let i = -1, c = 0; while ((i = html.indexOf(k, i + 1)) >= 0 && c < n) { console.log(`--- ${k} @${i}:`, html.slice(Math.max(0, i - before), i + after).replace(/\s+/g, ' ')); c++; } };
show("orderHotdeal('10:56'", 2);
show('function orderHotdeal', 1, 100, 4000);
for (const k of ['ajax', '$.post', 'fetch(', 'url:', '외국인', 'Foreign', 'foreign', 'nuoc ngoai', 'nước ngoài', 'customer_type', 'loai_khach', 'Request Tee time', '특별 요금']) show(k, 4, 200, 500);
const srcs = [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/g)].map((m) => m[1]);
console.log('scripts', srcs);
for (const s of srcs) {
  if (/jquery|bootstrap|gtag|google|facebook|swiper|select2|moment|slick|lazy/i.test(s)) continue;
  const u = s.startsWith('http') ? s : B + (s.startsWith('/') ? '' : '/') + s;
  await sleep(1000);
  let js; try { js = await (await fetch(u, { headers: H })).text(); } catch (e) { console.log('fail', u); continue; }
  console.log('=== JS', u, js.length);
  for (const k of ['orderHotdeal', 'ajax', 'foreign', 'Foreign', 'nuoc_ngoai', 'customer', 'price_type', 'url:']) {
    let i = -1, c = 0; while ((i = js.indexOf(k, i + 1)) >= 0 && c < 5) { console.log(`  --- ${k} @${i}:`, js.slice(Math.max(0, i - 200), i + 700).replace(/\s+/g, ' ')); c++; }
  }
}
