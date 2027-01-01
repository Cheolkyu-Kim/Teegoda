// 시험 실행: 수집기를 돌리고 결과를 압축해 로그로 내보냅니다.
import { spawnSync } from 'node:child_process'; import { readdirSync, readFileSync } from 'node:fs'; import { gzipSync } from 'node:zlib';
spawnSync('node', ['collectors/gogolf/fetch.mjs', '--dates', process.argv.slice(2).join(' '), '--delay', '1000'], { stdio: 'inherit' });
let i = 0; for (const f of readdirSync('data').filter((x) => /^gogolf-/.test(x))) { const t = readFileSync('data/' + f); console.log(`@@${i++} 200 ${f} ${gzipSync(t).toString('base64')}`); }
