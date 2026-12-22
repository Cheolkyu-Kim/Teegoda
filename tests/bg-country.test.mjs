// 위안화로만 올라온 해외 골프장이 중국에 들어가지 않아야 해요. 실행: node tests/bg-country.test.mjs
import assert from 'node:assert/strict';
import { fixBgCountry, regionCountry } from '../scripts/bg-country.mjs';
const r = (courseId, region, country, currency) => ({ source: 'baigolf', courseId, courseName: courseId, region, country, currency });
const rows = [r('bonville', '뉴사우스웨일스주', 'CN', 'CNY'), r('stone', '박장', 'CN', 'CNY'), r('muriwai', '오클랜드', 'CN', 'CNY'),
  r('x', '낯선 지역', 'CN', 'CNY'), r('x', '낯선 지역', 'FJ', 'FJD'), r('mission', '광동', 'CN', 'CNY'), r('hk', '홍콩', 'HK', 'HKD')];
const fixed = fixBgCountry(rows);
assert.deepEqual(rows.map((x) => x.country), ['AU', 'VN', 'NZ', 'FJ', 'FJ', 'CN', 'HK']);
assert.deepEqual(fixed, ['bonville', 'stone', 'muriwai', 'x']);
for (const cn of ['광동', '심천', '해남', '운남', '내몽고', '상해', '마카오']) assert.equal(regionCountry(cn), null);
console.log('bg-country: ok');
