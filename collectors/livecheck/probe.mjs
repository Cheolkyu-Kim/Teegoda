const h=await (await fetch('https://teegoda.com/?v='+Date.now())).text();
console.log('card',h.includes('국내외 여러 예약처의 공개 화면과 공개 API'),'jpcity',h.includes('jpAreaWithCity')||h.includes('근교'));
const r=await fetch('https://teegoda.com/days/real-2026-12-14.json?v='+Date.now());
const j=await r.json();
const s=JSON.stringify(j);
const m=[...s.matchAll(/효고현[^"]*/g)].map(x=>x[0]);
console.log('status',r.status,'hyogo',[...new Set(m)].slice(0,3));
const jp=[...s.matchAll(/"area":"([^"]*현|[^"]*도|[^"]*부)"/g)].map(x=>x[1]);
console.log('jp areas without city',[...new Set(jp)].slice(0,10));
