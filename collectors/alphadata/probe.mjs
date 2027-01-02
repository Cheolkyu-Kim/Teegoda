// 알파 목록 데이터 통계(로그만): 현지 비용 상태, 불포함 칩, 못 읽은 비용 줄. 키는 env CALC_ALPHA_KEY(출력 안 함).
const K = process.env.CALC_ALPHA_KEY || '';
if (K.length < 20) { console.log('키 없음'); process.exit(1); }
const h = await (await fetch(`https://live.teegoda.com/a/${K}/list.html`)).text();
const i0 = h.indexOf("const D="); const i1 = h.indexOf(";\n", i0); const m = i0 > 0 && [0, h.slice(i0 + 8, i1)];
if (!m) { console.log('DATA 못 찾음', h.length); process.exit(1); }
const D = JSON.parse(m[1]);
const by = {};
for (const x of D.items) { const k = x.s + ' ' + x.st; by[k] = (by[k] || 0) + 1; }
console.log('STATE ' + JSON.stringify(by));
const money = /\d[\d,]*\s*(바트|밧|달러|불|\$|USD|위안|페소|동|VND|엔|원|THB)|\$\s*\d|US\$/;
const ex = {};
for (const x of D.items) for (const e of (x.f && x.f.excl) || []) { const k = e.replace(/\d[\d,.]*/g, '#').slice(0, 40); ex[k] = (ex[k] || 0) + 1; }
console.log('EXCL ' + JSON.stringify(Object.entries(ex).sort((a, b) => b[1] - a[1]).slice(0, 80)));
let n = 0;
for (const x of D.items) { if (x.st === 'ok' || !(x.c === '태국' || x.c === '베트남' || x.c === '필리핀')) continue; if (n++ > 40) break;
  console.log('ITEM ' + JSON.stringify({ s: x.s, t: x.t.slice(0, 40), st: x.st, unk: x.unk, det: x.det.map((d) => d.slice(0, 100)), excl: (x.f && x.f.excl) || [], incl: (x.f && x.f.incl) || [], hotel: x.f && x.f.hotel, air: x.f && x.f.air })); }
for (const x of D.items.filter((x) => x.st === 'ok').slice(0, 15)) console.log('OK ' + JSON.stringify({ s: x.s, t: x.t.slice(0, 40), det: x.det.map((d) => d.slice(0, 110)), excl: (x.f && x.f.excl) || [] }));
for (const x of D.items) if (x.c === '베트남') for (const d of x.det) if (/^캐디피|^카트비/.test(d)) console.log('VNC ' + x.s + ' | ' + x.t.slice(0, 30) + ' | ' + d.slice(0, 160));
// 직접 예약(항공+골프, 호텔 제외) vs 패키지 총액
const rows = [];
for (const x of D.items) { if (!x.dy || !x.tot) continue; for (const [m, y] of Object.entries(x.dy)) { if (!y || !y.air || !y.golf) continue; const diy = y.air + y.golf; rows.push({ c: x.c, s: x.s, t: x.t.slice(0, 34), m, n: x.n || y.nights, r: x.r, rEst: x.rEst, p: x.p, tot: x.tot, air: y.air, golf: y.golf, ng: y.nGolf, named: y.named, per: y.perDay, dir: y.direct, dep: y.dep, diff: x.tot - diy, golfNames: (x.f && x.f.golf || []).slice(0, 4) }); break; } }
const over = rows.filter((r) => r.diff < 0);
console.log('DIYCMP total ' + rows.length + ' over(항공+골프 > 패키지총액) ' + over.length);
const byC = {}; for (const r of rows) { byC[r.c] ||= [0, 0]; byC[r.c][0]++; if (r.diff < 0) byC[r.c][1]++; } console.log('DIYC ' + JSON.stringify(byC));
const byS = {}; for (const r of rows) { byS[r.s] ||= [0, 0]; byS[r.s][0]++; if (r.diff < 0) byS[r.s][1]++; } console.log('DIYS ' + JSON.stringify(byS));
for (const r of over.sort((a, b) => a.diff - b.diff).slice(0, 40)) console.log('OVER ' + JSON.stringify(r));
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
for (const c of Object.keys(byC)) { const rr = rows.filter((r) => r.c === c); console.log('MED ' + c + ' air ' + med(rr.map((r) => r.air)) + ' golf/round ' + med(rr.map((r) => r.golf / (r.r || 3))) + ' tot ' + med(rr.map((r) => r.tot)) + ' n ' + rr.length); }
