// 2027-01 새 예약처(고골프·베이골프·플라이트골프·티타임스 베트남·골프부킹비엣남): 누구 요금을 고르는지, 포함 항목을 아는 것만 합계로 만드는지
import test from 'node:test';
import assert from 'node:assert/strict';
import { daysOf, whoOf, timesOf, surchargeOf, pick, rowsOf as byRows } from '../collectors/baygolf/fetch.mjs';
import { caddieOf, stdPrice } from '../collectors/gogolf/fetch.mjs';
import { rowsOf as fgRows } from '../collectors/flightgolf/fetch.mjs';
import { rowsOf as tvRows } from '../collectors/teetimesvn/fetch.mjs';
import { listOf as gvList, slotsOf, rowOf } from '../collectors/gbvietnam/fetch.mjs';
import { inclusion } from '../collectors/tour5/fetch.mjs';
import { courseOf as bgCourse, rowOf as bgRow } from '../collectors/bookgolfvn/fetch.mjs';
import { tableOf as gpTable, rowsOf as gpRows } from '../collectors/golfphuket/fetch.mjs';
import { courseOf as pnCourse, rowsOf as pnRows } from '../collectors/phuketgolfnet/fetch.mjs';
import { courseOf as plCourse, rowsOf as plRows } from '../collectors/phuketleisure/fetch.mjs';
import { listOf as cdList, rowsOf as cdRows } from '../collectors/cambodiagd/fetch.mjs';
import { rowOf as blRow } from '../collectors/bluelao/fetch.mjs';
import { courseOf as bmCourse, rowsOf as bmRows } from '../collectors/bluemango/fetch.mjs';
import { bookgolfvnCard, gogolfCard, baygolfCard, flightgolfCard, teetimesvnCard, gbvietnamCard, markDoubtful, agencyCard } from '../scripts/new-sources.mjs';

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
test('티타임스 베트남: 영어 사이트의 기간·요일 요금만, 카드 수수료 2%를 더한다', () => {
  const p = { date_ranges: ['6', '7'], price_sell: '3000000', time_from: '06:00:00', time_to: '12:00:00', include: ['Green fee 18 holes', 'Caddy fee', 'Shared golf cart'] };
  const e = { lang: 'en', date_from: '2027-01-01', date_to: '2027-04-30', marketing_prices: [p, { ...p, include: ['Green fee 18 holes', 'Ladies day'] }, { ...p, include: ['Green fee 36 holes'] }] }, c = { golfId: 5, name: 'X', url: 'u', place: 'Da Nang' };
  const rows = tvRows(e, c, '2027-01-16');
  assert.deepEqual(rows.map((x) => x.price), [3000000]);
  assert.equal(tvRows(e, c, '2027-01-20').length, 0); // 수요일 요금은 없음
  assert.equal(tvRows(e, c, '2027-02-06').length, 0); // 설 연휴
  assert.equal(tvRows({ ...e, lang: 'vi' }, c, '2027-01-16').length, 0);
  const fee = (v) => ({ tot: v * 1.02, sf: v * 0.02 }), o = teetimesvnCard(rows[0], h, fee).offer;
  assert.equal(Math.round(o.tot), 3060000); assert.equal(o.ci, 1); assert.equal(o.ki, 1);
  assert.equal(teetimesvnCard({ ...rows[0], caddie: false }, h, fee).offer.tot, undefined);
});
test('골프부킹비엣남: 내국인 상품은 쓰지 않고 평일·주말 요금을 나눠 쓴다', () => {
  const card = (slug, title, a, b) => `<div class="golf-course-teetime"><a href="https://golf-booking.vn/san-pham/${slug}/"></a><strong>${title}</strong><p>Giá ngày thường</p><p><span class="notranslate">${a}</span></p><p>Giá cuối tuần</p><p><span class="notranslate">${b}</span></p>`;
  const [inb, dom] = gvList(card('a-inbound', 'A Golf &#8211; Inbound', '3.950.000', '5.000.000') + card('a-domestic', 'A Golf – Dosmetic', '3.000.000', '4.000.000'));
  assert.equal(inb.name, 'A Golf'); assert.equal(inb.who, 'inbound'); assert.equal(dom.who, 'domestic');
  const slot = (p) => slotsOf(`<div class="item-tee"><span>06:00</span><span>18 lỗ</span><p class="item-tee__desc">Green Fee & Caddie Fee & 1/2 Buggy</p><p class="item-tee__price"><span class="notranslate">${p}</span>`);
  assert.equal(rowOf(inb, slot('3.950.000'), '2027-01-20').price, 3950000);
  assert.equal(rowOf(inb, slot('3.950.000'), '2027-01-22').price, 3950000); // 금요일은 화면에서 본 금액
  assert.equal(rowOf(inb, slot('5.000.000'), '2027-01-22').price, 5000000);
  assert.equal(rowOf(inb, slot('3.950.000'), '2027-01-23').price, 5000000);
  assert.equal(rowOf(inb, slot('4.400.000'), '2027-01-20'), null); // 목록과 다른 금액이면 쓰지 않음
  assert.equal(rowOf(dom, slot('3.000.000'), '2027-01-20'), null);
  const o = gbvietnamCard(rowOf(inb, slot('3.950.000'), '2027-01-20'), h).offer;
  assert.equal(o.tot, 3950000); assert.equal(o.cart, 1); assert.match(o.note, /외국인 요금/);
});
test('플라이트골프: 내국인 줄 대신 외국인 줄, 평일·주말 금액을 나눠 쓴다', () => {
  const k = (gio, a, b) => ({ gio, 'gia-wd-fl': a, 'gia-wk-fl': b });
  const g = { san_id: 9, ten_san: 'B Golf', dia_phuong: 'da_nang', bonus_chung: '', phi_xe_chung: 'Phụ thu lẻ xe 300,000', gia_tee_time: [{ ngay: 'Nội địa', khung_gio: [k('Cả ngày', '3.050.000', '3.500.000')] }, { ngay: 'Inbound', khung_gio: [k('Cả ngày', '3.650.000', '4.500.000')] }] };
  const now = Date.parse('2027-01-01T00:00:00Z');
  assert.deepEqual(fgRows([g], '2027-01-20', now).map((x) => x.price), [3650000]);
  const [r] = fgRows([g], '2027-01-16', now), o = flightgolfCard(r, h).offer;
  assert.equal(r.price, 4500000); assert.equal(o.tot, 4500000); assert.match(o.note, /외국인 요금/); assert.match(o.note, /300,000동 추가/);
  assert.equal(fgRows([{ ...g, gia_tee_time: g.gia_tee_time.slice(0, 1) }], '2027-01-20', now).length, 0); // 내국인 요금뿐이면 없음
  assert.equal(flightgolfCard({ ...r, caddie: false }, h).offer.tot, undefined);
});
test('요청 예약 가격이 다른 예약처보다 지나치게 낮으면 최저가 비교에서 뺀다', () => {
  const krw = { THB: 40, USD: 1400 }, o = (site, tot, cur = 'THB') => ({ site, tot, price: tot, cur });
  const c = { offers: [o('고골프', 3300), o('골프T', 5000), o('골프딕', 5200), o('골프세이버스', 150, 'USD')] };
  assert.equal(markDoubtful([c], krw), 1); assert.equal(c.offers[0].fu, 1); assert.equal(c.offers[1].fu, undefined);
  assert.equal(markDoubtful([{ offers: [o('고골프', 4000), o('골프T', 5000)] }], krw), 0); // 조금 싼 것은 그대로 비교
  assert.equal(markDoubtful([{ offers: [o('고골프', 1000), o('베이골프', 5000)] }], krw), 0); // 비교할 다른 예약처가 없으면 판단하지 않음
});

// 두 번째 묶음(여행사 요금표)
const H2 = { CNAME: { PH: '필리핀', TH: '태국', LA: '라오스', MY: '말레이시아' }, seaArea: () => '태국 > 방콕' };
const row = (o) => ({ source: 'bluemango', country: 'TH', courseId: 'A', courseName: '가 골프', area: 'Bangkok', price: 2500, cur: 'THB', reserveUrl: 'https://x/', ...o });
test('여행사 요금표: 캐디피를 더하고, 선택 카트는 따로 두고, 모르면 합계를 만들지 않는다', () => {
  const a = agencyCard(row({ caddieFee: 450, cartFee: 850, cartOptional: true }), H2).offer;
  assert.deepEqual([a.tot, a.xc, a.ko, a.xk], [2950, 450, 850, undefined]);
  const b = agencyCard(row({ caddieFee: 450, cartFee: 850 }), H2).offer;
  assert.deepEqual([b.tot, b.xk, b.ko], [3800, 850, undefined]);
  const c = agencyCard(row({ source: 'mgb', country: 'MY', area: 'Penang', cur: 'JPY', noCaddie: true, cart: true }), H2);
  assert.deepEqual([c.offer.tot, c.offer.ki, c.base.area], [2500, 1, '말레이시아 > 페낭']);
  assert.equal(agencyCard(row({ cart: true }), H2).offer.tot, undefined);
  assert.equal(agencyCard(row({ source: 'bluelao', country: 'LA', area: 'Vientiane', cur: 'KRW', caddie: true, noCart: true }), H2).offer.tot, 2500);
});
test('투어파이브: 포함사항에 이름이 있어도 별도 결제라고 적혀 있으면 포함이 아니다', () => {
  assert.deepEqual(inclusion('포함사항 18홀 그린피 카트피 캐디피 보험료 불포함사항 팁'), { caddie: true, cart: true });
  assert.deepEqual(inclusion('포함사항 선택한 홀 수의 그린피 차량. 캐디피, 카트피, 보험료 등 현장 추가비용은 별도로 결제해 주시면 됩니다. 현장 추가비용 안내'), { caddie: false, cart: false });
  assert.deepEqual(inclusion('포함사항 그린피 캐디피 불포함사항 카트피 — 2인 1카트 1,200페소'), { caddie: true, cart: false });
  const o = agencyCard(row({ source: 'tour5', country: 'PH', area: 'Manila', cur: 'KRW', price: 130000, price2: 180000, party: 4, transfer: true, onsiteCaddie: '600', onsiteCart: '1,000' }), H2).offer;
  assert.equal(o.tot, undefined);
  assert.match(o.note, /2인 예약은 1인 180,000원.*캐디피 600페소 현장 별도 · 카트비 1대 1,000페소 현장 별도/);
});

// 세 번째 묶음
test('북골프 베트남: 평일·주말·날짜별 금액, 설 연휴는 날짜 금액이 있을 때만, 카드 수수료를 더한다', () => {
  const html = (wd, we, day = '[]') => `<div class="golf-booking-widget" data-course-title="A Golf | B Course" data-currency-label="VND" data-weekday-base-price="${wd}" data-friday-base-price="${wd}" data-weekend-base-price="${we}" data-date-prices="${day.replace(/"/g, '&quot;')}" data-date-slot-prices="[]" data-weekday-slot-prices="[]" data-friday-slot-prices="[]" data-weekend-slot-prices="[]"></div><p data-role="summary-features">Green fee 18 holes, Caddy fee, Shared golf cart</p>`;
  const c = bgCourse(html(2000000, 3000000, '{"2027-01-21":2500000}'), 'a');
  assert.equal(c.name, 'A Golf - B Course');
  assert.deepEqual(['2027-01-20', '2027-01-16', '2027-01-21'].map((d) => bgRow(c, d).price), [2000000, 3000000, 2500000]);
  assert.equal(bgRow(c, '2027-02-06'), null); // 설날
  assert.equal(bgRow(bgCourse(html(300000, 2000000), 'a'), '2027-01-20'), null); // 0이 빠진 금액
  const o = bookgolfvnCard(bgRow(c, '2027-01-20'), h, (p) => ({ sf: p * 0.03, tot: p * 1.03 })).offer;
  assert.deepEqual([o.tot, o.ci, o.ki], [2060000, 1, 1]);
});
test('푸켓 요금표 세 곳: 픽업 없는 요금을 읽고, 기한이 지난 표와 휴장일은 쓰지 않는다', () => {
  const t = gpTable('Green Fees & Golf Packages 2026/2027 Green Fee + Caddy Fee + Golf Cart (No Transfers) 4 Golfers Aquella Golf & Country Club (Phang Nga) 2,300 + 400 + 700 = ฿3,400 Compulsory Golf Cart ฿6,900 ฿5,200 Laguna Golf Phuket 4,750+ 450 = ฿5,200 Optional Golf Cart +฿700 ฿6,700');
  const r = gpRows(t, '2027-01-20');
  assert.deepEqual(r.map((x) => [x.price, x.caddieFee, x.cartFee, !!x.cartOptional]), [[2300, 400, 700, false], [4750, 450, 700, true]]);
  assert.equal(gpRows(t, '2027-01-19').length, 1); // 아퀠라 화요일 휴장
  assert.equal(gpRows(t, '2027-11-01').length, 0);
  const n = pnCourse('Aquella Golf & Country Club - Discounted Rates Green Fee + Caddy Fee + Golf Cart Golf Package 1 Golfer 2 Golfers 3 Golfers 4 Golfers 3,400 THB BOOK NOW 6,800 THB notes Valid untill 31 March 2027', 'a');
  assert.deepEqual([pnRows(n, '2027-01-20')[0].price, pnRows(n, '2027-04-01').length, pnRows(n, '2027-01-19').length], [3400, 0, 0]);
  const l = plCourse('<title>Aquella Golf &amp; Country Club - Phuket</title> Green Fee + Caddy Fee + Compulsory Golf Cart Golf Package 1 Golfer 2 Golfers 3 Golfers 4 Golfers 3400 THB 6,900 THB valid until 31 st March 2027.', 'a');
  assert.deepEqual([plRows(l, '2027-01-20')[0].price, plRows(l, '2027-04-01').length], [3400, 0]);
});
test('캄보디아 골프딜: 기간·공휴일(주말 요금)·카트별 요금, 닫힌 골프장과 야간 요금은 쓰지 않는다', () => {
  const html = `const COURSES = {
angkor_golf_resort: {
name: "Angkor", city: "Siem Reap",
status: "closed",
},
vattanac_west: {
name: "Vattanac Golf Resort — West Course",
city: "Phnom Penh",
status: "open",
rates: [
{ start:"2026-08-01", end:"2027-04-30", buggy:"single", dayType:"weekday", price:155, teeWindow:"06:30–14:00", tier:"Day" },
{ start:"2026-08-01", end:"2027-04-30", buggy:"single", dayType:"weekend", price:190, teeWindow:"06:30–08:30 & 11:30–14:00", tier:"Day" },
{ start:"2026-08-01", end:"2027-04-30", buggy:"single", dayType:"weekday", price:165, teeWindow:"16:30–17:30", tier:"Night" }
]
}
};
const TRANSFER = {};
const CAMBODIA_PUBLIC_HOLIDAYS = new Set(["2027-01-07"]);
<strong>Includes:</strong> Value Added Tax, 18 holes green fee, single caddy fee, single cart fee`;
  const l = cdList(html), p = (d) => cdRows(l, d).map((r) => [r.price, r.time]);
  assert.deepEqual([p('2027-01-20'), p('2027-01-16'), p('2027-01-07'), p('2027-05-01')], [[[155, '06:30~14:00']], [[190, undefined]], [[190, undefined]], []]);
  const c = agencyCard({ source: 'cambodiagd', ...cdRows(l, '2027-01-20')[0] }, { CNAME: { KH: '캄보디아' } });
  assert.deepEqual([c.base.area, c.offer.tot, c.offer.ci, c.offer.ki], ['캄보디아 > 프놈펜', 155, 1, 1]);
  assert.equal(cdList(html.replace('Value Added Tax, ', '')), null); // 포함 항목 안내가 바뀌면 멈춤
});
test('블루망고투어: 2인·3인 표가 따로 있으면 3인 줄 하나에 2인 금액을 함께 적는다', () => {
  const tb = (n, p) => `<table class="busanweb_items_cost_list"><caption><b>\u200b${n}인 예약 요금 /1인당</b></caption><tr><th>홀수</th><th>주중/주말</th><th>구분</th><th>2026-11-01 ~ 2027-03-31</th><th>캐디피</th><th>카트피</th></tr><tr><td>18홀</td><td>주중</td><td>오전</td><td>(${p} 바트)</td><td></td><td></td></tr></table>`;
  const r = bmRows(bmCourse(tb(2, '8,650') + tb(3, '7,550'), { id: 'TC1', name: '아마타', area: 'Pattaya' }), '2027-01-20');
  assert.deepEqual(r.map((x) => [x.price, x.party, x.minPlayers, x.price2]), [[7550, 3, 3, 8650]]);
});

test('블루망고투어: 예약 화면이 원화로 받는 금액(자체 환율)을 씁니다. 원화가 빠진 곳은 바트 그대로', () => {
  const html = (w) => `<table class="busanweb_items_cost_list"><thead><tr><th rowspan="2">홀수</th><th rowspan="2">주중/주말</th><th rowspan="2">구분</th><th>2026-11-01 ~ 2027-03-31</th><th rowspan="2">캐디피</th><th rowspan="2">카트피</th></tr><tr><th>그린피</th></tr></thead><tbody><tr><td>18홀</td><td>주중</td><td>오전</td><td><b>${w}</b> (1,800 바트)</td><td><b>18,463원</b><br>(450바트)</td><td><b>32,824원</b><br>(800바트)</td></tr></tbody></table>`;
  const at = (w) => bmRows(bmCourse(html(w), { id: 'TC1', name: '더 빈티지 클럽', area: 'Bangkok' }), '2027-01-20')[0];
  const r = at('73,854원');
  assert.deepEqual([r.price, r.caddieFee, r.cartFee, r.cur], [73854, 18463, 32824, 'KRW']);
  const o = agencyCard({ ...r, source: 'bluemango' }, H2).offer;
  assert.equal(o.tot, 125141);
  assert.match(o.note, /캐디피 18,463원 · 카트비 32,824원/);
  const nested = html('73,854원').replace('<thead>', '<caption><div><table><tr><td>업체 안내</td></tr></table></div></caption><thead>');
  assert.equal(bmRows(bmCourse(nested, { id: 'TC2', name: '니칸티', area: 'Bangkok' }), '2027-01-20')[0].price, 73854);
  const b = at('');
  assert.deepEqual([b.price, b.caddieFee, b.cartFee, b.cur], [1800, 450, 800, 'THB']);
});

test('블루투어: 예약 링크에 날짜가 들어가야 상품이 열립니다', () => {
  assert.match(blRow({ id: '33', name: '라오스 비엔티안 롱비엔CC 골프장 예약', price: 131100 }, [], '2027-01-20').reserveUrl, /productid=33&startdate=2027-01-20$/);
});

test('뺀 예약처(DROPPED)는 매일 수집·먼 날짜 수집에도 없다', async () => {
  const { DROPPED } = await import('../scripts/new-sources.mjs'), { SOURCES } = await import('../scripts/far/sources.mjs');
  const { readFile } = await import('node:fs/promises'), yml = await readFile(new URL('../.github/workflows/daily.yml', import.meta.url), 'utf8');
  assert.equal(DROPPED.size, 6);
  for (const s of DROPPED) { assert.ok(!SOURCES[s], s); assert.ok(!yml.includes(`collectors/${s}/`), s); }
});
