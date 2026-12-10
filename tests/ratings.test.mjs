// 티고다 평점 회귀 테스트: 리뷰가 적은 만점이 리뷰 많은 곳을 앞지르지 않고, 후한 출처가 부풀리지 않는지 봅니다.
// 실행: node tests/ratings.test.mjs
import assert from 'node:assert/strict';
import { blendRatings, MIN_N } from '../scripts/ratings.mjs';

// 출처 A(후함, 평균 4.5), 출처 B(짬, 평균 4.0) 각각 골프장 25곳. C 는 골프장이 적어(20곳 미만) 습관을 맞추지 않음
const cs = [];
for (let i = 0; i < 25; i++) {
  cs.push({ id: `a${i}`, country: 'JP', name: `a${i}`, rsrc: [{ s: 'A', r: 4.5, n: 20 }] });
  cs.push({ id: `b${i}`, country: 'JP', name: `b${i}`, rsrc: [{ s: 'B', r: 4.0, n: 20 }] });
}
const one = { id: 'one', country: 'JP', name: 'one', rsrc: [{ s: 'C', r: 5, n: 1 }] };
const few = { id: 'few', country: 'JP', name: 'few', rsrc: [{ s: 'C', r: 5, n: 6 }] };
const big = { id: 'big', country: 'JP', name: 'big', rsrc: [{ s: 'C', r: 4.8, n: 1000 }] };
const both = { id: 'both', country: 'JP', name: 'both', rsrc: [{ s: 'A', r: 4.5, n: 20 }, { s: 'B', r: 4.0, n: 20 }] };
const banned = { id: 'ts', country: 'KR', name: 'ts', rsrc: [{ s: '티스캐너', r: 4.9, n: 500 }] };
// 같은 골프장이 다른 날짜에 또 나오면 같은 점수
const fewDay2 = { ...few, rsrc: [...few.rsrc] };
const api = blendRatings([...cs, one, few, big, both, banned, fewDay2]);

// 1) 리뷰 MIN_N 개 미만은 숨김, 출처별 내역은 남김
assert.ok(1 < MIN_N);
assert.equal(one.rating, undefined);
assert.equal(one.score, undefined);
assert.equal(one.rsrc.length, 1);
// 2) 리뷰 6개 만점 < 리뷰 1,000개 4.8
assert.ok(few.score < big.score, `${few.score} < ${big.score}`);
// 3) 출처 습관을 맞추면 A 4.5 와 B 4.0 은 같은 점수
assert.equal(cs[0].score, cs[1].score);
assert.equal(both.score, cs[0].score);
// 4) 10점 = 5점 × 2
assert.equal(big.score, Math.round(big.rating * 20) / 10);
// 5) 쓰지 않는 출처는 빠짐
assert.equal(banned.score, undefined);
assert.equal(banned.rsrc, undefined);
assert.equal(api.courses.ts, undefined);
// 6) 날짜가 달라도 같은 골프장은 같은 점수, API 에 한 번
assert.equal(fewDay2.score, few.score);
assert.equal(api.courses.few.score, few.score);
assert.equal(api.scale, 10);
console.log('ratings ok', api.stats);
