// 시험 실행: 인자를 그대로 넘겨 수집기를 돌리고 결과를 압축해 로그로 내보냅니다.
import { spawnSync } from 'node:child_process'; import { readdirSync, readFileSync } from 'node:fs'; import { gzipSync } from 'node:zlib';
const [dates, ...rest] = process.argv.slice(2);
spawnSync('node', ['collectors/golfres/fetch.mjs', '--dates', dates, '--delay', '1000', ...rest], { stdio: 'inherit' });
let i = 0; for (const f of readdirSync('data').filter((x) => /^golfres-/.test(x))) console.log(`@@${i++} 200 ${f} ${gzipSync(readFileSync('data/' + f)).toString('base64')}`);
