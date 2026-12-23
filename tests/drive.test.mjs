// 도심에서 걸리는 시간: 반올림·주소 나누기·도심 고르기·외국어 문구를 확인합니다.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { driveOf, addressQueries, outliers, withTraffic } from '../scripts/drive/lib.mjs';
const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

const T = { a: ['x', ['방콕', 52], ['파타야', 78]], b: ['c', ['방콕', 8]], d: ['t', ['방콕', 44]], e: ['t', ['방콕', 9]] };
assert.deepEqual(driveOf(T, 'zz+a'), [['방콕', 50], ['파타야', 80]]);
assert.deepEqual(driveOf(T, 'b'), [['방콕', 30]]);         // 구·군 중심만 아는 곳은 '5분'처럼 적지 않아요
assert.deepEqual(driveOf(T, 'b+a')[0], ['방콕', 50]);      // 위치를 더 정확히 아는 예약처 값을 씁니다
assert.equal(driveOf(T, 'q'), null);
assert.deepEqual(addressQueries('CN', '烟台市龙口市龙口南山旅游景区'), ['烟台市龙口市龙口南山旅游景区', '烟台市龙口市', '烟台市']);
assert.deepEqual(addressQueries('JP', '〒402-0045山梨県都留市大幡舟井沢3036'), ['山梨県都留市大幡舟井沢', '山梨県都留市']);

assert.equal(addressQueries('TW', '台湾台南县新化镇知母义1号').pop(), '台南市');
assert.deepEqual(outliers([[23, 120, 'x'], [23.1, 120.1, 't'], [23, 120.1, 't'], [23.7, 121.4, 't']].map((p) => ({ key: 'TW|a|타이난', p }))).map((x) => x.p[1]), [121.4]);

// 평소 교통 추정: 정체율을 아는 도심은 처음 15분, 모르는 도심은 처음 10분에만 더해요
const TR = JSON.parse(read('collectors/geo/city-traffic.json'));
assert.equal(Math.round(withTraffic('TH', '방콕', 52, TR)), 62);
assert.equal(withTraffic('KH', '프놈펜', 40, TR), 44);
assert.deepEqual(driveOf(T, 'a', 'TH', TR), [['방콕', 60], ['파타야', 80]]);
assert.equal(driveOf(T, 'e'), null);                       // 주소로 찾은 자리가 시내 한가운데면 적지 않아요
assert.equal(driveOf({ 'sea-gk-28': ['x', ['호치민', 23]] }, 'x+sea-gk-28'), null);

const H = JSON.parse(read('collectors/geo/city-hubs.json'));
const hubs = Object.entries(H).filter(([k]) => !k.startsWith('_')).flatMap(([, v]) => v);
for (const h of hubs) { assert.ok(/^\S+$/.test(h[0]) && Math.abs(h[1]) <= 90 && Math.abs(h[2]) <= 180, h[0]); assert.ok(h.slice(3).length === 3 && !h.slice(3).some((x) => !x || /[가-힣]/.test(x)), `${h[0]} 외국어 이름`); }

for (const cc in TR) if (cc !== '_note') for (const h in TR[cc]) assert.ok(H[cc].some((x) => x[0] === h), `${cc} ${h} 도심 이름`);

const src = read('prototype/addons/i18n/i18n.js');
const tr = (lang, s) => { const window = { TG_HUBS: Object.fromEntries(hubs.map((h) => [h[0], [h[4], h[5], h[3]]])) };
  vm.runInNewContext(src, { window, localStorage: { getItem: () => lang }, navigator: { language: lang }, document: { documentElement: {} }, MutationObserver: class {} }); return window.TGI18N.tr(s); };
assert.equal(tr('en', '방콕 도심에서 차로 약 1시간 20분'), '~1 hr 20 min drive from central Bangkok');
assert.equal(tr('ja', '방콕 도심에서 차로 약 50분'), 'バンコク中心部から車で約50分');
assert.equal(tr('zh', '방콕 도심에서 차로 약 2시간'), '距曼谷市中心车程约2小时');
for (const l of ['en', 'ja', 'zh']) assert.ok(!/[가-힣]/.test(tr(l, '(추정)' + '') + tr(l, '평소 교통을 더해 추정한 시간이라 실제와 다를 수 있어요')));

const tpl = read('prototype/real-template.html');
const code = tpl.slice(tpl.indexOf('const HOME='), tpl.indexOf('const areaTxt='));
const run = (langs, st, c, tz = 'UTC') => vm.runInNewContext(`${code};[HOME,driveTxt(c)]`, { navigator: { languages: langs }, st, c, esc: (x) => x, Intl: { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: tz }) }) } });
const hyogo = { country: 'JP', dt: [['고베', 40], ['오사카', 65]] };
assert.equal(run(['ko-KR'], { country: 'JP', region: '', rlabel: '' }, hyogo)[1], '고베 도심에서 차로 약 40분');
assert.equal(run(['ko-KR'], { country: 'JP', region: '오사카부|효고현', rlabel: '오사카' }, hyogo)[1], '오사카 도심에서 차로 약 1시간 5분');
assert.equal(run(['ja-JP'], { country: 'JP', region: '', rlabel: '' }, hyogo)[1], '');   // 일본 사람에게 일본 골프장은 해외가 아니에요
assert.equal(run(['ko'], { country: 'JP' }, hyogo, 'Asia/Tokyo')[0], 'KR');              // 일본 여행 중에 열어도 한국 이용자
assert.equal(run(['en-US'], { country: 'KR' }, { country: 'KR' }, 'Asia/Seoul')[0], 'KR');
assert.equal(run(['ko'], { country: 'VN' }, { country: 'VN', dt: [] })[1], '');              // 4시간 안에 도심이 없는 곳은 시간을 적지 않아요
assert.equal(run(['ko'], { country: 'VN' }, { country: 'VN' })[1], '');
console.log(`도심 시간: 도심 ${hubs.length}곳, 문구·도심 고르기 통과`);
