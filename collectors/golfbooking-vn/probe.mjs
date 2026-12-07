// golfbooking.com.vn 구조 확인 2(읽기만): 골프장 목록 찾는 법, 주소 규칙, 외국인 가격, 언어.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'vi,en;q=0.8' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u) { await sleep(1200); const r = await fetch(u, { headers: H }); return { s: r.status, u: r.url, b: await r.text() }; }
for (const sm of ['sitemap_courses', 'sitemap_hotdeals', 'sitemap_products', 'sitemap_golfplus', 'sitemap_packages']) {
  const r = await get(`https://golfbooking.com.vn/${sm}.xml`); const L = [...r.b.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  console.log(`${sm}: ${r.s} ${L.length}`, L.filter((u) => /-sf\d+/.test(u)).length, 'sf links;', L.slice(0, 5).join(' | '));
}
const L = await get('https://golfbooking.com.vn/danh-sach-san-golf');
const hrefs = [...new Set([...L.b.matchAll(/href=["']([^"']+)["']/g)].map((m) => m[1]))];
console.log('list hrefs', hrefs.length); console.log(hrefs.filter((h) => /sf\d|san-golf|bang-gia|course/i.test(h)).slice(0, 80).join('\n'));
const oc = [...L.b.matchAll(/(onclick|data-href|data-url|data-link)=["']([^"']{0,160})["']/g)].map((m) => m[2]).slice(0, 15); console.log('onclick', oc.join('\n'));
// 슬러그 없이 번호만
for (const u of ['https://golfbooking.com.vn/x-sf31?datetime=2026-12-19', 'https://golfbooking.com.vn/bang-gia-sf31?datetime=2026-12-19', 'https://golfbooking.com.vn/bang-gia-golf-the-bluffs-ho-tram-sf31?datetime=2026-12-19&lang=en', 'https://golfbooking.com.vn/bang-gia-golf-the-bluffs-ho-tram-sf31?datetime=2026-12-19&lang=kr']) {
  const r = await get(u); const n = (r.b.match(/orderHotdeal\(/g) || []).length;
  const title = (r.b.match(/<title[^>]*>([^<]*)/) || [])[1];
  console.log(`\n${u} → ${r.s} ${r.u} ${r.b.length}B orderHotdeal ${n} title=${title}`);
}
// 한 골프장의 모든 orderHotdeal 인자 모음(대상별 가격 차이 확인)
const C = await get('https://golfbooking.com.vn/bang-gia-san-golf-phoenix-hoa-binh-sf50?datetime=2026-12-19');
const calls = [...C.b.matchAll(/orderHotdeal\(([\s\S]*?)\)\s*"/g)].map((m) => m[1].replace(/&quot;/g, '"').replace(/\s+/g, ' '));
console.log('\nphoenix calls', calls.length); console.log(calls.slice(0, 6).join('\n')); console.log([...new Set(calls.map((c) => c.split(',').slice(4, 7).join(',') + ' |' + c.split(',').slice(13, 14)))].join('\n'));
const ld = C.b.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g) || []; console.log('ld+json', ld.map((x) => x.replace(/\s+/g, ' ').slice(0, 700)).join('\n'));
const hid = [...C.b.matchAll(/<input type="hidden" id="(\w+)" value="([^"]*)"/g)].map((m) => m[1] + '=' + m[2]); console.log('hidden', [...new Set(hid)].slice(0, 20).join(' '));
