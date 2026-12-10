// 라이브 teegoda.com 의 12/12 바나힐스 가격 확인(로그만).
const url = 'https://teegoda.com/days/real-2026-12-12.json?t=' + Date.now();
const r = await fetch(url); console.log(url, r.status, r.headers.get('last-modified'), r.headers.get('age'));
const t = await r.text();
const i = t.indexOf('"Ba Na Hills Golf Club"'); if (i < 0) { console.log('no Ba Na', t.slice(0, 300)); process.exit(0); }
const j = t.lastIndexOf('{"id"', i); const c = t.slice(j, t.indexOf('{"id"', i));
const by = {}; for (const m of c.matchAll(/"site":"([^"]+)","time":"([^"]+)","price":(\d+)/g)) (by[m[1]] ??= []).push(+m[3]);
for (const [k, v] of Object.entries(by)) console.log(k, v.length, [...new Set(v)].join(','));
