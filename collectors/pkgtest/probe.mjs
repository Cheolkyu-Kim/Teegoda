// collectors/packages/fetch.mjs 시험 실행(로그만).
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
if (process.argv[2]) process.env.PKG_ONLY = process.argv[2];
process.argv[2] = '/tmp/packages.json';
await import('../packages/fetch.mjs');
const j = JSON.parse(readFileSync('/tmp/packages.json', 'utf8'));
for (const s of Object.keys(j.sellers)) { const xs = j.items.filter((x) => x.seller === s); console.log(`\n== ${s} ${xs.length}`); for (const x of xs.slice(0, 6)) console.log(' ', JSON.stringify(x)); const bad = xs.filter((x) => !x.price || !x.nights || x.country === '기타'); console.log('  가격·박수 없음/기타', bad.length, bad.slice(0, 3).map((x) => `${x.title.slice(0, 50)}|${x.price}|${x.nights}|${x.country}`).join(' ## ')); }
// 현지 비용 읽기 결과(업체별 상태 수, 예시)
{ const { localTotal } = await import('../packages/localfee.mjs');
  const fx = { krw: { THB: 42, USD: 1450, CNY: 200, PHP: 25, VND: 0.055, JPY: 9.3, MYR: 330, TWD: 45 } };
  for (const s of Object.keys(j.sellers)) { const xs = j.items.filter((x) => x.seller === s); const st = {};
    for (const x of xs) { const L = 'fees' in x ? localTotal({ fees: x.fees, unpriced: x.unpriced || [] }, x.rounds, fx) : { state: 'unread' }; x._L = L; st[L.state] = (st[L.state] || 0) + 1; }
    console.log(`\n## 현지비용 ${s}`, JSON.stringify(st));
    for (const k of ['ok', 'partial', 'perRound', 'none', 'unknown']) for (const x of xs.filter((x) => x._L.state === k).slice(0, 2)) console.log(`  [${k}] ${x.country} ${x.title.slice(0, 50)} | ${x.price} | 라운드 ${JSON.stringify(x.rounds)} | ${x._L.krw ?? ''} | ${JSON.stringify((x.fees || []).map((f) => f.line))} 미확인 ${JSON.stringify(x.unpriced || [])}`);
  } }
