// 라이브 teegoda.com 확인(로그만): 여러 코스 골프장이 한 카드인지.
const url = 'https://teegoda.com/days/real-2026-12-12.json?t=' + Date.now();
const r = await fetch(url); console.log(url, r.status);
const d = await r.json();
const cs = d.courses || d.c || Object.values(d).find(Array.isArray) || [];
console.log('cards', cs.length);
for (const q of ['Mission Hills', 'Lake Malaren', 'Royal Melbourne', '13th Beach', 'Moonah', 'Burapha']) {
  const hit = cs.filter((c) => (c.nameEn || '').includes(q));
  for (const c of hit) console.log(q, '|', c.name, '|', c.nameEn, '| subs:', [...new Set((c.offers || []).map((o) => o.sub).filter(Boolean))].join(' / '));
  if (!hit.length) console.log(q, 'none on 12/12');
}
