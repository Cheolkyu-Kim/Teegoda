// prototype/real-template.html 에 합친 데이터(real-<날짜>.json)를 넣어 한 파일짜리 prototype/real.html 을 만듭니다.
// 사용법: node scripts/embed-data.mjs <real-날짜.json> [최대 상품 수=25]
import { readFile, writeFile } from 'node:fs/promises';
const [file, maxOffers = '25'] = process.argv.slice(2);
const data = JSON.parse(await readFile(file, 'utf8'));
for (const c of data.courses) { c.offers = c.offers.slice(0, Number(maxOffers)); delete c.lat; delete c.lng; delete c.image; }
const tpl = await readFile('prototype/real-template.html', 'utf8');
const json = JSON.stringify(data).replace(/</g, '\\u003c');
await writeFile('prototype/real.html', tpl.replace('/*DATA*/null', () => json));
console.log(`prototype/real.html: 골프장 ${data.courses.length}곳`);
