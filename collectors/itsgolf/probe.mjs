// 이츠골프(www.itsgolf.co.kr) 공개 목록 구조 확인용 (로그로만 출력)
const B = 'https://www.itsgolf.co.kr';
const date = process.argv[2] || '2026-12-08';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
async function req(p, opt = {}, n = 4000) {
  await sleep(2000);
  const r = await fetch(B + p, { ...opt, headers: { ...H, ...(opt.headers || {}) } });
  const t = await r.text();
  console.log(`\n===== ${opt.method || 'GET'} ${p} ${opt.body ? String(opt.body).slice(0, 200) : ''} → ${r.status} ${r.headers.get('content-type')} len=${t.length}`);
  console.log(t.slice(0, n));
  return t;
}
await req('/robots.txt', {}, 300);
const tp = await req('/time/time.getTimeList', {}, 0);
const js = [...new Set([...tp.matchAll(/src=["']([^"']+\.js[^"']*)/g)].map((m) => m[1]))];
console.log('SCRIPTS', js.join('\n'));
console.log('AJAX in page', [...new Set([...tp.matchAll(/url\s*:\s*["']([^"']+)["']/g)].map((m) => m[1]))].join('\n'));
const forms = [...tp.matchAll(/<(?:form|input|select)[^>]*>/g)].map((m) => m[0]).slice(0, 60);
console.log('FORMS', forms.join('\n'));
const i = tp.search(/searchState|getTimeList|timeList/);
console.log('AROUND', tp.slice(Math.max(0, i - 1500), i + 3000).replace(/\s+/g, ' '));
for (const s of js.filter((s) => !/jquery|bootstrap|swiper|slick|lib/i.test(s)).slice(0, 8)) {
  const u = s.startsWith('http') ? s : B + (s.startsWith('/') ? '' : '/') + s;
  const t = await (await fetch(u, { headers: H })).text(); await sleep(500);
  const hits = [...t.matchAll(/url\s*:\s*["'`]([^"'`]+)["'`]/g)].map((m) => m[1]);
  console.log('JS', s, hits.slice(0, 30).join(' | '));
  const k = t.search(/getTimeList|TimeList/); if (k >= 0) console.log('JS AROUND', t.slice(Math.max(0, k - 800), k + 1500).replace(/\s+/g, ' '));
}
await req('/join/join.getJoinList', {}, 1500);
