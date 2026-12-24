// 공휴일·연말연시 표: 평소 가격(scripts/baseline.mjs)과 화면(prototype/real-template.html)이 같은 날을 '공휴일(ho)'로 보는지,
// 그리고 평소 가격이 오늘 다시 계산한 값보다 높게 잡히지 않는지 확인합니다.
// 실행: node tests/holidays.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { HOLI, dayType } from '../scripts/holidays.mjs';

const html = readFileSync(new URL('../prototype/real-template.html', import.meta.url), 'utf8');
const m = html.match(/const HOLI=(\{JP:\[[^\]]*\],KR:\[[^\]]*\]\});/);
assert.ok(m, '화면에 HOLI 표가 없어요');
assert.deepEqual(new Function(`return ${m[1]}`)(), HOLI, '화면과 scripts/holidays.mjs 의 공휴일 표가 달라요');

assert.equal(dayType('2026-12-30', 'JP'), 'ho'); // 일본 연말연시
assert.equal(dayType('2026-12-30', 'KR'), 'wd');
assert.equal(dayType('2026-12-25', 'KR'), 'ho'); // 성탄절
assert.equal(dayType('2026-12-25', 'JP'), 'wd');
assert.equal(dayType('2026-12-26', 'TH'), 'we'); // 토요일

// 평소 가격: 지난 기록이 비싸게 쌓여 있어도(예: 연말 가격이 평일에 섞였던 기록) 오늘 다시 계산한 값보다 높게 잡지 않아요.
const dir = mkdtempSync(`${tmpdir()}/bl-`), days = `${dir}/days`, out = `${dir}/out`; mkdirSync(days); mkdirSync(out);
const course = (price) => ({ id: 'jp-x', country: 'JP', offers: [{ site: '楽天GORA', price, cur: 'JPY', time: '08:00' }] });
for (const d of ['2027-03-01', '2027-03-02', '2027-03-03']) writeFileSync(`${days}/real-${d}.json`, JSON.stringify({ date: d, courses: [course(5000)] }));
writeFileSync(`${days}/real-2026-12-30.json`, JSON.stringify({ date: '2026-12-30', courses: [course(15000)] })); // 연말: 공휴일(ho) 쪽으로 가요
const old = Array.from({ length: 10 }, (_, i) => [`2026-12-${String(10 + i).padStart(2, '0')}`, 12000]);
writeFileSync(`${dir}/hist.json`, JSON.stringify({ h: { 'jp-x': { 'wd:m': old } }, l: { 'jp-x': { 'wd:m': old } }, cur: { 'jp-x': 'JPY' } }));
execFileSync('node', [new URL('../scripts/baseline.mjs', import.meta.url).pathname, days, `${dir}/hist.json`, out]);
const B = JSON.parse(readFileSync(`${out}/baseline.json`, 'utf8'));
assert.equal(B.u['jp-x']['wd:m'], 5000, '오늘 계산한 평일 평소 최저가(5,000)보다 높게 잡혔어요');
// 오늘 데이터에 그 시간대가 없으면(지난 기록만 있으면) 할인 판단에 쓰지 않아요(n=0).
writeFileSync(`${dir}/hist2.json`, JSON.stringify({ h: { 'jp-x': { 'wd:a': old } }, l: { 'jp-x': { 'wd:a': old } }, cur: { 'jp-x': 'JPY' } }));
execFileSync('node', [new URL('../scripts/baseline.mjs', import.meta.url).pathname, days, `${dir}/hist2.json`, out]);
assert.equal(JSON.parse(readFileSync(`${out}/baseline.json`, 'utf8')).n['jp-x']['wd:a'], 0);
console.log('공휴일 표·평소 가격 상한 통과');
