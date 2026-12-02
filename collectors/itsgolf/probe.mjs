// 시험 실행: 수집기를 한 날짜로 돌리고 몇 건만 보여 줍니다.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const d = process.argv[2] || '2026-12-08';
execFileSync('node', ['collectors/itsgolf/fetch.mjs', '--date', d, '--max-pages', '25'], { stdio: 'inherit' });
const r = JSON.parse(readFileSync(`data/itsgolf-${d}.json`, 'utf8'));
console.log(JSON.stringify([r[0], r.find((x) => x.kind === 'join')], null, 1));
const by = {};
for (const x of r) by[`${x.list}/${x.joinType}`] = (by[`${x.list}/${x.joinType}`] || 0) + 1;
console.log(by, new Set(r.map((x) => x.courseName)).size, '곳');
