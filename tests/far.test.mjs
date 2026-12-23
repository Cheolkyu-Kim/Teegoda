// 먼 날짜(31일 이후) 수집: 날짜 고르기와 보관함 합치기 규칙
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pickDates } from '../scripts/far/plan.mjs';
import { merge } from '../scripts/far/merge.mjs';
import { NEAR, SOURCES, addDays, kstToday } from '../scripts/far/sources.mjs';

const DAY = 864e5, t0 = Date.parse('2026-12-22T03:00:00Z');
// 1) 날마다 1/7씩 고르면 7일 뒤 모든 날짜를 한 번씩 받고, 그 뒤 어떤 날짜도 7일 넘게 묵지 않는다
{
  const done = {};
  for (let i = 0; i < 30; i++) {
    const now = t0 + i * DAY, today = kstToday(now), got = pickDates(done, 90, today);
    assert.equal(got.length, Math.ceil(60 / 7));
    assert.ok(got.every((d) => d >= addDays(today, NEAR) && d < addDays(today, 90)));
    for (const d of got) done[d] = { at: new Date(now).toISOString() };
    if (i >= 7) for (let k = NEAR; k < 89; k++) { const d = addDays(today, k); assert.ok(done[d] && now - Date.parse(done[d].at) <= 7 * DAY, `${today}: ${d}`); }
  }
  // 같은 날 다시 돌리면 오늘 받은 날짜는 빼고 이어서 받는다
  const today = kstToday(t0), a = pickDates({}, 90, today), m = Object.fromEntries(a.map((d) => [d, { at: new Date(t0).toISOString() }]));
  assert.equal(pickDates(m, 90, today).filter((d) => a.includes(d)).length, 0);
  assert.equal(pickDates({}, 90, today, { all: true }).length, 60);
  assert.equal(pickDates(m, 90, today, { all: true }).length, 60 - a.length);
}
// 2) 보관함: 저장·급감 때 한 번 유지·빈 날짜·오래된 가격 정리
{
  const T = await mkdtemp(path.join(tmpdir(), 'far-test-')), store = `${T}/s`;
  await mkdir(store);
  const rows = (n) => JSON.stringify(Array.from({ length: n }, (_, i) => ({ source: 'golft', courseId: i, price: 100, fetchedAt: 'x' })));
  const d = '2027-02-10', e = '2027-02-11', gz = `${store}/far/${d}/golft-${d}.json.gz`;
  const put = async (name, now, files) => { const dir = `${T}/${name}`; await mkdir(dir); for (const [f, v] of Object.entries(files)) await writeFile(`${dir}/${f}`, v); return merge(store, dir, now); };
  const size = async () => JSON.parse(gunzipSync(await readFile(gz))).length;
  let r = await put('a', t0, { [`golft-${d}.json`]: rows(20), [`golft-${e}.json`]: '[]' });
  assert.equal(r.index.golft[d].n, 20);
  assert.ok(!('fetchedAt' in JSON.parse(gunzipSync(await readFile(gz)))[0]));
  assert.ok(!existsSync(`${store}/far/${e}/golft-${e}.json.gz`));
  assert.equal(Math.round((t0 - Date.parse(r.index.golft[e].at)) / DAY), 4); // 빈 날짜는 3일 뒤 다시 볼 차례
  r = await put('b', t0 + 7 * DAY, { [`golft-${d}.json`]: rows(3) });
  assert.equal(await size(), 20); // 갑자기 줄면 한 번은 지난 가격 유지
  assert.equal(r.index.golft[d].at, new Date(t0).toISOString());
  r = await put('c', t0 + 8 * DAY, { [`golft-${d}.json`]: rows(3) });
  assert.equal(await size(), 3); // 두 번 이어지면 받아들임
  assert.ok(!r.index.golft[d].miss);
  await put('x', t0 + 17 * DAY, {}); // 2027-01-08: 아직 33일 뒤
  assert.ok(existsSync(gz));
  r = await put('y', t0 + 30 * DAY, {}); // 매일 수집 범위로 들어옴 → 지움
  assert.ok(!existsSync(gz) && !r.index.golft[d]);
  await put('z1', t0, { 'accordia-2027-04-01.json': rows(12) });
  r = await put('z2', t0 + 22 * DAY, {});
  assert.ok(!r.index.accordia['2027-04-01']); // 21일 넘게 못 받은 가격은 뺌
}
// 3) 바이골프: 0개면 못 받은 것 → 기록하지 않아 다음 날 맨 앞에서 다시 받고, 지난 가격은 그대로 둔다. 차단되면 남은 날짜는 묻지 않는다
{
  const T = await mkdtemp(path.join(tmpdir(), 'far-bg-')), store = `${T}/s`, d = '2027-02-03', e = '2027-02-04';
  await mkdir(store); await mkdir(`${T}/a`); await mkdir(`${T}/b`);
  await writeFile(`${store}/far-index.json`, JSON.stringify({ baigolf: { [d]: { at: new Date(t0).toISOString(), n: 0, r: 0 } } }));
  await writeFile(`${T}/a/baigolf-${d}.json`, '[]');
  await writeFile(`${T}/a/baigolf-${e}.json`, JSON.stringify([{ courseId: 1, price: 1 }]));
  let r = await merge(store, `${T}/a`, t0);
  assert.ok(!r.index.baigolf[d] && r.index.baigolf[e].n === 1 && r.log.some((l) => l.includes(d)));
  await writeFile(`${T}/b/baigolf-${e}.json`, '[]');
  r = await merge(store, `${T}/b`, t0 + DAY);
  assert.equal(r.index.baigolf[e].n, 1);
  assert.ok(existsSync(`${store}/far/${e}/baigolf-${e}.json.gz`));
  const sh = SOURCES.baigolf.cmd.replace(/node \S+ --date \$d/, 'f $d');
  const out = spawnSync('bash', ['-c', `f() { echo "got $1"; [ $1 = 2 ] && return 3; [ $1 = 1 ] && return 1; return 0; }; ${sh}`], { env: { ...process.env, D: '1 2 3' } });
  assert.equal(out.status, 0);
  assert.deepEqual(String(out.stdout).match(/got \d/g), ['got 1', 'got 2']);
}
console.log('먼 날짜 규칙 통과');
