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
let page = 1, n = 0;
for (;;) {
  const d = await call({ areaCode: '48', playDate: date, page: String(page) });
  for (const it of d.Items ?? []) {
    const c = it.Item ?? it; n++;
    const pl = (c.planInfo ?? []).map(p => p.plan ?? p);
    console.log(`${c.golfCourseId}\t${c.golfCourseName}\t${c.latitude},${c.longitude}\t${(c.address||'').slice(0,60)}\tplans=${pl.length}\tmin=${Math.min(...pl.map(p=>p.price))}\tt=${pl[0]?.startTimeZone ?? ''}`);
    if (n === 1) console.log('PLAN', JSON.stringify(pl[0]).slice(0, 1200));
  }
  if (page >= (d.pageCount ?? 1)) break;
  page++;
}
console.log('courses with plans:', n);
