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
