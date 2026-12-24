// 늦은 티타임(해 지기 전 18홀 어려움) 판단: 일몰 계산, 출발 시각 읽기, 야간 조명 예외(사용자 요청 2026-12-24)
import assert from 'node:assert/strict';
import { sunsetMin, startMin, markLate, tzOf } from '../scripts/daylight.mjs';
const hm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
// 알려진 일몰(12/30): 방콕 약 18:00, 서울 약 17:22, 도쿄 약 16:36
const near = (a, b) => assert.ok(Math.abs(a - b) <= 5, `${hm(a)} vs ${hm(b)}`);
near(sunsetMin(13.75, 100.5, '2026-12-30', tzOf('TH')), 18 * 60);
near(sunsetMin(37.57, 126.98, '2026-12-30', tzOf('KR')), 17 * 60 + 22);
near(sunsetMin(35.68, 139.69, '2026-12-30', tzOf('JP')), 16 * 60 + 36);
assert.equal(tzOf('ID', -8.6, 115.2), 'Asia/Makassar');
assert.equal(tzOf('US', 40, -100), null); // 시간대가 여럿인데 하와이가 아니면 판단 안 함
assert.equal(startMin('06:00~14:00'), 360);
assert.equal(startMin('13:00,08:30'), 510);
assert.equal(startMin('10時台,11時'), 600);
assert.equal(startMin(null), null);
// 치앙마이 12/30 (일몰 약 17:57 → 13:27 이후 출발은 늦은 티타임)
const cm = { country: 'TH', lat: 18.79, lng: 98.98, date: '2026-12-30' };
let o = [{ time: '07:00' }, { time: '13:20' }, { time: '16:00' }];
assert.equal(markLate(o, cm), 1);
assert.deepEqual(o.map((x) => !!x.dk), [false, false, true]);
// 해 진 뒤에도 티타임을 파는 곳(조명)·'ナイター' 플랜은 예외
o = [{ time: '07:00' }, { time: '16:00' }, { time: '19:00' }];
assert.equal(markLate(o, cm), 0);
o = [{ time: '15:00', planJa: '薄暮ナイタープラン' }];
assert.equal(markLate(o, { country: 'JP', lat: 35.68, lng: 139.69, date: '2026-12-30' }), 0);
// 위치·시간대를 모르면 판단하지 않음
o = [{ time: '16:00' }];
assert.equal(markLate(o, { country: 'GB', lat: null, lng: null, date: '2026-12-30' }), 0);
console.log('daylight ok');
