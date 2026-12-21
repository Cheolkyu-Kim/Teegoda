// 라이브(teegoda.com) 확인: 바이골프 결제 수수료 반영 여부(로그 출력만).
const d = process.argv[2] || '2026-12-29';
const j = await (await fetch(`https://teegoda.com/days/real-${d}.json`, { cache: 'no-store' })).json();
const cs = Array.isArray(j) ? j : j.courses;
let sf = 0, fu = 0; for (const c of cs) for (const o of c.offers) { if (o.sf) sf++; if (o.fu) fu++; }
console.log('live', d, 'sf', sf, 'fu', fu);
for (const c of cs) if (String(c.id).includes('sea-bg-9956')) console.log(c.name, JSON.stringify(c.offers.slice(0, 3).map((o) => [o.site, o.price, o.tot, o.sf, o.note])));
const h = await (await fetch('https://teegoda.com/', { cache: 'no-store' })).text();
console.log('index has feeS:', h.includes('const feeS='), 'has fu nc:', h.includes('x.guest||x.fu'));
