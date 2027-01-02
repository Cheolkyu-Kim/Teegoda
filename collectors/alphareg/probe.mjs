// 지역 연결 안 된 상품 제목 + 골프장 지역 이름 목록. 키는 출력 안 함.
const K = process.env.CALC_ALPHA_KEY || '';
const B = `https://live.teegoda.com/a/${K}/`;
const h = await (await fetch(B + 'list.html')).text();
const i0 = h.indexOf('const D='); const D = JSON.parse(h.slice(i0 + 8, h.indexOf(';\n', i0)));
for (const x of D.items.filter((x) => !x.dy)) console.log('T ' + JSON.stringify([x.c, x.s, x.t.slice(0, 60), (x.f && x.f.golf || []).slice(0, 4)]));
for (const p of ['calc/prices.json', 'prices.json']) {
  const r = await fetch(B + p); console.log('P', p, r.status); if (!r.ok) continue;
  const I = await r.json(); const a = {};
  for (const c of I.courses || []) { if (['KR', 'TH', 'VN'].includes(c.country)) continue; const k = c.country + '|' + c.area + '|' + (c.sub || ''); a[k] = (a[k] || 0) + 1; }
  for (const [k, n] of Object.entries(a).sort()) console.log('A ' + k + ' ' + n);
  break;
}
