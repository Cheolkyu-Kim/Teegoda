// 누락 검사 결과(gap-check --out)와 fill-failed 의 '많이 못 받은 출처' 목록을 보고,
// daily.yml 의 only 로 다시 받을 수 있는 출처 이름(baigolf / golfsavers / accordia / directory)을 공백으로 출력합니다.
// 가까운 날짜 마감(참고)은 누락이 아니라 넣지 않아요. 다시 받을 수 없는 출처(일본·국내 날짜 작업 등)는 리포트에만 남아요.
// 사용법: node scripts/refill-sources.mjs <gap.json> [refill.txt]
import { readFile } from 'node:fs/promises';

const [gapFile, refillFile] = process.argv.slice(2);
const srcs = [];
try { srcs.push(...(JSON.parse(await readFile(gapFile, 'utf8')).issues || []).map((i) => i.src)); } catch {}
try { srcs.push(...(await readFile(refillFile, 'utf8')).split(/\s+/)); } catch {}
const MAP = [[/^golfsavers/, 'golfsavers'], [/^baigolf/, 'baigolf'], [/^accordia/, 'accordia'], [/^(greenlight|jalan|doubleeagle)/, 'directory']];
const out = new Set();
for (const s of srcs) for (const [re, name] of MAP) if (s && re.test(s)) out.add(name);
console.log([...out].join(' '));
