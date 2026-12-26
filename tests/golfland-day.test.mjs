import test from 'node:test';
import assert from 'node:assert/strict';
import { sameDay } from '../collectors/golfland/day.mjs';

test('골프랜드 티업일: 1~9월은 월 앞에 0이 없어도 같은 날로 봄', () => {
  assert.ok(sameDay('12/31(목)', '2026-12-31'));
  assert.ok(sameDay('1/09(토)', '2027-01-09'));
  assert.ok(sameDay('01/09(토)', '2027-01-09'));
  assert.ok(!sameDay('1/10(일)', '2027-01-01'));
  assert.ok(!sameDay('11/09(월)', '2027-01-09'));
  assert.ok(!sameDay('', '2027-01-09'));
});
