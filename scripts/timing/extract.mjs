// 예약 시점 분석용: 한 번의 수집(collection date)으로 만든 days/real-*.json 에서
// 골프장 × 예약처마다 그 티 날짜의 최저가·티타임 수·특가 수를 뽑아 한 줄씩 씁니다(JSON lines).
// 사용법: node scripts/timing/extract.mjs <days 폴더> <수집 날짜 YYYY-MM-DD> >> out.jsonl
import { readdir, readFile } from 'node:fs/promises';
const [dir, cdate] = process.argv.slice(2);
for (const f of (await readdir(dir)).filter((x) => /^real-\d{4}-\d\d-\d\d\.json$/.test(x)).sort()) {
  const d = JSON.parse(await readFile(`${dir}/${f}`, 'utf8'));
  for (const c of d.courses || []) {
    const by = new Map();
    for (const o of c.offers || []) {
      if (!(o.price > 0)) continue;
      if (o.guest) continue; // 숙박객 전용 플랜은 예약 타이밍 분석에서 뺍니다
      const nine = /9\s*홀(?!\s*[Xx×]\s*2)|9H\b|ハーフ|9ホール/.test(`${o.layout || ''} ${o.plan || ''} ${o.round || ''}`);
      if (nine) continue;
      const k = o.site;
      if (!by.has(k)) by.set(k, { s: k, cur: o.cur, p: [], t: new Set(), deal: 0, dmin: null, sl: {}, sn: {} });
      const g = by.get(k);
      g.p.push(o.price);
      if (o.time) g.t.add(String(o.time).split(',')[0]);
      const m = String(o.time || '').match(/^(\d\d):(\d\d)/);
      if (m) { const H = +m[1]; const sl = H < 7 ? 'd' : H < 11 ? 'm' : H < (c.country === 'KR' ? 16 : 14) ? 'a' : 't';
        g.sl[sl] = Math.min(g.sl[sl] ?? Infinity, o.price); g.sn[sl] = (g.sn[sl] || 0) + 1; }
      if (/특가/.test(o.note || '') || o.list > o.price) { g.deal++; g.dmin = Math.min(g.dmin ?? Infinity, o.price); }
    }
    for (const g of by.values()) {
      const v = g.p.sort((a, b) => a - b);
      process.stdout.write(JSON.stringify({ c: cdate, p: d.date, id: c.id, co: c.country, a: c.area, n: c.name, s: g.s, cur: g.cur, min: v[0], med: v[v.length >> 1], k: v.length, t: g.t.size, deal: g.deal, dmin: g.dmin, sl: g.sl, sn: g.sn }) + '\n');
    }
  }
}
