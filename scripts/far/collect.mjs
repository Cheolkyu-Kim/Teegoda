// 예약처 하나의 먼 날짜를 받습니다(결과는 data/). 사용법: D="2027-02-01 2027-02-02" node scripts/far/collect.mjs <예약처>
import { spawnSync } from 'node:child_process';
import { SOURCES } from './sources.mjs';
const s = SOURCES[process.argv[2]];
if (!s || !process.env.D) { console.error('예약처 이름과 D(날짜들)가 필요합니다.'); process.exit(1); }
process.exit(spawnSync('bash', ['-c', s.cmd], { stdio: 'inherit' }).status ?? 1);
