// Xotelo: 나라 단위 호텔 목록을 받아 우리 호텔(영어 이름)과 맞추고, 1/15 1박(2인 1실) 요금과 아고다 요금 유무를 세요.
import { readFileSync, writeFileSync } from 'node:fs';
const H = JSON.parse(readFileSync(new URL('./hotels.json', import.meta.url)));
const GEO = { 일본: ['g294232'], 태국: ['g293915'], 베트남: ['g293921'], 필리핀: ['g294245'], 말레이시아: ['g293951'], '인도네시아·싱가포르': ['g294225', 'g294262'], '괌·사이판': ['g60668', 'g60716'], 라오스: ['g293949'], 캄보디아: ['g293939'], 대만: ['g293910'], '중국·홍콩·마카오': ['g297404', 'g297415', 'g297407'] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\b(hotel|resort|and|the|spa|by|ihg|&)\b/g, ' ').replace(/\s+/g, ' ').trim();
const lists = {};
async function listOf(loc) { if (lists[loc]) return lists[loc]; const all = []; let off = 0, tot = 1;
  while (off < tot && off < 120000) { let j = null; for (let t = 0; t < 3 && !j; t++) { const r = await fetch(`https://data.xotelo.com/api/list?location_key=${loc}&offset=${off}&limit=100&sort=popularity`).catch(() => null); j = r && await r.json().catch(() => null); if (!j || !j.result) { j = null; await sleep(2000); } }
    if (!j) { console.log('LISTERR ' + loc + ' ' + off); break; }
    tot = j.result.total_count; all.push(...j.result.list.map((h) => ({ name: h.name, key: h.key, url: h.url }))); off += 100; await sleep(150); }
  console.log('LIST ' + loc + ' ' + all.length + '/' + tot + ' ' + (all[0] ? all[0].url.split('-Reviews-')[1] : ''));
  return (lists[loc] = all); }
let found = 0, priced = 0, agoda = 0; const out = [];
for (const [c, ko, en] of H) {
  const L = (await Promise.all((GEO[c] || []).map(listOf))).flat(); const q = norm(en).split(' ');
  const cand = L.filter((h) => { const n = norm(h.name).split(' '); return q.every((w) => n.includes(w)); });
  if (!cand.length) { console.log('NOFIND ' + c + ' | ' + ko + ' | ' + en); out.push({ c, ko, en, key: null }); continue; }
  found++; const h = cand[0];
  const r2 = await fetch(`https://data.xotelo.com/api/rates?hotel_key=${h.key}&chk_in=2027-01-15&chk_out=2027-01-16&currency=USD&adults=2`); const j2 = await r2.json().catch(() => null);
  const rates = (j2 && j2.result && j2.result.rates) || []; if (rates.length) priced++; const ag = rates.find((r) => r.code === 'Agoda'); if (ag) agoda++;
  out.push({ c, ko, en, key: h.key, name: h.name, n: cand.length, alt: cand.slice(1, 4).map((x) => x.name), rates: rates.length, min: rates.length ? Math.min(...rates.map((r) => r.rate)) : null, agoda: ag ? ag.rate : null });
  console.log('HIT ' + c + ' | ' + ko + ' → ' + h.name + ' (' + cand.length + '후보: ' + cand.slice(1, 3).map((x) => x.name).join(' / ') + ') rates ' + rates.length + ' min ' + (rates.length ? Math.min(...rates.map((r) => r.rate)) : '-') + ' agoda ' + (ag ? ag.rate : '-'));
  await sleep(200);
}
console.log('SUM total ' + H.length + ' found ' + found + ' priced ' + priced + ' agoda ' + agoda);
console.log('JSON ' + JSON.stringify(out));
