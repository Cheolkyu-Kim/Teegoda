// 통화 섞임 회귀 테스트: 할인(평소가 대비 %)은 통화가 다른 값끼리 숫자 그대로 비교하면 안 됩니다.
// 2026-12-22 서밋 윈드밀: 바이골프가 태국 골프장을 위안화(881)로 판 티타임을 골프T 바트 기준값(2,250)과 그대로 비교해
// -61%('2주 평균 ₩447,271')로 보였어요. 사용자: 가격 실수는 '가격 장난'처럼 보여 신뢰가 깨져요 → 의심되면 할인을 숨겨요.
// 화면(prototype/real-template.html)의 usualOf 를 그대로 떼어 와서 실행합니다.
// 실행: node tests/currency.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../prototype/real-template.html', import.meta.url), 'utf8');
const i = html.indexOf('function usualOf(c,x){');
assert.ok(i > 0, 'usualOf 를 찾지 못했어요');
const src = html.slice(i, html.indexOf('\nconst avgDays=', i));

// 원화 환율(2026-12-22 날짜 파일 fx.krw 값)
const FX = { THB: 39.04, CNY: 198.79, JPY: 8.25, KRW: 1 };
const krw = (v, cur) => v * (FX[cur || 'KRW'] ?? NaN);
const make = (BASE) => new Function('BASE', 'DATA', 'krw', 'slot4', 'dayKind', 'kindOf', `${src}; return usualOf;`)(
  BASE, { date: '2026-12-28' }, krw, () => 'd', () => 'wd', () => '18|x');

const course = { id: 'sea-bg-8829+sea-gt-34' };
const BASE = {
  min: 3,
  u: { 'sea-gt-34': { 'wd:d': 2250 }, 'sea-bg-8829': { 'wd:d': 3975 } },
  n: { 'sea-gt-34': { 'wd:d': 14 }, 'sea-bg-8829': { 'wd:d': 14 } },
  cur: { 'sea-gt-34': 'THB', 'sea-bg-8829': 'THB' },
};
const usualOf = make(BASE);

// 1) 위안화 티타임(881위안 ≈ ₩175,000)은 바트 기준값(2,250바트 ≈ ₩88,000)과 통화가 달라 할인을 보이지 않아요.
assert.equal(usualOf(course, { time: '06:00', price: 881, cur: 'CNY' }), null, '통화가 다른 기준값으로 할인을 만들면 안 돼요');

// 2) 같은 통화로 실제로 싼 티타임은 할인으로 잡혀요 (1,500바트 vs 기준 2,250바트 → 33%).
const u = usualOf(course, { time: '06:00', price: 1500, cur: 'THB' });
assert.ok(u && Math.abs(u.r - (1 - 1500 / 2250)) < 1e-9, '같은 통화의 진짜 할인은 남아야 해요');
assert.equal(Math.round(u.base), 2250, '기준값은 티타임 통화(바트)로 돌려줘요');

// 3) 묶인 예약처 중 더 싼 기준값이 다른 통화면(의심) 할인을 숨겨요.
const mixed = make({ ...BASE, u: { ...BASE.u, 'sea-bg-8829': { 'wd:d': 300 } }, cur: { ...BASE.cur, 'sea-bg-8829': 'CNY' } });
assert.equal(mixed(course, { time: '06:00', price: 1500, cur: 'THB' }), null, '가장 싼 기준값이 다른 통화면 숨겨요');

// 4) 통화 정보(cur)가 없는 기준값 파일이면 할인을 보이지 않아요(짐작하지 않음).
const noCur = make({ ...BASE, cur: undefined });
assert.equal(noCur(course, { time: '06:00', price: 1500, cur: 'THB' }), null, '통화를 모르면 숨겨요');
const partCur = make({ ...BASE, cur: { 'sea-bg-8829': 'THB' } });
assert.equal(partCur(course, { time: '06:00', price: 1500, cur: 'THB' }), null, '묶인 예약처 하나라도 통화를 모르면 숨겨요');

// 5) 기록이 min 일보다 짧으면 숨겨요.
const short = make({ ...BASE, n: { 'sea-gt-34': { 'wd:d': 2 }, 'sea-bg-8829': { 'wd:d': 2 } } });
assert.equal(short(course, { time: '06:00', price: 1500, cur: 'THB' }), null);

console.log('currency: ok');
