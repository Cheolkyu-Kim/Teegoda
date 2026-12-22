// 바이골프 서비스 아이콘 회귀 테스트(2026-12-08): 아이콘이 있는 행은 포함 항목이 확정이라 '확인필요'로 남지 않아야 해요.
// 실행: node tests/baigolf-icons.test.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const dir = mkdtempSync(path.join(tmpdir(), 'bgi-'));
const D = '2026-12-09';
const row = (o) => ({ source: 'baigolf', playDate: D, teeTime: '08:30', reserveUrl: 'https://example.com', ...o });
writeFileSync(path.join(dir, 'rows.json'), JSON.stringify([
  // 캐디·카트 아이콘 모두 → 포함가
  row({ country: 'CN', region: '하이난', courseId: '91', courseName: '아이콘 둘', price: 877, currency: 'CNY', services: ['18홀', '캐디', '2인 카트'], holes: 18, caddie: true, cart: true }),
  // 캐디만(카트 아이콘 없음) → 카트 현장 별도, 비교 제외
  row({ country: 'TH', region: '방콕', courseId: '92', courseName: '캐디만', price: 2000, currency: 'THB', services: ['18홀', '캐디'], holes: 18, caddie: true }),
  // 호주 18홀 아이콘만 → 노캐디 셀프라운드, 카트 선택, 비교 포함
  row({ country: 'AU', region: '퀸즐랜드 주', courseId: '93', courseName: '호주 걷기', price: 87, currency: 'AUD', services: ['18홀'], holes: 18 }),
  // 아이콘 정보가 없는 예전 데이터 → 그대로 확인필요(tot 없음)
  // 골프세이버스: 구조화 값은 false 인데 상품 이름에 캐디·카트가 있으면 포함
  { source: 'golfsavers', playDate: D, country: 'ID', region: 'Batam Island', courseId: 'gs1', courseName: 'GS Batam Test', price: 72, cur: 'SGD', productName: '18 Holes + Caddie + Shared Cart (Early Start)', caddie: false, cart: false, caddieAvail: false, cartAvail: false, teeFrom: '06:00', teeTo: '09:00', reserveUrl: 'https://example.com' },
  row({ country: 'MY', region: '쿠알라룸푸르', courseId: '94', courseName: '정보 없음', price: 300, currency: 'MYR' }),
]));
execFileSync('node', [new URL('../scripts/build-prototype-data.mjs', import.meta.url).pathname, '--date', D, '--in', dir, '--out', dir], { stdio: 'ignore' });
const out = JSON.parse(readFileSync(path.join(dir, `real-${D}.json`), 'utf8')).courses;
const o = (name) => out.find((c) => c.name === name).offers[0];
assert.equal(o('아이콘 둘').tot, 877); assert.ok(o('아이콘 둘').ci && o('아이콘 둘').ki && !o('아이콘 둘').nb);
assert.equal(o('캐디만').tot, 2000); assert.ok(o('캐디만').ci && o('캐디만').kx);
assert.equal(o('호주 걷기').tot, 87); assert.ok(o('호주 걷기').kop && !o('호주 걷기').nb && !o('호주 걷기').cx);
assert.equal(o('정보 없음').tot, undefined);
assert.equal(o('GS Batam Test').tot, 74.88); assert.equal(o('GS Batam Test').sf, 2.88); // 골프세이버스 결제 처리 수수료 4% 포함(2026-12-22) assert.ok(o('GS Batam Test').ci && o('GS Batam Test').ki);
for (const c of out) for (const x of c.offers) assert.equal(x._sv, undefined);
console.log('바이골프 아이콘 테스트 통과');
