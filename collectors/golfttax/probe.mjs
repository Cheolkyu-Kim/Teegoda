// 공개 페이지(로그인 없이)에서 세금·VAT 문구를 찾아 로그로만 남깁니다(저장 없음). 골프T 약관·안내 + 다른 예약처.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.8' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TAX = /.{0,140}(세금|부가세|부가가치세|VAT|세액|\btax(?:es)?\b|Tax(?:es)?\b|TAX|봉사료|service charge|Service Charge|thuế|含税|税费|消费税|增值税|SST|GST).{0,140}/g;
async function look(u, js = false) {
  await sleep(900);
  let r; try { r = await fetch(u, { headers: H, redirect: 'follow' }); } catch (e) { console.log(`## ${u} ERR ${e.message}`); return ''; }
  const h = await r.text();
  console.log(`## ${u} → ${r.status} ${r.url !== u ? '→ ' + r.url : ''} (${h.length}B)`);
  const t = js ? h : h.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\\[nr]/g, ' ').replace(/\s+/g, ' ');
  const hits = [...new Set([...t.matchAll(TAX)].map((m) => m[0].trim()))].slice(0, 12);
  for (const x of hits) console.log('  ' + x);
  return h;
}
const G = 'https://golft.co.kr';
for (const p of ['/th/terms', '/terms', '/th/policy', '/policy', '/th/faq', '/faq', '/th/guide', '/guide', '/th/notice', '/notice', '/th/refund', '/refund', '/th/privacy', '/privacy', '/th/about', '/th/tee-times', '/th/search']) await look(G + p);
// 골프T 공개 JS 전체에서 결제 금액 계산·세금 문자열
const th = await (await fetch(G + '/th', { headers: H })).text();
const js = [...new Set([...th.matchAll(/(\/_nuxt\/[A-Za-z0-9_.\-]+\.js)/g)].map((m) => m[1]))];
console.log('JS files', js.length);
for (const u of js) {
  await sleep(300);
  const s = await (await fetch(G + u, { headers: H })).text().catch(() => '');
  const hits = [...new Set([...s.matchAll(/.{0,160}(총 결제|결제 금액|부가세|VAT|세금|tax|약관|terms|refund|환불).{0,160}/g)].map((m) => m[0].replace(/\s+/g, ' ')))].slice(0, 8);
  if (hits.length) { console.log(`## JS ${u}`); hits.forEach((x) => console.log('  ' + x)); }
}
// 다른 예약처 공개 페이지
for (const u of ['https://www.golfsavers.com/terms-and-conditions', 'https://www.golfsavers.com/faq', 'https://golfbooking.com.vn/en/terms-of-use', 'https://golfbooking.com.vn/en/faq', 'https://golfdigg.com/en/terms', 'https://www.baigolf.com/']) await look(u);
