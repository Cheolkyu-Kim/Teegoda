// 일본어·중국어 지역 페이지: 번역, 주소, 언어 연결 표시 확인. 실행: node --test tests/seo-locales.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { altTags, incLabel, regionPage, toKrw } from '../scripts/seo-pages.mjs';
import { incLocal, loadLocales, localHub } from '../scripts/seo-locales.mjs';

const TR = await loadLocales();
const fx = { krw: { THB: 40, JPY: 10, CNY: 200 } };
const o = { site: '골프딕', cur: 'THB', tot: 2500, price: 2000, xc: 400, xk: 100 };
const hub = (x = {}) => ({ name: '파타야', cname: '태국', cc: 'th', country: 'TH', list: [1, 2, 3], ...x });
const build = (lang, h = hub(), offer = o) => localHub({ lang, tr: TR[lang], h, rows: [{ e: { c: { name: '가', nameEn: 'Alpha Golf Club', country: 'TH' } }, b: { o: offer, date: '2027-01-15', fx } }], shorts: [], hubFrom: '2027-01-15', hubTo: '2027-01-21', price: (v) => v.tot, toKrw, incLabel });

test('일본어·중국어 페이지: 주소는 영어 지역 이름, 글에 한국어가 없고 그 나라 돈으로도 보여요', () => {
  const ja = build('ja'); const zh = build('zh');
  assert.equal(ja.path, 'ja/golf/th/pattaya/'); assert.equal(zh.path, 'zh/golf/th/pattaya/');
  for (const p of [ja, zh]) assert.doesNotMatch(p.title + p.desc + p.heading + p.summary, /[가-힣]|NaN|undefined/);
  assert.match(ja.title, /パタヤ/); assert.match(zh.title, /芭提雅/);
  assert.match(ja.summary, /฿2,500.*約10,000円/); assert.match(zh.summary, /฿2,500.*约500元人民币/);
});
test('세금 포함은 확인된 예약처에만 적어요', () => {
  assert.match(build('ja').summary, /税込み/);
  assert.doesNotMatch(build('ja', hub(), { ...o, site: '바이골프' }).summary, /税込み/);
});
test('번역이 없는 지역과 동남아 밖은 만들지 않아요', () => {
  assert.equal(build('ja', hub({ name: '없는지역이름' })), null);
  assert.equal(build('ja', hub({ country: 'JP' })), null);
});
test('포함 내역 조각은 모두 번역이 있어요', async () => {
  const src = (await readFile(new URL('../scripts/seo-pages.mjs', import.meta.url), 'utf8')).match(/export function incLabel[\s\S]*?\n}/)[0];
  const skip = /대한민국|캐디피·카트비|셀프 플레이|부가세/;
  for (const m of src.split('\n').filter((l) => !/^\s*\/\/|country === '(KR|JP)'/.test(l)).join('\n').matchAll(/'([^'\n]*[가-힣][^'\n]*)'/g)) {
    if (skip.test(m[1]) || ['골프딕'].includes(m[1])) continue;
    for (const lang of ['ja', 'zh']) assert.ok(incLocal(m[1].replace(/^ · /, ''), lang), `${lang}: ${m[1]}`);
  }
});
test('언어 표시: 서로를 가리키고, 일본어 주소는 일본어로 열려요', () => {
  const alts = [['ko', 'golf/th/파타야-골프장/'], ['ja', 'ja/golf/th/pattaya/'], ['zh', 'zh/golf/th/pattaya/']];
  assert.deepEqual([...altTags('https://t.com/', alts).matchAll(/hreflang="([^"]+)"/g)].map((m) => m[1]), ['ko', 'x-default', 'ja', 'zh-Hans']);
  const home = '<html lang="ko"><head><title>x</title></head><body></body></html>';
  const arg = { site: 'https://t.com/', path: 'p/', title: 't', desc: 'd', ld: {}, preset: {}, heading: '', summary: '', alts };
  const ja = regionPage(home, { ...arg, lang: 'ja' });
  assert.match(ja, /<html lang="ja">/); assert.match(ja, /window\.TG_LANG='ja'/); assert.equal(ja.match(/rel="alternate"/g).length, 4);
  assert.doesNotMatch(regionPage(home, arg), /TG_LANG/);
});
