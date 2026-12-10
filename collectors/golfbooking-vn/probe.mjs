// 바이골프 회원 전용 특가(is_chartered_price) 확인(읽기만, 저장 없음) 6차.
const date = process.argv[2] || '2026-12-12';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko,en;q=0.8' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const grab = async (u, init = {}) => { await sleep(1300); try { const r = await fetch(u, { ...init, headers: { ...H, ...(init.headers || {}) } }); return await r.text(); } catch (e) { console.log('FAIL', u, e.message); return ''; } };
const show = (html, k, n = 3, before = 300, after = 900) => { let i = -1, c = 0; while ((i = html.indexOf(k, i + 1)) >= 0 && c < n) { console.log(`--- ${k} @${i}:`, html.slice(Math.max(0, i - before), i + after).replace(/\s+/g, ' ')); c++; } };
const BG = 'https://www.baigolf.com';
const cp = await grab(`${BG}/course.php?id=17854&date=${date}&lan=ko_kr`);
show(cp, 'GET_GOLF_COURSE_DETAIL', 2, 1200, 1800);
show(cp, 'is_chartered_price', 4, 400, 400);
