// 라쿠텐 GORA 골프장 검색(GoraGolfCourseSearch)으로 골프장 위치(위도/경도)를 받아
// "id,위도,경도" 줄로 출력합니다. 플랜 검색 응답에는 위치가 없어서, 가까운 도시 표시용으로 한 번 받아 둡니다.
// 사용법: RAKUTEN_APP_ID=... RAKUTEN_ACCESS_KEY=... node collectors/rakuten-gora/courses.mjs
// 키는 환경변수(GitHub Secrets)로만 전달합니다. 요청 간격 1.1초.
const BASE = 'https://openapi.rakuten.co.jp/engine/api/Gora';
const appId = process.env.RAKUTEN_APP_ID || process.env.RAKUTEN_APPLICATION_ID;
const accessKey = process.env.RAKUTEN_ACCESS_KEY;
const rawReferer = (process.env.RAKUTEN_REFERER || '').trim();
const referer = rawReferer ? (/^https?:\/\//i.test(rawReferer) ? rawReferer : `https://${rawReferer}`) : '';
if (!appId) { console.error('RAKUTEN_APP_ID 환경변수가 필요합니다.'); process.exit(1); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(params) {
  const q = new URLSearchParams({ format: 'json', formatVersion: '2', applicationId: appId, ...(accessKey ? { accessKey } : {}), ...params });
  const headers = {};
  if (referer) { headers.Referer = referer.endsWith('/') ? referer : `${referer}/`; try { headers.Origin = new URL(referer).origin; } catch {} }
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(`${BASE}/GoraGolfCourseSearch/20170623?${q}`, { headers });
    if (res.status === 429 || res.status >= 500) { await sleep(3000 * (attempt + 1)); continue; }
    if (res.status === 404) return { Items: [], pageCount: 0 };
    if (!res.ok) throw new Error(`${res.status}: ${(await res.text()).slice(0, 200)}`);
    return res.json();
  }
  throw new Error('요청 한도 초과 또는 서버 오류가 계속됩니다.');
}

let n = 0, sampleShown = false;
for (let area = 1; area <= 47; area++) {
  for (let page = 1; page <= 100; page++) {
    const data = await call({ areaCode: String(area), page: String(page) });
    for (const it of data.Items ?? []) {
      const c = it.Item ?? it;
      if (!sampleShown) { console.log('SAMPLE_KEYS', Object.keys(c).join(',')); sampleShown = true; }
      const lat = Number(c.latitude), lng = Number(c.longitude);
      if (c.golfCourseId && lat && lng) { console.log(`GC,${c.golfCourseId},${lat},${lng}`); n++; }
    }
    await sleep(1100);
    if (page >= (data.pageCount ?? 1)) break;
  }
}
console.log('TOTAL', n);
