// 내국인/외국인 요금 구분 확인(읽기만, 저장 없음) 2차: 골프부킹 플래시세일 팝업 요금, 바이골프 바나힐 상품 원문.
const date = process.argv[2] || '2026-12-12';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko,en;q=0.8,vi;q=0.6' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const grab = async (u, init = {}) => { await sleep(1500); try { const r = await fetch(u, { ...init, headers: { ...H, ...(init.headers || {}) } }); return await r.text(); } catch (e) { console.log('FAIL', u, e.message); return ''; } };
const show = (html, k, n = 3, before = 300, after = 900) => { let i = -1, c = 0; while ((i = html.indexOf(k, i + 1)) >= 0 && c < n) { console.log(`--- ${k} @${i}:`, html.slice(Math.max(0, i - before), i + after).replace(/\s+/g, ' ')); c++; } };
const B = 'https://golfbooking.com.vn';
console.log('##### 골프부킹 바나힐');
const html = await grab(`${B}/bang-gia-golf-ba-na-hills-sf36?datetime=${date}&lang=kr`);
show(html, 'data-flashsale-id', 3, 1500, 600);
const trig = [...html.matchAll(/<[^>]*data-flashsale-id="(\d+)"[^>]*>/g)].map((m) => m[0]);
console.log('triggers', trig.length); trig.slice(0, 3).forEach((t) => console.log('T', t));
const seen = new Set();
for (const t of trig) {
  const fid = (t.match(/data-flashsale-id="(\d+)"/) || [])[1], tid = (t.match(/data-flashsale-teetime-id="(\d+)"/) || [])[1], sd = (t.match(/data-sale-date="([^"]*)"/) || [])[1];
  const k = `${fid}|${tid}|${sd}`; if (seen.has(k)) continue; seen.add(k); if (seen.size > 3) break;
  const u = `${B}/index.php?module=courses&view=course&task=ajax_flashsale_deal&raw=1&lang=kr&flashsale_id=${fid}&flashsale_teetime_id=${tid || 0}&sale_date=${sd || ''}`;
  console.log('URL', u);
  console.log((await grab(u, { headers: { 'X-Requested-With': 'XMLHttpRequest', Referer: `${B}/bang-gia-golf-ba-na-hills-sf36` } })).slice(0, 5000));
}
// 플래시세일이 붙은 골프장 수(목록 첫 쪽 몇 곳)
console.log('##### 바이골프 바나힐 17854');
const bg = await grab(`https://www.baigolf.com/course.php?id=17854&date=${date}&lan=ko_kr`);
show(bg, 'courseData', 4, 100, 600);
for (const m of bg.matchAll(/url\s*:\s*['"]([^'"]+)['"]/g)) console.log('url', m[1]);
