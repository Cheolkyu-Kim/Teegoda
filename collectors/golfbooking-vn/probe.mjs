// 내국인/외국인 요금 구분 확인(읽기만, 저장 없음) 4차: orderHotdeal 정의 찾기.
const date = process.argv[2] || '2026-12-12';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko,en;q=0.8,vi;q=0.6' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const grab = async (u, init = {}) => { await sleep(1200); try { const r = await fetch(u, { ...init, headers: { ...H, ...(init.headers || {}) } }); return await r.text(); } catch (e) { console.log('FAIL', u, e.message); return ''; } };
const show = (html, k, n = 3, before = 300, after = 900) => { let i = -1, c = 0; while ((i = html.indexOf(k, i + 1)) >= 0 && c < n) { console.log(`--- ${k} @${i}:`, html.slice(Math.max(0, i - before), i + after).replace(/\s+/g, ' ')); c++; } };
const B = 'https://golfbooking.com.vn';
const html = await grab(`${B}/bang-gia-golf-ba-na-hills-sf36?datetime=${date}&lang=kr`);
for (const m of html.matchAll(/orderHotdeal\s*[=(:]\s*(?:function)?/g)) { const i = m.index; const pre = html.slice(Math.max(0, i - 30), i); if (/onclick=/.test(pre)) continue; console.log('DEF @', i, html.slice(i - 200, i + 6000).replace(/\s+/g, ' ')); break; }
show(html, 'function orderHotdeal', 1, 100, 6000);
show(html, 'orderHotdeal =', 1, 100, 6000);
for (const f of ['/templates/default/js/template.js?v=2.99094', '/templates/default/js/no-user.js?v=2.99094', '/templates/default/js/form1.js?v=2.99094', '/blocks/products_filter/assets/js/days_filter.js?v=2.99094']) {
  const js = await grab(B + f); console.log('=== ', f, js.length);
  show(js, 'orderHotdeal', 2, 100, 6000);
}
// 인라인 스크립트들 중 ajax/task= 가 있는 곳
for (const m of html.matchAll(/task[=:]\s*['"]?([a-z_]+)/g)) console.log('task', m[1]);
