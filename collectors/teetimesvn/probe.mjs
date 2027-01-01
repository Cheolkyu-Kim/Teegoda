// 시험 실행(끝나면 지움)
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
console.log(execFileSync('node', ['collectors/teetimesvn/fetch.mjs', '--dates', process.argv[2].replace(/,/g, ' '), '--raw', '/tmp/raw.json'], { encoding: 'utf8', maxBuffer: 1e8 }));
const b = gzipSync(readFileSync('/tmp/raw.json')).toString('base64'); for (let i = 0; i < b.length; i += 4000) console.log('B64 ' + b.slice(i, i + 4000));
