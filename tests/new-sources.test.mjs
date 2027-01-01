// 고골프·베이골프: 누구 요금을 고르는지, 포함 항목을 아는 것만 합계로 만드는지
import test from 'node:test';
import assert from 'node:assert/strict';
import { daysOf, whoOf, timesOf, surchargeOf, pick, rowsOf as byRows } from '../collectors/baygolf/fetch.mjs';
import { caddieOf, stdPrice } from '../collectors/gogolf/fetch.mjs';
import { gogolfCard, baygolfCard } from '../scripts/new-sources.mjs';

const h = { CNAME: { VN: '베트남', TH: '태국', ID: '인도네시아', MY: '말레이시아', SG: '싱가포르' }, seaArea: () => '태국 > 방콕', gkArea: () => '베트남 > 하노이' };
const q = (o) => ({ golfCourseId: 1, golfCourseName: 'Test Golf', serviceQuotationTypeName: 'MIỀN BẮC', dayOfWeek: 'Mon - Sun', time: 'All tee times', dealerPrice: 0, weekenDealerPrice: 0, ...o });

test('베이골프 요일·시간대·추가금 글자 읽기', () => {
  assert.deepEqual(daysOf('Mon- Thu'), [1, 2, 3, 4]);
  assert.deepEqual(daysOf('Tue & Fri'), [2, 5]);
  assert.deepEqual(daysOf('Fri - Sun'), [0, 5, 6]);
  assert.deepEqual(timesOf('05h30 - 08h00'), [{ from: '05:30', to: '08:00' }]);
  assert.equal(timesOf('???'), null);
  assert.equal(surchargeOf('Surcharge 200.000'), 200000);
  assert.equal(surchargeOf(''), 0);
});
test('베이골프는 한국인 > 외국인 > 구분 없음 순서로 고르고 내국인·여성·시니어 요금은 쓰지 않는다', () => {
  assert.equal(whoOf(q({ dayOfWeek: 'Mon - Sun Inbound Korean' })), 'korean');
  assert.equal(whoOf(q({ dayOfWeek: 'Mon - Sun Inbound Non-Korean' })), 'nonkorean');
  assert.equal(whoOf(q({ dayOfWeek: 'Wed (Lady day)' })), 'special');
  const dom = q({ dayOfWeek: 'Mon - Sun Domestic', dealerPrice: 100 }), inb = q({ dayOfWeek: 'Mon - Sun Inbound', dealerPrice: 300, weekenDealerPrice: 400 }), kor = q({ dayOfWeek: 'Mon - Sun Inbound Korean', dealerPrice: 350 });
  assert.deepEqual(pick([dom, inb, kor], '2027-01-20').map((x) => x.price), [350]);
  assert.deepEqual(pick([dom, inb], '2027-01-20').map((x) => x.price), [300]);
  assert.deepEqual(pick([dom, inb], '2027-01-16').map((x) => x.price), [400]);
  assert.deepEqual(pick([dom], '2027-01-20'), []); // 내국인 요금뿐이면 가격 없음
});
test('베이골프 가격은 결제 수수료 금액을 몰라 최저가 비교에서 빠진다(fu)', () => {
  const { rows } = byRows([q({ dayOfWeek: 'Mon - Sun Inbound', dealerPrice: 2000000 })], new Map(), '2027-01-20');
  assert.equal(rows.length, 1);
  const o = baygolfCard(rows[0], h).offer;
  assert.equal(o.fu, 1); assert.equal(o.tot, 2000000); assert.equal(o.ci, 1); assert.equal(o.ki, 1);
  assert.equal(byRows([q({ dealerPrice: 1 })], new Map(), '2027-02-06').rows.length, 0); // 설 연휴는 표에 요금이 없어 비워 둡니다
});
test('고골프는 일반(Standard) 요금만, 카트 포함 금액으로 읽는다', () => {
  assert.equal(stdPrice({ price_list: [{ type: 'Domestic / KITAS', price_cart: '100' }, { type: 'Standard', price_cart: '250' }] }), 250);
  assert.equal(stdPrice({ price_list: [{ type: 'Domestic', price_cart: '100' }] }), 0);
  assert.equal(stdPrice({ price_list: [{ type: 'Standard 9 holes', price_cart: '120' }, { type: 'Standard 18 holes', price_cart: '200' }] }), 200);
  assert.equal(caddieOf({ caddy_mandatory: 4, caddy_rate: 30 }, 'MY').caddie, 'req');
  assert.equal(caddieOf({}, 'ID').caddie, 'unknown');
});
test('고골프 캐디피: 필수면 더하고, 포함 여부를 모르면 합계를 만들지 않는다', () => {
  const r = { country: 'MY', region: 'Selangor', courseId: 1, courseName: 'X', price: 200, cur: 'MYR', holes: 18 };
  assert.equal(gogolfCard({ ...r, caddie: 'req', caddieFee: 50 }, h).offer.tot, 250);
  assert.equal(gogolfCard({ ...r, caddie: 'incl' }, h).offer.tot, 200);
  const u = gogolfCard({ ...r, caddie: 'unknown' }, h).offer;
  assert.equal(u.tot, undefined); assert.match(u.note, /미확인/);
});
