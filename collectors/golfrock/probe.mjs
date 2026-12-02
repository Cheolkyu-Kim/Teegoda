// 골프락 로그인 화면 구조 확인 (계정 정보 없이, 폼 이름만 출력)
const B = 'https://m.golfrock.co.kr';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
async function get(p) { await sleep(2000); const r = await fetch(B + p, { headers: H }); const t = await r.text(); console.log(`\n===== ${p} → ${r.status} len=${t.length} set-cookie=${(r.headers.get('set-cookie') || '').replace(/=[^;,]*/g, '=…')}`); return t; }
const lp = await get('/member/login.asp');
for (const f of lp.matchAll(/<form[\s\S]*?<\/form>/g)) console.log('FORM', f[0].match(/<form[^>]*>/)[0], [...f[0].matchAll(/<input[^>]*>/g)].map((m) => m[0].replace(/value="[^"]*"/, 'value=…')).join('\n'));
const fn = [...lp.matchAll(/function\s+\w+\s*\([^)]*\)\s*\{[\s\S]{0,900}?(?:submit|ajax|action)[\s\S]{0,400}/g)].map((m) => m[0].replace(/\s+/g, ' ')).slice(0, 6);
console.log('FUNCS', fn.join('\n---\n'));
const bk = await get('/booking.asp');
const i = bk.indexOf('function fnv_move_page'); console.log('MOVE_PAGE booking', bk.slice(i, i + 1500).replace(/\s+/g, ' '));
const jn = await get('/join_new_sub.asp');
const j = jn.indexOf('function fnv_move_page'); console.log('MOVE_PAGE join', jn.slice(j, j + 900).replace(/\s+/g, ' '));
