// 이츠골프 구조 확인 2: 검색 폼 값과 결과 표
const B = 'https://www.itsgolf.co.kr';
const date = process.argv[2] || '2026-12-08';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
const strip = (s) => s.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/\s+/g, ' ');
async function req(p, form) {
  await sleep(2000);
  const r = await fetch(B + p, form ? { method: 'POST', headers: { ...H, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(form) } : { headers: H });
  const t = await r.text(); console.log(`\n===== ${p} ${form ? JSON.stringify(form) : ''} → ${r.status} len=${t.length}`); return t;
}
const tp = await req('/time/time.getTimeList');
for (const id of ['searchState', 'searchTimeRange', 'searchAmountR']) { const m = tp.match(new RegExp(`<select[^>]*id="${id}"[\\s\\S]*?</select>`)); console.log(id, m && m[0].replace(/\s+/g, ' ').slice(0, 1500)); }
const i = tp.indexOf('getTimeList(') >= 0 ? tp.indexOf('function') : -1;
const fn = [...tp.matchAll(/function\s+(\w+)\s*\([^)]*\)\s*\{[\s\S]{0,700}?(?:ajax|submit)[\s\S]{0,500}/g)].map((m) => m[0].replace(/\s+/g, ' ')).slice(0, 8);
console.log('FNS', fn.join('\n---\n'));
const t0 = tp.search(/<table[^>]*>[\s\S]*?(?:그린피|티업|홀)/); console.log('TABLE0', strip(tp.slice(t0, t0 + 5000)).slice(0, 3000));
for (const form of [
  { searchState: '', searchGolfId: '', searchTimeRange: '', searchAmountR: '', searchStartDate: date, searchEndDate: date, searchField: 'teeupDate', orderingType: 'ASC', isAjax: 'Y', isPagingChkDate: 'Y', currentPage: '1' },
  { searchStartDate: date.replace(/-/g, '.'), searchEndDate: date.replace(/-/g, '.'), searchField: 'teeupDate', orderingType: 'ASC', isAjax: 'N', currentPage: '1' },
]) {
  const t = await req('/time/time.getTimeList', form);
  const k = t.search(/\d{1,3},\d{3}\s*원|\d{2}:\d{2}/);
  console.log('RESULT', k, strip(t.slice(Math.max(0, k - 3000), k + 4000)).slice(0, 5000));
}
const jl = await req('/join/join.getJoinList');
const k = jl.search(/\d{1,3},\d{3}|\d{2}:\d{2}/);
console.log('JOIN', strip(jl.slice(Math.max(0, k - 2500), k + 3500)).slice(0, 4500));
console.log('JOINFORM', [...jl.matchAll(/<(?:form|input|select)[^>]*>/g)].map((m) => m[0]).slice(0, 40).join('\n'));
