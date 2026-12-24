import test from 'node:test';
import assert from 'node:assert/strict';
import { hubArea, hubPool, isShort, basisValue, incLabel } from '../scripts/seo-pages.mjs';

test('지역 이름: 대한민국은 시·군, 일본은 현, 그 밖은 지역', () => {
  assert.deepEqual(hubArea({ country: 'KR', area: '경기남부 > 용인', city: '용인' }), { name: '용인', hint: '경기남부', raw: '용인' });
  assert.equal(hubArea({ country: 'KR', area: '영남' }), null);
  assert.deepEqual(hubArea({ country: 'JP', area: '효고현 (고베·오사카 근교)' }), { name: '효고현', hint: '고베·오사카 근교', raw: '효고현 (고베·오사카 근교)' });
  assert.deepEqual(hubArea({ country: 'TH', area: '태국 > 파타야' }), { name: '파타야', hint: '', raw: '파타야' });
  assert.equal(hubArea({ country: 'CN', area: '중국 > 광둥(광동) Guangdong' }).name, '광둥(광동)');
  assert.equal(hubArea({ country: 'VN', area: '베트남 > 기타 지역' }), null);
});

test('조인·양도와 숙박객 전용·9홀·수수료 미확인 플랜은 지역 최저가에서 빠져요', () => {
  const offers = [
    { site: '골팡 조인', price: 1 },
    { site: '바이골프', price: 2, fu: 1 },
    { site: '골프딕', price: 3, h9: 1 },
    { site: '이츠골프', price: 1, note: '양도 · 4인 필수 · 전화 예약' },
    { site: '골프T', price: 4 },
  ];
  assert.deepEqual(hubPool(offers).map((o) => o.site), ['골프T']);
});

test('파3·쇼트·9홀 코스 구분', () => {
  assert.equal(isShort({ name: '코리아 (9홀)' }), true);
  assert.equal(isShort({ name: '시로이 골프 린칸 쇼트코스' }), true);
  assert.equal(isShort({ name: '아무 이름', p3: 1 }), true);
  assert.equal(isShort({ name: '양지파인CC' }), false);
});

test('비교 기준: 해외는 1인 총액(+카트 선택), 일본·대한민국은 표시 가격', () => {
  assert.equal(basisValue({ price: 700, tot: 1780 }, 'TH'), 1780);
  assert.equal(basisValue({ price: 1000, tot: 1500, ko: 300 }, 'TH'), 1800);
  assert.equal(basisValue({ price: 60000, tot: 60000 }, 'KR'), 60000);
  assert.equal(basisValue({ price: 5400 }, 'JP'), 5400);
  assert.equal(incLabel({}, 'KR'), '그린피 · 캐디피·카트비 현장 별도');
  assert.equal(incLabel({ tot: 1, ci: 1, ki: 1 }, 'VN'), '캐디·카트 포함');
});

test('일본은 컴페·연령 한정·4인 불가 플랜을, 모든 나라는 nb 플랜을 뺍니다', () => {
  const jp = [{ site: 'a', price: 1, cur: 'JPY', compe: 1 }, { site: 'b', price: 2, cur: 'JPY', ag: 1 }, { site: 'c', price: 3, cur: 'JPY', pmin: 1, pmax: 3 }, { site: 'd', price: 4, cur: 'JPY' }];
  assert.deepEqual(hubPool(jp, 'JP').map((o) => o.site), ['d']);
  assert.deepEqual(hubPool([{ site: 'x', price: 1, nb: 1 }, { site: 'y', price: 2 }], 'MY').map((o) => o.site), ['y']);
});
