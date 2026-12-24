// 첫 화면 추천 골프장: 고른 국가의 골프장만, 할인 → 최저가 순으로, 카드에 적는 1인 금액 기준으로 고르는지 확인합니다.
// 화면(prototype/real-template.html)의 recTotal·recPick 을 그대로 떼어 와서 실행합니다.
// 실행: node tests/recommend-country.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../prototype/real-template.html', import.meta.url), 'utf8');
const src = html.slice(html.indexOf('const RECN=8;'), html.indexOf('function drawQuick(){'));
assert.ok(src.includes('function recPick('), 'recPick 을 찾지 못했어요');
const FX = { KRW: 1, THB: 40, JPY: 8 };
const run = (country, cs, usual = {}, party = 4) => new Function('st', 'isOV', 'krw', 'nc', 'hasAge', 'partyOK', 'partyExtra', 'offOf', `${src}; return recPick;`)(
  { country, party }, (k) => k !== 'KR' && k !== 'JP', (v, c) => v * FX[c || 'KRW'], (o) => !!(o.guest || o.fu || o.h9), (o) => !!o.ag,
  (o, n) => o.cur !== 'JPY' || (n >= (o.pmin || 1) && n <= (o.pmax || 4)), (o, n) => (n === 2 ? o.f2 || 0 : 0),
  (c, o, min = 0.1) => { const b = usual[c.id]; const r = b ? 1 - o.price / b : 0; return r >= min && r <= 0.7 ? { base: b, n: 14, r } : null; })(cs);
const C = (id, country, ...offers) => ({ id, name: id, country, offers });
const th = (price, x = {}) => ({ site: '골프딕', cur: 'THB', price, tot: price + 700, ...x });
const ids = (a) => a.map((x) => x.c.id);

// 1) 고른 국가의 골프장만 나와요.
const all = [C('kr1', 'KR', { site: '골팡', cur: 'KRW', price: 50000 }), C('th1', 'TH', th(2000)), C('jp1', 'JP', { site: '楽天GORA', cur: 'JPY', price: 9000 })];
assert.deepEqual(ids(run('KR', all)), ['kr1']);
assert.deepEqual(ids(run('TH', all)), ['th1']);
assert.deepEqual(ids(run('JP', all)), ['jp1']);
assert.deepEqual(run('VN', all), []);

// 2) 평소보다 싼 곳이 먼저, 나머지는 최저가 순. 할인이 없는 카드는 할인율 0.
const T = run('TH', [C('b', 'TH', th(1500)), C('a', 'TH', th(1000)), C('d', 'TH', th(3000))], { d: 6000 });
assert.deepEqual(ids(T), ['d', 'a', 'b']);
assert.equal(T[1].r, 0);

// 3) 해외 금액·할인율은 캐디·카트를 더한 1인 금액 기준이에요(3,700 vs 6,700 → 45%).
assert.equal(T[0].t, 3700);
assert.equal(T[0].base, 6700);
assert.ok(Math.abs(T[0].r - (1 - 3700 / 6700)) < 1e-9);
// 더한 금액으로 보면 10%가 안 되는 할인은 할인으로 적지 않아요(그린피 1,000→890, 총액 1,700→1,590 = 6.5%).
assert.equal(run('VN', [C('s', 'VN', th(890))], { s: 1000 })[0].r, 0);
// 태국은 정가 위주라 총액 5% 이상이면 할인으로 적어요(2026-12-24). 5%가 안 되면 적지 않아요(1,700→1,630 = 4.1%).
assert.ok(Math.abs(run('TH', [C('s', 'TH', th(890))], { s: 1000 })[0].r - (1 - 1590 / 1700)) < 1e-9);
assert.equal(run('TH', [C('s', 'TH', th(930))], { s: 1000 })[0].r, 0);

// 4) 누구나 예약할 수 없는 가격, 캐디·카트 포함 금액을 모르는 가격은 쓰지 않아요.
const bad = [{ guest: 1 }, { fu: 1 }, { h9: 1 }, { ag: 's' }, { compe: 1 }, { tot: null }, { nb: 1 }, { cx: 1 }, { kx: 1 }, { site: '조인' }];
for (const x of bad) assert.deepEqual(run('TH', [C('x', 'TH', th(1000, x))]), [], JSON.stringify(x));

// 5) 최대 8곳.
assert.equal(run('TH', Array.from({ length: 12 }, (_, i) => C('t' + i, 'TH', th(1000 + i)))).length, 8);
console.log('추천 골프장: 고른 국가·순서·1인 금액 기준 통과');
