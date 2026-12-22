// 외국어 화면에 한국어가 남지 않는지: 한국 골프장 이름표, 시·군 이름표, 안내 문장 틀을 확인합니다.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const HAN = /[가-힣]/;
const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const T = JSON.parse(read('collectors/geo/kr-names-i18n.json'));
for (const [ko, v] of Object.entries(T.names)) {
  assert.ok(v[0] && v[1], `${ko}: 영어·일본어 이름이 있어야 해요`);
  assert.ok(!v.some((x) => HAN.test(x || '')), `${ko}: 번역 이름에 한글이 남았어요`);
}
for (const [ko, v] of Object.entries(T.cityZh)) assert.ok(v && !HAN.test(v), `${ko}: 중국어 시·군 이름`);

const src = read('prototype/addons/i18n/i18n.js');
const load = (lang) => {
  const window = { TG_KR: { names: T.names, cityZh: T.cityZh } };
  vm.runInNewContext(src, { window, localStorage: { getItem: () => lang }, navigator: { language: lang }, document: { documentElement: {} }, MutationObserver: class {} });
  return window.TGI18N;
};
const S = ['2주 평균 ₩120,000', '파3 코스', '경상북부 > 울진', '울진', '원주', '인천', '12/26(토)', '(토)', '골프딕 ›', '가격 비교', '평점·후기',
  '캐디·카트 포함 1인 기준, 최저가 라인은 ',
  '11:02 티타임 ฿2,300. 예약처 3곳 중 가장 싸고, 가장 비싼 곳보다 ฿500 아껴요.', ' ₩30,000. 예약처 2곳의 최저가가 같아요.',
  '에서 티타임 19개를 읽었어요. 최저가는 11:02 티타임 CN¥80.',
  '1인 그린피 기준이에요(캐디피·카트비는 보통 현장에서 따로 내요). 칸을 누르면 그 날짜 예약처 페이지로 가요.',
  '4인 1명 기준 1인 총액(할증·세금 포함)이에요. 칸을 누르면 그 날짜·플랜의 예약 페이지로 가요. 정확한 티오프 시각은 예약 페이지에서 고릅니다.'];
// 다른 사이트로 이동할 때의 안내(basisNote)와 상세 표 아래 설명은 템플릿에서 문장을 그대로 꺼내 확인합니다.
const tpl = read('prototype/real-template.html');
const bn = tpl.slice(tpl.indexOf('function basisNote'), tpl.indexOf("{const LV_KEY='tg-leave-skip'"));
const basisNote = vm.runInNewContext(`const money=(v,c)=>'฿'+v.toLocaleString();${bn};basisNote`);
const o = { cur: 'THB', tot: 2900, xc: 400, xk: 700 };
for (const x of [null, { cur: 'THB', tot: null }, { ...o, ci: 1, ki: 1 }, { ...o, ct: 1, kt: 1 }, o, { ...o, ko: 3200, cur: 'VND' }, { ...o, kop: 1, cx: 1, nb: 1, sf: 90, sfr: 4 }, { ...o, sf: 90, fu: 1 }]) S.push(...basisNote(x));
S.push(...[...tpl.matchAll(/\$\('lv-l'\)\.innerHTML=\[([\s\S]*?)\]\.filter/g)][0][1].match(/'[^']*[가-힣][^']*[요)]\.'/g).map((x) => x.slice(1, -1)));
S.push('노란 칸이 이 골프장의 최저가(홀컵)입니다. 해외 골프장은 카드와 같이 캐디·카트를 더한 1인 금액으로 비교합니다. 가격 칸을 누르면 해당 예약처 화면으로 이동합니다. 가격은 2026. 12. 22. 오후 5:12:03 기준으로 각 예약처 공개 화면에서 모은 값이라 실제와 다를 수 있습니다.');
for (const l of ['en', 'ja', 'zh']) {
  const t = load(l);
  for (const s of S) assert.ok(!HAN.test(t.tr(s)), `${l}: "${s}" → "${t.tr(s)}"`);
}
assert.equal(load('en').tr('11:02 티타임 ฿2,300. 예약처 3곳 중 가장 싸고, 가장 비싼 곳보다 ฿500 아껴요.').trim(), '11:02 tee time, ฿2,300. Cheapest of 3 sites, ฿500 less than the priciest.');
assert.equal(load('en').tr('2주 평균 ₩120,000'), '2-week avg ₩120,000');
console.log(`i18n: 이름 ${Object.keys(T.names).length}곳, 문장 ${S.length}개 × 3개 언어 통과`);
