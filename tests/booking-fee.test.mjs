// 바이골프 현장 결제 상품의 서비스 수수료(2026-12-21 사용자 확인): 아는 금액은 더하고, 모르면 fu 표시로 최저가 비교에서 뺍니다.
import assert from 'node:assert/strict';
import { baigolfFee, feeNote } from '../scripts/booking-fee.mjs';

const T = { baigolf: { courses: { 9956: { fee: 400000, cur: 'VND' } } } };
assert.equal(baigolfFee({ payOnSite: undefined, courseId: '9956', currency: 'VND' }, T), null); // 사전 결제: 수수료 없음
assert.deepEqual(baigolfFee({ payOnSite: true, courseId: '9956', currency: 'VND' }, T), { fee: 400000, cur: 'VND' });
assert.deepEqual(baigolfFee({ payOnSite: true, courseId: '9956', currency: 'CNY' }, T), { unknown: true }); // 통화가 다르면 더하지 않음
assert.deepEqual(baigolfFee({ payOnSite: true, courseId: '1', currency: 'THB' }, T), { unknown: true });
assert.match(feeNote({ unknown: true }), /최저가 비교 제외/);
assert.match(feeNote({ fee: 400000, cur: 'VND' }), /400,000/);
// 실제 표에 베트남 골프 앤 컨트리클럽이 들어 있어요.
assert.deepEqual(baigolfFee({ payOnSite: true, courseId: '9956', currency: 'VND' }), { fee: 400000, cur: 'VND' });
// 일본 '현장 현금 결제'(data-is-fee=1, 예전 원본은 보증금 없는 일본 현장 결제)는 수수료 없음, 일본 보증금 상품은 수수료 있음
assert.equal(baigolfFee({ payOnSite: true, isFee: true, country: 'JP', courseId: '1', currency: 'JPY' }, T), null);
assert.equal(baigolfFee({ payOnSite: true, country: 'JP', courseId: '1', currency: 'JPY' }, T), null);
assert.deepEqual(baigolfFee({ payOnSite: true, deposit: true, country: 'JP', courseId: '19170', currency: 'JPY' }), { fee: 2000, cur: 'JPY' });
assert.deepEqual(baigolfFee({ payOnSite: true, isFee: false, country: 'TW', courseId: '10012', currency: 'TWD' }), { fee: 500, cur: 'TWD' });
assert.deepEqual(baigolfFee({ payOnSite: true, deposit: true, country: 'KR', courseId: '11158', currency: 'KRW' }), { fee: 70000, cur: 'KRW' });
console.log('booking-fee ok');
