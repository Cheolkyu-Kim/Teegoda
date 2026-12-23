// 골프T 예약·결제 화면 스크립트의 요금 항목, 골페이스 결제 확인 화면(로그인 필요 여부) 확인. 로그만.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u) { await sleep(800); try { const r = await fetch(u, { redirect: 'manual', headers: H, signal: AbortSignal.timeout(45000) }); return { s: r.status, loc: r.headers.get('location'), t: await r.text() }; } catch { return { s: 0, t: '' }; } }
const B = 'https://golft.co.kr/_nuxt/';
const main = await get('https://golft.co.kr/payment');
const entry = (main.t.match(/_nuxt\/([A-Za-z0-9_-]+\.js)/) || [])[1];
const seen = new Set(); const q = [entry];
const KW = /(수수료|결제\s*금액|총\s*결제|최종|부가세|VAT|카드|fee|commission|surcharge)/;
while (q.length && seen.size < 120) {
  const f = q.shift(); if (!f || seen.has(f)) continue; seen.add(f);
  const r = await get(B + f); const t = r.t;
  for (const m of t.matchAll(/["'`]\.\/([A-Za-z0-9_.-]+\.js)["'`]/g)) if (!seen.has(m[1])) q.push(m[1]);
  if (!/Reservation|Payment|reservation|payment|결제/.test(t)) continue;
  const out = new Set();
  for (const m of t.matchAll(/[^;{}]{0,120}(수수료|결제 금액|총 결제|최종 결제|부가세|VAT|fee_|Fee|commission|surcharge|카드 결제|card)[^;{}]{0,140}/g)) out.add(m[0].replace(/\s+/g, ' '));
  if (out.size) { console.log(`\n### ${f} (${t.length}B)`); [...out].slice(0, 25).forEach((x) => console.log('  - ' + x)); }
}
console.log(`golfT chunks scanned ${seen.size}`);
const l = await get('https://tickets.golface.com.tw/home/ticketList?p=1');
const id = (l.t.match(/ticketInfo\/([A-Za-z0-9]+)/) || [])[1];
const c = await get(`https://tickets.golface.com.tw/checkout/confirm/${id}`);
console.log(`\ngolface checkout/confirm → ${c.s} ${c.loc || ''} ${c.t.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 600)}`);
