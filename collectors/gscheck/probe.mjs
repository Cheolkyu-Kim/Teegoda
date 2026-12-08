// 임시 확인: 골프세이버스(태국)·골프딕·바이골프·골프T 하루치를 실제로 받아 가공한 뒤, 태국 지역별로 골프세이버스가 어디에 붙는지 봅니다.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const d = process.argv[2] || '2026-12-12';
const run = (c) => { try { execSync(c, { stdio: 'inherit', timeout: 6 * 60000 }); } catch (e) { console.log('실패:', c, e.message.slice(0, 100)); } };
run(`node collectors/golfsavers/fetch.mjs --date ${d} --country TH --delay 700`);
run(`node collectors/golfdigg/fetch.mjs --date ${d} --delay 700`);
run(`node scripts/build-prototype-data.mjs --date ${d} --in data --out days`);
run(`node scripts/embed-data.mjs --max-offers 30 --split /tmp/site days/real-${d}.json`);
const f = JSON.parse(readFileSync(`/tmp/site/days/real-${d}.json`, 'utf8'));
const C = f.courses.filter((c) => c.country === 'TH');
const by = {};
for (const c of C) { const a = c.area; by[a] ||= { n: 0, gs: 0, both: 0 }; by[a].n++; const s = new Set(c.offers.map((o) => o.site)); if (s.has('골프세이버스')) { by[a].gs++; if (s.size > 1) by[a].both++; } }
console.log('태국 지역별 골프장 / 골프세이버스 있는 곳 / 다른 예약처와 묶인 곳');
for (const [a, v] of Object.entries(by).sort((x, y) => y[1].n - x[1].n)) console.log('AREA', a, v.n, v.gs, v.both);
console.log('EX', C.filter((c) => c.offers.some((o) => o.site === '골프세이버스')).slice(0, 10).map((c) => `${c.name} [${[...new Set(c.offers.map((o) => o.site))].join(',')}]`).join(' | '));
