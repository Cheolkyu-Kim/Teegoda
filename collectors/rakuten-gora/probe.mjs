// 라쿠텐 GORA API가 해외 코스(520xxx)를 돌려주는지 확인. 키는 출력하지 않음.
const BASE = 'https://openapi.rakuten.co.jp/engine/api/Gora';
const appId = process.env.RAKUTEN_APP_ID, accessKey = process.env.RAKUTEN_ACCESS_KEY;
const raw = (process.env.RAKUTEN_REFERER || '').trim();
const referer = raw ? (/^https?:\/\//.test(raw) ? raw : `https://${raw}`) : '';
const headers = referer ? { Referer: referer.endsWith('/') ? referer : referer + '/', Origin: new URL(referer).origin } : {};
const date = process.argv[2] || new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function call(api, ver, p) {
  const q = new URLSearchParams({ format: 'json', formatVersion: '2', applicationId: appId, ...(accessKey ? { accessKey } : {}), ...p });
  const r = await fetch(`${BASE}/${api}/${ver}?${q}`, { headers });
  const t = await r.text();
  await sleep(1500);
  return { status: r.status, body: (() => { try { return JSON.parse(t); } catch { return t.slice(0, 200); } })() };
}
const show = (label, { status, body }) => {
  const items = body?.Items ?? [];
  console.log(`\n== ${label}: HTTP ${status}, count=${body?.count ?? '-'}, items=${items.length}`);
  if (status !== 200) console.log(typeof body === 'string' ? body : JSON.stringify(body).slice(0, 200));
  for (const it of items.slice(0, 5)) {
    const c = it.Item ?? it;
    const plans = c.planInfo ?? [];
    console.log(` ${c.golfCourseId} ${c.golfCourseName} | ${c.prefecture ?? c.address ?? ''} | plans=${plans.length} | ${plans.slice(0, 3).map(p => `${(p.plan ?? p).planName?.slice(0, 20)}:${(p.plan ?? p).price}`).join(' / ')}`);
  }
};
for (const id of ['520518', '520655', '520597']) {
  show(`Detail ${id}`, await call('GoraGolfCourseDetail', '20170623', { golfCourseId: id }));
  show(`Plan ${id} ${date}`, await call('GoraPlanSearch', '20170623', { golfCourseId: id, playDate: date }));
}
for (const area of ['0', '48', '49', '50', '51', '52', '60', '99']) {
  show(`Search area ${area}`, await call('GoraGolfCourseSearch', '20170623', { areaCode: area }));
}
show('Search keyword タイ', await call('GoraGolfCourseSearch', '20170623', { keyword: 'タイ' }));
show('Search keyword バンコク', await call('GoraGolfCourseSearch', '20170623', { keyword: 'バンコク' }));
