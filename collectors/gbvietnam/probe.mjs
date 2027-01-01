// 시험 실행(끝나면 지움)
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const ds = process.argv[2].split(',');
console.log(execFileSync('node', ['collectors/gbvietnam/fetch.mjs', '--dates', ds.join(' ')], { encoding: 'utf8' }));
console.log('B64 ' + (await import('node:zlib')).gzipSync(JSON.stringify(Object.fromEntries(ds.map((d) => { try { return [d, JSON.parse(readFileSync(`data/gbvietnam-${d}.json`))]; } catch { return [d, null]; } })))).toString('base64'));
