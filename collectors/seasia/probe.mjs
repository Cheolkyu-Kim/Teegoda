// 골프딕: 공개 티타임 목록 주소를 직접 읽을 수 있는지, 골프장 목록을 어디서 얻는지 확인합니다(읽기만).
import { chromium } from 'playwright';
const date = process.argv[2] || '2026-12-10';
const id = '55a62525fb8c720c156ff631';
for (const u of ['https://api.golfdigg.com/robots.txt', 'https://api3.golfdigg.com/robots.txt']) {
  const r = await fetch(u).catch((e) => ({ status: e.message, text: async () => '' })); console.log(u, r.status, (await r.text()).slice(0, 300));
}
const sm = await (await fetch('https://golfdigg.com/sitemap.xml')).text();
const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
console.log('sitemap', locs.length, locs.filter((l) => /courses\//.test(l)).length, locs.slice(0, 5).join(' '));
for (const l of locs.filter((l) => /sitemap/.test(l)).slice(0, 5)) { const t = await (await fetch(l)).text(); const c = [...t.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]); console.log(' sub', l, c.length, c.filter((x) => /\/en\/courses\//.test(x)).length, c.slice(0, 3).join(' ')); }
const browser = await chromium.launch(); const page = await browser.newPage();
let plat = null; const apis = [];
page.on('request', (q) => { if (/golfdigg\.com\/(golfdigg|api)\//.test(q.url())) { plat = q.headers().platform ?? plat; apis.push(q.url().slice(0, 160)); } });
await page.goto('https://golfdigg.com/en/allCourse', { waitUntil: 'networkidle', timeout: 40000 });
console.log('platform header =', plat); console.log('APIS', [...new Set(apis)].join('\n'));
const html = await page.content(); const ids = [...new Set(html.match(/[0-9a-f]{24}/g) || [])]; console.log('ids in allCourse html', ids.length);
await browser.close();
for (const h of [{ Accept: 'application/json' }, { Accept: 'application/json', platform: plat || 'WEB' }]) {
  const r = await fetch(`https://api.golfdigg.com/golfdigg/slot/v4/list/?courseId=${id}&date=${date}`, { headers: { ...h, Referer: 'https://golfdigg.com/' } });
  const t = await r.text(); console.log('direct', JSON.stringify(h), r.status, t.slice(0, 300));
}
