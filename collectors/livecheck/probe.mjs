// 실제 사이트(teegoda.com)의 날짜 데이터에서 대한민국 카드 위치 표기를 확인합니다.
const base = 'https://teegoda.com/days/';
const idx = await (await fetch(base + 'index.json', { cache: 'no-store' })).json().catch((e) => ({ err: String(e) }));
console.log('LIVE index', JSON.stringify(idx).slice(0, 200));
const d = '2026-12-10';
const r = await fetch(base + `real-${d}.json`, { cache: 'no-store' });
console.log('LIVE status', r.status);
const j = await r.json();
const kr = (j.courses || []).filter((c) => c.country === 'KR');
const withCity = kr.filter((c) => c.city);
console.log('LIVE KR', kr.length, 'city', withCity.length);
console.log('LIVE names', ['신안CC','신안오렌지','클럽72','클럽72-오션','수원CC','올데이','로얄포레','글렌로스 (9홀)'].map((n) => n + ':' + kr.filter((x) => x.name === n).length).join(' '));
for (const n of ['신안CC', '수원CC', '죽향CC']) { const c = kr.find((x) => x.name === n); console.log('LIVE', n, c && c.area); }
// 가격 기준(캐디·카트 포함) 확인: 판야 인드라 12/13, 해외 nb·kt 개수, 페이지에 basisNote 포함 여부
{
  const j2 = await (await fetch(base + 'real-2026-12-13.json', { cache: 'no-store' })).json();
  const ov = (j2.courses || []).filter((c) => c.country !== 'KR' && c.country !== 'JP');
  const os = ov.flatMap((c) => c.offers || []);
  console.log('LIVE basis offers', os.length, 'nb', os.filter((o) => o.nb).length, 'kt', os.filter((o) => o.kt).length, 'ct', os.filter((o) => o.ct).length);
  const p = ov.find((c) => /Panya Indra/i.test(c.name + ' ' + (c.nameEn || '')));
  console.log('LIVE panya', p && JSON.stringify(p.offers.filter((o) => o.site === '골프세이버스').map((o) => ({ p: o.price, tot: o.tot, xk: o.xk, kt: o.kt, t: o.time }))));
  const html = await (await fetch('https://teegoda.com/', { cache: 'no-store' })).text();
  console.log('LIVE html basisNote', html.includes('function basisNote'), 'lgo', html.includes('class="lgo"'), 'td.lk', html.includes('td.lk'));
  const ko = (j2.courses || []).filter((c) => c.country === 'KR');
  console.log('LIVE names2', ['세이지우드 여수경도', '포레스트힐CC', '푸른솔GC 포천', '여수경도'].map((n) => n + ':' + ko.filter((x) => x.name === n).length).join(' '));
}
