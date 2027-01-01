// 패키지 원가계산기 엔진 회귀 테스트: 파타야 54홀 상품 설명에서 등급·골프장·일정을 읽고, 골프 최저/중간/최고를 맞게 더하는지 확인.
// 실행: node tests/calc.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../prototype/calc/engine.mjs';

const names = [['그린우드 골프 클럽', 'Greenwood Golf Club'], ['파타비아 센추리 골프 클럽', 'Pattavia Century Golf Club'], ['방프라 인터내셔널 골프 클럽', 'Bangpra International Golf Club'],
  ['플레전트 밸리 골프 앤 컨트리클럽', 'Pleasant Valley Golf & Country Club'], ['부라파 골프 앤 리조트', 'Burapha Golf & Resort'], ['파타야 컨트리클럽', 'Pattaya Country Club'],
  ['피닉스 골드 골프 앤 컨트리클럽', 'Phoenix Gold Golf & Country Club'], ['파타나 골프 클럽 앤 리조트', 'Pattana Golf Club & Resort'], ['시암 컨트리클럽', 'Siam Country Club']];
const fx = { thbKrw: 40 };
const day = (date, add) => ({ date, fx, courses: names.map(([name, nameEn], i) => ({ id: `t-${i}`, name, nameEn, country: 'TH', area: '태국 > 파타야',
  offers: [{ site: 'A', price: 1000, cur: 'THB', tot: 1500 + i * 100 + add }, { site: 'B', price: 500, cur: 'THB', tot: 900, nb: 1 }, { site: 'C', price: 400, cur: 'THB', tot: 800, guest: 1 }] })) });
const idx = E.buildCalcIndex([day('2027-01-14', 0), day('2027-01-15', 0), day('2027-01-16', 100)]);
const cat = E.catalogOf(idx);
const p = E.parsePackage(readFileSync(new URL('./fixtures/pkg-pattaya.txt', import.meta.url), 'utf8'), cat, new Date('2026-12-03T00:00:00Z'));

assert.equal(p.nights, 3); assert.equal(p.rounds, 3); assert.equal(p.region, 'pattaya');
assert.deepEqual(p.dates, ['2026-12-14']);
assert.deepEqual(p.flights, ['VZ851', 'VZ850']);
assert.deepEqual(p.hotels, ['호텔 제이 인스파이어드 파타야']);
assert.equal(p.courses.length, 8, '8개 골프장(시암CC는 설명에 없음)');
assert.equal(p.includes.caddieTip, false); assert.equal(p.includes.transfer, true);
assert.deepEqual(p.tiers.map((t) => [t.label, t.price, t.courses.length]), [['가성비', 1259000, 4], ['실속', 1399000, 4]]);
// '파타야'라는 도시 이름만 있으면 파타야 컨트리클럽으로 잡지 않아요.
assert.equal(E.findCourses('파타야 3박5일 그린우드', cat).map((c) => c.name).join(), '그린우드 골프 클럽');

const plays = E.playDatesOf('2027-01-13', 3, 3);
assert.deepEqual(plays, ['2027-01-14', '2027-01-15', '2027-01-16']);
const tier = cat.filter((c) => p.tiers[0].courses.includes(c.id)); // 그린우드(1500)·파타비아(1600)·방프라(1700)·플레전트(1800) 바트
const rows = E.golfTable({ courses: tier, playDates: plays, index: idx });
const g = E.golfScenarios(rows);
// 기준 다름(nb)·숙박객 전용(guest) 가격은 빼고, 1/16 은 100바트 더 비쌈.
assert.equal(g.min, (1500 + 1500 + 1600) * 40);
assert.equal(g.max, (1800 + 1800 + 1900) * 40);
assert.equal(g.mid, (1650 + 1650 + 1750) * 40);
// 수집 범위 밖 날짜는 같은 요일 가장 가까운 날 가격을 쓰고 표시.
const far = E.golfTable({ courses: tier, playDates: ['2027-01-21'], index: idx });
assert.equal(far[0].sub, true); assert.equal(far[0].cells[0].best.date, '2027-01-14');

const fees = JSON.parse(readFileSync(new URL('../prototype/calc/fees.json', import.meta.url), 'utf8'));
const tr = E.transferCost(fees, 'TH', 'pattaya', 3, 4);
// 골프장 왕복(golfDay)은 출처 확인이 안 돼 2027-01-01에 뺐어요: 공항 픽업 왕복만 남아요.
assert.equal(tr.car, 22300 * 2); assert.equal(tr.perPerson, Math.round(tr.car / 4));
assert.deepEqual(E.totalOf({ a: 1, b: null, c: 2 }), { sum: 3, missing: ['b'] });
// 통화 섞인 예약처(사용자 요청 2026-12-22: 환전 실수 재발 금지): 숫자 그대로가 아니라 원으로 바꾼 뒤 최저가를 고릅니다.
// 1,000위안(약 20만원)이 1,500바트(6만원)보다 숫자는 작아도 최저가가 되면 안 되고, 환율을 모르는 통화는 아예 쓰지 않아요.
const mix = { fx: { thbKrw: 40, krw: { CNY: 200 } }, courses: [{ id: 'm', offers: [
  { site: 'CN', price: 1000, cur: 'CNY', tot: 1000 }, { site: 'TH', price: 1500, cur: 'THB', tot: 1500 }, { site: 'XX', price: 10, cur: 'ZZZ', tot: 10 }] }] };
assert.deepEqual([E.bestOffer(mix, 'm').site, E.bestOffer(mix, 'm').krw], ['TH', 60000]);
const cnOnly = { fx: { krw: { CNY: 200 } }, courses: [{ id: 'm', offers: [{ site: 'CN', price: 300, cur: 'CNY', tot: 300 }, { site: 'TH', price: 100, cur: 'THB', tot: 100 }] }] };
assert.deepEqual([E.bestOffer(cnOnly, 'm').site, E.bestOffer(cnOnly, 'm').krw], ['CN', 60000], '환율 없는 바트 100은 원 환산 못 하니 쓰지 않음');
const ix = E.buildCalcIndex([{ date: '2027-01-14', ...mix }]);
assert.equal(ix.courses[0].p['2027-01-14'][0], 60000, '요약표도 원 기준');
// 하나투어 상품(화면을 그린 뒤 읽은 글자): 페이지 다른 상품 가격·날짜보다 본문 가격·출발일을 먼저, 18홀*3회 = 3라운드,
// '동방' = 샤먼 오리엔트 골프(지역 이름 뗀 이름으로 찾기), 가격표에 없는 골프장은 unmatched 로.
const cn = E.buildCalcIndex([{ date: '2026-12-28', fx: { krw: { CNY: 200 } }, courses: [
  { id: 'x1', name: '푸젠 샤먼 오리엔트 골프', country: 'CN', area: '중국 > 푸젠(복건) Fujian', sub: '샤먼(하문)', offers: [{ site: 'A', price: 800, cur: 'CNY', tot: 800 }] },
  { id: 'x2', name: '오리엔트 골프 클럽 주하이', country: 'CN', area: '중국 > 광둥(광동) Guangdong', offers: [{ site: 'A', price: 600, cur: 'CNY', tot: 600 }] }] }]);
const h = E.parsePackage(readFileSync(new URL('./fixtures/pkg-hanatour-xiamen.txt', import.meta.url), 'utf8'), E.catalogOf(cn), new Date('2026-12-22T00:00:00Z'));
assert.equal(h.nights, 4); assert.equal(h.rounds, 3); assert.equal(h.dates[0], '2026-12-27'); assert.equal(h.prices[0], 1919000);
assert.deepEqual(h.flights, ['ZE0891', 'ZE0892']);
assert.deepEqual(h.courses.map((c) => c.name), ['푸젠 샤먼 오리엔트 골프'], '같은 지역만(주하이 오리엔트는 아님)');
assert.deepEqual(h.unmatched, ['남태무', '천주']);
assert.ok(!h.hotels.includes('호텔') && !h.hotels.includes('항공+호텔'));
assert.equal(h.region, 'xiamen', '샤먼(하문)은 시·군 이름으로 찾아요 → XMN 항공');
// 골프투어로(EUC-KR 옛 페이지): '1일 18홀' = 박 수만큼 라운드, '타이CC'(두 글자 이름) 찾기, 줄 안 호텔 이름, 날짜별 가격표.
const bk = E.buildCalcIndex([{ date: '2026-12-23', fx, courses: [['니칸티 골프 클럽', 'Nikanti Golf Club'], ['나바타니 골프 코스', 'Navatanee Golf Course'], ['타이 컨트리클럽', 'Thai Country Club']]
  .map(([name, nameEn], i) => ({ id: `b${i}`, name, nameEn, country: 'TH', area: '태국 > 방콕', offers: [{ site: 'A', price: 2000, cur: 'THB', tot: 2500 }] })) }]);
const g2 = E.parsePackage(readFileSync(new URL('./fixtures/pkg-golftouro-bangkok.txt', import.meta.url), 'utf8'), E.catalogOf(bk), new Date('2026-12-22T00:00:00Z'));
assert.equal(g2.nights, 3); assert.equal(g2.rounds, 3);
assert.deepEqual(g2.courses.map((c) => c.name).sort(), ['나바타니 골프 코스', '니칸티 골프 클럽', '타이 컨트리클럽']);
assert.ok(g2.hotels.includes('JC 케빈 사톤 호텔'));
assert.equal(g2.prices[0], 1520000);
assert.deepEqual(g2.datePrices, { '2026-12-22': 1550000, '2026-12-25': 1650000 });
assert.equal(g2.includes.baggage, true);
// 실제 골프투어로 화면에 섞인 후기·안내 줄은 호텔로 잡지 않아요(2026-12-23 알파 점검).
const junk = E.parsePackage(['#5성급원베드룸호텔, 구장도 좋았지만 호텔 근처에서 관광하니 재밌었어요!... [more]', '■ 시내 특급 호텔 (2인1실)', '라운드 후에는 호텔 수영장', '시내 호텔에 머물며 라운드 후 야시장', '숙박 호텔 자세히 보기', '숙박 호텔', 'JC 케빈 사톤 방콕 호텔 JC Kevin Sathorn Ban', 'JC 케빈 사톤 호텔', '3박5일 18홀*3회 1,520,000원'].join('\n'), E.catalogOf(bk), new Date('2026-12-22T00:00:00Z'));
assert.deepEqual(junk.hotels, ['JC 케빈 사톤 호텔']);
console.log('calc engine ok');

// 목록에서 나라를 넘기면 그 나라 골프장만 찾아요(사이트 메뉴의 다른 나라 지명 오인 방지).
{
  const both = [{ id: 'a', name: '그린우드 골프 클럽', country: 'TH', keys: ['그린우드'] }, { id: 'b', name: '그린우드 말레이', country: 'MY', keys: ['그린우드말레이'] }];
  assert.equal(E.findCourses('그린우드말레이 그린우드', both, ['TH']).map((c) => c.id).join(), 'a');
  assert.deepEqual(E.GROUP_CODES['중국·홍콩·마카오'], ['CN', 'HK', 'MO']);
}
console.log('나라 힌트 ok');

// 상품명의 도시로 지역을 좁혀요: 기타큐슈 → 후쿠오카현. 상품명 지역에 맞는 골프장이 없으면 틀린 지역 대신 빈 값.
{
  const jp = [{ id: 'o', name: '오키나와 컨트리클럽', country: 'JP', area: '오키나와현 (나하)', keys: ['슈리노모리'] }, { id: 'f', name: '모지 골프클럽', country: 'JP', area: '후쿠오카현 (후쿠오카)', keys: ['모지가오카'] }];
  const txt = '슈리노모리 모지가오카';
  assert.equal(E.findCourses(txt, jp, ['JP'], '[기타큐슈] 시내 호텔 다색 골프').map((c) => c.id).join(), 'f');
  assert.equal(E.findCourses('슈리노모리', jp, ['JP'], '[기타큐슈] 다색 골프').length, 0);
  assert.equal(E.findCourses('슈리노모리', jp, ['JP'], '').map((c) => c.id).join(), 'o');
}
console.log('도시 힌트 ok');

// 상품명 도시(가고시마)의 골프장이 가격표에 없으면 다른 도시 골프장을 쓰지 않아요.
{
  const jp = [{ id: 'o', name: 'x', country: 'JP', area: '오키나와현 (나하)', keys: ['슈리노모리'] }];
  assert.equal(E.findCourses('슈리노모리', jp, ['JP'], '가고시마 다색골프 3,4일').length, 0);
  assert.equal(E.findCourses('슈리노모리', jp, ['JP'], '다색골프 3,4일').length, 1);
}
console.log('없는 도시 ok');
