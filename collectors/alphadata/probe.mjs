// 비교가 안 되는 이유 세기. 키는 출력 안 함.
const K = process.env.CALC_ALPHA_KEY || '';
const h = await (await fetch(`https://live.teegoda.com/a/${K}/list.html`)).text();
const i0 = h.indexOf('const D='); const D = JSON.parse(h.slice(i0 + 8, h.indexOf(';\n', i0)));
const LINK = new Set(['태국', '베트남']);
const first = {}, all = {}, byC = {};
const add = (o, k) => { o[k] = (o[k] || 0) + 1; };
for (const x of D.items) {
  const y = x.dy && Object.values(x.dy).find((v) => v && v.air && v.golf);
  const rs = [];
  if (!x.r) rs.push('라운드 수 없음');
  if (!x.n && !x.d) rs.push('박 수 없음');
  if (!LINK.has(x.c) && !/샤먼|하문/.test(x.t)) rs.push('지역 미연결(' + x.c + ')');
  else if (!x.dy) rs.push('연결 지역인데 직접 예약 계산 없음');
  else if (!y) rs.push(Object.values(x.dy).some((v) => v && v.golf) ? '항공 가격 없음' : '골프 가격 없음');
  if (x.st !== 'ok') rs.push('현지 비용 ' + x.st);
  if (!(x.f && x.f.hotel && x.f.hotel.length)) rs.push('호텔 이름 없음');
  if (!(x.f && x.f.golf && x.f.golf.length)) rs.push(x.f && x.f.golfRaw && x.f.golfRaw.length ? '골프장 가격 데이터 없음' : '골프장 이름 없음');
  const ok = y && x.st === 'ok';
  add(byC, x.c + (ok ? ' ok' : ' no'));
  if (ok) add(first, '비교 됨(호텔 제외)'); else add(first, rs[0] || '?');
  for (const r of rs) add(all, r);
}
console.log('N ' + D.items.length);
console.log('FIRST ' + JSON.stringify(Object.entries(first).sort((a, b) => b[1] - a[1])));
console.log('ALL ' + JSON.stringify(Object.entries(all).sort((a, b) => b[1] - a[1])));
console.log('BYC ' + JSON.stringify(byC));
const byCountry = {}; for (const x of D.items) add(byCountry, x.c); console.log('CNT ' + JSON.stringify(byCountry));
for (const x of D.items.filter((x) => LINK.has(x.c) && !x.dy).slice(0, 25)) console.log('NODY ' + JSON.stringify({ s: x.s, t: x.t.slice(0, 40), r: x.r, n: x.n, d: x.d, g: x.f && x.f.golf, gr: x.f && x.f.golfRaw }));
const B = {}; for (const x of D.items) { const y = x.dy && Object.values(x.dy).find((v) => v && v.air && v.golf); const k = [x.c, x.s, x.dy ? (y ? 'dyok' : 'dypart') : ('nody:' + (x.dw || '-')), 'st:' + x.st].join(' | '); add(B, k); }
console.log('DETAIL ' + JSON.stringify(Object.entries(B).sort((a, b) => b[1] - a[1]).slice(0, 80)));
const H = { has: 0, tax: 0, n: 0 }; for (const x of D.items) { if (!x.dy) continue; H.n++; const v = Object.values(x.dy).find((v) => v && v.hotel); if (v) { H.has++; if (v.hotel.tax) H.tax++; } } console.log('HOTEL ' + JSON.stringify(H));
for (const x of D.items.filter((x) => x.c === '일본').slice(0, 8)) console.log('JP ' + JSON.stringify({ s: x.s, t: x.t.slice(0, 40), dw: x.dw, g: x.f && x.f.golf, gr: x.f && x.f.golfRaw && x.f.golfRaw.slice(0, 3), st: x.st, dy: !!x.dy }));
const R2 = {}; const EX = {};
for (const x of D.items) { const vs = x.dy ? Object.values(x.dy).filter(Boolean) : []; const y = vs.find((v) => v.air && v.golf);
  let r; if (y && x.st === 'ok') r = '비교 됨'; else if (y) r = '현지 비용 ' + x.st; else if (!x.dy) r = x.dw === 'nogolf' ? '골프장 가격 없음' : '직접 계산 없음(' + (x.f && (x.f.golf.length || x.f.golfRaw.length) ? '지역·공항 미연결' : '골프장 이름 없음') + ')'; else r = vs.some((v) => v.golf) ? '항공 가격 없음' : '골프 가격 없음';
  add(R2, r); (EX[r] ||= []).length < 3 && EX[r].push([x.c, x.s, x.t.slice(0, 30)]); }
console.log('R2 ' + JSON.stringify(Object.entries(R2).sort((a, b) => b[1] - a[1])));
console.log('EX ' + JSON.stringify(EX));
const RC = {}; for (const x of D.items) { const vs = x.dy ? Object.values(x.dy).filter(Boolean) : []; const y = vs.find((v) => v.air && v.golf); if (!x.dy && x.dw !== 'nogolf' && x.f && (x.f.golf.length || x.f.golfRaw.length)) add(RC, x.c); } console.log('NOREG ' + JSON.stringify(RC));
for (const x of D.items.filter((x) => x.dy && Object.values(x.dy).some((v) => v && v.hotel && v.air && v.golf) && x.st === 'ok').slice(0, 12)) { const [m, v] = Object.entries(x.dy).find(([, v]) => v && v.hotel && v.air); console.log('HT ' + JSON.stringify([x.c, x.n, m, x.t.slice(0, 40), v.hotel.name, v.hotel.krw, v.hotel.tax, x.tot, v.air, v.golf])); }
for (const x of D.items.filter((x) => !x.dy && x.dw !== 'nogolf' && x.f && (x.f.golf.length || x.f.golfRaw.length))) console.log('NR ' + JSON.stringify([x.c, x.s, x.t.slice(0, 45), (x.f.golf || []).slice(0, 3), (x.f.golfRaw || []).slice(0, 2)]));
