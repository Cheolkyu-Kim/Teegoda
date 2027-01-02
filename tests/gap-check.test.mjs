import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const day = (i) => new Date(Date.now() + 9 * 3600e3 + i * 86400e3).toISOString().slice(0, 10);
const rows = (n) => JSON.stringify(Array.from({ length: n }, (_, i) => ({ courseId: i })));
// cur/prev: { 날짜 번호(오늘=0): 골프장 수 }, fresh: 새로 받은 날짜 번호
function run(cur, prev, fresh) {
  const dir = mkdtempSync(join(tmpdir(), 'gap-'));
  for (const [name, m] of [['cur', cur], ['prev', prev]]) {
    mkdirSync(join(dir, name));
    for (const [i, n] of Object.entries(m)) writeFileSync(join(dir, name, `baigolf-${day(+i)}.json`), rows(n));
  }
  writeFileSync(join(dir, 'cur', `other-${day(20)}.json`), rows(3)); // 같은 날짜를 받은 다른 출처
  writeFileSync(join(dir, 'fresh.txt'), fresh.map((i) => `baigolf-${day(i)}.json`).concat(`other-${day(20)}.json`).join('\n'));
  return execFileSync('node', ['scripts/gap-check.mjs', join(dir, 'cur'), join(dir, 'prev'), '--fresh', join(dir, 'fresh.txt')], { encoding: 'utf8', env: { ...process.env, GITHUB_STEP_SUMMARY: '' } });
}
const range = (a, b, n) => Object.fromEntries(Array.from({ length: b - a }, (_, i) => [a + i, n]));
const seq = (n) => Array.from({ length: n }, (_, i) => i);

test('다 새로 받았으면 누락 0건', () => {
  assert.match(run(range(0, 30, 50), range(0, 29, 50), seq(30)), /누락 의심 0건/);
});
test('내일 날짜를 못 받아 지난 것으로 채웠으면 알려요', () => {
  assert.match(run(range(0, 30, 50), range(0, 29, 50), seq(30).filter((i) => i !== 1)), /새로 못 받음\(지난 것 유지\)\] baigolf · 파일 1개/);
});
test('내일이 마감으로 빈 건 누락이 아니에요', () => {
  assert.match(run({ ...range(0, 30, 50), 1: 0 }, range(0, 29, 50), seq(30).filter((i) => i !== 1)), /누락 의심 0건/);
});
test('새로 들어온 마지막 날짜만 비면 알려요(빈 파일·파일 없음 모두)', () => {
  assert.match(run({ ...range(0, 30, 50), 29: 0 }, range(0, 29, 50), seq(29)), new RegExp(`일부 날짜만 비어 있음\\] baigolf · 날짜 1개 · ${day(29)}`));
  const gone = range(0, 30, 50); delete gone[20];
  assert.match(run(gone, range(0, 20, 50), seq(30)), new RegExp(`일부 날짜만 비어 있음\\] baigolf · 날짜 1개`));
});
test('한국어 이름만 오는 여행사의 새 골프장이 정식 이름에 안 이어지면 알려요', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gap-'));
  for (const n of ['cur', 'prev']) { mkdirSync(join(dir, n)); writeFileSync(join(dir, n, `bluemango-${day(9)}.json`), JSON.stringify([{ courseId: 'TC34931873', courseName: '치찬 골프 리조트' }, { courseId: 'TC0', courseName: '새 골프장' }, { country: 'TH', courseId: 'TC1', courseName: 'Katathong Golf Resort' }, { country: 'TH', courseId: 'TC2', courseName: 'Brand New Links' }])); }
  const out = execFileSync('node', ['scripts/gap-check.mjs', join(dir, 'cur'), join(dir, 'prev')], { encoding: 'utf8', env: { ...process.env, GITHUB_STEP_SUMMARY: '' } });
  assert.match(out, /골프장 이름 연결 안 됨\] bluemango · 2곳: 새 골프장\(TC0\), Brand New Links\(TC2\)/);
});
