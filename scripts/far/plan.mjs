// 오늘 받을 먼 날짜를 예약처마다 고릅니다: 아직 한 번도 안 받은 날짜(가까운 것부터) → 받은 지 오래된 날짜 순으로 전체의 1/7.
// 하루 실패해도 그 날짜가 다음 날 맨 앞에 오니, 따로 다시 받지 않아도 메워져요.
// 사용법: node scripts/far/plan.mjs <far-index.json> [--all 1] [--only "gora baigolf"] [--max 13]
//   --max N: 예약처마다 많아야 N개 날짜.  --all 1: 1/7 이 아니라 7일 안에 안 받은 날짜를 모두(처음 채울 때).
// 출력: GitHub Actions matrix 용 JSON 배열 [{ src, part, dates }]
import { readFile } from 'node:fs/promises';
import { SOURCES, NEAR, CYCLE, kstToday, addDays } from './sources.mjs';

export function pickDates(done = {}, days, today, { all = false } = {}) {
  const dates = Array.from({ length: Math.max(0, days - NEAR) }, (_, i) => addDays(today, NEAR + i));
  const at = (d) => (done[d]?.at ? Date.parse(done[d].at) : 0);
  // 오늘 이미 받은 날짜는 다시 고르지 않아요. 같은 날 두 번 돌리면 그다음 날짜들을 이어서 받습니다.
  const from = Date.parse(`${today}T00:00:00+09:00`) - (all ? (CYCLE - 1) * 864e5 : 0);
  const old = dates.filter((d) => at(d) < from).sort((a, b) => at(a) - at(b) || (a < b ? -1 : 1));
  return all ? old : old.slice(0, Math.ceil(dates.length / CYCLE));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const opt = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] || '' : ''; };
  const index = JSON.parse(await readFile(process.argv[2], 'utf8').catch(() => '{}'));
  const only = opt('only').split(/\s+/).filter(Boolean);
  const today = kstToday(), out = [];
  for (const [src, s] of Object.entries(SOURCES)) {
    if (only.length && !only.includes(src)) continue;
    let dates = pickDates(index[src], s.days, today, { all: /^(1|true)$/.test(opt('all')) });
    if (Number(opt('max')) > 0) dates = dates.slice(0, Number(opt('max')));
    dates.sort();
    const n = Math.min(s.parts || 1, dates.length);
    for (let i = 0; i < n; i++) out.push({ src, part: i, dates: dates.filter((_, j) => j % n === i).join(' ') });
  }
  console.log(JSON.stringify(out));
}
