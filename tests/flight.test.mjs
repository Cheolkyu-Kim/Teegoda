// server/flight.mjs: 직항 우선, 직항 없으면 경유, 통화가 krw 가 아니면 버림, 토큰 없으면 꺼짐.
import assert from 'node:assert/strict';
const { flightQuote } = await import('../server/flight.mjs');
assert.equal((await flightQuote({ to: 'BKK', dep: '2027-01-14', ret: '2027-01-18' })).reason, 'off');
process.env.TRAVELPAYOUTS_TOKEN = 'x';
const calls = [];
globalThis.fetch = async (u) => {
  const q = new URL(u).searchParams; calls.push(`${q.get('origin')}-${q.get('destination')}-${q.get('direct')}`);
  const body = (data, currency = 'krw') => ({ ok: true, json: async () => ({ success: true, currency, data }) });
  if (q.get('origin') === 'ICN' && q.get('direct') === 'true') return body([{ price: 300803, airline: 'TW', flight_number: '101', transfers: 0 }]);
  if (q.get('origin') === 'BKK' && q.get('direct') === 'true') return body([]);
  if (q.get('origin') === 'BKK') return body([{ price: 210000, airline: 'UO', flight_number: '1', transfers: 1 }]);
  return body([{ price: 1, transfers: 0 }], 'usd');
};
const r = await flightQuote({ to: 'BKK', dep: '2027-01-14', ret: '2027-01-18' });
assert.equal(r.ok, true); assert.equal(r.total, 510803); assert.equal(r.out.direct, true); assert.equal(r.back.direct, false);
const u = await flightQuote({ from: 'ICN', to: 'DAD', dep: '2027-01-14', ret: '2027-01-18' });
assert.equal(u.ok, false, '통화가 krw 가 아니면 쓰지 않아요');
assert.equal((await flightQuote({ to: 'bk', dep: '2027-01-14', ret: '2027-01-18' })).reason, 'bad');
console.log('flight ok');
