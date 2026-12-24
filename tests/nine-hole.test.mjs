import test from 'node:test';
import assert from 'node:assert/strict';
import { markNine } from '../scripts/nine-hole.mjs';

test('9홀 코스: 홀 수를 안 밝힌 예약처 가격만 hu', () => {
  const c = { country: 'TH', offers: [
    { site: '골프T', price: 950, lh: 9, note: '06:00~07:00 중 배정 · 요청 예약' },
    { site: '골프딕', price: 1499, note: '특가' },
    { site: '바이골프', price: 1700, note: '07:30~14:00 중 배정' },
    { site: '골프세이버스', price: 50, note: '18홀 · 2인 1카트' },
    { site: '골프딕', price: 1600, note: '9H x2' },
  ] };
  assert.equal(markNine(c), true);
  assert.equal(c.h9c, 1);
  assert.deepEqual(c.offers.map((o) => !!o.hu), [true, true, false, false, false]);
  assert.ok(c.offers.every((o) => !('lh' in o)));
});

test('확인표에 있으면 홀 수 정보 없이도 9홀 코스', () => {
  const c = { country: 'TH', offers: [{ site: '골프딕', price: 499 }] };
  assert.equal(markNine(c, true), true);
  assert.equal(c.offers[0].hu, 1);
});

test('18홀 코스는 그대로, 한국·일본은 가격 표시 안 바꿈', () => {
  const a = { country: 'TH', offers: [{ site: '골프딕', price: 1000, hu: 1 }] };
  assert.equal(markNine(a), false);
  assert.ok(!a.offers[0].hu && !a.h9c);
  const k = { country: 'KR', offers: [{ site: '골프T', price: 1, lh: 9 }] };
  markNine(k);
  assert.ok(!k.offers[0].hu && k.h9c === 1);
});
