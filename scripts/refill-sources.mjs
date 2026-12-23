// 누락 검사 결과(gap-check --out)와 fill-failed 의 '많이 못 받은 출처' 목록을 보고,
// daily.yml 의 only 로 다시 받을 수 있는 출처 이름(baigolf / golfsavers / directory)을 공백으로 출력합니다.
// 가까운 날짜 마감(참고)은 누락이 아니라 넣지 않아요. 다시 받을 수 없는 출처(일본·국내 날짜 작업 등)는 리포트에만 남아요.
// 사용법: node scripts/refill-sources.mjs <gap.json> [refill.txt] [data 폴더]
import { readFile, readdir } from 'node:fs/promises';

const [gapFile, refillFile] = process.argv.slice(2);
const srcs = [];
try { srcs.push(...(JSON.parse(await readFile(gapFile, 'utf8')).issues || []).map((i) => i.src)); } catch {}
try { srcs.push(...(await readFile(refillFile, 'utf8')).split(/\s+/)); } catch {}
const MAP = [[/^golfsavers/, 'golfsavers'], [/^baigolf/, 'baigolf'], [/^(greenlight|golface|jalan|doubleeagle)/, 'directory']];
const out = new Set();
for (const s of srcs) for (const [re, name] of MAP) if (s && re.test(s)) out.add(name);
// 바이골프가 이번 수집에서 차단(403)으로 멈췄으면 같은 날 다시 묻지 않아요. 새 작업은 다른 주소에서 돌아서, 거절을 다른 주소로 되묻는 셈이에요.
// (2026-12-23: 묶음 하나가 첫 요청부터 403 → 자동 다시 받기에서도 다른 묶음이 403)
const dataDir = process.argv[4] || 'data';
try { if ((await readdir(dataDir)).some((f) => /^baigolf-blocked/.test(f))) { out.delete('baigolf'); console.error('바이골프는 차단돼 오늘은 다시 묻지 않아요'); } } catch {}
console.log([...out].join(' '));
