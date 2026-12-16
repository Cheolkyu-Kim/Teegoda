// 일본 같은 골프장 합치기 회귀 테스트(2026-12-11, 사용자 지적: 자란 '가누차 리조트 가누차 골프코스'와 라쿠텐 GORA '가누차 골프코스'가 카드 2장).
// 실행: node tests/jp-same-club.test.mjs  (PR 마다 .github/workflows/tests.yml 에서도 돌아요)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { jpGoraMatcher } from '../scripts/jp-ko.mjs';

// 1) 이름 맞추기: 같은 골프장은 붙고, 다른 코스·다른 골프장은 붙지 않아야 해요.
const G = (nameJa, area) => ({ nameJa, name: nameJa, area });
const courses = new Map([
  ['jp-gora-470007', G('カヌチャゴルフコース', '오키나와현 (나하)')],
  ['jp-gora-430039', G('トライアルゴルフ&リゾート(旧:南阿蘇カントリークラブ)', '구마모토현 (구마모토)')],
  ['jp-gora-430004', G('トライアルゴルフ&リゾート ASO COURSE(旧:阿蘇東急ゴルフクラブ)', '구마모토현 (구마모토)')],
  ['jp-gora-410006', G('CYKAN Winner’s GOLF CLUB', '사가현 (후쿠오카 근교·사가)')],
  ['jp-gora-520158', G('レイクフォレストリゾート センチュリーコース', '교토부 (교토)')],
  ['jp-gora-260029', G('レイクフォレストリゾート バードスプリングコース', '교토부 (교토)')],
  ['jp-gora-250008', G('大津カントリークラブ 東コース', '시가현 (교토 근교)')],
  ['jp-gora-80073', G('セントラルゴルフクラブ', '이바라키현 (도쿄 근교·미토)')],
]);
const m = jpGoraMatcher(courses);
assert.equal(m('カヌチャリゾート カヌチャゴルフコース', '沖縄県'), 'jp-gora-470007');
assert.equal(m('カヌチャリゾート カヌチャゴルフコース', '沖縄'), 'jp-gora-470007');
assert.equal(m('[南阿蘇コース]トライアルゴルフ&リゾート', '熊本県'), 'jp-gora-430039');
assert.equal(m('[阿蘇コース]トライアルゴルフ&リゾート', '熊本県'), 'jp-gora-430004'); // '阿蘇'가 '南阿蘇'에 붙으면 안 됨
assert.equal(m('CYKAN Winners GOLF CLUB(旧:WITHIN STYLE G.C)', '佐賀県'), 'jp-gora-410006');
assert.equal(m('レイクフォレストリゾート ザ・センチュリーコース', '京都府'), 'jp-gora-520158');
assert.equal(m('大津カントリークラブ 東コース', '滋賀県'), 'jp-gora-250008');
// 붙으면 안 되는 것: 다른 코스, 다른 현, 코스 이름 토막만 같은 곳
assert.equal(m('大津カントリークラブ 西コース', '滋賀県'), null);
assert.equal(m('セントラルゴルフクラブ NEWコース', '茨城県'), null);
assert.equal(m('カヌチャリゾート カヌチャゴルフコース', '北海道'), null);
assert.equal(m('びわ湖カントリー倶楽部 東コース', '滋賀県'), null);

// 2) 실제 빌드: 자란 가누차가 GORA 가누차 카드에 붙고, 숙박객 전용 플랜은 빠져야 해요.
const dir = mkdtempSync(path.join(tmpdir(), 'jpclub-'));
const D = '2026-12-17';
writeFileSync(path.join(dir, 'rows.json'), JSON.stringify([
  { source: 'rakuten-gora', country: 'JP', courseId: '470007', courseName: 'カヌチャゴルフコース', area: '沖縄県', playDate: D, teeTime: '08:00', priceJpy: 24000, planName: '【外来者】平日セルフ/スルー', planId: 1, planUrl: 'https://example.com/1' },
  { source: 'rakuten-gora', country: 'JP', courseId: '470007', courseName: 'カヌチャゴルフコース', area: '沖縄県', playDate: D, teeTime: '08:00', priceJpy: 19756, planName: '[超トク]【宿泊者限定】平日スルー', planId: 2, planUrl: 'https://example.com/2' },
  { source: 'jalan', country: 'JP', courseId: 'gc02543', courseName: 'カヌチャリゾート カヌチャゴルフコース', pref: '沖縄県', playDate: D, price: 18956, planName: '【宿泊者用】セルフ・乗用※GPSカートナビ付', reserveUrl: 'https://example.com/j1' },
  { source: 'jalan', country: 'JP', courseId: 'gc02543', courseName: 'カヌチャリゾート カヌチャゴルフコース', pref: '沖縄県', playDate: D, price: 24500, planName: '【一般】セルフ・乗用', reserveUrl: 'https://example.com/j2' },
]));
execFileSync('node', [new URL('../scripts/build-prototype-data.mjs', import.meta.url).pathname, '--date', D, '--in', dir, '--out', dir], { stdio: 'ignore' });
const out = JSON.parse(readFileSync(path.join(dir, `real-${D}.json`), 'utf8')).courses.filter((c) => /カヌチャ/.test(c.nameJa || ''));
assert.equal(out.length, 1, `가누차 카드가 ${out.length}장`);
assert.equal(out[0].id, 'jp-gora-470007');
// 숙박객 전용 플랜은 옵션에 남기고(guest:1) 최저가에서만 뺍니다(사용자 요청 2026-12-16).
assert.deepEqual(out[0].offers.map((o) => o.price).sort((a, b) => a - b), [18956, 19756, 24000, 24500]);
assert.deepEqual(out[0].offers.filter((o) => o.guest).map((o) => o.price).sort((a, b) => a - b), [18956, 19756]);
assert.ok(out[0].offers.filter((o) => !o.guest).every((o) => !/宿泊者/.test(o.planJa || '')));
// 사이트 데이터로 합칠 때 카드 최저가(minPrice)는 숙박객 전용을 뺀 값
execFileSync('node', [new URL('../scripts/embed-data.mjs', import.meta.url).pathname, '--max-offers', '30', '--split', path.join(dir, 'site'), path.join(dir, `real-${D}.json`)], { stdio: 'ignore', cwd: new URL('..', import.meta.url).pathname });
const site = JSON.parse(readFileSync(path.join(dir, 'site', 'days', `real-${D}.json`), 'utf8')).courses.find((c) => /カヌチャ/.test(c.nameJa || ''));
assert.equal(site.minPrice, 24000);
assert.equal(site.offers.filter((o) => o.guest).length, 2);
console.log('일본 같은 골프장 합치기 테스트 통과');
