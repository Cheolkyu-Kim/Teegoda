// 골프장 소개 페이지(/golf/...)의 최저가는 통화가 다른 가격끼리 숫자 그대로 비교하면 안 됩니다.
// 2026-12-22: 소노 펠리체 하이퐁에서 골프세이버스 112달러(약 15만원)가 골프부킹 155만동(약 8만원)보다 싸다고 나왔어요.
// 실행: node tests/seo-currency.test.mjs
import assert from 'node:assert/strict';
import { cheapest, krwPrice, toKrw } from '../scripts/seo-pages.mjs';

const fx = { krw: { USD: 1334, VND: 0.0511, THB: 39, CNY: 199 } };
const usd = { site: '골프세이버스', price: 112, cur: 'USD' }, vnd = { site: '골프부킹', price: 1550000, cur: 'VND' };
assert.equal(cheapest([usd, vnd], fx), vnd, '원화로 더 싼 쪽이 최저가');
assert.equal(cheapest([vnd, usd], fx), vnd, '순서와 상관없어야 해요');
assert.equal(cheapest([{ price: 881, cur: 'CNY' }, { price: 2250, cur: 'THB' }], fx).cur, 'THB');
assert.equal(cheapest([{ price: 1000, tot: 3000, cur: 'THB' }, { price: 2500, tot: 2500, cur: 'THB' }], fx).tot, 2500, '캐디·카트 포함 합계로 비교');
assert.equal(cheapest([{ price: 5, cur: 'XXX' }, usd], fx), usd, '환율을 모르는 통화는 최저가가 될 수 없어요');
assert.equal(toKrw(5, 'XXX', fx), null);
assert.equal(krwPrice({ price: 50000 }, fx), 50000);
console.log('seo-currency: ok');
