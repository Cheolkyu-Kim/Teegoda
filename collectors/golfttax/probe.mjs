// 공개 페이지에서 세금·VAT 문구 찾기 3차(로그만). 골프T 약관 본문·예약 화면 코드, 골프부킹·골프세이버스 골프장 페이지.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.8' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TAX = /.{0,160}(세금|부가세|부가가치세|VAT|세액|\btax(?:es)?\b|Tax(?:es)?\b|TAX|봉사료|service charge|thuế|Thuế|SST|GST|net price|nett|Nett).{0,160}/g;
const PAY = /.{0,160}(총 결제|결제 금액|결제금액|그린피\s*\+|포함 사항|불포함|현장 결제|현장결제).{0,160}/g;
async function look(u, res = [TAX]) {
  await sleep(900);
  let r; try { r = await fetch(u, { headers: H }); } catch (e) { console.log(`## ${u} ERR ${e.message}`); return ''; }
  const h = await r.text();
  console.log(`## ${u} → ${r.status} (${h.length}B)`);
  const t = h.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\\[nr]/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  for (const re of res) for (const x of [...new Set([...t.matchAll(re)].map((m) => m[0].trim()))].slice(0, 15)) console.log('  ' + x);
  return h;
}
const G = 'https://golft.co.kr';
await look(G + '/terms.html', [TAX, PAY]);
const th = await (await fetch(G + '/th', { headers: H })).text();
const main = [...th.matchAll(/(\/_nuxt\/[A-Za-z0-9_.\-]+\.js)/g)].map((m) => m[1]);
// 모든 청크 이름을 모아(지연 로딩 청크 포함) 결제·예약·약관 청크에서 문구를 찾습니다.
const all = new Set(main);
for (const u of main) { await sleep(200); const s = await (await fetch(G + u, { headers: H })).text().catch(() => ''); for (const m of s.matchAll(/"\.\/([A-Za-z0-9_\-]+\.js)"/g)) all.add('/_nuxt/' + m[1]); }
console.log('chunks', all.size);
let n = 0;
for (const u of all) {
  if (main.includes(u)) continue;
  await sleep(250);
  const s = await (await fetch(G + u, { headers: H })).text().catch(() => '');
  const hits = [...new Set([...s.matchAll(TAX), ...s.matchAll(PAY)].map((m) => m[0].replace(/\s+/g, ' ')))].filter((x) => !/syntax|Number\.|prototype/i.test(x)).slice(0, 8);
  if (hits.length) { n++; console.log(`## JS ${u}`); hits.forEach((x) => console.log('  ' + x.slice(0, 330))); }
}
console.log('chunks with hits', n);
for (const u of ['https://golfbooking.com.vn/en/', 'https://golfbooking.com.vn/', 'https://www.golfsavers.com/thailand', 'https://www.golfsavers.com/about-us']) await look(u);
