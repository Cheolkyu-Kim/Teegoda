// 아코디아 공개 골프장 목록·골프장 페이지에 평점·리뷰(口コミ)가 있는지 확인(로그만)
const B = 'https://reserve.accordiagolf.com';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
const list = (await (await fetch(`${B}/api/golfc/listJson`, { headers: H })).json()).golfcs || [];
console.log('골프장', list.length, '첫 항목 키:', Object.keys(list[0] || {}).join(','));
console.log(JSON.stringify(list[0]).slice(0, 1500));
const c = list.find((x) => x.siteUrl && x.siteUrl.includes('reserve.accordiagolf'));
for (const u of [c.siteUrl, 'https://www.accordiagolf.com/']) {
  const h = await (await fetch(u, { headers: H })).text();
  console.log('==', u, h.length);
  for (const m of h.matchAll(/(口コミ|評価|レビュー|review|rating|★)/gi)) { const i = m.index; console.log('  ', h.slice(Math.max(0, i - 150), i + 150).replace(/\s+/g, ' ')); }
}
const r = await (await fetch(`${B}/robots.txt`, { headers: H })).text(); console.log(r.slice(0, 800));
