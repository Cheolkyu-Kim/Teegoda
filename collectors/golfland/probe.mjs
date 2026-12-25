import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
for (const d of ['2026-12-31', '2027-01-02', '2027-01-09']) {
  console.log(execFileSync('node', ['collectors/golfland/fetch.mjs', '--date', d, '--max-pages', '3'], { encoding: 'utf8' }).trim());
  console.log('RESULT', JSON.stringify(JSON.parse(readFileSync(`data/golfland-${d}.json`, 'utf8')).slice(0, 1).map((r) => [r.courseName, r.playDate, r.teeTime, r.priceKrw])));
}
