// Xotelo 커버리지 시험: 우리 호텔(한글 이름 → 영어 이름) 을 도시 목록에서 찾고, 1박(2인 1실) 요금을 받아요. 아고다 요금이 있는지도 세요.
import { readFileSync } from 'node:fs';
const H = JSON.parse(readFileSync(new URL('./hotels.json', import.meta.url)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\b(hotel|resort|and|the|spa|&|by)\b/g, ' ').replace(/\s+/g, ' ').trim();
const lists = {};
async function listOf(loc) { if (lists[loc]) return lists[loc]; const all = []; let off = 0, tot = 1;
  while (off < tot && off < 12000) { const r = await fetch(`https://data.xotelo.com/api/list?location_key=${loc}&offset=${off}&limit=100&sort=popularity`); const j = await r.json().catch(() => null); if (!j || !j.result) { console.log('LISTERR ' + loc + ' ' + off + ' ' + JSON.stringify(j && j.error)); break; }
    tot = j.result.total_count; all.push(...j.result.list.map((h) => ({ name: h.name, key: h.key, url: h.url }))); off += 100; await sleep(250); }
  console.log('LIST ' + loc + ' ' + all.length + '/' + tot + ' ' + (all[0] ? all[0].url.split('-Reviews-')[1] : ''));
  return (lists[loc] = all); }
let found = 0, priced = 0, agoda = 0; const out = [];
for (const [c, ko, en, loc] of H) {
  const L = await listOf(loc); const q = norm(en).split(' ');
  const cand = L.map((h) => { const n = norm(h.name); const hit = q.filter((w) => n.split(' ').includes(w)).length; return [hit / q.length, h]; }).filter((x) => x[0] >= 0.99).slice(0, 3);
  if (!cand.length) { console.log('NOFIND ' + ko + ' | ' + en); out.push([ko, null]); continue; }
  found++; const h = cand[0][1];
  const r2 = await fetch(`https://data.xotelo.com/api/rates?hotel_key=${h.key}&chk_in=2027-01-15&chk_out=2027-01-16&currency=USD&adults=2`); const j2 = await r2.json().catch(() => null);
  const rates = (j2 && j2.result && j2.result.rates) || []; if (rates.length) priced++; const ag = rates.find((r) => r.code === 'Agoda'); if (ag) agoda++;
  console.log('HIT ' + ko + ' → ' + h.name + ' (' + cand.length + '후보) rates ' + rates.length + ' min ' + (rates.length ? Math.min(...rates.map((r) => r.rate)) : '-') + ' agoda ' + (ag ? ag.rate : '-') + ' ' + h.url.split('-Reviews-')[1]);
  await sleep(300);
}
console.log('SUM total ' + H.length + ' found ' + found + ' priced ' + priced + ' agoda ' + agoda);
