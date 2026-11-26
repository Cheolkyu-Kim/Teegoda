// prototype/real-template.html 에 합친 데이터(real-<날짜>.json, 여러 개 가능)를 넣어 한 파일짜리 prototype/real.html 을 만듭니다.
// 사용법: node scripts/embed-data.mjs [--max-offers 25] real-2026-12-05.json [real-2026-12-06.json ...]
import { readFile, writeFile } from 'node:fs/promises';
const argv = process.argv.slice(2);
let maxOffers = 25;
const i = argv.indexOf('--max-offers');
if (i >= 0) { maxOffers = Number(argv[i + 1]); argv.splice(i, 2); }
const days = [];
for (const file of argv) {
  const data = JSON.parse(await readFile(file, 'utf8'));
  for (const c of data.courses) {
    c.offers = c.offers.filter((o) => o.price > 0).slice(0, maxOffers);
    c.minPrice = c.offers[0]?.price ?? null;
    delete c.lat; delete c.lng; delete c.image;
  }
  data.courses = data.courses.filter((c) => c.offers.length);
  days.push(data);
}
days.sort((a, b) => (a.date < b.date ? -1 : 1));
const tpl = await readFile('prototype/real-template.html', 'utf8');
const json = JSON.stringify({ days }).replace(/</g, '\\u003c');
await writeFile('prototype/real.html', tpl.replace('/*DATA*/null', () => json));
console.log(`prototype/real.html: ${days.map((d) => `${d.date} ${d.courses.length}곳`).join(', ')}`);
