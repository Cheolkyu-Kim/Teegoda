// 티스캐너 티타임 데이터에 인원(2인·3인 예약 가능) 정보가 있는지 확인합니다. 로그 출력만, 저장 없음.
// 사용법: node collectors/teescanner/probe.mjs 2026-12-10
const date = process.argv[2] || new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
const API = 'https://foapi.teescanner.com/v1/';
const HEADERS = { Accept: 'application/json', Origin: 'https://www.teescanner.com', Referer: 'https://www.teescanner.com/' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function req(path) {
  await sleep(1500);
  const res = await fetch(API + path, { headers: HEADERS });
  const j = await res.json();
  return j.data;
}
const { chromium } = await import('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ locale: 'ko-KR' });
const clubs = [];
let clubKeys = null;
page.on('response', async (res) => {
  if (!res.url().includes('booking/getGolfclubListByGolfclub')) return;
  try { const j = await res.json(); for (const c of j.data?.golfclubList ?? j.data?.list ?? []) { clubs.push(c); clubKeys ??= c; } } catch {}
});
const all = await req('area/getAllAreaList');
const top = all.find((a) => a.step === 2);
const children = all.filter((c) => c.parent_area_seq === top.area_seq).map((c) => c.area_seq);
await page.goto(`https://www.teescanner.com/booking/list?${new URLSearchParams({ tab: 'golfcourse', roundDay: date, areaList: children.join(','), orderType: 'recommend' })}`, { waitUntil: 'networkidle', timeout: 60000 });
await browser.close();
console.log('지역', top.area_name, '골프장', clubs.length);
if (clubKeys) console.log('골프장 항목 키:', Object.keys(clubKeys).join(', '));
const keys = new Map();
for (const c of clubs.slice(0, 12)) {
  const d = await req(`booking/getTeeTimeListbyGolfclub?${new URLSearchParams({ golfclub_seq: c.golfclub_seq, roundDay: date, orderType: '' })}`);
  for (const t of d?.teeTimeList ?? []) for (const [k, v] of Object.entries(t)) {
    if (!keys.has(k)) keys.set(k, new Map());
    const m = keys.get(k); const s = JSON.stringify(v)?.slice(0, 40); m.set(s, (m.get(s) || 0) + 1);
  }
  if (d && !d.teeTimeList) console.log('응답 키:', Object.keys(d).join(', '));
}
for (const [k, m] of keys) console.log(k, '→', [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([v, n]) => `${v}(${n})`).join(' '));
