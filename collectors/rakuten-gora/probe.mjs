// 라쿠텐 GORA 해외(areaCode 48) 플랜 검색 구조 확인. 키는 출력하지 않음.
const BASE = 'https://openapi.rakuten.co.jp/engine/api/Gora';
const appId = process.env.RAKUTEN_APP_ID, accessKey = process.env.RAKUTEN_ACCESS_KEY;
const raw = (process.env.RAKUTEN_REFERER || '').trim();
const referer = raw ? (/^https?:\/\//.test(raw) ? raw : `https://${raw}`) : '';
const headers = referer ? { Referer: referer.endsWith('/') ? referer : referer + '/', Origin: new URL(referer).origin } : {};
const date = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function call(p) {
  const q = new URLSearchParams({ format: 'json', formatVersion: '2', applicationId: appId, ...(accessKey ? { accessKey } : {}), ...p });
  const r = await fetch(`${BASE}/GoraPlanSearch/20170623?${q}`, { headers });
  await sleep(1500);
  return r.json();
}
async function api(name, p) {
  const q = new URLSearchParams({ format: 'json', formatVersion: '2', applicationId: appId, ...(accessKey ? { accessKey } : {}), ...p });
  const r = await fetch(`${BASE}/${name}/20170623?${q}`, { headers });
  await sleep(1300);
  return r.status === 200 ? r.json() : { Items: [], status: r.status };
}
const all = [];
for (let page = 1; ; page++) {
  const d = await api('GoraGolfCourseSearch', { areaCode: '48', page: String(page) });
  all.push(...(d.Items ?? []).map(i => i.Item ?? i));
  if (page >= (d.pageCount ?? 1)) break;
}
const tag = n => (n.match(/（([^）]*)）[^（]*$/) || [])[1] || '?';
const byTag = {};
for (const c of all) { const t = tag(c.golfCourseName).split('・')[0]; byTag[t] = (byTag[t] || 0) + 1; }
console.log('overseas total', all.length, JSON.stringify(byTag));
let withPlans = 0;
for (const c of all.filter(c => /タイ|ベトナム|マレーシア|インドネシア|バリ|フィリピン|カンボジア/.test(c.golfCourseName))) {
  const d = await api('GoraPlanSearch', { golfCourseId: String(c.golfCourseId), playDate: date });
  const it = (d.Items ?? [])[0]; const cc = it?.Item ?? it;
  const pl = (cc?.planInfo ?? []).map(p => p.plan ?? p);
  if (pl.length) withPlans++;
  console.log(`${c.golfCourseId}\t${c.golfCourseName}\t${c.latitude},${c.longitude}\tplans=${pl.length}\tmin=${pl.length ? Math.min(...pl.map(p => p.price)) : '-'}\t${pl[0] ? JSON.stringify({ st: pl[0].startTimeZone, round: pl[0].round, caddie: pl[0].caddie, stock: pl[0].callInfo?.stockStatus }) : ''}`);
}
console.log('SEA with plans', withPlans);
