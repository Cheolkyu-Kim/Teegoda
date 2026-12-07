// 지역 이름 회귀 테스트: 지명 정리를 바꿀 때 일본 대표 도시·중국 표기·싱가포르 통일이 다시 빠지지 않게 막습니다.
// 실행: node tests/area-names.test.mjs  (PR 마다 .github/workflows/tests.yml 에서도 돌아요)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { PREF_KO, jpAreaWithCity } from '../scripts/jp-ko.mjs';

// 1) 모든 도도부현: 한국어 이름만 와도 대표 도시가 붙어야 함
for (const [ja, [ko, city]] of Object.entries(PREF_KO)) {
  assert.equal(jpAreaWithCity(ko), `${ko} (${city})`, ko);
  assert.equal(jpAreaWithCity(ja), `${ko} (${city})`, ja);
}
assert.equal(jpAreaWithCity('치바현'), jpAreaWithCity('지바현'));

// 2) 실제 빌드: 출처별로 들어온 지역 이름이 최종 데이터에서 어떻게 나오는지
const dir = mkdtempSync(path.join(tmpdir(), 'area-'));
const D = '2026-12-09';
const row = (o) => ({ playDate: D, reserveUrl: 'https://example.com', ...o });
writeFileSync(path.join(dir, 'rows.json'), JSON.stringify([
  row({ source: 'baigolf', country: 'JP', region: '효고현', courseId: '1', courseName: '테스트 효고', price: 10000, currency: 'JPY' }),
  row({ source: 'baigolf', country: 'JP', region: '치바현', courseId: '2', courseName: '테스트 치바', price: 10000, currency: 'JPY' }),
  row({ source: 'baigolf', country: 'CN', region: '상해', courseId: '3', courseName: '테스트 상해', price: 500, currency: 'CNY' }),
  row({ source: 'baigolf', country: 'HK', region: '홍콩', courseId: '4', courseName: '테스트 홍콩', price: 900, currency: 'HKD' }),
  row({ source: 'baigolf', country: 'SG', region: '싱가폴', courseId: '5', courseName: '테스트 싱가포르', price: 200, currency: 'SGD' }),
]));
execFileSync('node', [new URL('../scripts/build-prototype-data.mjs', import.meta.url).pathname, '--date', D, '--in', dir, '--out', dir], { stdio: 'ignore' });
const out = JSON.parse(readFileSync(path.join(dir, `real-${D}.json`), 'utf8')).courses;
const areaOf = (name) => out.find((c) => c.name === name)?.area;
assert.equal(areaOf('테스트 효고'), '효고현 (고베·오사카 근교)');
assert.match(areaOf('테스트 치바'), /^지바현 \(/);
assert.equal(areaOf('테스트 상해'), '중국 > 상하이(상해) Shanghai');
assert.equal(areaOf('테스트 홍콩'), '중국 > 홍콩 Hong Kong');
assert.equal(out.find((c) => c.name === '테스트 홍콩').country, 'CN');
assert.equal(areaOf('테스트 싱가포르'), '싱가포르 > 싱가포르');
for (const c of out.filter((c) => c.country === 'JP')) assert.ok(c.area.includes('('), `일본 지역에 대표 도시 없음: ${c.area}`);
console.log('지역 이름 테스트 통과');
