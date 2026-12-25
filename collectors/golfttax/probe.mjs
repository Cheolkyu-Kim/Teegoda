// 골프T 공개 페이지(로그인 없이 열리는 곳)에서 세금·VAT·포함 관련 문구를 찾아 로그로만 남깁니다(저장 없음).
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
const B = 'https://golft.co.kr';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RE = /.{0,100}(세금|부가세|부가가치세|VAT|vat|Vat|세액|tax|Tax|TAX|봉사료|서비스\s*차지|service charge|포함|불포함|별도|현장\s*결제|현장에서).{0,100}/g;
const seen = new Set();
async function look(path, label = path) {
  await sleep(1000);
  let r; try { r = await fetch(path.startsWith('http') ? path : B + path, { headers: H, redirect: 'manual' }); } catch (e) { console.log(`## ${label} ERR ${e.message}`); return ''; }
  const h = await r.text();
  console.log(`## ${label} → ${r.status} ${r.headers.get('location') || ''} (${h.length}B)`);
  const t = h.replace(/<script(?![^>]*__NUXT_DATA__)[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\\n/g, ' ').replace(/\s+/g, ' ');
  for (const m of t.matchAll(RE)) { const s = m[0].trim(); if (seen.has(s)) continue; seen.add(s); if (/세금|부가|VAT|vat|Vat|세액|tax|Tax|TAX|봉사료|service/i.test(s) || /그린피|캐디|카트|요금|금액|가격/.test(s)) console.log('  ' + s); }
  return h;
}
const home = await look('/');
const th = await look('/th');
const links = new Set([...(home + th).matchAll(/href="(\/[^"#?]{1,80})"/g)].map((m) => m[1]).filter((u) => !/\.(png|jpe?g|svg|css|js|ico|webp)$/.test(u)));
console.log('LINKS', [...links].join(' '));
for (const u of [...links].filter((u) => !/^\/th\/course\/\d+/.test(u)).slice(0, 40)) await look(u);
for (const id of [58, 122, 8, 72]) await look(`/th/course/${id}`);
// 공개 JS 번들(결제 화면 포함)에서 세금 관련 문자열
const js = new Set([...(home + th).matchAll(/(?:src|href)="(\/_nuxt\/[^"]+\.js)"/g)].map((m) => m[1]));
console.log('JS', js.size);
for (const u of [...js].slice(0, 80)) {
  await sleep(400);
  try {
    const s = await (await fetch(B + u, { headers: H })).text();
    const hits = [...s.matchAll(/.{0,120}(세금|부가세|부가가치세|VAT|세액|tax_|taxFee|vat_|_vat|봉사료).{0,120}/g)].map((m) => m[0]);
    if (hits.length) { console.log(`## JS ${u}`); for (const x of [...new Set(hits)].slice(0, 15)) console.log('  ' + x.replace(/\s+/g, ' ')); }
  } catch {}
}
// 가격 조회 응답의 필드 이름(세금 항목이 따로 있는지)
const pr = await fetch(`${B}/api/golf-course/price`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ courseId: 72, date: new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10) }) });
console.log('PRICE API', pr.status, (await pr.text()).slice(0, 1500));
