// collectors/packages/fetch.mjs 시험 실행(로그만).
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
if (process.argv[2]) process.env.PKG_ONLY = process.argv[2];
process.argv[2] = '/tmp/packages.json';
await import('../packages/fetch.mjs');
const j = JSON.parse(readFileSync('/tmp/packages.json', 'utf8'));
for (const s of Object.keys(j.sellers)) { const xs = j.items.filter((x) => x.seller === s); console.log(`\n== ${s} ${xs.length}`); for (const x of xs.slice(0, 6)) console.log(' ', JSON.stringify(x)); const bad = xs.filter((x) => !x.price || !x.nights || x.country === '기타'); console.log('  가격·박수 없음/기타', bad.length, bad.slice(0, 3).map((x) => `${x.title.slice(0, 50)}|${x.price}|${x.nights}|${x.country}`).join(' ## ')); }
