// 먼 날짜(31일 이후) 원본(far-data 브랜치)을 날짜별 화면 데이터로 만들어 <출력 폴더>에 넣습니다.
// 가까운 날짜 폴더(days)의 마지막 날짜 다음날부터만 만들어요(매일 수집 가격이 항상 먼저).
// 따로 둔 폴더라 할인 기준(baseline)·예약 타이밍·누락 검사에는 섞이지 않습니다. 실패해도 사이트는 가까운 날짜로 그대로 만들어요(종료 코드 늘 0).
// 사용법: node scripts/far/build.mjs <days 폴더> <출력 폴더(days-far)> [--store 이미 꺼내 둔 보관함 폴더]
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { mkdtemp, mkdir, readdir, readFile, writeFile, symlink } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import path from 'node:path';

const run = promisify(execFile);
const [near, out] = process.argv.slice(2);
try {
  await mkdir(out, { recursive: true });
  const T = await mkdtemp(path.join(tmpdir(), 'far-'));
  const si = process.argv.indexOf('--store');
  let store = si > 0 ? process.argv[si + 1] : null;
  if (!store) {
    store = `${T}/store`;
    await mkdir(store);
    execFileSync('git', ['fetch', '-q', '--depth', '1', 'origin', '+far-data:refs/remotes/origin/far-data']);
    execFileSync('bash', ['-c', 'git archive origin/far-data | tar -x -C "$1"', '_', store]);
  }
  const last = (await readdir(near)).map((f) => (f.match(/^real-(\d{4}-\d{2}-\d{2})\.json$/) || [])[1]).filter(Boolean).sort().at(-1);
  const dates = last ? (await readdir(`${store}/far`)).filter((d) => d > last).sort() : [];
  let bad = 0, made = 0;
  // 날짜 하나: 그 날짜 원본만 있는 폴더에서 만들어 빠르고, 메모리도 적게 씁니다.
  const one = async (d) => {
    const files = (await readdir(`${store}/far/${d}`)).filter((f) => f.endsWith('.gz'));
    if (!files.length) return;
    const w = `${T}/w/${d}`;
    await mkdir(w, { recursive: true });
    for (const f of files) await writeFile(`${w}/${f.slice(0, -3)}`, gunzipSync(await readFile(`${store}/far/${d}/${f}`)));
    // 그린라이트는 모든 날짜가 한 파일에 있어(매일 새로 받음) 먼 날짜도 거기서 함께 가져옵니다.
    if (existsSync('data/greenlight.json')) await symlink(path.resolve('data/greenlight.json'), `${w}/greenlight.json`);
    try { await run(process.execPath, ['scripts/build-prototype-data.mjs', '--date', d, '--in', w, '--out', out, '--fx', `${T}/fx.json`, '--far', '1'], { maxBuffer: 1e8 }); made++; } catch (e) { bad++; console.log(`${d} 만들기 실패: ${String(e.stderr || e.message).split('\n').filter(Boolean).slice(-1)[0]}`); }
  };
  if (dates.length) await one(dates.shift()); // 첫 날짜가 환율을 받아 두면 나머지는 그 값을 같이 써요
  await Promise.all(Array.from({ length: 4 }, async () => { while (dates.length) await one(dates.shift()); }));
  console.log(`먼 날짜 ${made}개 만듦(${last} 다음날부터)${bad ? ` · 실패 ${bad}개` : ''}`);
} catch (e) { console.log(`먼 날짜 없이 만들어요: ${e.message.split('\n')[0]}`); }
