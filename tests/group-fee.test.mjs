// 2인·3인 할증: 아코디아 상세·자란 플랜 화면 읽기와 빌드 변환(사용자 요청 2026-12-24)
import assert from 'node:assert/strict';
import { parseSurcharge, parseExtraFlags, dayKind } from '../collectors/accordia/surcharge.mjs';
import { parseJalanPlan } from '../collectors/jalan/plan.mjs';
import { groupFee } from '../scripts/group-fee.mjs';

// 아코디아 플랜 상세(아오시마 2026-12-30, 사용자 캡처와 같은 값)
const ac = '<th> 割増料金(税込)</th> <td class="" > 2B：平日2,200円 <input type="hidden" value="2200" name="totalPrice2b"/> 3B：平日550円 <input type="hidden" value="550" name="totalPrice3b"/></td>';
assert.deepEqual(parseSurcharge(ac), { f2: 2200, f3: 550 });
assert.equal(parseSurcharge('<p>no</p>'), null);
const list = '<input type="hidden" name="planId" value="111"> ... <div class="m-info__term">追加料金</div><div class="m-info__desc"> 2B割増有り<br/> 3B割増有り </div>'
  + '<input type="hidden" name="planId" value="222"> ... <div class="m-info__term">追加料金</div><div class="m-info__desc"> 割増無し </div>';
assert.deepEqual(parseExtraFlags(list), { 111: { b2: true, b3: true }, 222: { b2: false, b3: false } });
assert.equal(dayKind('2027-01-09'), 'sat');
assert.equal(dayKind('2027-01-10'), 'sun');
assert.equal(dayKind('2027-01-13'), 'wd');
assert.equal(dayKind('2027-01-11'), '2027-01-11'); // 성인의 날: 날짜마다 따로

// 자란 플랜 화면(쇼지 2B +1,500 / 아소 이이즈카 2B 受付不可)
const jt = (b3, b2) => `<td class="price-table_info _surchargeCaption">3B割増 :</td> <td class="price-table_info _surchargePrice"> ${b3} </td> </tr> <tr> <td class="price-table_info _surchargeCaption">2B割増 :</td> <td class="price-table_info _surchargePrice"> ${b2} </td>`
  + ' <a href="/reserve/start/?clubId=1&detailId=2&ymd=20261226">a</a> <a href="/reserve/start/?clubId=1&amp;detailId=2&amp;ymd=20261230">b</a>';
assert.deepEqual(parseJalanPlan(jt('割増なし', '+1,500円（税込）')), { s2: 1500, s3: 0, ymd: ['20261226', '20261230'] });
assert.equal(parseJalanPlan(jt('割増なし', '受付不可')).s2, 'no');

// 빌드 변환
assert.deepEqual(groupFee({ addFee2b: 2200, addFee3b: 550 }), { f2: 2200, f3: 550 });
assert.deepEqual(groupFee({ addFee2b: 0, addFee3b: 0 }), {});
assert.deepEqual(groupFee({ extra2bUnknown: true, addFee3b: 0 }), { x2: 1 });
assert.deepEqual(groupFee({ no2b: true }), { pmin: 3 });
assert.deepEqual(groupFee({ no2b: true, no3b: true }), { pmin: 4 });
console.log('group-fee ok');
