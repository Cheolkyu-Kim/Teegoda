// 언어를 바꾸면 화면 화폐도 바뀌는지: 템플릿의 환율·화폐 함수만 떼어 실제로 돌려 봐요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const html = await readFile('prototype/real-template.html', 'utf8');
const i18n = await readFile('prototype/addons/i18n/i18n.js', 'utf8');
const line = (s) => { const l = html.split('\n').find((x) => x.startsWith(s)); assert.ok(l, s); return l; };
const src = ['const won=', 'const curFmt=', 'const money=', 'const krw=', 'const CUR_NM=', 'const HCUR=', 'const homeRate=', 'const home=', 'const isHome=', 'const apx=', 'const fmt=', 'const fmt2='].map(line).join('\n');
const run = (lang, cur = 'HOME') => vm.runInNewContext(`const JPY_KRW=8,THB_KRW=40,VND_KRW=.05,USD_KRW=1400,FXK={CNY:200},DATA={},st={cur:'${cur}'};${src};({fmt,fmt2,apx,HCUR,HCUR_NM})`, { window: { TGI18N: { lang } }, TGI18N: { lang }, Intl });

test('언어마다 그 나라 화폐로 보여요', () => {
  assert.deepEqual(['ko', 'ja', 'zh', 'en'].map((l) => run(l).fmt(700, 'THB')), ['₩28,000', '¥3,500', 'CN¥140', 'US$20']);
  assert.deepEqual(['ko', 'ja', 'zh', 'en'].map((l) => run(l).HCUR_NM), ['원화', '엔화', '위안', '달러']);
  assert.equal(run('ja').fmt2(700, 'THB'), '฿700');
});
test('현지 통화를 고르면 현지 금액이 앞에 와요', () => {
  assert.equal(run('zh', 'ORIG').fmt(700, 'THB'), '฿700');
  assert.equal(run('zh', 'ORIG').fmt2(700, 'THB'), 'CN¥140');
});
test('보는 언어의 화폐와 같은 가격은 환산하지도, 두 번 적지도 않아요', () => {
  assert.equal(run('ja').fmt(4990, 'JPY'), '¥4,990');
  assert.equal(run('ja').fmt2(4990, 'JPY'), '');
  assert.equal(run('ja').apx(4990, 'JPY'), '');
  assert.equal(run('ko').fmt2(50000, undefined), '');
  assert.equal(run('ja').fmt2(50000, undefined), '₩50,000');
});
test('엔·위안·달러로 적힌 문구도 옮겨져요', () => {
  const tr = (lang, t) => { const w = { TG_LANG: lang }; vm.runInNewContext(i18n, { window: w, navigator: {}, localStorage: { getItem: () => null }, document: {}, location: {} }); return w.TGI18N.tr(t); };
  assert.equal(tr('zh', '약 CN¥1,175'), '约CN¥1,175');
  assert.equal(tr('en', '약 US$176'), 'approx. US$176');
  assert.equal(tr('ja', '2주 평균 ¥10,984'), '2週間平均 ¥10,984');
});
