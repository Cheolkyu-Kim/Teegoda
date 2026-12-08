// 임시 확인 4: 골프T 나라별 개수·가격 표시, 베트남 골프장 페이지의 가격 데이터.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u, init = {}) { await sleep(1300); try { const r = await fetch(u, { ...init, headers: { ...H, ...(init.headers || {}) } }); return { s: r.status, b: await r.text() }; } catch (e) { return { s: 'ERR', b: '' }; } }
const j = JSON.parse((await get('https://golft.co.kr/api/golf-course')).b);
const by = {}; for (const c of j.data) { const k = c.country_code; by[k] ||= { n: 0, price: 0, ex: [] }; by[k].n++; if (Number(c.min_price) > 0) by[k].price++; if (by[k].ex.length < 3) by[k].ex.push(`${c.course_idx}:${c.name_kr}:${c.min_price}`); }
console.log('BY', JSON.stringify(by));
const p = await get('https://golft.co.kr/vn/course/204');
const raw = (p.b.match(/<script[^>]*id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/) || [])[1] || '';
console.log('VN204 nuxt keys:', [...new Set((raw.match(/"[a-z_]*(?:price|fee|rate|green)[a-z_]*"/gi) || []))].slice(0, 40).join(' '));
console.log('VN204 api hints:', [...new Set((p.b.match(/\/api\/[a-zA-Z0-9\-\/_]+/g) || []))].join(' '));
const js = [...new Set((p.b.match(/\/_nuxt\/[A-Za-z0-9_\-.]+\.js/g) || []))]; console.log('js', js.length);
const apis = new Set();
for (const f of js.slice(0, 40)) { const r = await get('https://golft.co.kr' + f); for (const m of r.b.matchAll(/["'`](\/api\/[a-zA-Z0-9\-\/_${}.]+)["'`]/g)) apis.add(m[1]); }
console.log('APIS', [...apis].join(' '));
