// 해외 골프장 이름 회귀 테스트(사용자 요청 2026-12-08): 뜻 번역('소나무 골프') 대신 정식 영어 이름의 음차로 보여 주고,
// 영어 표기만 다른 같은 골프장(The Pine Golf and Lodge / The Pine Golf Club)은 한 카드로 묶여야 해요.
// 실행: node tests/overseas-names.test.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = new URL('..', import.meta.url).pathname;
const dir = mkdtempSync(path.join(tmpdir(), 'ovn-'));
const D = '2026-12-09';
const row = (o) => ({ playDate: D, reserveUrl: 'https://example.com', ...o });
writeFileSync(path.join(dir, 'rows.json'), JSON.stringify([
  row({ source: 'golfdigg', slug: 'the-pine', courseId: 'p1', courseName: 'The Pine Golf Club', location: 'Pathum Thani', lat: 14.06, lng: 100.66, price: 1100, currency: 'THB', caddyFee: 400 }),
  row({ source: 'baigolf', country: 'TH', courseId: '22906', courseName: '소나무 골프', courseNameEn: 'The Pine Golf and Lodge', address: 'Pathum Thani', price: 2000, currency: 'THB', teeTime: '07:00' }),
  row({ source: 'baigolf', country: 'LA', region: '비엔티안', courseId: '9694', courseName: '라오 골프클럽', courseNameEn: 'Lao Country Club', price: 50, currency: 'USD' }),
  row({ source: 'golfsavers', country: 'LA', region: 'Vientiane', courseId: 'g1', courseName: 'Lao Country Club', price: 55, cur: 'USD' }),
  row({ source: 'golfbooking-vn', courseId: '2', courseName: '베트남 골프, 빈푹 골프장, 다이라이 골프 클럽, 베트남 골프 부킹', courseNameEn: null, addressAscii: 'Vinh Phuc', price: 1500000, teeTime: '07:00' }),
  row({ source: 'baigolf', country: 'MY', region: '조호르', courseId: 'm1', courseName: '판교 골프 클럽', courseNameEn: 'Impian Golf & Country Club', price: 200, currency: 'MYR' }),
]));
execFileSync('node', [path.join(root, 'scripts/build-prototype-data.mjs'), '--date', D, '--in', dir, '--out', dir], { stdio: 'ignore', cwd: root });
execFileSync('node', [path.join(root, 'scripts/embed-data.mjs'), '--split', path.join(dir, 'site'), path.join(dir, `real-${D}.json`)], { stdio: 'ignore', cwd: root });
const out = JSON.parse(readFileSync(path.join(dir, 'site/days', `real-${D}.json`), 'utf8')).courses;
const byEn = (en) => out.filter((c) => c.nameEn === en);

// 1) 더 파인: 한 카드, 음차 이름, 두 예약처 가격
const pine = byEn('The Pine Golf Club');
assert.equal(pine.length, 1, '더 파인이 한 카드여야 해요');
assert.equal(pine[0].name, '더 파인 골프 클럽');
assert.ok(!out.some((c) => c.name === '소나무 골프'), '뜻 번역 이름이 남으면 안 돼요');
assert.deepEqual([...new Set(pine[0].offers.map((o) => o.site))].sort(), ['골프딕', '바이골프']);
// 2) 흔한 말을 빼면 짧아지는 이름도 묶여야 해요
assert.equal(byEn('Lao Country Club').length, 1);
assert.equal(byEn('Lao Country Club')[0].name, '라오 컨트리클럽');
// 3) 골프부킹 키워드 나열 이름 → 정식 이름
assert.equal(byEn('Dai Lai Star Golf Club')[0]?.name, '다이라이 스타 골프 클럽');
// 4) 엉뚱한 번역(판교) → 음차
assert.equal(byEn('Impian Golf & Country Club')[0]?.name, '임피안 골프 앤 컨트리클럽');
console.log('해외 골프장 이름 테스트 통과');
