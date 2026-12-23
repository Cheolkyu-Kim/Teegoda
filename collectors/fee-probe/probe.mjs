// 결제 금액 화면까지 로그인 없이 갈 수 있는지, 공개 스크립트에 결제 수수료 규칙이 있는지 확인(로그 출력만). 로그인·결제·예약 확정 안 함.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u, init = {}) { await sleep(1200); try { const r = await fetch(u, { redirect: 'manual', ...init, headers: { ...H, ...(init.headers || {}) }, signal: AbortSignal.timeout(45000) }); return { s: r.status, loc: r.headers.get('location'), t: await r.text() }; } catch (e) { return { s: 0, loc: null, t: '' }; } }
const KW = /(수수료|결제\s*금액|최종\s*결제|부가세|VAT|service\s*(fee|charge)|processing\s*fee|booking\s*fee|手續費|服務費|手数料|利用税|消費税|税込|税抜|commission|surcharge|feeRate|fee_rate|cardFee|pgFee)/gi;
function hits(label, t, max = 10) { const out = []; let m; KW.lastIndex = 0; while ((m = KW.exec(t)) && out.length < max) { out.push(t.slice(Math.max(0, m.index - 140), m.index + 160).replace(/\s+/g, ' ')); KW.lastIndex = m.index + 250; } console.log(`  [${label}] ${t.length}B hits=${out.length}`); out.forEach((x) => console.log('    - ' + x)); }
async function page(label, u) { const r = await get(u); console.log(`\n=== ${label} ${u} → ${r.s} ${r.loc ? '→ ' + r.loc : ''}`); hits(label, r.t); return r; }
async function bundles(label, html, base, filter = () => true, max = 25) {
  const srcs = [...new Set([...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => new URL(m[1], base).href))].filter((u) => u.startsWith(new URL(base).origin)).filter(filter).slice(0, max);
  console.log(`  ${label} scripts ${srcs.length}`);
  for (const s of srcs) { const r = await get(s); const t = r.t; KW.lastIndex = 0; if (KW.test(t)) hits(s.split('/').pop(), t, 6); }
}
// 골프T
{
  const h = await page('golfT course', 'https://golft.co.kr/th/course/10');
  if (h.t) await bundles('golfT', h.t, 'https://golft.co.kr/');
  for (const p of ['/reservation', '/th/reservation/10', '/order', '/payment', '/mypage']) await page('golfT' + p, 'https://golft.co.kr' + p);
}
// 골페이스
{
  const l = await get('https://tickets.golface.com.tw/home/ticketList?p=1');
  const id = (l.t.match(/ticketInfo\/([A-Za-z0-9]+)/) || [])[1];
  const t = await page('golface ticket', `https://tickets.golface.com.tw/home/ticketInfo/${id}`);
  for (const m of t.t.matchAll(/(?:href|action|url)\s*[:=]\s*["']([^"']*(?:order|checkout|cart|pay|buy)[^"']*)["']/gi)) console.log('    link ' + m[1]);
  await bundles('golface', t.t, 'https://tickets.golface.com.tw/', () => true, 15);
  await page('golface refund', 'https://tickets.golface.com.tw/pages/info/refund');
}
// 일본: 라쿠텐 GORA 플랜 예약, じゃらん, 아코디아
await page('GORA reserve', 'https://booking.gora.golf.rakuten.co.jp/guide/reserve/');
await page('GORA help price', 'https://gora.golf.rakuten.co.jp/doc/help/');
await page('jalan help', 'https://golf-jalan.net/doc/guide/');
await page('accordia reserve guide', 'https://reserve.accordiagolf.com/guide/');
// 한국: 카카오골프·티업 예약 진입
await page('kakao reservation', 'https://www.kakao.golf/reservation');
await page('teeup booking', 'https://app.teeupnjoy.com/booking');
