// 그린라이트(www.greenlight.co.kr) 구조 확인 (로그로만 출력)
const B = 'https://www.greenlight.co.kr';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
const strip = (s) => s.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/\s+/g, ' ');
async function get(p) { await sleep(2500); const r = await fetch(B + p, { headers: H }); const t = await r.text(); console.log(`\n===== ${p} → ${r.status} ${r.headers.get('content-type')} len=${t.length}`); return t; }
console.log((await get('/robots.txt')).slice(0, 500));
for (const p of ['/pc/booking/index', '/pc/join']) {
  const t = await get(p);
  console.log('API', [...new Set([...t.matchAll(/["'`](\/(?:api|pc|ajax)[^"'`\s]{3,80})["'`]/g)].map((m) => m[1]))].slice(0, 60).join('\n'));
  const nd = t.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/); if (nd) console.log('NEXT', nd[1].slice(0, 3000));
  const k = t.search(/\d{1,3},\d{3}\s*원|\d{2}:\d{2}/); console.log('AROUND', k, strip(t.slice(Math.max(0, k - 2000), k + 3000)).slice(0, 3500));
  const js = [...new Set([...t.matchAll(/src="([^"]+\.js[^"]*)"/g)].map((m) => m[1]))].filter((s) => !/jquery|gtag|analytics|kakao|naver|facebook/i.test(s)).slice(0, 6);
  for (const s of js) { const u = s.startsWith('http') ? s : B + s; const x = await (await fetch(u, { headers: H })).text(); await sleep(500); const hits = [...new Set([...x.matchAll(/["'`](\/(?:api|pc|ajax)[^"'`\s]{3,80})["'`]/g)].map((m) => m[1]))]; console.log('JS', s, hits.slice(0, 40).join(' | ')); }
}
