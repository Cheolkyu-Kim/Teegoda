// 골프락 구조 확인 2: 조인 목록과 부킹 상세(펼침) 불러오기
const B = 'https://m.golfrock.co.kr';
const ymd = (process.argv[2] || '2026-12-08').replace(/-/g, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
const strip = (s) => s.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/\s+/g, ' ');
async function get(p) { await sleep(2000); const r = await fetch(B + p, { headers: H }); const t = await r.text(); console.log(`\n===== ${p} → ${r.status} len=${t.length}`); return t; }
const bk = await get('/booking.asp');
const k = bk.indexOf('club_cont_list'); console.log('BOOKING JS', bk.slice(Math.max(0, bk.lastIndexOf('function', k) - 200), k + 1500).replace(/\s+/g, ' '));
console.log('AJAX', [...new Set([...bk.matchAll(/url\s*:\s*["']([^"']+)["']/g)].map((m) => m[1]))].join(' | '));
console.log('ASP', [...new Set([...bk.matchAll(/["'\/]([a-z_]+\.asp)/g)].map((m) => m[1]))].join(' | '));
const js = await get('/join_new_sub.asp');
console.log('JOIN_NEW_SUB', strip(js).slice(0, 2500));
console.log('AJAX2', [...new Set([...js.matchAll(/url\s*:\s*["']([^"']+)["']/g)].map((m) => m[1]))].join(' | '), [...new Set([...js.matchAll(/["'\/]([a-z_]+\.asp)/g)].map((m) => m[1]))].join(' | '));
const jn = await get('/join.asp');
const i = jn.search(/\d{1,3},\d{3}|\d{1,2}:\d{2}/);
console.log('JOIN', strip(jn.slice(Math.max(0, i - 2500), i + 3000)).slice(0, 4000));
console.log('JOINAJAX', [...new Set([...jn.matchAll(/url\s*:\s*["']([^"']+)["']/g)].map((m) => m[1]))].join(' | '), [...new Set([...jn.matchAll(/["'\/]([a-z_]+\.asp)/g)].map((m) => m[1]))].join(' | '));
