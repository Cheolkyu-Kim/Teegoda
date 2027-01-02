// Xotelo: 나라 목록(최대 3000)에서 도시 코드(gXXXX)를 모으고, 호텔마다 도시 힌트에 맞는 도시 목록까지 뒤져 이름을 맞춰요. 1/15 1박(2인 1실) 요금, 아고다 유무.
import { readFileSync } from 'node:fs';
const H = JSON.parse(readFileSync(new URL(process.argv[2] && process.argv[2] !== 'x' ? './' + process.argv[2] : './hotels.json', import.meta.url)));
const GEO = { 일본: ['g294232'], 태국: ['g293915'], 베트남: ['g293921'], 필리핀: ['g294245'], 말레이시아: ['g293951', 'g293937'], '인도네시아·싱가포르': ['g294225', 'g294262'], '괌·사이판': ['g60668', 'g60716'], 라오스: ['g293949'], 캄보디아: ['g293939'], 대만: ['g293910'], '중국·홍콩·마카오': ['g297404', 'g297415', 'g297407', 'g297405', 'g294211'] };
const KNOWN = { Singapore: 'g294265', Da_Nang: 'g298085', Ho_Chi_Minh: 'g293925', Phuket: 'g293920', Kagoshima: 'g298211', Miyazaki: 'g298221', Fukuoka: 'g298207', Kobe: 'g298562', Naha: 'g298224', Okinawa: 'g298224', Osaka: 'g298566', Tokyo: 'g298184', Guangzhou: 'g298555', Xiamen: 'g297407', Shenzhen: 'g297415', Taipei: 'g293913', Manila: 'g298573', Cebu: 'g294261', Clark: 'g1234564', Kota_Kinabalu: 'g298307', Bali: 'g294226', Brunei: 'g293937',  Bangkok: 'g293916', Pattaya: 'g293919', Chiang_Mai: 'g293917', Nha_Trang: 'g293928', Hanoi: 'g293924', Hue: 'g293926', Haikou: 'g297404' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\b(hotel|resort|and|the|spa|by|ihg|&)\b/g, ' ').replace(/\s+/g, ' ').trim();
const lists = {}; const geoName = {};
async function listOf(loc) { if (lists[loc]) return lists[loc]; const all = []; let off = 0, tot = 1;
  while (off < tot && off < 3000) { let j = null; for (let t = 0; t < 3 && !j; t++) { const r = await fetch(`https://data.xotelo.com/api/list?location_key=${loc}&offset=${off}&limit=100&sort=popularity`).catch(() => null); j = r && await r.json().catch(() => null); if (!j || !j.result) { j = null; await sleep(2000); } }
    if (!j) break; tot = j.result.total_count; for (const h of j.result.list) { all.push({ name: h.name, key: h.key, url: h.url }); const g = h.key.split('-')[0]; const nm = (h.url.split('-Reviews-')[1] || '').replace(/\.html$/, '').split('-').slice(1).join(' '); geoName[g] = geoName[g] || nm; } off += 100; await sleep(120); }
  return (lists[loc] = all); }
for (const gs of Object.values(GEO)) for (const g of gs) await listOf(g);
console.log('GEOS ' + Object.keys(geoName).length);
let found = 0, priced = 0, agoda = 0; const out = [];
const ONLY = new Set(process.argv[2] && process.argv[2] !== 'x' ? [] : []);
for (const [c, ko, en, hint] of H) {
  let geos = [...(GEO[c] || [])];
  if (hint) { if (KNOWN[hint]) geos.push(KNOWN[hint]); for (const [g, nm] of Object.entries(geoName)) if (nm.replace(/ /g, '_').toLowerCase().includes(hint.toLowerCase())) geos.push(g); }
  geos = [...new Set(geos)];
  const L = []; for (const g of geos) L.push(...await listOf(g));
  const q = norm(en).split(' ');
  const seen = new Set(); const cand = L.filter((h) => { if (seen.has(h.key)) return false; seen.add(h.key); const n = norm(h.name).split(' '); return q.every((w) => n.includes(w)); });
  if (hint) { cand.sort((a, b) => (b.url.toLowerCase().includes(hint.toLowerCase()) ? 1 : 0) - (a.url.toLowerCase().includes(hint.toLowerCase()) ? 1 : 0)); }
  cand.sort((a, b) => (norm(b.name) === norm(en) ? 1 : 0) - (norm(a.name) === norm(en) ? 1 : 0));
  if (!cand.length) { console.log('NOFIND ' + c + ' | ' + ko + ' | ' + en + ' | ' + hint + ' geos ' + geos.length); out.push({ c, ko, en, key: null }); continue; }
  found++; const h = cand[0];
  const r2 = await fetch(`https://data.xotelo.com/api/rates?hotel_key=${h.key}&chk_in=2027-01-15&chk_out=2027-01-16&currency=USD&adults=2`); const j2 = await r2.json().catch(() => null);
  const rates = (j2 && j2.result && j2.result.rates) || []; if (rates.length) priced++; const ag = rates.find((r) => r.code === 'Agoda'); if (ag) agoda++;
  out.push({ c, ko, en, key: h.key, name: h.name, url: h.url, n: cand.length, alt: cand.slice(1, 4).map((x) => x.name), rates: rates.length, min: rates.length ? Math.min(...rates.map((r) => r.rate)) : null, agoda: ag ? ag.rate : null });
  console.log('HIT ' + c + ' | ' + ko + ' → ' + h.name + ' [' + (h.url.split('-Reviews-')[1] || '').slice(0, 70) + '] (' + cand.length + ': ' + cand.slice(1, 3).map((x) => x.name).join(' / ') + ') rates ' + rates.length + ' agoda ' + (ag ? ag.rate : '-'));
  await sleep(150);
}
console.log('SUM total ' + H.length + ' found ' + found + ' priced ' + priced + ' agoda ' + agoda);
console.log('JSON ' + JSON.stringify(out));
